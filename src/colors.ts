/**
 * Utilidades de color puras (sin dependencia de VS Code) para poder
 * probarlas de forma aislada.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Texto claro y oscuro que se usan sobre fondos de color. */
export const LIGHT_TEXT = "#F5F5F7";
export const DARK_TEXT = "#1A1A1A";

/**
 * Normaliza un color HEX escrito por el usuario.
 * Acepta `#RGB`, `#RRGGBB`, con o sin `#` y con espacios alrededor.
 * Devuelve `#RRGGBB` en mayúsculas, o `undefined` si no es válido.
 */
export function normalizeHex(input: string): string | undefined {
  const raw = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return (
      "#" +
      raw
        .split("")
        .map((c) => c + c)
        .join("")
        .toUpperCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return "#" + raw.toUpperCase();
  }
  return undefined;
}

export function hexToRgb(hex: string): Rgb {
  const normalized = normalizeHex(hex);
  if (!normalized) {
    throw new Error(`Color HEX inválido: ${hex}`);
  }
  const value = parseInt(normalized.slice(1), 16);
  return { r: (value >> 16) & 0xff, g: (value >> 8) & 0xff, b: value & 0xff };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const toHex = (n: number) =>
    Math.round(Math.min(255, Math.max(0, n)))
      .toString(16)
      .padStart(2, "0");
  return ("#" + toHex(r) + toHex(g) + toHex(b)).toUpperCase();
}

/** Luminancia relativa según WCAG 2.x (0 = negro, 1 = blanco). */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Ratio de contraste WCAG entre dos colores (1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Elige el color de texto (claro u oscuro) con mejor contraste sobre `background`. */
export function readableForeground(background: string): string {
  return contrastRatio(background, LIGHT_TEXT) >=
    contrastRatio(background, DARK_TEXT)
    ? LIGHT_TEXT
    : DARK_TEXT;
}

/** Mezcla `base` con `other`; `amount` va de 0 (solo base) a 1 (solo other). */
export function mix(base: string, other: string, amount: number): string {
  const a = hexToRgb(base);
  const b = hexToRgb(other);
  const t = Math.min(1, Math.max(0, amount));
  return rgbToHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

/** Añade un canal alfa (0 a 1) a un color HEX: `#RRGGBBAA`. */
export function withAlpha(hex: string, alpha: number): string {
  const normalized = normalizeHex(hex);
  if (!normalized) {
    throw new Error(`Color HEX inválido: ${hex}`);
  }
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
  return normalized + a;
}

/** Convierte a HSL: tono en grados (0-360), saturación y luminosidad (0-1). */
export function hexToHsl(hex: string): [number, number, number] {
  const { r, g, b } = hexToRgb(hex);
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) {
    return [0, 0, l];
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return [h * 60, s, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    return rgbToHex({ r: l * 255, g: l * 255, b: l * 255 });
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    const x = ((t % 1) + 1) % 1;
    if (x < 1 / 6) {
      return p + (q - p) * 6 * x;
    }
    if (x < 1 / 2) {
      return q;
    }
    if (x < 2 / 3) {
      return p + (q - p) * (2 / 3 - x) * 6;
    }
    return p;
  };
  return rgbToHex({ r: channel(hue + 1 / 3) * 255, g: channel(hue) * 255, b: channel(hue - 1 / 3) * 255 });
}

/** Gira el tono de un color `degrees` grados manteniendo saturación y luminosidad. */
export function shiftHue(hex: string, degrees: number): string {
  const [h, s, l] = hexToHsl(hex);
  return hslToHex(h + degrees, s, l);
}

/**
 * Ajusta un fondo lo mínimo necesario para que su texto (claro u oscuro)
 * alcance el contraste `minRatio`: oscurece si lleva texto claro, aclara si
 * lleva texto oscuro.
 */
export function ensureContrast(background: string, minRatio = 4.5): string {
  let color = normalizeHex(background) ?? background;
  for (let i = 0; i < 30; i++) {
    const fg = readableForeground(color);
    if (contrastRatio(color, fg) >= minRatio) {
      break;
    }
    color = mix(color, fg === LIGHT_TEXT ? "#000000" : "#FFFFFF", 0.06);
  }
  return color;
}

/**
 * Emoji de cuadrado de color más cercano. Se usa en el título de la ventana,
 * que sí se ve en la barra de tareas y al cambiar de ventana.
 */
export function colorEmoji(hex: string): string {
  const [h, s, l] = hexToHsl(hex);
  if (s < 0.15 || l < 0.08 || l > 0.95) {
    return l < 0.5 ? "⬛" : "⬜";
  }
  if (h < 15 || h >= 340) {
    return "🟥";
  }
  if (h < 45) {
    return l < 0.3 ? "🟫" : "🟧";
  }
  if (h < 70) {
    return "🟨";
  }
  if (h < 170) {
    return "🟩";
  }
  if (h < 245) {
    return "🟦";
  }
  return "🟪";
}
