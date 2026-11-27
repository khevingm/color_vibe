/**
 * Núcleo puro (sin VS Code): elecciones de color, reglas por carpeta, archivo
 * de equipo, modo peligro y cálculo final de `workbench.colorCustomizations`.
 */
import { Area, ColorCustomizations, buildAreaColors, managedKeys } from "./areas";
import { ensureContrast, mix, normalizeHex, readableForeground, withAlpha } from "./colors";
import { BarColor, ColorStyle, DEFAULT_PRESETS, isColorStyle } from "./presets";

// ---------------------------------------------------------------------------
// Elecciones

/** Lo que el usuario (o el equipo, o una regla) eligió para una zona. */
export interface StoredChoice {
  /** ID de un preset; el color final depende del estilo y del tema. */
  preset?: string;
  /** Color HEX propio. */
  hex?: string;
  /** Estilo fijo; si falta, se usa el estilo global. */
  style?: ColorStyle;
  label: string;
}

export type ChoiceSource = "manual" | "team" | "rule";

export interface EffectiveChoice extends StoredChoice {
  source: ChoiceSource;
}

export type AreaChoices = Partial<Record<Area, StoredChoice>>;

/** Configuración de color escrita a mano: `.colorvibe.json` o una regla. */
export interface ColorConfig {
  preset?: string;
  color?: string;
  style?: ColorStyle;
  label?: string;
}

export interface Rule extends ColorConfig {
  /** Patrón glob que se compara con la ruta de la carpeta y con su nombre. */
  folder: string;
}

/** Convierte una configuración escrita a mano en una elección, o `undefined` si no es válida. */
export function configToChoice(config: ColorConfig, fallbackLabel: string): StoredChoice | undefined {
  const preset = DEFAULT_PRESETS.find((p) => p.id === config.preset);
  const hex = config.color ? normalizeHex(config.color) : undefined;
  const style = isColorStyle(config.style) ? config.style : undefined;
  const label = typeof config.label === "string" && config.label.trim() ? config.label.trim() : undefined;
  if (preset) {
    return { preset: preset.id, style, label: label ?? preset.label };
  }
  if (hex) {
    return { hex, style, label: label ?? fallbackLabel };
  }
  return undefined;
}

/** Valida el contenido de `.colorvibe.json`. */
export function parseTeamConfig(raw: unknown): ColorConfig | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return undefined;
  }
  const value = raw as Record<string, unknown>;
  const config: ColorConfig = {
    preset: typeof value.preset === "string" ? value.preset : undefined,
    color: typeof value.color === "string" ? value.color : undefined,
    style: isColorStyle(value.style) ? value.style : undefined,
    label: typeof value.label === "string" ? value.label : undefined,
  };
  return configToChoice(config, "") ? config : undefined;
}

/** Valida el ajuste `colorvibe.rules`; descarta las reglas incompletas. */
export function parseRules(raw: unknown): Rule[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(
    (r): r is Rule =>
      !!r && typeof r === "object" && typeof r.folder === "string" && r.folder.trim() !== "" &&
      configToChoice(r, "") !== undefined
  );
}

// ---------------------------------------------------------------------------
// Patrones glob

/**
 * Convierte un glob sencillo en una expresión regular (sin distinguir
 * mayúsculas): `**` cualquier ruta, `*` cualquier texto sin `/`, `?` un carácter.
 */
export function globToRegExp(glob: string): RegExp {
  let source = "";
  const pattern = glob.replace(/\\/g, "/");
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === "*") {
      if (pattern[i + 1] === "*") {
        // "**/" también acepta cero carpetas.
        if (pattern[i + 2] === "/") {
          source += "(?:.*/)?";
          i += 2;
        } else {
          source += ".*";
          i += 1;
        }
      } else {
        source += "[^/]*";
      }
    } else if (c === "?") {
      source += "[^/]";
    } else {
      source += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(`^${source}$`, "i");
}

export function matchesGlob(patterns: readonly string[], value: string): boolean {
  return patterns.some((p) => globToRegExp(p).test(value));
}

/** Primera regla que coincide con la ruta completa o con el nombre de la carpeta. */
export function matchRule(rules: readonly Rule[], folderPath: string): Rule | undefined {
  const path = folderPath.replace(/\\/g, "/").replace(/\/+$/, "");
  const name = path.split("/").pop() ?? path;
  return rules.find((rule) => {
    const re = globToRegExp(rule.folder);
    return re.test(path) || re.test(name);
  });
}

// ---------------------------------------------------------------------------
// Cálculo de colorCustomizations

export interface Plan {
  /** Color final por zona. */
  colors: Partial<Record<Area, BarColor>>;
  /** Color del modo peligro, si está activo. */
  danger?: string;
}

/** Claves que el modo peligro superpone: barra de estado y borde de ventana. */
export function dangerColors(color: string): Record<string, string> {
  const background = ensureContrast(normalizeHex(color) ?? "#D32F2F");
  const foreground = readableForeground(background);
  return {
    "statusBar.background": background,
    "statusBar.foreground": foreground,
    "statusBar.border": background,
    "statusBarItem.hoverBackground": mix(background, foreground, 0.12),
    "titleBar.border": background,
    "window.activeBorder": background,
    "window.inactiveBorder": withAlpha(background, 0.5),
  };
}

/**
 * Claves que ColorVibe escribió, con el valor que había antes en cada una
 * (`null` si no había ninguno). Sirve para limpiar y restaurar después.
 */
export type OwnedKeys = Record<string, unknown>;

/**
 * Calcula las nuevas personalizaciones a partir de las actuales.
 *
 * 1. Restaura las claves que ColorVibe escribió la vez anterior (`previouslyOwned`)
 *    a su valor original, o las quita si no había ninguno.
 * 2. Quita todas las claves de las zonas que se pintan ahora o que se limpian.
 * 3. Escribe los colores del plan y, encima, los del modo peligro.
 *
 * Las claves que no son de ColorVibe nunca se pierden: si el modo peligro tapa
 * un color propio del usuario, se recupera cuando el modo peligro termina.
 */
export function computeCustomizations(
  current: ColorCustomizations | undefined,
  previouslyOwned: OwnedKeys,
  plan: Plan,
  clearAreas: readonly Area[] = []
): { next: ColorCustomizations; owned: OwnedKeys } {
  const next: ColorCustomizations = { ...(current ?? {}) };
  for (const [key, original] of Object.entries(previouslyOwned)) {
    if (original === null || original === undefined) {
      delete next[key];
    } else {
      next[key] = original;
    }
  }
  const touched = new Set<Area>([...clearAreas, ...(Object.keys(plan.colors) as Area[])]);
  for (const area of touched) {
    for (const key of managedKeys(area)) {
      delete next[key];
    }
  }

  const desired: Record<string, string> = {};
  for (const [area, color] of Object.entries(plan.colors) as [Area, BarColor][]) {
    Object.assign(desired, buildAreaColors(area, color));
  }
  if (plan.danger) {
    Object.assign(desired, dangerColors(plan.danger));
  }

  const owned: OwnedKeys = {};
  for (const [key, value] of Object.entries(desired)) {
    owned[key] = key in next ? next[key] : null;
    next[key] = value;
  }
  return { next, owned };
}

/** Compara dos objetos JSON sin importar el orden de las claves. */
export function sameJson(a: unknown, b: unknown): boolean {
  const canonical = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      return v.map(canonical);
    }
    if (v && typeof v === "object") {
      return Object.fromEntries(
        Object.keys(v as object)
          .sort()
          .map((k) => [k, canonical((v as Record<string, unknown>)[k])])
      );
    }
    return v;
  };
  return JSON.stringify(canonical(a ?? null)) === JSON.stringify(canonical(b ?? null));
}

// ---------------------------------------------------------------------------
// Título de la ventana

export type WindowTitleMode = "off" | "emoji" | "emojiAndName";

export const DEFAULT_WINDOW_TITLE =
  "${dirty}${activeEditorShort}${separator}${rootName}${separator}${profileName}${separator}${appName}";

/**
 * Antepone el color (y el nombre) del proyecto al título de la ventana, que se
 * ve en la barra de tareas y al cambiar de ventana. El modo peligro añade un aviso.
 */
export function composeTitle(
  base: string,
  mode: WindowTitleMode,
  parts: { emoji?: string; label?: string; danger?: string }
): string | undefined {
  const prefix: string[] = [];
  if (parts.danger) {
    prefix.push(`⚠ ${parts.danger}`);
  }
  if (mode !== "off" && parts.emoji) {
    prefix.push(mode === "emojiAndName" && parts.label ? `${parts.emoji} ${parts.label}` : parts.emoji);
  }
  if (prefix.length === 0) {
    return undefined;
  }
  return `${prefix.join(" · ")} — ${base}`;
}
