import * as assert from "assert";
import * as fs from "fs";
import * as path from "path";
import { findGlowSpans } from "../glowScan";
import {
  MIN_CONTRAST,
  NOIR_VARIANTS,
  buildNoirTheme,
  darkModeFor,
  findVariant,
  noirPalette,
  paletteContrast,
  variantFor,
} from "../noir";

const root = path.join(__dirname, "..", "..");

suite("noir", () => {
  for (const variant of NOIR_VARIANTS) {
    test(`${variant.id}: cada color cumple su contraste mínimo`, () => {
      const ratios = paletteContrast(noirPalette(variant.protagonist, variant.mode));
      for (const [role, min] of Object.entries(MIN_CONTRAST)) {
        const ratio = ratios[role as keyof typeof MIN_CONTRAST];
        assert.ok(ratio >= min, `${role}: ${ratio.toFixed(2)} < ${min}`);
      }
    });

    test(`${variant.id}: el archivo del tema está al día (npm run themes)`, () => {
      const file = path.join(root, variant.path);
      const onDisk = JSON.parse(fs.readFileSync(file, "utf8"));
      assert.deepStrictEqual(onDisk, JSON.parse(JSON.stringify(buildNoirTheme(variant))));
    });
  }

  test("package.json declara todas las variantes", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    const declared = pkg.contributes.themes.map((t: { id: string; path: string; uiTheme: string }) => [t.id, t.path, t.uiTheme]);
    assert.deepStrictEqual(declared, NOIR_VARIANTS.map((v) => [v.id, v.path, v.uiTheme]));
  });

  test("el neón nativo mantiene los colores vivos de Classic y atenúa el texto", () => {
    for (const p of ["sunset", "rose"] as const) {
      const neon = noirPalette(p, "neon");
      const classic = noirPalette(p, "classic");
      assert.strictEqual(neon.keyword, classic.keyword);
      assert.strictEqual(neon.string, classic.string);
      assert.ok(paletteContrast(neon).fg < paletteContrast(classic).fg);
    }
  });

  test("niveles de neón y variantes", () => {
    assert.strictEqual(darkModeFor("native"), "neon");
    assert.strictEqual(darkModeFor("glow"), "neon");
    assert.strictEqual(darkModeFor("off"), "classic");
    assert.strictEqual(variantFor("rose", "classic").id, "ColorVibe Noir Rose Classic");
    assert.strictEqual(findVariant("ColorVibe Noir")?.mode, "neon");
    assert.strictEqual(findVariant("Default Dark Modern"), undefined);
  });
});

suite("glow", () => {
  const words = (text: string, lang = "typescript") => findGlowSpans(text, lang).map(([a, b]) => text.slice(a, b));

  test("encuentra keywords y operadores con ligadura", () => {
    assert.deepStrictEqual(words("const f = (a) => a ?? b;"), ["const", "=>", "??"]);
    assert.deepStrictEqual(words("if (x !== y && z >= 1) return;"), ["if", "!==", "&&", ">=", "return"]);
  });

  test("ignora comentarios y strings", () => {
    assert.deepStrictEqual(words('// return if\nconst s = "if => else"; /* for */ let t = `while`;'), ["const", "let"]);
    assert.deepStrictEqual(words("# def x\ndef f():\n    return '''if'''", "python"), ["def", "return"]);
  });

  test("ignora propiedades y claves de objeto", () => {
    assert.deepStrictEqual(words("node.type = { type: 1, default: 2 }"), []);
    assert.deepStrictEqual(words("switch (x) { default: break }"), ["switch", "break"]);
    assert.deepStrictEqual(words("export default class A {}"), ["export", "default", "class"]);
  });

  test("en Python los keywords seguidos de ':' cuentan", () => {
    assert.deepStrictEqual(words("try:\n    pass\nelse:\n    x = a is not b", "python"), ["try", "pass", "else", "is", "not"]);
  });
});
