import * as assert from "assert";
import { ALL_AREAS, mergeCustomizations, managedKeys } from "../areas";
import { COLOR_STYLES, DEFAULT_PRESETS, detailsEnabled, styleColor } from "../presets";
import {
  DARK_TEXT,
  LIGHT_TEXT,
  contrastRatio,
  mix,
  ensureContrast,
  hexToHsl,
  normalizeHex,
  shiftHue,
  readableForeground,
  withAlpha,
} from "../colors";

suite("colors", () => {
  test("normalizeHex acepta formatos comunes", () => {
    assert.strictEqual(normalizeHex("#abc"), "#AABBCC");
    assert.strictEqual(normalizeHex(" 3178c6 "), "#3178C6");
    assert.strictEqual(normalizeHex("#3178C6"), "#3178C6");
    assert.strictEqual(normalizeHex("#12345"), undefined);
    assert.strictEqual(normalizeHex("rojo"), undefined);
  });

  test("readableForeground elige texto oscuro sobre fondos claros", () => {
    assert.strictEqual(readableForeground("#F7DF1E"), DARK_TEXT);
    assert.strictEqual(readableForeground("#FFFFFF"), DARK_TEXT);
    assert.strictEqual(readableForeground("#3178C6"), LIGHT_TEXT);
    assert.strictEqual(readableForeground("#191919"), LIGHT_TEXT);
  });

  test("todos los presets cumplen WCAG AA (4.5:1) en todos los estilos", () => {
    for (const style of COLOR_STYLES) {
      for (const preset of DEFAULT_PRESETS) {
        const color = styleColor(preset.hex, style);
        for (const area of ALL_AREAS) {
          const background = color.byArea?.[area] ?? color.background;
          const ratio = contrastRatio(background, readableForeground(background));
          assert.ok(ratio >= 4.5, `${preset.id} (${style}, ${area}) ${background}: ${ratio.toFixed(2)}`);
        }
      }
    }
  });

  test("shiftHue gira el tono y conserva el resto", () => {
    assert.strictEqual(shiftHue("#FF0000", 120), "#00FF00");
    assert.strictEqual(shiftHue("#FF0000", -120), "#0000FF");
    const [, s1, l1] = hexToHsl("#2D6DB5");
    const [, s2, l2] = hexToHsl(shiftHue("#2D6DB5", 40));
    assert.ok(Math.abs(s1 - s2) < 0.02 && Math.abs(l1 - l2) < 0.02);
  });

  test("ensureContrast no toca colores que ya cumplen y corrige los que no", () => {
    assert.strictEqual(ensureContrast("#1A1A1A"), "#1A1A1A");
    const fixed = ensureContrast("#3C873A");
    assert.ok(contrastRatio(fixed, readableForeground(fixed)) >= 4.5);
  });

  test("Aurora pinta cada barra con un tono distinto", () => {
    for (const preset of DEFAULT_PRESETS) {
      const c = styleColor(preset.hex, "aurora");
      const tones = new Set([c.background, c.byArea?.activityBar, c.byArea?.statusBar]);
      assert.strictEqual(tones.size, 3, preset.id);
    }
  });

  test("mix y withAlpha", () => {
    assert.strictEqual(mix("#000000", "#FFFFFF", 0.5), "#808080");
    assert.strictEqual(withAlpha("#ffffff", 0.6), "#FFFFFF99");
  });
});

suite("mergeCustomizations", () => {
  test("conserva las claves del usuario que no son de ColorVibe", () => {
    const current = {
      "editor.background": "#000000",
      "[Default Dark+]": { "statusBar.background": "#111111" },
    };
    const next = mergeCustomizations(current, ["statusBar"], { background: "#3178C6" });
    assert.strictEqual(next["editor.background"], "#000000");
    assert.deepStrictEqual(next["[Default Dark+]"], { "statusBar.background": "#111111" });
    assert.strictEqual(next["statusBar.background"], "#3178C6");
  });

  test("pintar una zona no borra otra ya pintada", () => {
    const first = mergeCustomizations({}, ["activityBar"], { background: "#E23237" });
    const second = mergeCustomizations(first, ["titleBar"], { background: "#3178C6" });
    assert.strictEqual(second["activityBar.background"], "#E23237");
    assert.strictEqual(second["titleBar.activeBackground"], "#3178C6");
  });

  test("restaurar quita solo las claves de la zona", () => {
    const painted = mergeCustomizations({ "editor.background": "#000000" }, ["titleBar", "statusBar"], { background: "#3178C6" });
    const reset = mergeCustomizations(painted, ["titleBar"], undefined);
    for (const key of managedKeys("titleBar")) {
      assert.ok(!(key in reset), `${key} debería haberse quitado`);
    }
    assert.strictEqual(reset["statusBar.background"], "#3178C6");
    assert.strictEqual(reset["editor.background"], "#000000");
  });

  test("con acento, el borde activo y el badge usan el color de marca", () => {
    const next = mergeCustomizations({}, ["activityBar"], { background: "#182636", accent: "#2D6DB5" });
    assert.strictEqual(next["activityBar.activeBorder"], "#2D6DB5");
    assert.strictEqual(next["activityBarBadge.background"], "#2D6DB5");
  });

  test("Aurora usa el color de cada zona", () => {
    const next = mergeCustomizations({}, ALL_AREAS, {
      background: "#111111",
      byArea: { activityBar: "#222222", statusBar: "#333333" },
    });
    assert.strictEqual(next["titleBar.activeBackground"], "#111111");
    assert.strictEqual(next["activityBar.background"], "#222222");
    assert.strictEqual(next["statusBar.background"], "#333333");
  });

  test("los detalles añaden bordes y se quitan al desactivarlos", () => {
    const withDetails = mergeCustomizations({}, ALL_AREAS, { background: "#182636", detail: "#5C8FCC", details: true });
    assert.strictEqual(withDetails["window.activeBorder"], "#5C8FCC");
    assert.strictEqual(withDetails["tab.activeBorderTop"], "#5C8FCC");
    assert.strictEqual(withDetails["statusBar.border"], "#5C8FCC");
    const without = mergeCustomizations(withDetails, ALL_AREAS, { background: "#182636" });
    for (const key of ["window.activeBorder", "tab.activeBorderTop", "titleBar.border", "statusBar.border", "activityBar.border"]) {
      assert.ok(!(key in without), `${key} debería haberse quitado`);
    }
  });

  test("detalles: auto los activa en todos los estilos menos Vibrant", () => {
    assert.strictEqual(detailsEnabled("vibrant", "auto"), false);
    assert.strictEqual(detailsEnabled("aurora", "auto"), true);
    assert.strictEqual(detailsEnabled("midnight", "auto"), true);
    assert.strictEqual(detailsEnabled("vibrant", "always"), true);
    assert.strictEqual(detailsEnabled("aurora", "never"), false);
    assert.strictEqual(detailsEnabled(undefined, "auto"), false);
  });

  test("no modifica el objeto original", () => {
    const current = { "statusBar.background": "#000000" };
    mergeCustomizations(current, ["statusBar"], { background: "#FFFFFF" });
    assert.deepStrictEqual(current, { "statusBar.background": "#000000" });
  });
});
