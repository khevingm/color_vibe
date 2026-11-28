import * as vscode from "vscode";
import { ALL_AREAS, Area } from "./areas";
import { StoredChoice, WindowTitleMode } from "./choice";
import { ColorVibeController } from "./controller";
import { DangerMonitor } from "./danger";
import { PickResult, pickColor, styleLabel } from "./picker";
import { BarColor, StyledPreset } from "./presets";
import { ColorVibeStatusBar } from "./statusBar";
import { Swatches } from "./swatches";
import { GlowController } from "./glow";
import { chooseTheme, syncNeonTheme } from "./themeChooser";
import { findVariant } from "./noir";
import { TEAM_FILE, watchTeamFile, writeTeamFile } from "./team";
import {
  detectWorkspaceProject,
  hasColorVibeColors,
  readCustomizations,
  settings,
  themeKind,
  writeColors,
} from "./workspace";

const DISMISSED_KEY = "colorvibe.autoDetectDismissed";
const WELCOME_KEY = "colorvibe.welcomedVersion";
const THEME_SUGGESTED_KEY = "colorvibe.noirSuggested";
const WALKTHROUGH_ID = "colorvibe.gettingStarted";

interface PaintCommand {
  id: string;
  /** ID de la v1, se mantiene para no romper atajos de teclado existentes. */
  legacyId?: string;
  /** Zonas a pintar; si se omite, se usan las de `colorvibe.areas`. */
  areas?: readonly Area[];
  /** Texto traducido para "Choose a color for {target}". */
  target: () => string;
  /** Abre el selector directamente en la vista de estilos. */
  startWithStyles?: boolean;
}

const PAINT_COMMANDS: readonly PaintCommand[] = [
  { id: "colorvibe.pick", target: () => vscode.l10n.t("this project") },
  { id: "colorvibe.chooseStyle", target: () => vscode.l10n.t("this project"), startWithStyles: true },
  {
    id: "colorvibe.paintAll",
    legacyId: "mi-extension.cambiarColorTodasLasBarras",
    areas: ALL_AREAS,
    target: () => vscode.l10n.t("all bars"),
  },
  {
    id: "colorvibe.paintActivityBar",
    legacyId: "mi-extension.cambiarColorBarraLateral",
    areas: ["activityBar"],
    target: () => vscode.l10n.t("the activity bar"),
  },
  {
    id: "colorvibe.paintTitleBar",
    legacyId: "mi-extension.cambiarColorBarraSuperior",
    areas: ["titleBar"],
    target: () => vscode.l10n.t("the title bar"),
  },
  {
    id: "colorvibe.paintStatusBar",
    legacyId: "mi-extension.cambiarColorBarraInferior",
    areas: ["statusBar"],
    target: () => vscode.l10n.t("the status bar"),
  },
];

let context: vscode.ExtensionContext;
let swatches: Swatches;
let controller: ColorVibeController;
let statusBar: ColorVibeStatusBar;
let glow: GlowController;

export async function activate(ctx: vscode.ExtensionContext) {
  context = ctx;
  swatches = new Swatches(ctx.globalStorageUri);
  const danger = new DangerMonitor();
  controller = new ColorVibeController(ctx.workspaceState, danger);
  statusBar = new ColorVibeStatusBar(() => controller.status(), "colorvibe.pick");
  glow = new GlowController();
  ctx.subscriptions.push(danger, controller, statusBar, glow);

  for (const command of PAINT_COMMANDS) {
    const run = () => paint(command);
    ctx.subscriptions.push(vscode.commands.registerCommand(command.id, run));
    if (command.legacyId) {
      ctx.subscriptions.push(vscode.commands.registerCommand(command.legacyId, run));
    }
  }

  ctx.subscriptions.push(
    vscode.commands.registerCommand("colorvibe.applyDetected", applyDetected),
    vscode.commands.registerCommand("colorvibe.reset", resetAll),
    vscode.commands.registerCommand("colorvibe.chooseTheme", () => chooseTheme(context.globalState, glow)),
    vscode.commands.registerCommand("colorvibe.configureWindowTitle", configureWindowTitle),
    vscode.commands.registerCommand("colorvibe.shareWithTeam", shareWithTeam),
    vscode.commands.registerCommand("colorvibe.openGettingStarted", openGettingStarted),

    controller.onDidRefresh(() => statusBar.refresh()),
    danger.onDidChange(() => void controller.refresh()),
    vscode.window.onDidChangeActiveColorTheme(debounce(() => void controller.refresh(), 300)),
    watchTeamFile(async () => {
      await controller.loadTeamFile();
      await controller.refresh();
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("colorvibe.neon")) {
        void syncNeonTheme();
      }
      if (e.affectsConfiguration("colorvibe.danger")) {
        danger.check();
      }
      if (e.affectsConfiguration("colorvibe") || e.affectsConfiguration("window.title")) {
        void controller.refresh();
      } else if (e.affectsConfiguration("workbench.colorCustomizations")) {
        statusBar.refresh();
      }
    })
  );

  await controller.loadTeamFile();
  await danger.start();
  await controller.refresh();
  void showWhatsNew();
  if (hasColorVibeColors()) {
    // Quien ya usaba ColorVibe se entera una vez de que hay temas.
    void suggestNoirTheme();
  }
  void autoDetectOnStartup();
}

export function deactivate() {
  // Los colores se guardan en la configuración del workspace y deben
  // persistir al cerrar la ventana. No hay nada que limpiar.
}

// ---------------------------------------------------------------------------
// Comandos de color

async function paint(command: PaintCommand): Promise<void> {
  const areas = command.areas ?? settings.areas();
  const result = await pickColor({
    target: command.target(),
    areas,
    detectedId: await detectWorkspaceProject(),
    currentChoice: controller.primaryChoice(),
    swatches,
    startWithStyles: command.startWithStyles,
    // Con un color ya elegido, elegir un estilo lo aplica enseguida; si no, se
    // vuelve a la lista para elegir el color.
    finishOnStyle: controller.hasEffectiveChoice(),
  });
  if (result) {
    await applyResult(areas, result);
  }
}

async function applyResult(areas: readonly Area[], result: PickResult): Promise<void> {
  if (result.kind === "theme") {
    await chooseTheme(context.globalState, glow);
    return;
  }
  if (result.kind === "reset") {
    await clear(areas, vscode.l10n.t("Colors restored"));
    return;
  }
  if (result.style !== settings.style()) {
    // Guarda el estilo; el cambio de ajuste dispara el recálculo de colores.
    await settings.setStyle(result.style);
  }
  if (result.kind === "style") {
    // Un HEX propio se respeta tal cual hasta que se elige un estilo para él.
    await controller.applyStyleToCustomChoices(areas, result.style);
    await controller.refresh();
    flash(vscode.l10n.t("Style: {0}", styleLabel(result.style)));
    return;
  }
  const choice: StoredChoice = result.presetId
    ? { preset: result.presetId, label: result.label }
    : { hex: result.hex, label: result.label };
  await applyChoice(areas, choice, result.color, vscode.l10n.t("{0} applied", result.label));
}

async function applyChoice(
  areas: readonly Area[],
  choice: StoredChoice,
  color: BarColor,
  message: string
): Promise<void> {
  if (controller.hasFolder) {
    await controller.setChoice(areas, choice);
  } else {
    // Sin carpeta abierta, los colores van a la configuración global.
    try {
      await writeColors(readCustomizations(), areas, color);
    } catch (error) {
      showSaveError(error);
      return;
    }
    statusBar.refresh();
  }
  flash(message);
  if (themeKind() === "highContrast" && settings.respectHighContrast()) {
    void vscode.window.showInformationMessage(
      vscode.l10n.t("Your color is saved. ColorVibe pauses colors while a high contrast theme is active.")
    );
  }
  warnIfNativeTitleBar(areas);
  void suggestNoirTheme();
}

async function clear(areas: readonly Area[], message: string): Promise<void> {
  if (controller.hasFolder) {
    await controller.clearChoice(areas);
  } else {
    try {
      await writeColors(readCustomizations(), areas, undefined);
    } catch (error) {
      showSaveError(error);
      return;
    }
    statusBar.refresh();
  }
  flash(message);
}

async function resetAll(): Promise<void> {
  await clear(ALL_AREAS, vscode.l10n.t("Original colors restored"));
}

async function applyDetected(): Promise<void> {
  const preset = await detectPreset();
  if (!preset) {
    const choose = vscode.l10n.t("Choose a color…");
    const choice = await vscode.window.showInformationMessage(
      vscode.l10n.t("ColorVibe couldn't recognize this project type."),
      choose
    );
    if (choice === choose) {
      await vscode.commands.executeCommand("colorvibe.pick");
    }
    return;
  }
  await applyPreset(preset, vscode.l10n.t("{0} applied", preset.label));
}

function applyPreset(preset: StyledPreset, message: string): Promise<void> {
  return applyChoice(settings.areas(), { preset: preset.id, label: preset.label }, preset.color, message);
}

async function detectPreset(): Promise<StyledPreset | undefined> {
  const id = await detectWorkspaceProject();
  return settings.presets().find((p) => p.id === id);
}

async function autoDetectOnStartup(): Promise<void> {
  const mode = settings.autoDetect();
  if (
    mode === "off" ||
    !controller.hasFolder ||
    controller.hasEffectiveChoice() ||
    hasColorVibeColors() ||
    context.workspaceState.get<boolean>(DISMISSED_KEY)
  ) {
    return;
  }

  const preset = await detectPreset();
  if (!preset) {
    return;
  }

  if (mode === "apply") {
    await applyPreset(preset, vscode.l10n.t("{0} detected and applied", preset.label));
    return;
  }

  const applyAction = vscode.l10n.t("Apply");
  const chooseAction = vscode.l10n.t("Choose another…");
  const dismissAction = vscode.l10n.t("Not for this project");
  const choice = await vscode.window.showInformationMessage(
    vscode.l10n.t("ColorVibe detected a {0} project. Apply its color to this window?", preset.label),
    applyAction,
    chooseAction,
    dismissAction
  );
  if (choice === applyAction) {
    await applyPreset(preset, vscode.l10n.t("{0} applied", preset.label));
  } else if (choice === chooseAction) {
    await vscode.commands.executeCommand("colorvibe.pick");
  } else if (choice === dismissAction) {
    await context.workspaceState.update(DISMISSED_KEY, true);
  }
}

// ---------------------------------------------------------------------------
// Título, equipo y bienvenida

async function configureWindowTitle(): Promise<void> {
  const current = settings.windowTitle();
  type TitleItem = vscode.QuickPickItem & { mode: WindowTitleMode };
  const base: TitleItem[] = [
    {
      mode: "emojiAndName",
      label: vscode.l10n.t("Color and project name"),
      description: "🟦 TypeScript — app.ts — api",
    },
    { mode: "emoji", label: vscode.l10n.t("Color only"), description: "🟦 — app.ts — api" },
    { mode: "off", label: vscode.l10n.t("Off"), description: vscode.l10n.t("Leave the window title unchanged") },
  ];
  const items = base.map((item) => (item.mode === current ? { ...item, label: `$(check) ${item.label}` } : item));

  const choice = await vscode.window.showQuickPick(items, {
    title: `ColorVibe · ${vscode.l10n.t("Window title")}`,
    placeHolder: vscode.l10n.t("The window title is visible in the taskbar and when switching windows"),
  });
  if (choice) {
    await settings.section.update("windowTitle", choice.mode, vscode.ConfigurationTarget.Global);
  }
}

async function shareWithTeam(): Promise<void> {
  if (!controller.hasFolder) {
    void vscode.window.showInformationMessage(vscode.l10n.t("Open a project folder first."));
    return;
  }
  let choice: StoredChoice | undefined = controller.primaryChoice();
  if (!choice) {
    await vscode.commands.executeCommand("colorvibe.pick");
    choice = controller.primaryChoice();
    if (!choice) {
      return;
    }
  }
  const { preset, hex, label } = choice;
  // El archivo de equipo guarda el estilo actual para que todos vean lo mismo.
  await writeTeamFile({ preset, hex, label, style: choice.style ?? settings.style() });
  void vscode.window.showInformationMessage(
    vscode.l10n.t("{0} created. Commit it so your team gets the same color.", TEAM_FILE)
  );
}

function openGettingStarted(): Thenable<unknown> {
  return vscode.commands.executeCommand(
    "workbench.action.openWalkthrough",
    `${context.extension.id}#${WALKTHROUGH_ID}`,
    false
  );
}

/** A quienes ya usaban ColorVibe, una sola vez por versión mayor: novedades. */
async function showWhatsNew(): Promise<void> {
  const version = String(context.extension.packageJSON.version ?? "");
  const major = version.split(".")[0];
  if (context.globalState.get<string>(WELCOME_KEY) === major) {
    return;
  }
  await context.globalState.update(WELCOME_KEY, major);
  if (!hasColorVibeColors()) {
    // Instalación nueva: VS Code ya muestra la guía de bienvenida.
    return;
  }
  const tour = vscode.l10n.t("Take the tour");
  const choice = await vscode.window.showInformationMessage(
    vscode.l10n.t("ColorVibe {0}: automatic detection, Aurora style, danger mode and more.", version),
    tour
  );
  if (choice === tour) {
    await openGettingStarted();
  }
}

/**
 * Cuenta una sola vez que ColorVibe incluye el tema Noir: después del primer
 * color aplicado, o al actualizar si ya se usaba ColorVibe. Nunca si ya usa Noir.
 */
async function suggestNoirTheme(): Promise<void> {
  if (context.globalState.get<boolean>(THEME_SUGGESTED_KEY)) {
    return;
  }
  await context.globalState.update(THEME_SUGGESTED_KEY, true);
  if (findVariant(vscode.workspace.getConfiguration("workbench").get<string>("colorTheme"))) {
    return;
  }
  const tryIt = vscode.l10n.t("Try it");
  const choice = await vscode.window.showInformationMessage(
    vscode.l10n.t("ColorVibe includes Noir, an editor theme made to pair with your project colors."),
    tryIt,
    vscode.l10n.t("No, thanks")
  );
  if (choice === tryIt) {
    await chooseTheme(context.globalState, glow);
  }
}

// ---------------------------------------------------------------------------
// Utilidades

function flash(message: string): void {
  vscode.window.setStatusBarMessage(`$(check) ColorVibe: ${message}`, 3000);
}

function showSaveError(error: unknown): void {
  const detail = error instanceof Error ? error.message : String(error);
  void vscode.window.showErrorMessage(vscode.l10n.t("ColorVibe couldn't save the colors: {0}", detail));
}

function debounce(fn: () => void, ms: number): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };
}

function warnIfNativeTitleBar(areas: readonly Area[]): void {
  if (!areas.includes("titleBar")) {
    return;
  }
  const style = vscode.workspace.getConfiguration("window").get<string>("titleBarStyle");
  if (style === "native") {
    const openSetting = vscode.l10n.t("Open setting");
    void vscode.window
      .showWarningMessage(
        vscode.l10n.t(
          'The title bar uses the native system style and can\'t be colored. Set "window.titleBarStyle" to "custom" to see it.'
        ),
        openSetting
      )
      .then((action) => {
        if (action === openSetting) {
          void vscode.commands.executeCommand("workbench.action.openSettings", "window.titleBarStyle");
        }
      });
  }
}
