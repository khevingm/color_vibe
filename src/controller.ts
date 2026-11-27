import * as vscode from "vscode";
import { ALL_AREAS, Area } from "./areas";
import {
  AreaChoices,
  ChoiceSource,
  DEFAULT_WINDOW_TITLE,
  EffectiveChoice,
  OwnedKeys,
  Plan,
  StoredChoice,
  composeTitle,
  computeCustomizations,
  configToChoice,
  matchRule,
} from "./choice";
import { colorEmoji, normalizeHex } from "./colors";
import { DangerMonitor } from "./danger";
import { BarColor, COLOR_STYLES, ColorStyle, findPresetByBackground, styleColor } from "./presets";
import { readTeamConfig } from "./team";
import { currentBackground, readCustomizations, settings, themeKind, themeVariant, writer } from "./workspace";

const CHOICES_KEY = "colorvibe.choices";
const OWNED_KEY = "colorvibe.ownedKeys";
const TITLE_KEY = "colorvibe.windowTitle";

export interface StatusInfo {
  label?: string;
  hex?: string;
  /** De dónde viene el color; `legacy` = colores aplicados sin elección guardada. */
  source?: ChoiceSource | "legacy";
  danger?: string;
}

/**
 * Decide el color de cada barra y lo mantiene al día.
 *
 * Fuentes, de mayor a menor prioridad: elección manual, `.colorvibe.json` y
 * reglas por carpeta. Sobre eso aplica el tema activo (claro, oscuro o alto
 * contraste) y el modo peligro. Se recalcula al cambiar cualquiera de ellos.
 */
export class ColorVibeController implements vscode.Disposable {
  private teamChoice: StoredChoice | undefined;
  private queue: Promise<void> = Promise.resolve();
  private pendingClear: Area[] = [];
  private readonly emitter = new vscode.EventEmitter<void>();
  readonly onDidRefresh = this.emitter.event;

  constructor(private readonly state: vscode.Memento, readonly danger: DangerMonitor) {}

  get hasFolder(): boolean {
    return (vscode.workspace.workspaceFolders?.length ?? 0) > 0;
  }

  // --- Fuentes ------------------------------------------------------------

  private manual(): AreaChoices {
    return this.state.get<AreaChoices>(CHOICES_KEY, {});
  }

  async loadTeamFile(): Promise<void> {
    const config = await readTeamConfig();
    const folder = vscode.workspace.workspaceFolders?.[0];
    this.teamChoice = config ? configToChoice(config, folder?.name ?? "") : undefined;
  }

  private ruleChoice(): StoredChoice | undefined {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      return undefined;
    }
    const rule = matchRule(settings.rules(), folder.uri.fsPath);
    return rule ? configToChoice(rule, folder.name) : undefined;
  }

  effectiveChoices(): Partial<Record<Area, EffectiveChoice>> {
    const manual = this.manual();
    const team = this.teamChoice;
    const rule = this.ruleChoice();
    const automaticAreas = settings.areas();
    const result: Partial<Record<Area, EffectiveChoice>> = {};
    for (const area of ALL_AREAS) {
      const own = manual[area];
      if (own) {
        result[area] = { ...own, source: "manual" };
      } else if (automaticAreas.includes(area) && team) {
        result[area] = { ...team, source: "team" };
      } else if (automaticAreas.includes(area) && rule) {
        result[area] = { ...rule, source: "rule" };
      }
    }
    return result;
  }

  hasEffectiveChoice(): boolean {
    return Object.keys(this.effectiveChoices()).length > 0;
  }

  /** Color final de una elección según el estilo y el tema actuales. */
  resolve(choice: EffectiveChoice): { color: BarColor; brand: string } | undefined {
    const style = choice.style ?? settings.style();
    const variant = themeVariant();
    if (choice.preset) {
      const preset = settings.presets(style, variant).find((p) => p.id === choice.preset);
      return preset ? { color: preset.color, brand: preset.hex } : undefined;
    }
    const hex = choice.hex ? normalizeHex(choice.hex) : undefined;
    if (!hex) {
      return undefined;
    }
    // Un color personalizado elegido a mano se respeta tal cual; en el archivo
    // de equipo o en una regla, el color se trata como color de marca.
    if (choice.source === "manual" && !choice.style) {
      return { color: { background: hex, details: settings.accentDetails() === "always" }, brand: hex };
    }
    return { color: styleColor(hex, style, settings.accentDetails(), variant), brand: hex };
  }

  // --- Cambios ------------------------------------------------------------

  async setChoice(areas: readonly Area[], choice: StoredChoice): Promise<void> {
    const manual = { ...this.manual() };
    for (const area of areas) {
      manual[area] = choice;
    }
    await this.state.update(CHOICES_KEY, manual);
    await this.refresh();
  }

  /** Fija el estilo en las elecciones manuales con HEX propio de esas zonas. */
  async applyStyleToCustomChoices(areas: readonly Area[], style: ColorStyle): Promise<void> {
    const manual = { ...this.manual() };
    let changed = false;
    for (const area of areas) {
      const own = manual[area];
      if (own?.hex && !own.preset && own.style !== style) {
        manual[area] = { ...own, style };
        changed = true;
      }
    }
    if (changed) {
      await this.state.update(CHOICES_KEY, manual);
    }
  }

  async clearChoice(areas: readonly Area[]): Promise<void> {
    const manual = { ...this.manual() };
    for (const area of areas) {
      delete manual[area];
    }
    await this.state.update(CHOICES_KEY, manual);
    this.pendingClear.push(...areas);
    await this.refresh();
  }

  /** Recalcula y escribe los colores. Las llamadas se encadenan, nunca se solapan. */
  refresh(): Promise<void> {
    this.queue = this.queue
      .then(() => this.doRefresh())
      .catch((error) => {
        const detail = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(vscode.l10n.t("ColorVibe couldn't save the colors: {0}", detail));
      });
    return this.queue;
  }

  private async doRefresh(): Promise<void> {
    if (!this.hasFolder) {
      // Sin carpeta los colores son globales: no se recalculan solos para no
      // afectar a todas las ventanas.
      this.emitter.fire();
      return;
    }
    const effective = this.effectiveChoices();
    const skip = themeKind() === "highContrast" && settings.respectHighContrast();

    const colors: Plan["colors"] = {};
    if (!skip) {
      for (const [area, choice] of Object.entries(effective) as [Area, EffectiveChoice][]) {
        const resolved = this.resolve(choice);
        if (resolved) {
          colors[area] = resolved.color;
        }
      }
    }
    const danger = skip ? undefined : this.danger.reason();
    const clear = this.pendingClear.splice(0);

    const previous = this.ownedKeys();
    const { next, owned } = computeCustomizations(
      readCustomizations(),
      previous,
      { colors, danger: danger ? settings.dangerColor() : undefined },
      clear
    );
    await writer.write(next);
    await this.state.update(OWNED_KEY, owned);
    await this.updateTitle(effective, danger);
    this.emitter.fire();
  }

  private ownedKeys(): OwnedKeys {
    const stored = this.state.get<unknown>(OWNED_KEY, {});
    if (Array.isArray(stored)) {
      return Object.fromEntries(stored.map((k) => [String(k), null]));
    }
    return stored && typeof stored === "object" ? (stored as OwnedKeys) : {};
  }

  /**
   * Antepone el color del proyecto (y el aviso de peligro) al título de la
   * ventana. Si el usuario definió su propio título en el workspace, no se toca.
   */
  private async updateTitle(effective: Partial<Record<Area, EffectiveChoice>>, danger: string | undefined) {
    const config = vscode.workspace.getConfiguration("window");
    const inspected = config.inspect<string>("title");
    const current = inspected?.workspaceValue;
    const ours = this.state.get<string>(TITLE_KEY);
    if (current !== undefined && current !== ours) {
      return;
    }
    const choice = effective.titleBar ?? effective.activityBar ?? effective.statusBar;
    const resolved = choice ? this.resolve(choice) : undefined;
    const base = inspected?.globalValue ?? inspected?.defaultValue ?? DEFAULT_WINDOW_TITLE;
    const desired = composeTitle(base, settings.windowTitle(), {
      emoji: resolved ? colorEmoji(resolved.brand) : undefined,
      label: choice?.label,
      danger,
    });
    if (desired === current) {
      return;
    }
    await config.update("title", desired, vscode.ConfigurationTarget.Workspace);
    await this.state.update(TITLE_KEY, desired);
  }

  // --- Estado para la barra de estado --------------------------------------

  status(): StatusInfo {
    const danger = this.danger.reason();
    const effective = this.effectiveChoices();
    const choice = effective.titleBar ?? effective.activityBar ?? effective.statusBar;
    if (choice && this.hasFolder) {
      return { label: choice.label, hex: this.resolve(choice)?.color.background, source: choice.source, danger };
    }
    const hex = ALL_AREAS.map((a) => normalizeHex(currentBackground(a) ?? "")).find(Boolean);
    if (!hex) {
      return { danger };
    }
    const label =
      COLOR_STYLES.map((s) => findPresetByBackground(settings.presets(s), hex)?.label).find(Boolean) ?? hex;
    return { label, hex, source: "legacy", danger };
  }

  /** Elección efectiva principal (la de la barra superior, o la primera que haya). */
  primaryChoice(): EffectiveChoice | undefined {
    const effective = this.effectiveChoices();
    return effective.titleBar ?? effective.activityBar ?? effective.statusBar;
  }

  dispose(): void {
    this.emitter.dispose();
  }
}
