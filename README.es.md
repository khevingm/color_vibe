<p align="center">
  <img src="images/hero.png" alt="ColorVibe: cada proyecto con su propio color" width="100%">
</p>

<p align="center">
  <b>Cada proyecto con su propio color. Encuentra la ventana correcta al instante.</b><br>
  <a href="README.md">Read in English</a>
</p>

---

¿Trabajas con el frontend, la API y un proyecto personal en tres ventanas de VS Code? **ColorVibe** detecta con qué está hecho cada proyecto y pinta su barra superior, su barra lateral y su barra de estado, para que sepas dónde estás de un vistazo.

## Características

- **Detección automática del proyecto.** Reconoce Angular, Astro, Vue, React, Node.js, TypeScript, JavaScript, Python, Go, Rust, PHP, Java, .NET y Dart/Flutter, y te ofrece aplicar el color adecuado al abrir una carpeta.
- **Vista previa en vivo.** Recorre los colores y mira cómo cambia la ventana. Pulsa <kbd>Esc</kbd> y todo vuelve a como estaba.
- **Cuatro estilos.** *Vibrant* usa el color de la marca. *Aurora* da a cada barra un tono vecino, así el marco de la ventana se percibe como un degradado. *Soft* es un tono más profundo y sobrio, y *Midnight* un tinte oscuro con el color de la marca como acento.
- **Temas claros y oscuros.** Los estilos se adaptan al cambiar de tema: Soft y Midnight se vuelven tintes claros en temas claros. Los temas de alto contraste no se tocan, por accesibilidad.
- **Detalles de acento.** Líneas finas del color del proyecto bajo la barra superior, junto a la barra lateral y sobre la barra de estado, además del borde de la ventana, la pestaña activa y la barra de progreso.
- **Encuéntrala en la barra de tareas.** Opcionalmente añade un cuadrado de color y el tipo de proyecto al título de la ventana, que se ve en la barra de tareas y en <kbd>Alt</kbd>+<kbd>Tab</kbd>.
- **Modo peligro.** Opcional: en ramas como `production` o `release/*`, o por SSH, la barra de estado y el borde de la ventana se ponen en rojo.
- **Colores de equipo y reglas por carpeta.** Sube un archivo `.colorvibe.json` para que todos vean el mismo color, o colorea tus propias carpetas con reglas.
- **Siempre legible.** El color del texto se calcula automáticamente, y todos los colores incluidos cumplen el contraste WCAG AA (4.5:1) en cada barra, en todos los estilos y en temas claros y oscuros.
- **Respeta tu configuración.** ColorVibe solo modifica sus propias claves en `workbench.colorCustomizations`, y restaura tus colores cuando termina el modo peligro.

## Primeros pasos

1. Abre la carpeta de un proyecto. ColorVibe detecta la tecnología y te pregunta si quieres aplicar su color.
2. O abre la paleta de comandos (<kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>) y ejecuta **ColorVibe: Elegir color del proyecto**.
3. Haz la guía con **ColorVibe: Abrir guía de bienvenida**.

| Comando | Qué hace |
|---|---|
| `ColorVibe: Elegir color del proyecto` | Abre el selector para las zonas definidas en `colorvibe.areas` |
| `ColorVibe: Elegir estilo` | Compara Vibrant, Aurora, Soft y Midnight con vista previa en vivo |
| `ColorVibe: Detectar proyecto y aplicar color` | Detecta la tecnología y aplica su color directamente |
| `ColorVibe: Pintar todas las barras` / `superior` / `lateral` / `inferior` | Pinta una zona concreta |
| `ColorVibe: Configurar título de la ventana` | Añade el color del proyecto al título de la ventana |
| `ColorVibe: Compartir color con el equipo (.colorvibe.json)` | Crea un archivo de equipo con el color actual |
| `ColorVibe: Restaurar colores originales` | Quita todos los colores que añadió ColorVibe |

## Modo peligro

El modo peligro viene desactivado por defecto. Al activarlo, vigila las ramas `production`, `prod`, `release/*` y `hotfix/*`. Ajusta la lista o añade conexiones remotas:

```json
"colorvibe.danger.enabled": true,
"colorvibe.danger.branches": ["main", "production", "release/*"],
"colorvibe.danger.remotes": ["ssh-remote"]
```

El color del proyecto se mantiene en la barra superior y la lateral, así sigues sabiendo en qué proyecto estás.

## Colores de equipo y reglas por carpeta

Añade `.colorvibe.json` a la raíz de un repositorio y todo el equipo tendrá el mismo color (con autocompletado mientras lo editas):

```json
{ "preset": "react", "style": "aurora", "label": "Storefront" }
```

Usa `"color": "#0E5E6F"` en lugar de `preset` para un color de marca propio. Para colorear tus carpetas, usa reglas en tus ajustes de usuario:

```json
"colorvibe.rules": [
  { "folder": "**/cliente-acme*", "color": "#FF6600", "label": "ACME" },
  { "folder": "D:/trabajo/**", "preset": "typescript", "style": "midnight" }
]
```

Prioridad: tu elección en el selector, luego `.colorvibe.json` y luego las reglas por carpeta.

## Ajustes

| Ajuste | Por defecto | Descripción |
|---|---|---|
| `colorvibe.autoDetect` | `"ask"` | `ask` (preguntar), `apply` (aplicar solo) u `off` |
| `colorvibe.style` | `"vibrant"` | `vibrant`, `aurora`, `soft` o `midnight` |
| `colorvibe.accentDetails` | `"auto"` | `auto` (activados en todos los estilos menos Vibrant), `always` o `never` |
| `colorvibe.areas` | todas | Cualquiera de `titleBar`, `activityBar`, `statusBar` |
| `colorvibe.windowTitle` | `"off"` | `off`, `emoji` o `emojiAndName` |
| `colorvibe.danger.enabled` | `false` | Activa o desactiva el modo peligro |
| `colorvibe.danger.branches` | ver arriba | Ramas que activan el modo peligro (admite patrones con `*`) |
| `colorvibe.danger.remotes` | `[]` | Conexiones remotas que lo activan: `ssh-remote`, `wsl`, `dev-container`… |
| `colorvibe.danger.color` | `"#D32F2F"` | Color del modo peligro |
| `colorvibe.rules` | `[]` | Colores por carpeta |
| `colorvibe.projectColors` | `{}` | Tu propio color por tecnología, por ejemplo `{ "react": "#0E5E6F" }` |
| `colorvibe.respectHighContrast` | `true` | Pausa los colores en temas de alto contraste |
| `colorvibe.livePreview` | `true` | Vista previa mientras recorres la lista |
| `colorvibe.showStatusBarItem` | `true` | Muestra el color actual en la barra de estado |

## Conviene saber

- **Dónde se guardan los colores.** En los ajustes del workspace (`.vscode/settings.json`, o el archivo `.code-workspace` si usas varias carpetas), así cada ventana conserva su color. Si tu equipo sube `.vscode/settings.json` al repositorio, usa `.colorvibe.json` para compartir el color sin compartir tus ajustes.
- **Barra superior en Windows y Linux.** La barra superior y el borde de la ventana solo se pueden colorear si `window.titleBarStyle` está en `custom`. ColorVibe te avisa y te lleva al ajuste.
- **¿Por qué no hay degradados reales?** VS Code solo acepta colores sólidos en sus barras. Aurora logra el efecto de degradado dando a cada barra su propio tono, sin modificar los archivos de VS Code.
- **También en Open VSX**, para Cursor, Windsurf y VSCodium.
- **Si vienes de la versión 1.x.** Los comandos antiguos siguen funcionando, así que tus atajos de teclado no se rompen.

## Comentarios

¿Encontraste un error o quieres que se detecte tu tecnología? [Abre un issue](https://github.com/khevingm/color_vibe/issues).

## Licencia

[MIT](LICENSE.md)
