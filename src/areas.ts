import { mix, readableForeground, withAlpha } from "./colors";
import { BarColor } from "./presets";

/** Zonas de la ventana que ColorVibe puede pintar. */
export type Area = "titleBar" | "statusBar" | "activityBar";

export const ALL_AREAS: readonly Area[] = ["titleBar", "activityBar", "statusBar"];

export type ColorCustomizations = Record<string, unknown>;

/**
 * Genera las claves de `workbench.colorCustomizations` para una zona,
 * derivando el texto y los acentos del color de fondo para que siempre
 * haya buen contraste.
 *
 * Los detalles de toda la ventana (borde de ventana, pestaña activa, barra de
 * progreso) van con la barra superior, que es la que define el marco.
 */
export function buildAreaColors(area: Area, color: BarColor): Record<string, string> {
  const background = color.byArea?.[area] ?? color.background;
  const foreground = readableForeground(background);
  const muted = withAlpha(foreground, 0.6);
  const subtle = mix(background, foreground, 0.12);
  const accent = color.accent ?? foreground;
  const onAccent = color.accent ? readableForeground(color.accent) : background;
  const detail = color.detail ?? mix(color.background, "#FFFFFF", 0.45);

  switch (area) {
    case "titleBar":
      return {
        "titleBar.activeBackground": background,
        "titleBar.inactiveBackground": background,
        "titleBar.activeForeground": foreground,
        "titleBar.inactiveForeground": muted,
        ...(color.details
          ? {
              "titleBar.border": detail,
              "window.activeBorder": detail,
              "window.inactiveBorder": withAlpha(detail, 0.4),
              "tab.activeBorderTop": detail,
              "progressBar.background": detail,
            }
          : {}),
      };
    case "statusBar":
      return {
        "statusBar.background": background,
        "statusBar.foreground": foreground,
        "statusBarItem.hoverBackground": subtle,
        "statusBarItem.remoteBackground": color.accent ?? subtle,
        "statusBarItem.remoteForeground": color.accent ? onAccent : foreground,
        ...(color.details ? { "statusBar.border": detail } : {}),
      };
    case "activityBar":
      return {
        "activityBar.background": background,
        "activityBar.foreground": foreground,
        "activityBar.inactiveForeground": muted,
        "activityBar.activeBorder": accent,
        "activityBar.activeBackground": subtle,
        "activityBarBadge.background": accent,
        "activityBarBadge.foreground": onAccent,
        ...(color.details ? { "activityBar.border": withAlpha(detail, 0.55) } : {}),
      };
  }
}

/** Todas las claves que ColorVibe puede escribir en una zona (también las de versiones anteriores). */
export function managedKeys(area: Area): string[] {
  return Object.keys(
    buildAreaColors(area, { background: "#000000", accent: "#000000", details: true })
  );
}

/**
 * Combina las personalizaciones actuales del usuario con los colores de
 * ColorVibe. Solo toca las claves de las zonas indicadas; el resto (incluidas
 * las secciones por tema como `"[Default Dark+]"`) se conserva intacto.
 *
 * Si `color` es `undefined`, se quitan los colores de esas zonas.
 */
export function mergeCustomizations(
  current: ColorCustomizations | undefined,
  areas: readonly Area[],
  color: BarColor | undefined
): ColorCustomizations {
  const next: ColorCustomizations = { ...(current ?? {}) };
  for (const area of areas) {
    for (const key of managedKeys(area)) {
      delete next[key];
    }
    if (color) {
      Object.assign(next, buildAreaColors(area, color));
    }
  }
  return next;
}
