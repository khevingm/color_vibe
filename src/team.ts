import * as vscode from "vscode";
import { ColorConfig, StoredChoice, parseTeamConfig } from "./choice";

export const TEAM_FILE = ".colorvibe.json";

function teamFileUri(): vscode.Uri | undefined {
  const folder = vscode.workspace.workspaceFolders?.[0];
  return folder ? vscode.Uri.joinPath(folder.uri, TEAM_FILE) : undefined;
}

/** Lee `.colorvibe.json` de la raíz del proyecto; `undefined` si no existe o no es válido. */
export async function readTeamConfig(): Promise<ColorConfig | undefined> {
  const uri = teamFileUri();
  if (!uri) {
    return undefined;
  }
  try {
    const raw = await vscode.workspace.fs.readFile(uri);
    return parseTeamConfig(JSON.parse(new TextDecoder().decode(raw)));
  } catch {
    return undefined;
  }
}

/** Observa los cambios en `.colorvibe.json`. */
export function watchTeamFile(onChange: () => void): vscode.Disposable {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    return new vscode.Disposable(() => undefined);
  }
  const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(folder, TEAM_FILE));
  watcher.onDidCreate(onChange);
  watcher.onDidChange(onChange);
  watcher.onDidDelete(onChange);
  return watcher;
}

/**
 * Crea `.colorvibe.json` a partir de una elección y lo abre. Devuelve `false`
 * si no hay carpeta abierta.
 */
export async function writeTeamFile(choice: StoredChoice): Promise<boolean> {
  const uri = teamFileUri();
  if (!uri) {
    return false;
  }
  // El esquema JSON lo registra la extensión (contributes.jsonValidation).
  const content: Record<string, string> = {};
  if (choice.preset) {
    content.preset = choice.preset;
  } else if (choice.hex) {
    content.color = choice.hex;
  }
  if (choice.style) {
    content.style = choice.style;
  }
  content.label = choice.label;
  await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(JSON.stringify(content, null, 2) + "\n"));
  await vscode.window.showTextDocument(uri);
  return true;
}
