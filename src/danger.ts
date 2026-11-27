import * as vscode from "vscode";
import { matchesGlob } from "./choice";
import { settings } from "./workspace";

// Tipos mínimos de la API de la extensión Git integrada (vscode.git, versión 1).
interface GitRepository {
  rootUri: vscode.Uri;
  state: { HEAD?: { name?: string }; onDidChange: vscode.Event<void> };
}
interface GitAPI {
  repositories: GitRepository[];
  onDidOpenRepository: vscode.Event<GitRepository>;
  onDidCloseRepository: vscode.Event<GitRepository>;
}
interface GitExtension {
  getAPI(version: 1): GitAPI;
}

/**
 * Vigila la rama de Git y el tipo de conexión remota, y avisa cuando entran o
 * salen de las listas del modo peligro (`colorvibe.danger.*`).
 */
export class DangerMonitor implements vscode.Disposable {
  private readonly emitter = new vscode.EventEmitter<void>();
  readonly onDidChange = this.emitter.event;
  private readonly disposables: vscode.Disposable[] = [];
  private readonly watched = new Set<GitRepository>();
  private git: GitAPI | undefined;
  private lastReason: string | undefined;

  async start(): Promise<void> {
    const extension = vscode.extensions.getExtension<GitExtension>("vscode.git");
    if (extension) {
      try {
        const exports = extension.isActive ? extension.exports : await extension.activate();
        this.git = exports.getAPI(1);
        this.git.repositories.forEach((r) => this.watch(r));
        this.disposables.push(
          this.git.onDidOpenRepository((r) => {
            this.watch(r);
            this.check();
          }),
          this.git.onDidCloseRepository(() => this.check())
        );
      } catch {
        // Sin Git disponible: el modo peligro funciona solo por conexión remota.
      }
    }
    this.lastReason = this.reason();
    this.emitter.fire();
  }

  /** Motivo del modo peligro (rama o conexión), o `undefined` si no aplica. */
  reason(): string | undefined {
    if (!settings.dangerEnabled()) {
      return undefined;
    }
    const remote = vscode.env.remoteName;
    if (remote && settings.dangerRemotes().includes(remote)) {
      return remote;
    }
    const branch = this.branch();
    if (branch && matchesGlob(settings.dangerBranches(), branch)) {
      return branch;
    }
    return undefined;
  }

  branch(): string | undefined {
    const repos = this.git?.repositories ?? [];
    const folder = vscode.workspace.workspaceFolders?.[0]?.uri.toString();
    const repo = repos.find((r) => r.rootUri.toString() === folder) ?? repos[0];
    return repo?.state.HEAD?.name;
  }

  /** Vuelve a evaluar (por ejemplo, al cambiar los ajustes). */
  check(): void {
    const reason = this.reason();
    if (reason !== this.lastReason) {
      this.lastReason = reason;
      this.emitter.fire();
    }
  }

  private watch(repo: GitRepository): void {
    if (this.watched.has(repo)) {
      return;
    }
    this.watched.add(repo);
    this.disposables.push(repo.state.onDidChange(() => this.check()));
  }

  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.emitter.dispose();
  }
}
