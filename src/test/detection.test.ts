import * as assert from "assert";
import { detectProject } from "../detection";
import { DEFAULT_PRESETS, findPresetByBackground, resolvePresets } from "../presets";

const detect = (files: string[], dependencies: string[] = []) => detectProject({ files, dependencies });

suite("detectProject", () => {
  test("frameworks de JavaScript", () => {
    assert.strictEqual(detect(["package.json", "angular.json"]), "angular");
    assert.strictEqual(detect(["package.json"], ["@angular/core", "typescript"]), "angular");
    assert.strictEqual(detect(["package.json", "astro.config.mjs"]), "astro");
    assert.strictEqual(detect(["package.json"], ["nuxt"]), "vue");
    assert.strictEqual(detect(["package.json"], ["next", "react", "typescript"]), "react");
    assert.strictEqual(detect(["package.json"], ["express"]), "node");
    assert.strictEqual(detect(["package.json", "tsconfig.json"]), "typescript");
    assert.strictEqual(detect(["package.json"]), "javascript");
  });

  test("otros lenguajes", () => {
    assert.strictEqual(detect(["go.mod"]), "go");
    assert.strictEqual(detect(["Cargo.toml"]), "rust");
    assert.strictEqual(detect(["pyproject.toml"]), "python");
    assert.strictEqual(detect(["pom.xml"]), "java");
    assert.strictEqual(detect(["MyApp.sln"]), "dotnet");
    assert.strictEqual(detect(["pubspec.yaml"]), "dart");
  });

  test("el manifiesto del lenguaje gana a un package.json de herramientas", () => {
    assert.strictEqual(detect(["composer.json", "package.json"], ["vue"]), "php");
    assert.strictEqual(detect(["requirements.txt", "package.json"], ["tailwindcss"]), "python");
  });

  test("sin señales no detecta nada", () => {
    assert.strictEqual(detect(["README.md"]), undefined);
    assert.strictEqual(detect([]), undefined);
  });
});

suite("presets", () => {
  test("los ids son únicos", () => {
    const ids = DEFAULT_PRESETS.map((p) => p.id);
    assert.strictEqual(new Set(ids).size, ids.length);
  });

  test("resolvePresets aplica sobrescrituras válidas e ignora las inválidas", () => {
    const presets = resolvePresets({ react: "#0e5e6f", vue: "verde", unknown: "#000" });
    assert.strictEqual(presets.find((p) => p.id === "react")!.hex, "#0E5E6F");
    assert.strictEqual(presets.find((p) => p.id === "vue")!.hex, "#42B883");
    assert.strictEqual(presets.length, DEFAULT_PRESETS.length);
  });

  test("findPresetByBackground no distingue mayúsculas y respeta el estilo", () => {
    assert.strictEqual(findPresetByBackground(resolvePresets({}), "#2d6db5")?.id, "typescript");
    const midnight = resolvePresets({}, "midnight");
    const ts = midnight.find((p) => p.id === "typescript")!;
    assert.strictEqual(findPresetByBackground(midnight, ts.color.background)?.id, "typescript");
    assert.ok(ts.color.accent);
    assert.strictEqual(findPresetByBackground(midnight, "#123456"), undefined);
  });
});
