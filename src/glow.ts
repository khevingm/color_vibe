import * as vscode from "vscode";
import { findGlowSpans, supportsGlow } from "./glowScan";
import { findVariant, isLightMode } from "./noir";
import { settings } from "./workspace";

/**
 * Brillo neón en keywords y operadores (nivel "glow").
 *
 * Un tema de VS Code no puede dibujar brillo, así que se usa una decoración de
 * texto con `text-shadow`. El halo toma el color de cada token (`currentColor`),
 * así siempre coincide con el tema. No es una API oficial: si VS Code deja de
 * admitirlo, simplemente no se ve el brillo y el tema sigue igual.
 *
 * Solo se activa con un tema ColorVibe Noir oscuro y en lenguajes de
 * programación, y solo analiza las líneas visibles.
 */

const GLOW_CSS =
  "none; text-shadow: 0 0 7px color-mix(in srgb, currentColor 55%, transparent), " +
  "0 0 2px color-mix(in srgb, currentColor 35%, transparent)";

/** Líneas que se analizan por encima de lo visible para conocer comentarios y strings abiertos. */
const CONTEXT_LINES = 200;
const DEBOUNCE_MS = 120;

export class GlowController implements vscode.Disposable {
  private readonly decoration = vscode.window.createTextEditorDecorationType({ textDecoration: GLOW_CSS });
  private readonly disposables: vscode.Disposable[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Vista previa desde el selector de tema; `undefined` = usar el ajuste. */
  private preview: boolean | undefined;

  constructor() {
    this.disposables.push(
      this.decoration,
      vscode.window.onDidChangeVisibleTextEditors(() => this.schedule()),
      vscode.window.onDidChangeTextEditorVisibleRanges(() => this.schedule()),
      vscode.workspace.onDidChangeTextDocument((e) => {
        if (vscode.window.visibleTextEditors.some((ed) => ed.document === e.document)) {
          this.schedule();
        }
      }),
      vscode.window.onDidChangeActiveColorTheme(() => this.schedule()),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration("colorvibe.neon") || e.affectsConfiguration("workbench.colorTheme")) {
          this.schedule();
        }
      })
    );
    this.schedule();
  }

  setPreview(enabled: boolean | undefined): void {
    this.preview = enabled;
    this.schedule();
  }

  private get enabled(): boolean {
    const theme = vscode.workspace.getConfiguration("workbench").get<string>("colorTheme");
    const variant = findVariant(theme);
    const wanted = this.preview ?? settings.neon() === "glow";
    return wanted && variant !== undefined && !isLightMode(variant.mode);
  }

  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.update(), DEBOUNCE_MS);
  }

  private update(): void {
    const enabled = this.enabled;
    for (const editor of vscode.window.visibleTextEditors) {
      const ranges = enabled && supportsGlow(editor.document.languageId) ? glowRanges(editor) : [];
      editor.setDecorations(this.decoration, ranges);
    }
  }

  dispose(): void {
    clearTimeout(this.timer);
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}

function glowRanges(editor: vscode.TextEditor): vscode.Range[] {
  const doc = editor.document;
  const visible = editor.visibleRanges;
  if (visible.length === 0) {
    return [];
  }
  const first = Math.min(...visible.map((r) => r.start.line));
  const last = Math.max(...visible.map((r) => r.end.line));
  const start = Math.max(0, first - CONTEXT_LINES);
  const text = doc.getText(new vscode.Range(start, 0, last, doc.lineAt(last).text.length));
  const startOffset = doc.offsetAt(new vscode.Position(start, 0));
  const firstVisibleOffset = doc.offsetAt(new vscode.Position(first, 0));
  return findGlowSpans(text, doc.languageId)
    .filter(([from]) => startOffset + from >= firstVisibleOffset)
    .map(([from, to]) => new vscode.Range(doc.positionAt(startOffset + from), doc.positionAt(startOffset + to)));
}
