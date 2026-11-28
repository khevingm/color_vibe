<p align="center">
  <img src="images/hero.png" alt="ColorVibe — every project gets its own color" width="100%">
</p>

<p align="center">
  <b>Every project gets its own color. Spot the right window instantly.</b><br>
  <a href="https://github.com/khevingm/color_vibe/blob/main/README.es.md">Leer en español</a>
</p>

---

Juggling a frontend, an API and a side project in three VS Code windows? **ColorVibe** detects what each project is built with and paints its title bar, activity bar and status bar to match, so you always know where you are at a glance.

## Features

- **Automatic project detection.** Recognizes Angular, Astro, Vue, React, Node.js, TypeScript, JavaScript, Python, Go, Rust, PHP, Java, .NET and Dart/Flutter, and offers to apply the right color when you open a folder.
- **Live preview.** Browse colors and watch the window change as you move through the list. Press <kbd>Esc</kbd> and everything goes back to how it was.
- **Four styles.** *Vibrant* uses the brand color. *Aurora* gives each bar a neighboring hue, so the window frame reads as a gradient. *Soft* is a deeper, calmer tone, and *Midnight* a dark tint with the brand color as an accent.
- **Light and dark themes.** Styles adapt when you switch themes: Soft and Midnight become light tints on light themes. High contrast themes are left untouched, for accessibility.
- **Accent details.** Thin lines in the project color under the title bar, beside the activity bar and above the status bar, plus the window border, active tab and progress bar.
- **Find it in the taskbar.** Optionally add a colored square and the project type to the window title, which shows up in the taskbar and in <kbd>Alt</kbd>+<kbd>Tab</kbd>.
- **Danger mode.** Optional: on branches like `production` or `release/*`, or over SSH, the status bar and the window border turn red.
- **Team colors and folder rules.** Commit a `.colorvibe.json` file so everyone sees the same color, or color your own folders with rules.
- **ColorVibe Noir theme.** An editor theme made to pair with ColorVibe: neutral black background, sunset orange or rose as the main color, and native neon (bright core colors and neon accents). Turn the neon off, or add an experimental glow to keywords and operators, with `colorvibe.neon`. Includes two light variants: *Noir Light* (neutral) and *Noir Paper* (warm, easy on the eyes).
- **Always readable.** Text color is calculated automatically, and every built-in color meets WCAG AA contrast (4.5:1) on every bar, in every style, in light and dark themes.
- **Respects your setup.** ColorVibe only touches the keys it owns in `workbench.colorCustomizations`, and restores your own colors when danger mode ends.

## ColorVibe Noir theme

<p align="center">
  <img src="images/noir.png" alt="ColorVibe Noir: Noir Rose with native neon in a TypeScript project, and Noir Paper in a Vue project" width="100%">
</p>

ColorVibe includes **Noir**, an editor theme made to pair with your project colors. Run **ColorVibe: Choose Noir Theme** or pick *Noir theme…* in the color picker to preview every variant live.

- **Sunset orange or rose** as the main color, with cool tones for the rest of the syntax.
- **Native neon** by default: bright core colors and neon accents on the cursor, selection and suggestions, using only the theme. Set `colorvibe.neon` to `off` for the calmer *Classic* variant, or to `glow` for an experimental glow on keywords and operators.
- **Light and Paper** versions on tinted backgrounds: a neutral pearl, and a warm paper tone that is easy on the eyes.
- **Readable by design:** every syntax color has at least 6:1 contrast.

## Getting started

1. Open a project folder. ColorVibe detects the stack and asks whether to apply its color.
2. Or open the Command Palette (<kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>) and run **ColorVibe: Choose Project Color**.
3. Take the guided tour with **ColorVibe: Open Getting Started**.

| Command | What it does |
|---|---|
| `ColorVibe: Choose Project Color` | Opens the picker for the areas set in `colorvibe.areas` |
| `ColorVibe: Choose Style` | Compare Vibrant, Aurora, Soft and Midnight with a live preview |
| `ColorVibe: Choose Noir Theme` | Pick the main color and neon level of the Noir theme, with a live preview |
| `ColorVibe: Detect Project and Apply Color` | Detects the stack and applies its color immediately |
| `ColorVibe: Paint All Bars` / `Title Bar` / `Activity Bar` / `Status Bar` | Paints a specific area |
| `ColorVibe: Configure Window Title` | Adds the project color to the window title |
| `ColorVibe: Share Color with Team (.colorvibe.json)` | Creates a team file with the current color |
| `ColorVibe: Restore Original Colors` | Removes every color ColorVibe added |

## Danger mode

Danger mode is off by default. Turn it on, and it watches the branches `production`, `prod`, `release/*` and `hotfix/*`. Adjust the list, or add remote connections:

```json
"colorvibe.danger.enabled": true,
"colorvibe.danger.branches": ["main", "production", "release/*"],
"colorvibe.danger.remotes": ["ssh-remote"]
```

The project color stays on the title bar and activity bar, so you still know which project you're in.

## Team colors and folder rules

Add `.colorvibe.json` to the root of a repository and the whole team gets the same color (with autocompletion while you edit it):

```json
{ "preset": "react", "style": "aurora", "label": "Storefront" }
```

Use `"color": "#0E5E6F"` instead of `preset` for a custom brand color. To color your own folders, use rules in your user settings:

```json
"colorvibe.rules": [
  { "folder": "**/client-acme*", "color": "#FF6600", "label": "ACME" },
  { "folder": "D:/work/**", "preset": "typescript", "style": "midnight" }
]
```

Priority: your own choice in the picker, then `.colorvibe.json`, then folder rules.

## Settings

| Setting | Default | Description |
|---|---|---|
| `colorvibe.autoDetect` | `"ask"` | `ask`, `apply` automatically, or `off` |
| `colorvibe.neon` | `"native"` | `native`, `off` or `glow` (Noir theme) |
| `colorvibe.style` | `"midnight"` | `midnight`, `vibrant`, `aurora` or `soft` |
| `colorvibe.accentDetails` | `"auto"` | `auto` (on for every style except Vibrant), `always` or `never` |
| `colorvibe.areas` | all | Any of `titleBar`, `activityBar`, `statusBar` |
| `colorvibe.windowTitle` | `"off"` | `off`, `emoji` or `emojiAndName` |
| `colorvibe.danger.enabled` | `false` | Turn danger mode on or off |
| `colorvibe.danger.branches` | see above | Branches that activate danger mode (`*` patterns allowed) |
| `colorvibe.danger.remotes` | `[]` | Remote connections that activate it: `ssh-remote`, `wsl`, `dev-container`… |
| `colorvibe.danger.color` | `"#D32F2F"` | Danger mode color |
| `colorvibe.rules` | `[]` | Colors by folder |
| `colorvibe.projectColors` | `{}` | Your own color per stack, e.g. `{ "react": "#0E5E6F" }` |
| `colorvibe.respectHighContrast` | `true` | Pause colors on high contrast themes |
| `colorvibe.livePreview` | `true` | Preview colors while browsing the list |
| `colorvibe.showStatusBarItem` | `true` | Show the current color in the status bar |

## Good to know

- **Where colors are stored.** Colors are saved in the workspace settings (`.vscode/settings.json`, or the `.code-workspace` file for multi-root workspaces), so each window keeps its own color. If your team commits `.vscode/settings.json`, use `.colorvibe.json` instead to share the color without sharing your settings.
- **Title bar on Windows and Linux.** The title bar and window border can only be colored when `window.titleBarStyle` is set to `custom`. ColorVibe lets you know and links to the setting.
- **Why no real gradients?** VS Code only accepts solid colors for its bars. Aurora gets the gradient look by giving each bar its own hue, without patching VS Code's files.
- **Also on Open VSX**, for Cursor, Windsurf and VSCodium.
- **Upgrading from 1.x.** The old commands keep working, so your keyboard shortcuts won't break.

## Feedback

Found a bug or want your stack detected? [Open an issue](https://github.com/khevingm/color_vibe/issues).

## Support ColorVibe

ColorVibe and the Noir theme are free, and I work on them in my free time. If they help you, you can buy me a coffee. It keeps new features, fixes and themes coming. Thank you! ☕

[![Support me on Ko-fi](https://img.shields.io/badge/Support%20me%20on%20Ko--fi-72A4F2?style=for-the-badge&logo=ko-fi&logoColor=white)](https://ko-fi.com/khevinmarcelo)

## License

[MIT](LICENSE.md)
