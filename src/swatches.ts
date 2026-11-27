import * as vscode from "vscode";
import { normalizeHex, readableForeground, withAlpha } from "./colors";
import { BarColor } from "./presets";

/**
 * Genera pequeñas muestras de color en SVG para mostrarlas como íconos en el
 * selector. En Aurora la muestra es un degradado con los colores de cada barra.
 * Se guardan en el almacenamiento global de la extensión.
 */
export class Swatches {
  private readonly dir: vscode.Uri;
  private readonly written = new Set<string>();

  constructor(storageUri: vscode.Uri) {
    this.dir = vscode.Uri.joinPath(storageUri, "swatches");
  }

  private stops(color: BarColor): string[] {
    const stops = [
      color.byArea?.titleBar ?? color.background,
      color.byArea?.activityBar ?? color.background,
      color.byArea?.statusBar ?? color.background,
    ].map((c) => normalizeHex(c) ?? "#000000");
    return new Set(stops).size === 1 ? [stops[0]] : stops;
  }

  private key(color: BarColor): string {
    return this.stops(color)
      .map((c) => c.slice(1))
      .join("-");
  }

  uri(color: BarColor): vscode.Uri {
    return vscode.Uri.joinPath(this.dir, `${this.key(color)}.svg`);
  }

  async ensure(colors: readonly BarColor[]): Promise<void> {
    const missing = colors.filter((c) => !this.written.has(this.key(c)));
    if (missing.length === 0) {
      return;
    }
    await vscode.workspace.fs.createDirectory(this.dir);
    await Promise.all(
      missing.map(async (color) => {
        const stops = this.stops(color);
        const border = withAlpha(readableForeground(stops[0]), 0.25);
        const fill =
          stops.length === 1
            ? stops[0]
            : "url(#g)";
        const defs =
          stops.length === 1
            ? ""
            : `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
              stops
                .map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`)
                .join("") +
              `</linearGradient></defs>`;
        const svg =
          `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">${defs}` +
          `<rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="${fill}" stroke="${border}"/>` +
          `</svg>`;
        await vscode.workspace.fs.writeFile(this.uri(color), new TextEncoder().encode(svg));
        this.written.add(this.key(color));
      })
    );
  }
}
