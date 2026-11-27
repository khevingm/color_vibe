# Changelog

All notable changes to ColorVibe are documented in this file.

## [2.0.1]

### Fixed
- Choosing a new style from the color list now applies it right away. Before, the style only previewed for a moment and then went back to the previous one.
- Custom HEX colors now follow the style you choose for them. The style preview also uses your actual color instead of a different preset.

## [2.0.0]

A complete redesign: ColorVibe now detects your project and colors the window for you.

### Added
- **Automatic project detection** for Angular, Astro, Vue, React, Node.js, TypeScript, JavaScript, Python, Go, Rust, PHP, Java, .NET and Dart/Flutter. By default it asks before applying a color (`colorvibe.autoDetect`).
- **Live preview**: colors apply as you browse the list and revert if you cancel.
- **Vibrant, Aurora, Soft and Midnight styles**, switchable from the picker (`colorvibe.style`). Aurora gives each bar a neighboring hue for a gradient look.
- **Accent details**: thin accent lines, window border, active tab and progress bar in the project color (`colorvibe.accentDetails`).
- **Light theme support**: styles adapt automatically when you switch themes; high contrast themes are left untouched (`colorvibe.respectHighContrast`).
- **Window title**: optional colored square and project type in the title, visible in the taskbar and Alt+Tab (`colorvibe.windowTitle`).
- **Danger mode** (opt-in): red status bar and window border on sensitive branches or remote connections (`colorvibe.danger.*`).
- **Team colors**: a `.colorvibe.json` file in the repository sets the color for everyone, with JSON schema autocompletion.
- **Folder rules**: color projects by folder pattern (`colorvibe.rules`).
- **Getting started walkthrough** in the Welcome page.
- Color swatches in the picker (gradients for Aurora), with the detected stack shown first.
- Status bar item showing the current project color.
- New commands: *Choose Project Color*, *Choose Style*, *Detect Project and Apply Color* and *Restore Original Colors*.
- Settings: `colorvibe.areas`, `colorvibe.livePreview`, `colorvibe.showStatusBarItem` and `colorvibe.projectColors`.
- English UI, with Spanish translation.
- New icon.

### Changed
- Refined color palette: every built-in color meets WCAG AA contrast (4.5:1) on every bar, in every style.
- Text and accent colors are calculated automatically; custom colors no longer ask for a separate text color.
- Commands are grouped under the "ColorVibe" category. The 1.x command IDs still work, so existing keyboard shortcuts keep working.

### Fixed
- ColorVibe no longer clears your `workbench.colorCustomizations` when VS Code starts or closes.
- Painting one bar no longer removes the colors of another.
- Your own color customizations, including per-theme sections, are always preserved.

## [1.0.0]

- Initial release.
