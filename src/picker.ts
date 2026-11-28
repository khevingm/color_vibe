import * as vscode from "vscode";
import { Area } from "./areas";
import { normalizeHex } from "./colors";
import { BarColor, COLOR_STYLES, ColorStyle, StyledPreset, styleColor } from "./presets";
import { Swatches } from "./swatches";
import { currentBackground, readCustomizations, settings, themeVariant, writeColors, writer } from "./workspace";

/** `style` es el estilo elegido en el selector; se guarda solo al confirmar. */
export type PickResult =
  | { kind: "color"; color: BarColor; label: string; style: ColorStyle; presetId?: string; hex?: string }
  | { kind: "style"; style: ColorStyle }
  | { kind: "reset" }
  | { kind: "theme" };

export interface PickOptions {
  /** Texto ya traducido para "Choose a color for {target}". */
  target: string;
  areas: readonly Area[];
  detectedId?: string;
  /** Color elegido ahora (preset o HEX); se usa para enfocar y previsualizar estilos. */
  currentChoice?: { preset?: string; hex?: string };
  swatches: Swatches;
  /** Abre directamente la vista de estilos. */
  startWithStyles?: boolean;
  /** Al elegir un estilo, termina en lugar de volver a la lista de colores. */
  finishOnStyle?: boolean;
}

type Item = vscode.QuickPickItem & {
  action?: "preset" | "custom" | "reset" | "styles" | "style" | "theme";
  preset?: StyledPreset;
  style?: ColorStyle;
};

const PREVIEW_DELAY_MS = 120;

export function styleLabel(style: ColorStyle): string {
  switch (style) {
    case "soft":
      return vscode.l10n.t("Soft");
    case "midnight":
      return vscode.l10n.t("Midnight");
    case "aurora":
      return vscode.l10n.t("Aurora");
    default:
      return vscode.l10n.t("Vibrant");
  }
}

function styleDescription(style: ColorStyle): string {
  switch (style) {
    case "soft":
      return vscode.l10n.t("Deeper, calmer tone with a brand accent");
    case "midnight":
      return vscode.l10n.t("Dark tint with a brand accent");
    case "aurora":
      return vscode.l10n.t("Each bar gets a neighboring hue, like a gradient");
    default:
      return vscode.l10n.t("The technology's brand color");
  }
}

/**
 * Muestra el selector de color. Tiene dos vistas: colores y estilos. Con la
 * vista previa activada, los colores se aplican mientras el usuario navega y se
 * revierten si cancela.
 *
 * Devuelve la elección del usuario sin aplicarla; quien llama la aplica.
 */
export async function pickColor(options: PickOptions): Promise<PickResult | undefined> {
  const { areas, detectedId, swatches, target } = options;
  const livePreview = settings.livePreview();
  const snapshot = readCustomizations();
  const current = normalizeHex(currentBackground(areas[0]) ?? "");

  // --- Vista previa -------------------------------------------------------
  let timer: ReturnType<typeof setTimeout> | undefined;
  let previewed = false;
  /** `null` = volver al estado original; `undefined` = quitar colores. */
  const preview = (color: BarColor | undefined | null) => {
    if (!livePreview) {
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      previewed = true;
      (color === null ? writer.write(snapshot) : writeColors(snapshot, areas, color)).catch(() => {
        // Un fallo en la vista previa no debe interrumpir la selección;
        // el error real, si persiste, se muestra al aplicar.
      });
    }, PREVIEW_DELAY_MS);
  };
  const revert = async () => {
    clearTimeout(timer);
    if (previewed) {
      await writer.write(snapshot);
    }
  };

  // --- Estado -------------------------------------------------------------
  let style = settings.style();
  let view: "colors" | "styles" = "colors";
  /** Preset que se usa para previsualizar los estilos. */
  let focusId: string | undefined =
    options.currentChoice?.preset ??
    settings.presets(style).find((p) => p.color.background === current)?.id ??
    detectedId;
  /** Color propio elegido antes; los estilos se previsualizan sobre él. */
  let focusHex: string | undefined = options.currentChoice?.preset
    ? undefined
    : normalizeHex(options.currentChoice?.hex ?? "");

  const presetsFor = (s: ColorStyle) => settings.presets(s);
  const focusPreset = (s: ColorStyle) => {
    const presets = presetsFor(s);
    return presets.find((p) => p.id === focusId) ?? presets[0];
  };
  /** Color con el que se previsualiza cada estilo: el HEX propio o el preset enfocado. */
  const focusColor = (s: ColorStyle): BarColor =>
    focusHex ? styleColor(focusHex, s, settings.accentDetails(), themeVariant()) : focusPreset(s).color;
  const focusLabel = (s: ColorStyle) => focusHex ?? focusPreset(s).label;

  const quickPick = vscode.window.createQuickPick<Item>();
  quickPick.matchOnDescription = true;

  // --- Vista de colores ---------------------------------------------------
  const showColors = async (): Promise<Item> => {
    view = "colors";
    const presets = presetsFor(style);
    await swatches.ensure(presets.map((p) => p.color)).catch(() => undefined);
    const detected = presets.find((p) => p.id === detectedId);
    const ordered = detected ? [detected, ...presets.filter((p) => p !== detected)] : presets;
    const presetItems: Item[] = ordered.map((preset) => {
      const { background, byArea } = preset.color;
      const hexes = byArea?.statusBar ? `${background} → ${byArea.statusBar}` : background;
      const item: Item = {
        label: preset.label,
        description:
          preset === detected
            ? `${hexes}  ·  $(sparkle) ${vscode.l10n.t("detected in this project")}`
            : hexes,
        iconPath: swatches.uri(preset.color),
        action: "preset",
        preset,
      };
      return item;
    });

    quickPick.title = `ColorVibe · ${styleLabel(style)}`;
    quickPick.placeholder = vscode.l10n.t("Choose a color for {0}", target);
    quickPick.value = "";
    quickPick.buttons = [];
    quickPick.items = [
      ...presetItems,
      { label: "", kind: vscode.QuickPickItemKind.Separator },
      {
        label: `$(color-mode) ${vscode.l10n.t("Style: {0}", styleLabel(style))}`,
        description: vscode.l10n.t("Change style…"),
        action: "styles",
      },
      {
        label: `$(symbol-color) ${vscode.l10n.t("Custom color…")}`,
        description: vscode.l10n.t("Enter a HEX color"),
        action: "custom",
      },
      {
        label: `$(paintcan) ${vscode.l10n.t("Noir theme…")}`,
        description: vscode.l10n.t("Editor theme designed for ColorVibe"),
        action: "theme",
      },
      {
        label: `$(discard) ${vscode.l10n.t("Restore")}`,
        description: vscode.l10n.t("Remove ColorVibe colors"),
        action: "reset",
      },
    ];
    const active = presetItems.find((i) => i.preset?.id === focusId) ?? presetItems[0];
    quickPick.activeItems = [active];
    return active;
  };

  // --- Vista de estilos ---------------------------------------------------
  const showStyles = async (): Promise<Item> => {
    view = "styles";
    const colors = COLOR_STYLES.map((s) => focusColor(s));
    await swatches.ensure(colors).catch(() => undefined);
    const items: Item[] = COLOR_STYLES.map((s) => ({
      label: styleLabel(s),
      description: s === style ? `$(check) ${vscode.l10n.t("current")}` : undefined,
      detail: styleDescription(s),
      iconPath: swatches.uri(focusColor(s)),
      action: "style",
      style: s,
    }));
    quickPick.title = `ColorVibe · ${vscode.l10n.t("Style")}`;
    quickPick.placeholder = vscode.l10n.t("Choose a style (previewed with {0})", focusLabel(style));
    quickPick.value = "";
    quickPick.buttons = [vscode.QuickInputButtons.Back];
    quickPick.items = items;
    const active = items.find((i) => i.style === style) ?? items[0];
    quickPick.activeItems = [active];
    return active;
  };

  const previewItem = (item: Item | undefined) => {
    if (!item) {
      return;
    }
    switch (item.action) {
      case "preset":
        focusId = item.preset!.id;
        focusHex = undefined;
        preview(item.preset!.color);
        break;
      case "style":
        preview(focusColor(item.style!));
        break;
      case "reset":
        preview(undefined);
        break;
      default:
        preview(null);
    }
  };

  // --- Interacción --------------------------------------------------------
  let initial: Item | undefined = await (options.startWithStyles ? showStyles() : showColors());
  if (options.startWithStyles) {
    // En la vista de estilos se previsualiza enseguida el estilo actual.
    previewItem(initial);
  }

  const choice = await new Promise<Item | undefined>((resolve) => {
    let settled = false;
    let busy = false;
    const finish = (item: Item | undefined) => {
      if (!settled) {
        settled = true;
        resolve(item);
        quickPick.hide();
      }
    };
    /** Cambia de vista sin que el cambio de selección cuente como movimiento. */
    const switchTo = async (next: () => Promise<Item>) => {
      busy = true;
      try {
        const active = await next();
        previewItem(active);
      } finally {
        busy = false;
      }
    };

    quickPick.onDidChangeActive(([item]) => {
      if (busy || !item) {
        return;
      }
      if (item === initial) {
        // Evita previsualizar al abrir: solo cuando el usuario se mueve.
        initial = undefined;
        return;
      }
      initial = undefined;
      previewItem(item);
    });
    quickPick.onDidTriggerButton((button) => {
      if (button === vscode.QuickInputButtons.Back) {
        void switchTo(showColors);
      }
    });
    quickPick.onDidAccept(() => {
      const item = quickPick.activeItems[0];
      if (item?.action === "styles") {
        void switchTo(showStyles);
      } else if (item?.action === "style") {
        style = item.style!;
        if (options.finishOnStyle) {
          finish(item);
        } else {
          void switchTo(showColors);
        }
      } else {
        finish(item);
      }
    });
    quickPick.onDidHide(() => finish(undefined));
    quickPick.show();
  });
  quickPick.dispose();
  clearTimeout(timer);

  if (!choice) {
    await revert();
    return undefined;
  }
  if (choice.action === "reset") {
    return { kind: "reset" };
  }
  if (choice.action === "theme") {
    return { kind: "theme" };
  }
  if (choice.action === "style") {
    return { kind: "style", style: choice.style! };
  }
  if (choice.action === "preset") {
    return { kind: "color", color: choice.preset!.color, label: choice.preset!.label, style, presetId: choice.preset!.id };
  }

  // --- Color personalizado ------------------------------------------------
  const input = await vscode.window.showInputBox({
    title: `ColorVibe · ${vscode.l10n.t("Custom color")}`,
    prompt: vscode.l10n.t("HEX color for {0}. Text color adjusts automatically for readability.", target),
    placeHolder: "#6C5CE7",
    value: current ?? "",
    ignoreFocusOut: true,
    validateInput: (value) => {
      const hex = normalizeHex(value);
      if (hex) {
        preview(customColor(hex));
        return undefined;
      }
      return value.trim() === ""
        ? undefined
        : vscode.l10n.t("Use a valid HEX color, e.g. #6C5CE7 or #FFF");
    },
  });
  clearTimeout(timer);
  const hex = input === undefined ? undefined : normalizeHex(input);
  if (!hex) {
    await revert();
    return undefined;
  }
  return { kind: "color", color: customColor(hex), label: hex, style, hex };
}

function customColor(hex: string): BarColor {
  return { background: hex, details: settings.accentDetails() === "always" };
}
