/**
 * Tema ColorVibe Noir (núcleo puro, sin VS Code): paleta, variantes y
 * generación de los archivos de tema que se publican en `themes/`.
 *
 * Fondo negro neutro, sintaxis con tonos de atardecer (protagonista) y tonos
 * fríos de contrapunto. El "neón nativo" usa colores de núcleo claro, texto
 * neutro algo más tenue y acentos de color en la interfaz; todo lo que un
 * tema puede hacer sin trucos.
 */
import { contrastRatio, mix, withAlpha } from "./colors";

export type Protagonist = "sunset" | "rose";
/**
 * `neon`: oscuro con neón nativo (predeterminado). `classic`: oscuro sin neón.
 * `light`: claro neutro (fondo perla). `paper`: claro cálido tipo papel (fondo porcelana).
 */
export type NoirMode = "neon" | "classic" | "light" | "paper";

export function isLightMode(mode: NoirMode): boolean {
  return mode === "light" || mode === "paper";
}
/** Nivel de neón que elige el usuario. `glow` añade brillo con decoraciones de ColorVibe. */
export type NeonLevel = "off" | "native" | "glow";

export const NEON_LEVELS: readonly NeonLevel[] = ["native", "off", "glow"];

export interface NoirVariant {
  /** ID y nombre del tema en VS Code (`workbench.colorTheme`). */
  id: string;
  protagonist: Protagonist;
  mode: NoirMode;
  uiTheme: "vs-dark" | "vs";
  /** Ruta del archivo, relativa a la raíz de la extensión. */
  path: string;
}

function variant(id: string, protagonist: Protagonist, mode: NoirMode, file: string): NoirVariant {
  return { id, protagonist, mode, uiTheme: isLightMode(mode) ? "vs" : "vs-dark", path: `./themes/${file}` };
}

export const NOIR_VARIANTS: readonly NoirVariant[] = [
  variant("ColorVibe Noir", "sunset", "neon", "noir-color-theme.json"),
  variant("ColorVibe Noir Rose", "rose", "neon", "noir-rose-color-theme.json"),
  variant("ColorVibe Noir Classic", "sunset", "classic", "noir-classic-color-theme.json"),
  variant("ColorVibe Noir Rose Classic", "rose", "classic", "noir-rose-classic-color-theme.json"),
  variant("ColorVibe Noir Light", "sunset", "light", "noir-light-color-theme.json"),
  variant("ColorVibe Noir Light Rose", "rose", "light", "noir-light-rose-color-theme.json"),
  variant("ColorVibe Noir Paper", "sunset", "paper", "noir-paper-color-theme.json"),
  variant("ColorVibe Noir Paper Rose", "rose", "paper", "noir-paper-rose-color-theme.json"),
];

export function findVariant(themeId: string | undefined): NoirVariant | undefined {
  return NOIR_VARIANTS.find((v) => v.id === themeId);
}

export function variantFor(protagonist: Protagonist, mode: NoirMode): NoirVariant {
  return NOIR_VARIANTS.find((v) => v.protagonist === protagonist && v.mode === mode)!;
}

/** Variante oscura que corresponde a un nivel de neón (claro no cambia). */
export function darkModeFor(level: NeonLevel): NoirMode {
  return level === "off" ? "classic" : "neon";
}

// ---------------------------------------------------------------------------
// Paleta

export interface NoirPalette {
  bg: string;
  /** Barra lateral, pestañas y paneles. En Noir es el mismo fondo del editor (diseño unificado). */
  chrome: string;
  /** Ventanas emergentes (autocompletado, hover, menús): apenas elevadas para no perderse. */
  widget: string;
  border: string;
  fg: string;
  /** Color protagonista de la interfaz: cursor, pestaña activa, selección. */
  accent: string;
  keyword: string;
  operator: string;
  number: string;
  func: string;
  string: string;
  type: string;
  property: string;
  punctuation: string;
  comment: string;
}

const DARK_BASE = { bg: "#121214", chrome: "#121214", widget: "#17171A", border: "#1C1C20", comment: "#82828C" };

export function noirPalette(protagonist: Protagonist, mode: NoirMode): NoirPalette {
  const rose = protagonist === "rose";
  if (isLightMode(mode)) {
    // Fondos con algo de tono (no blanco puro): cansan menos la vista y dejan el
    // blanco para las ventanas emergentes. Las tintas están ajustadas a ≥ 6.5:1.
    const bg = mode === "paper" ? "#F3F1EE" : "#F0F0F2";
    const sunsetInk = "#913A09";
    const roseInk = "#A61350";
    return {
      bg,
      chrome: bg,
      widget: "#FFFFFF",
      border: mix(bg, "#000000", 0.07),
      fg: "#26262B",
      accent: rose ? roseInk : sunsetInk,
      keyword: rose ? roseInk : sunsetInk,
      operator: rose ? sunsetInk : "#A0204D",
      number: "#754D00",
      func: "#1A549A",
      string: "#316011",
      type: "#08605A",
      property: "#643BB4",
      punctuation: "#5E5E66",
      comment: "#686872",
    };
  }
  if (mode === "classic") {
    return {
      ...DARK_BASE,
      fg: "#E6E6E9",
      accent: rose ? "#FF6B9D" : "#FF9660",
      keyword: rose ? "#FF6B9D" : "#FF9660",
      operator: rose ? "#FF9660" : "#F2789B",
      number: "#FFC56B",
      func: "#6FC3FF",
      string: "#B5E08C",
      type: "#7EE0D2",
      property: "#C9A7FF",
      punctuation: "#9A9AA3",
    };
  }
  // Neón nativo: núcleo claro en los colores y texto neutro más tenue, para
  // que los colores sean lo más luminoso de la pantalla.
  return {
    ...DARK_BASE,
    fg: "#C9C9CF",
    accent: rose ? "#FF6B9D" : "#FF9660",
    keyword: rose ? "#FF94BA" : "#FFB088",
    operator: rose ? "#FFB088" : "#FF94BA",
    number: "#FFD58A",
    func: "#8FD3FF",
    string: "#C6EC9E",
    type: "#95EBDF",
    property: "#D7BDFF",
    punctuation: "#8A8A93",
  };
}

/** Contraste mínimo de cada papel sobre el fondo; lo comprueban los tests. */
export const MIN_CONTRAST: Record<keyof Omit<NoirPalette, "bg" | "chrome" | "widget" | "border" | "accent">, number> = {
  fg: 11,
  keyword: 6,
  operator: 6,
  number: 6,
  func: 6,
  string: 6,
  type: 6,
  property: 6,
  punctuation: 4.5,
  comment: 4.5,
};

export function paletteContrast(p: NoirPalette): Record<keyof typeof MIN_CONTRAST, number> {
  const result = {} as Record<keyof typeof MIN_CONTRAST, number>;
  for (const key of Object.keys(MIN_CONTRAST) as (keyof typeof MIN_CONTRAST)[]) {
    result[key] = contrastRatio(p[key], p.bg);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Archivo de tema

interface TokenRule {
  name: string;
  scope: string[];
  settings: { foreground?: string; fontStyle?: string };
}

function tokenRules(p: NoirPalette): TokenRule[] {
  const rule = (name: string, scope: string[], foreground?: string, fontStyle?: string): TokenRule => ({
    name,
    scope,
    settings: { ...(foreground ? { foreground } : {}), ...(fontStyle !== undefined ? { fontStyle } : {}) },
  });
  return [
    rule("Comments", ["comment", "punctuation.definition.comment", "string.comment"], p.comment, "italic"),
    rule("Keywords", [
      "keyword",
      "keyword.control",
      "keyword.other",
      "keyword.operator.new",
      "keyword.operator.expression",
      "keyword.operator.word",
      "storage.type",
      "storage.modifier",
      "entity.name.tag",
      "variable.language.this",
      "variable.language.self",
      "variable.language.super",
    ], p.keyword, "italic"),
    rule("Operators and ligatures", [
      "keyword.operator",
      "storage.type.function.arrow",
      "punctuation.accessor.optional",
      "punctuation.separator.key-value",
      "punctuation.definition.template-expression",
      "punctuation.section.embedded",
    ], p.operator, ""),
    rule("Numbers and constants", [
      "constant.numeric",
      "constant.language",
      "constant.character",
      "constant.other",
      "support.constant",
      "variable.other.constant",
      "variable.other.enummember",
    ], p.number),
    rule("Functions", [
      "entity.name.function",
      "support.function",
      "meta.function-call entity.name.function",
      "variable.function",
    ], p.func),
    rule("Strings", ["string", "string.template", "punctuation.definition.string", "markup.inline.raw"], p.string),
    rule("Escapes and regex", ["constant.character.escape", "string.regexp"], p.type),
    rule("Types", [
      "entity.name.type",
      "entity.name.class",
      "entity.name.namespace",
      "entity.other.inherited-class",
      "support.type",
      "support.class",
      "storage.type.primitive",
      "storage.type.built-in",
    ], p.type, ""),
    rule("Properties and attributes", [
      "variable.other.property",
      "variable.other.object.property",
      "support.type.property-name",
      "meta.object-literal.key",
      "entity.other.attribute-name",
      "support.variable.property",
    ], p.property),
    rule("Variables and parameters", ["variable", "variable.parameter", "meta.definition.variable"], p.fg),
    rule("Punctuation", ["punctuation", "meta.brace", "punctuation.separator", "punctuation.terminator"], p.punctuation),
    rule("Headings", ["markup.heading", "entity.name.section"], p.keyword, "bold"),
    rule("Bold", ["markup.bold"], undefined, "bold"),
    rule("Italic", ["markup.italic"], undefined, "italic"),
    rule("Links", ["markup.underline.link", "string.other.link"], p.func),
    rule("Quotes", ["markup.quote"], p.comment, "italic"),
    rule("Diff inserted", ["markup.inserted"], p.string),
    rule("Diff deleted", ["markup.deleted"], p.operator),
    rule("Invalid", ["invalid", "invalid.illegal"], "#FF5C5C"),
  ];
}

export function buildNoirTheme(v: NoirVariant): Record<string, unknown> {
  const p = noirPalette(v.protagonist, v.mode);
  const dark = !isLightMode(v.mode);
  const neon = v.mode === "neon";
  const a = (hex: string, alpha: number) => withAlpha(hex, alpha);
  const muted = dark ? "#7A7A84" : "#6A6A72";
  const hover = dark ? "#18181B" : "#EBEBEC";
  const active = dark ? "#1A1A1E" : "#EEEEF0";
  const red = dark ? "#FF5C5C" : "#C62828";
  const yellow = dark ? "#FFC56B" : "#8A5A00";
  const green = dark ? "#8FD97A" : "#2E7D32";
  const blue = dark ? "#6FC3FF" : "#1A549A";

  const colors: Record<string, string> = {
    // Base
    foreground: dark ? "#C4C4CA" : "#3A3A40",
    descriptionForeground: muted,
    errorForeground: red,
    focusBorder: a(p.accent, 0.7),
    "selection.background": a(p.accent, 0.35),
    "widget.shadow": neon ? a(p.accent, 0.38) : dark ? "#00000080" : a(p.accent, 0.2),
    "widget.border": p.border,
    "icon.foreground": dark ? "#A8A8B2" : "#5A5A62",
    "textLink.foreground": blue,
    "textLink.activeForeground": p.accent,
    "textPreformat.foreground": p.string,
    "textBlockQuote.background": p.widget,
    "textBlockQuote.border": p.accent,

    // Editor
    "editor.background": p.bg,
    "editor.foreground": p.fg,
    "editorCursor.foreground": p.accent,
    "editor.lineHighlightBackground": dark ? (neon ? "#16161A" : "#18181B") : a(p.accent, 0.06),
    // Sin rectángulo: fondo muy sutil y el número de línea en el color protagonista.
    "editor.lineHighlightBorder": "#00000000",
    "editor.selectionBackground": a(p.accent, dark ? (neon ? 0.22 : 0.28) : 0.2),
    "editor.inactiveSelectionBackground": a(p.accent, dark ? 0.12 : 0.1),
    "editor.selectionHighlightBackground": a(p.accent, 0.12),
    "editor.selectionHighlightBorder": neon ? a(p.accent, 0.55) : "#00000000",
    "editor.wordHighlightBackground": a(dark ? "#FFFFFF" : "#000000", 0.07),
    "editor.wordHighlightStrongBackground": a(p.accent, 0.16),
    "editor.findMatchBackground": a(p.number, dark ? 0.35 : 0.3),
    "editor.findMatchBorder": p.number,
    "editor.findMatchHighlightBackground": a(p.number, 0.16),
    "editor.rangeHighlightBackground": a(p.accent, 0.08),
    "editorLineNumber.foreground": dark ? "#4A4A52" : "#A6A6AC",
    "editorLineNumber.activeForeground": p.accent,
    "editorIndentGuide.background1": dark ? "#1F1F23" : "#E6E6E8",
    "editorIndentGuide.activeBackground1": dark ? "#3A3A42" : "#C8C8CC",
    "editorWhitespace.foreground": dark ? "#2A2A30" : "#D6D6DA",
    "editorRuler.foreground": dark ? "#1F1F23" : "#E6E6E8",
    "editorBracketMatch.background": a(p.accent, 0.14),
    "editorBracketMatch.border": a(p.accent, neon ? 0.8 : 0.5),
    "editorBracketHighlight.foreground1": p.number,
    "editorBracketHighlight.foreground2": p.property,
    "editorBracketHighlight.foreground3": p.func,
    "editorBracketHighlight.unexpectedBracket.foreground": red,
    "editorLink.activeForeground": blue,
    "editorError.foreground": red,
    "editorWarning.foreground": yellow,
    "editorInfo.foreground": blue,
    "editorHint.foreground": p.type,
    "editorGutter.addedBackground": green,
    "editorGutter.modifiedBackground": blue,
    "editorGutter.deletedBackground": red,
    "editorOverviewRuler.border": "#00000000",
    "editorOverviewRuler.findMatchForeground": a(p.number, 0.7),
    "editorOverviewRuler.selectionHighlightForeground": a(p.accent, 0.7),
    "editorOverviewRuler.errorForeground": red,
    "editorOverviewRuler.warningForeground": yellow,
    "editorInlayHint.background": a(dark ? "#FFFFFF" : "#000000", 0.05),
    "editorInlayHint.foreground": muted,
    "editorCodeLens.foreground": muted,
    "editorGhostText.foreground": dark ? "#5A5A64" : "#A0A0A8",

    // Ventanas emergentes
    "editorWidget.background": p.widget,
    "editorWidget.border": neon ? a(p.accent, 0.45) : p.border,
    "editorSuggestWidget.background": p.widget,
    "editorSuggestWidget.border": neon ? a(p.accent, 0.6) : dark ? p.border : a(p.accent, 0.35),
    "editorSuggestWidget.foreground": p.fg,
    "editorSuggestWidget.highlightForeground": p.accent,
    "editorSuggestWidget.focusHighlightForeground": p.accent,
    "editorSuggestWidget.selectedBackground": a(p.accent, dark ? 0.22 : 0.16),
    "editorHoverWidget.background": p.widget,
    "editorHoverWidget.border": neon ? a(p.accent, 0.45) : p.border,
    "peekView.border": p.accent,
    "peekViewEditor.background": p.widget,
    "peekViewResult.background": p.widget,
    "peekViewTitle.background": p.widget,
    "peekViewEditor.matchHighlightBackground": a(p.number, 0.25),
    "peekViewResult.matchHighlightBackground": a(p.number, 0.25),
    "quickInput.background": p.widget,
    "quickInputList.focusBackground": a(p.accent, dark ? 0.22 : 0.16),
    "pickerGroup.foreground": p.accent,
    "pickerGroup.border": p.border,

    // Marco: ColorVibe pinta encima las barras de título, lateral y de estado.
    "titleBar.activeBackground": p.chrome,
    "titleBar.activeForeground": dark ? "#C4C4CA" : "#3A3A40",
    "titleBar.inactiveBackground": p.chrome,
    "titleBar.inactiveForeground": muted,
    "titleBar.border": p.border,
    "activityBar.background": p.chrome,
    "activityBar.foreground": dark ? "#E6E6E9" : "#26262B",
    "activityBar.inactiveForeground": muted,
    "activityBar.border": p.border,
    "activityBar.activeBorder": p.accent,
    "activityBarBadge.background": p.accent,
    "activityBarBadge.foreground": dark ? "#121214" : "#FFFFFF",
    "statusBar.background": p.chrome,
    "statusBar.foreground": dark ? "#A8A8B2" : "#5A5A62",
    "statusBar.border": p.border,
    "statusBar.noFolderBackground": p.chrome,
    "statusBar.debuggingBackground": p.accent,
    "statusBar.debuggingForeground": dark ? "#121214" : "#FFFFFF",
    "statusBarItem.remoteBackground": p.accent,
    "statusBarItem.remoteForeground": dark ? "#121214" : "#FFFFFF",
    "statusBarItem.hoverBackground": hover,

    // Barra lateral y listas
    "sideBar.background": p.chrome,
    "sideBar.foreground": dark ? "#C4C4CA" : "#3A3A40",
    "sideBar.border": p.border,
    "sideBarTitle.foreground": dark ? "#A8A8B2" : "#5A5A62",
    "sideBarSectionHeader.background": p.chrome,
    "sideBarSectionHeader.border": p.border,
    "list.hoverBackground": hover,
    "list.activeSelectionBackground": active,
    "list.activeSelectionIconForeground": p.accent,
    "list.activeSelectionForeground": dark ? "#FFFFFF" : "#000000",
    "list.inactiveSelectionBackground": hover,
    "list.focusOutline": a(p.accent, 0.6),
    "list.highlightForeground": p.accent,
    "list.errorForeground": red,
    "list.warningForeground": yellow,
    "tree.indentGuidesStroke": dark ? "#2A2A30" : "#D6D6DA",

    // Pestañas
    "editorGroupHeader.tabsBackground": p.chrome,
    "editorGroupHeader.tabsBorder": p.border,
    "editorGroup.border": p.border,
    "tab.activeBackground": p.bg,
    "tab.activeForeground": dark ? "#E6E6E9" : "#1A1A1E",
    "tab.activeBorderTop": p.accent,
    "tab.inactiveBackground": p.chrome,
    "tab.inactiveForeground": muted,
    "tab.border": p.border,
    "tab.hoverBackground": hover,
    "tab.unfocusedActiveBorderTop": a(p.accent, 0.4),
    "breadcrumb.foreground": muted,
    "breadcrumb.focusForeground": dark ? "#E6E6E9" : "#1A1A1E",

    // Paneles y terminal
    "panel.background": p.chrome,
    "panel.border": p.border,
    "panelTitle.activeBorder": p.accent,
    "panelTitle.activeForeground": dark ? "#E6E6E9" : "#1A1A1E",
    "panelTitle.inactiveForeground": muted,
    "terminal.background": p.bg,
    "terminal.foreground": p.fg,
    "terminalCursor.foreground": p.accent,
    "terminal.selectionBackground": a(p.accent, 0.3),
    "terminal.ansiBlack": dark ? "#2A2A30" : "#26262B",
    "terminal.ansiRed": red,
    "terminal.ansiGreen": p.string,
    "terminal.ansiYellow": p.number,
    "terminal.ansiBlue": p.func,
    "terminal.ansiMagenta": p.property,
    "terminal.ansiCyan": p.type,
    "terminal.ansiWhite": dark ? "#C4C4CA" : "#6A6A72",
    "terminal.ansiBrightBlack": dark ? "#5A5A64" : "#5A5A62",
    "terminal.ansiBrightRed": dark ? "#FF8A8A" : "#B71C1C",
    "terminal.ansiBrightGreen": p.string,
    "terminal.ansiBrightYellow": p.number,
    "terminal.ansiBrightBlue": p.func,
    "terminal.ansiBrightMagenta": p.keyword,
    "terminal.ansiBrightCyan": p.type,
    "terminal.ansiBrightWhite": dark ? "#FFFFFF" : "#1A1A1E",

    // Controles
    "input.background": dark ? "#18181B" : "#FFFFFF",
    "input.border": dark ? "#26262B" : "#DADADE",
    "input.foreground": p.fg,
    "input.placeholderForeground": muted,
    "inputOption.activeBorder": p.accent,
    "inputOption.activeBackground": a(p.accent, 0.2),
    "dropdown.background": p.widget,
    "dropdown.border": dark ? "#26262B" : "#DADADE",
    "button.background": p.accent,
    "button.foreground": dark ? "#121214" : "#FFFFFF",
    "button.hoverBackground": p.keyword,
    "button.secondaryBackground": dark ? "#26262B" : "#E6E6E9",
    "button.secondaryForeground": dark ? "#E6E6E9" : "#26262B",
    "badge.background": a(p.accent, 0.25),
    "badge.foreground": dark ? "#FFFFFF" : "#1A1A1E",
    "progressBar.background": p.accent,
    "checkbox.background": dark ? "#18181B" : "#FFFFFF",
    "checkbox.border": dark ? "#3A3A42" : "#C8C8CC",
    "scrollbar.shadow": "#00000000",
    "scrollbarSlider.background": a(dark ? "#FFFFFF" : "#000000", 0.08),
    "scrollbarSlider.hoverBackground": a(dark ? "#FFFFFF" : "#000000", 0.14),
    "scrollbarSlider.activeBackground": a(p.accent, 0.4),
    "notifications.background": p.widget,
    "notifications.border": p.border,
    "notificationCenterHeader.background": p.widget,
    "menu.background": p.widget,
    "menu.selectionBackground": a(p.accent, dark ? 0.22 : 0.16),
    "menu.border": p.border,

    // Git y diff
    "gitDecoration.modifiedResourceForeground": blue,
    "gitDecoration.untrackedResourceForeground": green,
    "gitDecoration.addedResourceForeground": green,
    "gitDecoration.deletedResourceForeground": red,
    "gitDecoration.conflictingResourceForeground": yellow,
    "gitDecoration.ignoredResourceForeground": dark ? "#55555E" : "#A6A6AC",
    "diffEditor.insertedTextBackground": a(green, 0.15),
    "diffEditor.removedTextBackground": a(red, 0.15),
  };

  return {
    $schema: "vscode://schemas/color-theme",
    name: v.id,
    type: dark ? "dark" : "light",
    semanticHighlighting: true,
    colors,
    tokenColors: tokenRules(p),
    semanticTokenColors: {
      function: p.func,
      method: p.func,
      class: p.type,
      interface: p.type,
      type: p.type,
      enum: p.type,
      namespace: p.type,
      typeParameter: p.type,
      enumMember: p.number,
      property: p.property,
      parameter: p.fg,
      variable: p.fg,
      "variable.readonly": p.fg,
      "variable.defaultLibrary": p.type,
      keyword: { foreground: p.keyword, italic: true },
    },
  };
}
