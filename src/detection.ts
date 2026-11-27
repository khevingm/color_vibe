/**
 * Detección del tipo de proyecto a partir de los archivos de la raíz y de las
 * dependencias de `package.json`. Lógica pura, sin dependencia de VS Code.
 */

export interface ProjectSignals {
  /** Nombres de archivo en la raíz del workspace. */
  files: readonly string[];
  /** Nombres de `dependencies` + `devDependencies` de `package.json`. */
  dependencies: readonly string[];
}

/** Devuelve el `id` del preset que mejor describe el proyecto, o `undefined`. */
export function detectProject(signals: ProjectSignals): string | undefined {
  const files = new Set(signals.files.map((f) => f.toLowerCase()));
  const deps = new Set(signals.dependencies);
  const hasFile = (...names: string[]) => names.some((n) => files.has(n));
  const hasFilePrefix = (prefix: string) => [...files].some((f) => f.startsWith(prefix));
  const hasFileSuffix = (...suffixes: string[]) =>
    [...files].some((f) => suffixes.some((s) => f.endsWith(s)));
  const hasDep = (...names: string[]) => names.some((n) => deps.has(n));

  // Lenguajes con su propio manifiesto. Van primero porque muchos de estos
  // proyectos también tienen un package.json solo para herramientas de front.
  if (hasFile("pubspec.yaml")) {
    return "dart";
  }
  if (hasFile("go.mod")) {
    return "go";
  }
  if (hasFile("cargo.toml")) {
    return "rust";
  }
  if (hasFile("composer.json")) {
    return "php";
  }
  if (hasFile("pom.xml", "build.gradle", "build.gradle.kts")) {
    return "java";
  }
  if (hasFileSuffix(".csproj", ".fsproj", ".sln")) {
    return "dotnet";
  }
  if (hasFile("pyproject.toml", "requirements.txt", "setup.py", "pipfile")) {
    return "python";
  }

  // Ecosistema JavaScript, de lo más específico a lo más general.
  if (hasDep("@angular/core") || hasFile("angular.json")) {
    return "angular";
  }
  if (hasDep("astro") || hasFilePrefix("astro.config.")) {
    return "astro";
  }
  if (hasDep("vue", "nuxt")) {
    return "vue";
  }
  if (hasDep("react", "next", "react-native")) {
    return "react";
  }
  if (hasDep("express", "fastify", "koa", "@nestjs/core", "@hapi/hapi", "hono")) {
    return "node";
  }
  if (hasDep("typescript") || hasFile("tsconfig.json")) {
    return "typescript";
  }
  if (hasFile("package.json")) {
    return "javascript";
  }
  return undefined;
}
