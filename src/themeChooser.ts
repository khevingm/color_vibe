import * as vscode from "vscode";
import { GlowController } from "./glow";
import { NeonLevel, NoirVariant, Protagonist, darkModeFor, findVariant, isLightMode, variantFor } from "./noir";
import { settings } from "./workspace";

const PREVIOUS_THEME_KEY = "colorvibe.previousTheme";

function currentTheme(): string | undefined {
  return vscode.workspace.getConfiguration("workbench").get<string>("colorTheme");
}

function setTheme(id: string): Thenable<void> {
  return vscode.workspace.getConfiguration("workbench").update("colorTheme", id, vscode.ConfigurationTarget.Global);
}

function protagonistLabel(p: Protagonist): string {
  return p === "rose" ? vscode.l10n.t("Rose") : vscode.l10n.t("Sunset orange");
}

function neonLabel(level: NeonLevel): string {
  switch (level) {
    case "off":
      return vscode.l10n.t("Neon off");
    case "glow":
      return vscode.l10n.t("Native neon + glow");
    default:
      return vscode.l10n.t("Native neon");
  }
}

type ThemeItem = vscode.QuickPickItem & { variant?: NoirVariant; level?: NeonLevel; restore?: string };

/**
 * Elige el tema ColorVibe Noir: protagonista (naranja atardecer o rosa) y
 * nivel de neón. Se previsualiza al moverse por la lista y se revierte al cancelar.
 */
export async function chooseTheme(state: vscode.Memento, glow: GlowController): Promise<void> {
  const original = currentTheme();
  const originalVariant = findVariant(original);
  const currentLevel = settings.neon();
  const previous = state.get<string>(PREVIOUS_THEME_KEY);

  const items: ThemeItem[] = [{ label: vscode.l10n.t("Dark"), kind: vscode.QuickPickItemKind.Separator }];
  for (const level of ["native", "off", "glow"] as NeonLevel[]) {
    for (const protagonist of ["sunset", "rose"] as Protagonist[]) {
      const variant = variantFor(protagonist, darkModeFor(level));
      items.push({
        label: `${protagonistLabel(protagonist)} · ${neonLabel(level)}`,
        description: [
          level === "native" ? vscode.l10n.t("recommended") : undefined,
          level === "glow" ? vscode.l10n.t("experimental") : undefined,
        ]
          .filter(Boolean)
          .join(" · ") || undefined,
        detail:
          level === "glow"
            ? vscode.l10n.t("Adds a soft glow to keywords and operators. Uses an unofficial VS Code feature.")
            : undefined,
        variant,
        level,
      });
    }
  }
  items.push({ label: vscode.l10n.t("Light"), kind: vscode.QuickPickItemKind.Separator });
  for (const mode of ["light", "paper"] as const) {
    for (const protagonist of ["sunset", "rose"] as Protagonist[]) {
      items.push({
        label: `${protagonistLabel(protagonist)} · ${mode === "paper" ? vscode.l10n.t("Paper") : vscode.l10n.t("Light")}`,
        description: mode === "paper" ? vscode.l10n.t("warm background, easy on the eyes") : vscode.l10n.t("neutral background"),
        variant: variantFor(protagonist, mode),
      });
    }
  }
  const restoreId = originalVariant ? previous : undefined;
  if (restoreId && !findVariant(restoreId)) {
    items.push(
      { label: "", kind: vscode.QuickPickItemKind.Separator },
      { label: `$(discard) ${vscode.l10n.t("Back to {0}", restoreId)}`, restore: restoreId }
    );
  }

  // Marca la combinación actual.
  const isCurrent = (item: ThemeItem) =>
    item.variant !== undefined &&
    item.variant.id === original &&
    (isLightMode(item.variant.mode) || item.level === currentLevel);
  const marked = items.map((item) => (isCurrent(item) ? { ...item, label: `$(check) ${item.label}` } : item));

  const quickPick = vscode.window.createQuickPick<ThemeItem>();
  quickPick.title = `ColorVibe · ${vscode.l10n.t("Noir theme")}`;
  quickPick.placeholder = vscode.l10n.t("Choose the main color and the neon level");
  quickPick.items = marked;
  const active = marked.find((i) => i.variant?.id === original && i.label.startsWith("$(check)")) ??
    marked.find((i) => i.variant && i.level === "native");
  if (active) {
    quickPick.activeItems = [active];
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  let skipFirst = true;
  const preview = (item: ThemeItem | undefined) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const id = item?.variant?.id ?? item?.restore;
      if (id && id !== currentTheme()) {
        void setTheme(id);
      }
      glow.setPreview(item?.variant ? item.level === "glow" : false);
    }, 150);
  };
  quickPick.onDidChangeActive(([item]) => {
    if (skipFirst) {
      skipFirst = false;
      return;
    }
    preview(item);
  });

  const choice = await new Promise<ThemeItem | undefined>((resolve) => {
    let done = false;
    const finish = (item: ThemeItem | undefined) => {
      if (!done) {
        done = true;
        resolve(item);
        quickPick.hide();
      }
    };
    quickPick.onDidAccept(() => finish(quickPick.activeItems[0]));
    quickPick.onDidHide(() => finish(undefined));
    quickPick.show();
  });
  quickPick.dispose();
  clearTimeout(timer);
  glow.setPreview(undefined);

  if (!choice) {
    if (original && currentTheme() !== original) {
      await setTheme(original);
    }
    return;
  }
  if (choice.restore) {
    await setTheme(choice.restore);
    return;
  }
  if (!choice.variant) {
    return;
  }
  if (!originalVariant && original) {
    // Guarda el tema anterior para poder volver a él.
    await state.update(PREVIOUS_THEME_KEY, original);
  }
  // Primero el tema: si guardar el nivel de neón falla, el tema igual cambia.
  if (currentTheme() !== choice.variant.id) {
    await setTheme(choice.variant.id);
  }
  if (choice.level && choice.level !== settings.neon()) {
    await saveNeonLevel(choice.level);
  }
  // Recalcula el brillo con el nivel ya guardado (o recordado en la sesión).
  glow.setPreview(undefined);
  vscode.window.setStatusBarMessage(`$(check) ColorVibe: ${choice.variant.id}`, 3000);
}

/**
 * Guarda el nivel de neón. Justo después de actualizar la extensión, VS Code
 * puede no tener registrado aún `colorvibe.neon` hasta recargar la ventana; en
 * ese caso el nivel se recuerda durante la sesión y se sugiere recargar.
 */
async function saveNeonLevel(level: NeonLevel): Promise<void> {
  try {
    await settings.setNeon(level);
  } catch {
    settings.overrideNeon(level);
    const reload = vscode.l10n.t("Reload Window");
    const action = await vscode.window.showWarningMessage(
      vscode.l10n.t("ColorVibe applied the theme, but couldn't save the neon level yet. Reload the window to finish updating ColorVibe."),
      reload
    );
    if (action === reload) {
      await vscode.commands.executeCommand("workbench.action.reloadWindow");
    }
  }
}

/**
 * Si cambia `colorvibe.neon` y el tema activo es un Noir oscuro, cambia a la
 * variante que corresponde (con o sin neón nativo). El brillo lo aplica GlowController.
 */
export async function syncNeonTheme(): Promise<void> {
  const variant = findVariant(currentTheme());
  if (!variant || isLightMode(variant.mode)) {
    return;
  }
  const wanted = variantFor(variant.protagonist, darkModeFor(settings.neon()));
  if (wanted.id !== variant.id) {
    await setTheme(wanted.id);
  }
}
