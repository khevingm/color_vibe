import * as assert from "assert";
import { ALL_AREAS } from "../areas";
import {
  composeTitle,
  computeCustomizations,
  configToChoice,
  globToRegExp,
  matchRule,
  matchesGlob,
  parseRules,
  parseTeamConfig,
  sameJson,
} from "../choice";
import { colorEmoji, contrastRatio, readableForeground } from "../colors";
import { COLOR_STYLES, DEFAULT_PRESETS, styleColor } from "../presets";

suite("temas claros", () => {
  test("todos los estilos cumplen AA también en temas claros", () => {
    for (const style of COLOR_STYLES) {
      for (const preset of DEFAULT_PRESETS) {
        const color = styleColor(preset.hex, style, "auto", "light");
        for (const area of ALL_AREAS) {
          const bg = color.byArea?.[area] ?? color.background;
          const ratio = contrastRatio(bg, readableForeground(bg));
          assert.ok(ratio >= 4.5, `${preset.id} (${style}, light, ${area}) ${bg}: ${ratio.toFixed(2)}`);
        }
      }
    }
  });

  test("Midnight y Soft se vuelven tintes claros con texto oscuro", () => {
    for (const style of ["midnight", "soft"] as const) {
      const { background } = styleColor("#2D6DB5", style, "auto", "light");
      assert.strictEqual(readableForeground(background), "#1A1A1A", `${style}: ${background}`);
    }
  });
});

suite("globs y reglas", () => {
  test("globToRegExp", () => {
    assert.ok(globToRegExp("release/*").test("release/2.0"));
    assert.ok(!globToRegExp("release/*").test("release/2.0/fix"));
    assert.ok(globToRegExp("**/cliente-*").test("D:/trabajo/cliente-acme"));
    assert.ok(globToRegExp("**/cliente-*").test("cliente-acme"));
    assert.ok(globToRegExp("D:/Trabajo/**").test("d:/trabajo/api/server"));
    assert.ok(globToRegExp("prod").test("PROD"));
    assert.ok(!globToRegExp("prod").test("production"));
  });

  test("matchesGlob para ramas", () => {
    const branches = ["production", "prod", "release/*", "hotfix/*"];
    assert.ok(matchesGlob(branches, "release/1.2"));
    assert.ok(matchesGlob(branches, "production"));
    assert.ok(!matchesGlob(branches, "main"));
    assert.ok(!matchesGlob(branches, "feature/prod-banner"));
  });

  test("matchRule compara ruta completa y nombre de carpeta", () => {
    const rules = parseRules([
      { folder: "cliente-acme*", color: "#FF6600", label: "ACME" },
      { folder: "D:/trabajo/**", preset: "typescript", style: "midnight" },
      { folder: "incompleta" },
    ]);
    assert.strictEqual(rules.length, 2);
    assert.strictEqual(matchRule(rules, "C:\\repos\\cliente-acme-web")?.label, "ACME");
    assert.strictEqual(matchRule(rules, "D:\\trabajo\\api")?.preset, "typescript");
    assert.strictEqual(matchRule(rules, "C:\\otros\\api"), undefined);
  });

  test("parseRules ignora valores que no son reglas", () => {
    assert.deepStrictEqual(parseRules(undefined), []);
    assert.deepStrictEqual(parseRules("hola"), []);
    assert.deepStrictEqual(parseRules([{ folder: "x", color: "rojo" }]), []);
  });
});

suite("archivo de equipo", () => {
  test("acepta preset o color, con estilo opcional", () => {
    assert.ok(parseTeamConfig({ preset: "react", style: "aurora" }));
    assert.ok(parseTeamConfig({ color: "#0E5E6F", label: "Storefront" }));
    assert.strictEqual(parseTeamConfig({ preset: "cobol" }), undefined);
    assert.strictEqual(parseTeamConfig({ color: "azul" }), undefined);
    assert.strictEqual(parseTeamConfig([]), undefined);
    assert.strictEqual(parseTeamConfig(null), undefined);
  });

  test("configToChoice usa el nombre del preset o la etiqueta", () => {
    assert.deepStrictEqual(configToChoice({ preset: "vue" }, "app"), { preset: "vue", style: undefined, label: "Vue" });
    assert.deepStrictEqual(configToChoice({ color: "#abc", style: "soft" }, "app"), {
      hex: "#AABBCC",
      style: "soft",
      label: "app",
    });
    assert.strictEqual(configToChoice({ style: "aurora" }, "app"), undefined);
  });
});

suite("computeCustomizations", () => {
  const ts = { background: "#2D6DB5" };

  test("escribe las zonas del plan y registra las claves propias", () => {
    const { next, owned } = computeCustomizations({ "editor.background": "#000000" }, {}, { colors: { statusBar: ts } });
    assert.strictEqual(next["statusBar.background"], "#2D6DB5");
    assert.strictEqual(next["editor.background"], "#000000");
    assert.ok("statusBar.background" in owned);
    assert.ok(!("editor.background" in owned));
  });

  test("el modo peligro tapa la barra de estado y restaura el color del usuario al terminar", () => {
    const user = { "statusBar.background": "#123456" };
    const on = computeCustomizations(user, {}, { colors: {}, danger: "#D32F2F" });
    assert.notStrictEqual(on.next["statusBar.background"], "#123456");
    assert.ok(on.next["window.activeBorder"]);

    const off = computeCustomizations(on.next, on.owned, { colors: {} });
    assert.strictEqual(off.next["statusBar.background"], "#123456");
    assert.ok(!("window.activeBorder" in off.next));
    assert.deepStrictEqual(off.owned, {});
  });

  test("el modo peligro se superpone al color del proyecto y lo devuelve al terminar", () => {
    const on = computeCustomizations({}, {}, { colors: { statusBar: ts, titleBar: ts }, danger: "#D32F2F" });
    assert.notStrictEqual(on.next["statusBar.background"], "#2D6DB5");
    assert.strictEqual(on.next["titleBar.activeBackground"], "#2D6DB5");
    const off = computeCustomizations(on.next, on.owned, { colors: { statusBar: ts, titleBar: ts } });
    assert.strictEqual(off.next["statusBar.background"], "#2D6DB5");
  });

  test("limpiar una zona quita también colores antiguos sin registrar", () => {
    const legacy = { "activityBar.background": "#539E43", "editor.background": "#000000" };
    const { next } = computeCustomizations(legacy, {}, { colors: {} }, ["activityBar"]);
    assert.ok(!("activityBar.background" in next));
    assert.strictEqual(next["editor.background"], "#000000");
  });

  test("al cambiar de color no quedan claves sobrantes", () => {
    const first = computeCustomizations({}, {}, { colors: { titleBar: { ...ts, details: true } } });
    const second = computeCustomizations(first.next, first.owned, { colors: { titleBar: ts } });
    assert.ok(!("window.activeBorder" in second.next));
  });

  test("sameJson ignora el orden de las claves", () => {
    assert.ok(sameJson({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 }));
    assert.ok(!sameJson({ a: 1 }, { a: 2 }));
    assert.ok(sameJson(undefined, undefined));
  });
});

suite("título de la ventana", () => {
  const base = "${activeEditorShort}${separator}${rootName}";

  test("modos", () => {
    assert.strictEqual(composeTitle(base, "off", { emoji: "🟦", label: "TypeScript" }), undefined);
    assert.strictEqual(composeTitle(base, "emoji", { emoji: "🟦", label: "TypeScript" }), `🟦 — ${base}`);
    assert.strictEqual(
      composeTitle(base, "emojiAndName", { emoji: "🟦", label: "TypeScript" }),
      `🟦 TypeScript — ${base}`
    );
  });

  test("el modo peligro siempre se anuncia", () => {
    assert.strictEqual(composeTitle(base, "off", { danger: "production" }), `⚠ production — ${base}`);
    assert.strictEqual(
      composeTitle(base, "emoji", { emoji: "🟥", danger: "production" }),
      `⚠ production · 🟥 — ${base}`
    );
  });

  test("colorEmoji", () => {
    assert.strictEqual(colorEmoji("#2D6DB5"), "🟦");
    assert.strictEqual(colorEmoji("#C3002F"), "🟥");
    assert.strictEqual(colorEmoji("#F0DB4F"), "🟨");
    assert.strictEqual(colorEmoji("#42B883"), "🟩");
    assert.strictEqual(colorEmoji("#FF5D01"), "🟧");
    assert.strictEqual(colorEmoji("#512BD4"), "🟪");
    assert.strictEqual(colorEmoji("#7A3314"), "🟫");
    assert.strictEqual(colorEmoji("#1A1A1A"), "⬛");
  });
});
