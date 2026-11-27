import * as vscode from "vscode";
import { StatusInfo } from "./controller";
import { settings } from "./workspace";

/** Botón en la barra de estado: muestra el color del proyecto y el modo peligro. */
export class ColorVibeStatusBar implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;

  constructor(private readonly info: () => StatusInfo, command: string) {
    this.item = vscode.window.createStatusBarItem("colorvibe.status", vscode.StatusBarAlignment.Left, 100);
    this.item.name = "ColorVibe";
    this.item.command = command;
    this.refresh();
  }

  refresh(): void {
    if (!settings.showStatusBarItem()) {
      this.item.hide();
      return;
    }
    const { label, hex, source, danger } = this.info();
    const tooltip = new vscode.MarkdownString(undefined, true);
    tooltip.appendMarkdown("**ColorVibe**");

    if (danger) {
      this.item.text = `$(warning) ${danger}`;
      this.item.backgroundColor = new vscode.ThemeColor("statusBarItem.errorBackground");
      tooltip.appendMarkdown(`\n\n$(warning) ${vscode.l10n.t("Danger mode: {0}", danger)}`);
    } else {
      this.item.text = label ? `$(symbol-color) ${label}` : "$(symbol-color)";
      this.item.backgroundColor = undefined;
    }

    if (label && hex) {
      tooltip.appendMarkdown(`\n\n${label} \`${hex}\``);
      const from = sourceLabel(source);
      if (from) {
        tooltip.appendMarkdown(` · ${from}`);
      }
      tooltip.appendMarkdown(`\n\n${vscode.l10n.t("Click to change the color")}`);
    } else {
      tooltip.appendMarkdown(`\n\n${vscode.l10n.t("Click to choose a color for this project")}`);
    }
    this.item.tooltip = tooltip;
    this.item.show();
  }

  dispose(): void {
    this.item.dispose();
  }
}

function sourceLabel(source: StatusInfo["source"]): string | undefined {
  switch (source) {
    case "team":
      return vscode.l10n.t("from .colorvibe.json");
    case "rule":
      return vscode.l10n.t("from a folder rule");
    default:
      return undefined;
  }
}
