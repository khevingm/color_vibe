import { ensureContrast, hexToHsl, mix, normalizeHex, shiftHue } from "./colors";

export interface Preset {
  /** Identificador estable, usado en ajustes (`colorvibe.projectColors`) y en la detección. */
  id: string;
  label: string;
  /** Color de marca de la tecnología. */
  hex: string;
}

/** Color final que se aplica a la ventana. */
export interface BarColor {
  /** Fondo principal; se usa en las zonas sin color propio en `byArea`. */
  background: string;
  /** Fondos específicos por zona (estilo Aurora). */
  byArea?: { titleBar?: string; activityBar?: string; statusBar?: string };
  /** Acento para el borde activo y los badges de la barra lateral. */
  accent?: string;
  /** Color de los detalles: bordes finos, borde de ventana y pestaña activa. */
  detail?: string;
  /** Si se aplican los detalles de acento. */
  details?: boolean;
}

export interface StyledPreset extends Preset {
  color: BarColor;
}

export type ColorStyle = "vibrant" | "soft" | "midnight" | "aurora";

export const COLOR_STYLES: readonly ColorStyle[] = ["midnight", "vibrant", "aurora", "soft"];

/** Estilo por defecto: Midnight es el que mejor contrasta con el editor. */
export const DEFAULT_STYLE: ColorStyle = "midnight";

/** Variante de tema: los estilos oscuros se aclaran en temas claros. */
export type ThemeVariant = "dark" | "light";

/** `auto`: detalles en todos los estilos menos Vibrant. */
export type AccentMode = "auto" | "always" | "never";

/**
 * Paleta curada: tonos de marca ajustados para que el texto tenga un
 * contraste de al menos 4.5:1 (WCAG AA) en todos los estilos.
 */
export const DEFAULT_PRESETS: readonly Preset[] = [
  { id: "javascript", label: "JavaScript", hex: "#F0DB4F" },
  { id: "typescript", label: "TypeScript", hex: "#2D6DB5" },
  { id: "node", label: "Node.js", hex: "#2E7D32" },
  { id: "react", label: "React", hex: "#187388" },
  { id: "angular", label: "Angular", hex: "#C3002F" },
  { id: "vue", label: "Vue", hex: "#42B883" },
  { id: "astro", label: "Astro", hex: "#FF5D01" },
  { id: "python", label: "Python", hex: "#306998" },
  { id: "go", label: "Go", hex: "#00ADD8" },
  { id: "rust", label: "Rust", hex: "#B7410E" },
  { id: "php", label: "PHP", hex: "#4F5B93" },
  { id: "java", label: "Java", hex: "#3A6E8F" },
  { id: "dotnet", label: ".NET", hex: "#512BD4" },
  { id: "dart", label: "Dart / Flutter", hex: "#02569B" },
];

export function detailsEnabled(style: ColorStyle | undefined, mode: AccentMode): boolean {
  return mode === "always" || (mode === "auto" && style !== undefined && style !== "vibrant");
}

/**
 * Gira el tono para Aurora. En los tonos cálidos (rojo, naranja, amarillo) gira
 * hacia el carmesí; en el resto, hacia adelante. Así se evitan verdes amarillentos.
 */
function auroraShift(hex: string, degrees: number): string {
  const [h] = hexToHsl(hex);
  return shiftHue(hex, h < 65 ? -degrees : degrees);
}

/**
 * Aplica un estilo a un color de marca. En temas claros, Soft y Midnight se
 * convierten en tintes claros, y los detalles se oscurecen en lugar de aclararse.
 */
export function styleColor(
  hex: string,
  style: ColorStyle,
  mode: AccentMode = "auto",
  variant: ThemeVariant = "dark"
): BarColor {
  const details = detailsEnabled(style, mode);
  const light = variant === "light";
  /** Color de detalle: se separa del fondo hacia el lado contrario al tema. */
  const lift = (base: string, amount: number) => mix(base, light ? "#000000" : "#FFFFFF", amount);
  switch (style) {
    case "soft":
      return light
        ? { background: ensureContrast(mix(hex, "#FFFFFF", 0.55)), accent: hex, detail: lift(hex, 0.15), details }
        : { background: mix(hex, "#1E1E1E", 0.4), accent: hex, detail: lift(hex, 0.15), details };
    case "midnight":
      return light
        ? { background: ensureContrast(mix(hex, "#FAFAFA", 0.82)), accent: hex, detail: hex, details }
        : { background: mix(hex, "#121212", 0.78), accent: hex, detail: lift(hex, 0.15), details };
    case "aurora": {
      const middle = auroraShift(hex, 22);
      return {
        background: ensureContrast(hex),
        byArea: {
          activityBar: ensureContrast(middle),
          statusBar: ensureContrast(auroraShift(hex, 44)),
        },
        detail: lift(middle, light ? 0.25 : 0.45),
        details,
      };
    }
    default:
      return { background: hex, detail: lift(hex, light ? 0.25 : 0.45), details };
  }
}

/**
 * Aplica los colores que el usuario definió en `colorvibe.projectColors`
 * y el estilo elegido. Los valores inválidos se ignoran.
 */
export function resolvePresets(
  overrides: Record<string, unknown> | undefined,
  style: ColorStyle = "vibrant",
  mode: AccentMode = "auto",
  variant: ThemeVariant = "dark"
): StyledPreset[] {
  return DEFAULT_PRESETS.map((preset) => {
    const custom = overrides?.[preset.id];
    const hex = (typeof custom === "string" ? normalizeHex(custom) : undefined) ?? preset.hex;
    return { ...preset, hex, color: styleColor(hex, style, mode, variant) };
  });
}

export function isColorStyle(value: unknown): value is ColorStyle {
  return typeof value === "string" && (COLOR_STYLES as readonly string[]).includes(value);
}

/** Busca el preset cuyo color de fondo principal coincide con `background`. */
export function findPresetByBackground(
  presets: readonly StyledPreset[],
  background: string | undefined
): StyledPreset | undefined {
  const target = background ? normalizeHex(background) : undefined;
  return target ? presets.find((p) => p.color.background === target) : undefined;
}
