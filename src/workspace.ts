import * as vscode from "vscode";
import { ALL_AREAS, Area, ColorCustomizations, managedKeys, mergeCustomizations } from "./areas";
import { detectProject } from "./detection";
import { NEON_LEVELS, NeonLevel } from "./noir";
import { Rule, WindowTitleMode, parseRules, sameJson } from "./choice";
import { AccentMode, BarColor, COLOR_STYLES, ColorStyle, DEFAULT_STYLE, StyledPreset, ThemeVariant, resolvePresets } from "./presets";

// ---------------------------------------------------------------------------
// Ajustes de ColorVibe

export type AutoDetectMode = "ask" | "apply" | "off";

/** Tipo del tema de color activo. */
export function themeKind(): ThemeVariant | "highContrast" {
  switch (vscode.window.activeColorTheme.kind) {
    case vscode.ColorThemeKind.Light:
      return "light";
    case vscode.ColorThemeKind.HighContrast:
    case vscode.ColorThemeKind.HighContrastLight:
      return "highContrast";
    default:
      return "dark";
  }
}

export function themeVariant(): ThemeVariant {
  const kind = themeKind();
  return kind === "light" || vscode.window.activeColorTheme.kind === vscode.ColorThemeKind.HighContrastLight
    ? "light"
    : "dark";
}

let neonOverride: NeonLevel | undefined;

export const settings = {
  get section() {
    return vscode.workspace.getConfiguration("colorvibe");
  },
  autoDetect(): AutoDetectMode {
    return this.section.get<AutoDetectMode>("autoDetect", "ask");
  },
  areas(): Area[] {
    const value = this.section.get<string[]>("areas", [...ALL_AREAS]);
    const valid = value.filter((a): a is Area => (ALL_AREAS as readonly string[]).includes(a));
    return valid.length > 0 ? valid : [...ALL_AREAS];
  },
  livePreview(): boolean {
    return this.section.get<boolean>("livePreview", true);
  },
  showStatusBarItem(): boolean {
    return this.section.get<boolean>("showStatusBarItem", true);
  },
  style(): ColorStyle {
    const value = this.section.get<string>("style", DEFAULT_STYLE);
    return (COLOR_STYLES as readonly string[]).includes(value) ? (value as ColorStyle) : DEFAULT_STYLE;
  },
  setStyle(style: ColorStyle): Thenable<void> {
    return this.section.update("style", style, vscode.ConfigurationTarget.Global);
  },
  accentDetails(): AccentMode {
    const value = this.section.get<string>("accentDetails", "auto");
    return value === "always" || value === "never" ? value : "auto";
  },
  presets(style?: ColorStyle, variant?: ThemeVariant): StyledPreset[] {
    return resolvePresets(
      this.section.get<Record<string, unknown>>("projectColors"),
      style ?? this.style(),
      this.accentDetails(),
      variant ?? themeVariant()
    );
  },
  rules(): Rule[] {
    return parseRules(this.section.get("rules"));
  },
  windowTitle(): WindowTitleMode {
    const value = this.section.get<string>("windowTitle", "off");
    return value === "emoji" || value === "emojiAndName" ? value : "off";
  },
  neon(): NeonLevel {
    if (neonOverride) {
      return neonOverride;
    }
    const value = this.section.get<string>("neon", "native");
    return (NEON_LEVELS as readonly string[]).includes(value) ? (value as NeonLevel) : "native";
  },
  async setNeon(level: NeonLevel): Promise<void> {
    await this.section.update("neon", level, vscode.ConfigurationTarget.Global);
    neonOverride = undefined;
  },
  /** Nivel de neón solo para esta sesión, cuando no se pudo guardar el ajuste. */
  overrideNeon(level: NeonLevel): void {
    neonOverride = level;
  },
  respectHighContrast(): boolean {
    return this.section.get<boolean>("respectHighContrast", true);
  },
  dangerEnabled(): boolean {
    return this.section.get<boolean>("danger.enabled", false);
  },
  dangerBranches(): string[] {
    return this.section.get<string[]>("danger.branches", ["production", "prod", "release/*", "hotfix/*"]);
  },
  dangerRemotes(): string[] {
    return this.section.get<string[]>("danger.remotes", []);
  },
  dangerColor(): string {
    return this.section.get<string>("danger.color", "#D32F2F");
  },
};

// ---------------------------------------------------------------------------
// workbench.colorCustomizations

export function configTarget(): vscode.ConfigurationTarget {
  return vscode.workspace.workspaceFolders
    ? vscode.ConfigurationTarget.Workspace
    : vscode.ConfigurationTarget.Global;
}

/** Lee `workbench.colorCustomizations` solo del nivel donde ColorVibe escribe. */
export function readCustomizations(): ColorCustomizations | undefined {
  const inspected = vscode.workspace
    .getConfiguration("workbench")
    .inspect<ColorCustomizations>("colorCustomizations");
  return configTarget() === vscode.ConfigurationTarget.Workspace
    ? inspected?.workspaceValue
    : inspected?.globalValue;
}

export function currentBackground(area: Area): string | undefined {
  const key = area === "titleBar" ? "titleBar.activeBackground" : `${area}.background`;
  const value = readCustomizations()?.[key];
  return typeof value === "string" ? value : undefined;
}

/** ¿Hay algún color de ColorVibe aplicado en este nivel? */
export function hasColorVibeColors(): boolean {
  const current = readCustomizations() ?? {};
  return ALL_AREAS.some((area) => managedKeys(area).some((key) => key in current));
}

/**
 * Escribe en la configuración de forma secuencial. Si llegan varias escrituras
 * seguidas (por ejemplo durante la vista previa), solo se guarda la última.
 */
class CustomizationWriter {
  private pending: { value: ColorCustomizations | undefined } | undefined;
  private running: Promise<void> | undefined;

  write(value: ColorCustomizations | undefined): Promise<void> {
    this.pending = { value };
    if (!this.running) {
      this.running = this.flush().finally(() => {
        this.running = undefined;
      });
    }
    return this.running;
  }

  private async flush(): Promise<void> {
    while (this.pending) {
      const { value } = this.pending;
      this.pending = undefined;
      const clean = value && Object.keys(value).length > 0 ? value : undefined;
      if (sameJson(clean, readCustomizations())) {
        continue;
      }
      await vscode.workspace
        .getConfiguration("workbench")
        .update("colorCustomizations", clean, configTarget());
    }
  }
}

export const writer = new CustomizationWriter();

/** Calcula y escribe los colores de las zonas indicadas partiendo de `base`. */
export function writeColors(
  base: ColorCustomizations | undefined,
  areas: readonly Area[],
  color: BarColor | undefined
): Promise<void> {
  return writer.write(mergeCustomizations(base, areas, color));
}

// ---------------------------------------------------------------------------
// Detección del proyecto

export async function detectWorkspaceProject(): Promise<string | undefined> {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    return undefined;
  }

  let files: string[] = [];
  try {
    const entries = await vscode.workspace.fs.readDirectory(folder.uri);
    files = entries
      .filter(([, type]) => (type & vscode.FileType.File) !== 0)
      .map(([name]) => name);
  } catch {
    return undefined;
  }

  let dependencies: string[] = [];
  if (files.some((f) => f.toLowerCase() === "package.json")) {
    try {
      const raw = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder.uri, "package.json"));
      const pkg = JSON.parse(new TextDecoder().decode(raw)) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      dependencies = [
        ...Object.keys(pkg.dependencies ?? {}),
        ...Object.keys(pkg.devDependencies ?? {}),
      ];
    } catch {
      // package.json ilegible: se detecta solo por archivos.
    }
  }

  return detectProject({ files, dependencies });
}
