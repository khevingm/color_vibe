/**
 * Análisis simple (sin VS Code) para el brillo neón: encuentra keywords y
 * operadores con ligadura fuera de comentarios y strings.
 */

const HASH_COMMENT = new Set(["python", "ruby", "shellscript", "perl", "r", "powershell", "coffeescript", "elixir"]);
const SUPPORTED = new Set([
  "javascript", "typescript", "javascriptreact", "typescriptreact", "vue", "svelte", "astro",
  "python", "go", "rust", "java", "kotlin", "scala", "csharp", "fsharp", "php", "dart", "c", "cpp",
  "objective-c", "swift", "ruby", "shellscript", "perl", "r", "powershell", "lua", "elixir", "groovy",
]);

const KEYWORDS = new Set([
  // Comunes
  "import", "export", "from", "as", "const", "let", "var", "function", "return", "if", "else", "for",
  "while", "do", "switch", "case", "break", "continue", "class", "extends", "implements", "interface",
  "type", "enum", "async", "await", "new", "try", "catch", "finally", "throw", "throws", "yield",
  "static", "public", "private", "protected", "readonly", "abstract", "override", "declare", "namespace",
  "module", "package", "default", "typeof", "instanceof", "keyof", "in", "of", "delete", "void", "with",
  // Python
  "def", "elif", "lambda", "pass", "raise", "except", "global", "nonlocal", "not", "and", "or", "is", "assert",
  // Go / Rust / Swift / Kotlin / Dart
  "func", "go", "defer", "chan", "select", "range", "struct", "fn", "pub", "mut", "impl", "trait", "use",
  "mod", "match", "loop", "where", "crate", "unsafe", "dyn", "move", "ref", "guard", "fun", "val", "when",
  "object", "companion", "sealed", "data", "open", "internal", "final", "late", "required", "mixin",
  // C# / Java / PHP / C
  "using", "virtual", "sealed", "partial", "foreach", "goto", "sizeof", "typedef", "extern", "inline",
  "echo", "elseif", "endif", "endforeach", "require_once", "include", "use",
]);

const OPERATORS = ["===", "!==", "<=>", "=>", "==", "!=", ">=", "<=", "&&", "||", "??", "->", "|>", "::"];

export function supportsGlow(languageId: string): boolean {
  return SUPPORTED.has(languageId);
}

/**
 * Busca keywords y operadores fuera de comentarios y strings. Es un análisis
 * simple, no un parser: prioriza no iluminar texto que no corresponde.
 * Devuelve pares [inicio, fin] relativos a `text`.
 */
export function findGlowSpans(text: string, languageId: string): [number, number][] {
  const spans: [number, number][] = [];
  const hash = HASH_COMMENT.has(languageId);
  const slash = !hash || languageId === "php";
  const python = languageId === "python";
  let i = 0;
  const n = text.length;
  const isWord = (c: string) => /[A-Za-z0-9_$]/.test(c);

  while (i < n) {
    const c = text[i];
    const next = text[i + 1];
    // Comentarios
    if ((slash && c === "/" && next === "/") || (hash && c === "#")) {
      while (i < n && text[i] !== "\n") {
        i++;
      }
      continue;
    }
    if (slash && c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end < 0 ? n : end + 2;
      continue;
    }
    // Strings (incluye triples de Python y template strings)
    if (c === '"' || c === "'" || c === "`") {
      const triple = python && text.startsWith(c.repeat(3), i);
      const quote = triple ? c.repeat(3) : c;
      i += quote.length;
      while (i < n && !text.startsWith(quote, i)) {
        if (text[i] === "\\") {
          i++;
        } else if (!triple && c !== "`" && text[i] === "\n") {
          break;
        }
        i++;
      }
      i += quote.length;
      continue;
    }
    // Palabras
    if (/[A-Za-z_$]/.test(c) && (i === 0 || !isWord(text[i - 1]))) {
      let j = i + 1;
      while (j < n && isWord(text[j])) {
        j++;
      }
      const word = text.slice(i, j);
      if (KEYWORDS.has(word) && !isMemberOrKey(text, i, j, python)) {
        spans.push([i, j]);
      }
      i = j;
      continue;
    }
    // Operadores con ligadura
    const op = OPERATORS.find((o) => text.startsWith(o, i));
    if (op) {
      spans.push([i, i + op.length]);
      i += op.length;
      continue;
    }
    i++;
  }
  return spans;
}

/** `obj.type` o `{ type: 1 }`: la palabra es una propiedad, no un keyword. */
function isMemberOrKey(text: string, start: number, end: number, python: boolean): boolean {
  let before = start - 1;
  while (before >= 0 && (text[before] === " " || text[before] === "\t")) {
    before--;
  }
  if (text[before] === "." && text[before - 1] !== ".") {
    return true;
  }
  if (python) {
    return false;
  }
  let after = end;
  while (after < text.length && (text[after] === " " || text[after] === "\t")) {
    after++;
  }
  // Seguido de `:` es una clave de objeto. `default:` de un switch también
  // se omite: sin un parser no se distingue de una clave y es mejor no iluminar de más.
  return text[after] === ":" && text[after + 1] !== ":";
}
