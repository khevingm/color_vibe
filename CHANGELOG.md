# Changelog

All notable changes to ColorVibe are documented in this file.

## [2.1.1]

### Added
- A **Sponsor** button on the Marketplace and in VS Code. ColorVibe stays free; if it helps you, you can [buy me a coffee on Ko-fi](https://ko-fi.com/khevinmarcelo).

### Fixed
- The *Leer en español* / *Read in English* links in the Marketplace description led to a 404 page.
- Choosing a Noir theme right after updating ColorVibe could fail with "colorvibe.neon is not a registered configuration". The theme now always applies, and ColorVibe asks you to reload the window to finish the update.

### Changed
- Native neon keeps the vivid syntax colors of the Classic variant. The neon effect now comes from the interface (cursor, selection, suggestions and bracket highlights) and the slightly dimmed neutral text, so letters no longer look washed out as the neon level goes up.

## [2.1.0]

### Added
- **ColorVibe Noir theme**, made to pair with ColorVibe: neutral black background, sunset orange or rose as the main color, cool tones for the rest of the syntax, and two light variants on tinted backgrounds: *Noir Light* (neutral pearl) and *Noir Paper* (warm porcelain, easy on the eyes). Every syntax color meets at least 6:1 contrast.
- **Native neon** (default): bright core colors, dimmed neutral text and neon accents on the cursor, selection, current line and suggestion widget. `colorvibe.neon` switches it off (Classic variants) or adds an experimental glow to keywords and operators.
- New command *ColorVibe: Choose Noir Theme*, also in the color picker, with a live preview.
- The Noir theme has its own step in the Getting Started walkthrough, and ColorVibe mentions it once after you apply your first color.

### Changed
- **Midnight is now the default style**: it contrasts best with the editor. It is listed first in the style picker. If you never chose a style, your colors switch to Midnight; pick *Vibrant* in *ColorVibe: Choose Style* to go back.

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
