// Genera las ilustraciones SVG de la guía de bienvenida (media/walkthrough).
// Usa las mismas funciones de color que la extensión, así siempre coinciden.
//
//   npm run compile-tests && node images/source/walkthrough.js
const fs = require("fs");
const path = require("path");
const out = path.join(__dirname, "..", "..", "out");
const { styleColor } = require(path.join(out, "presets.js"));
const { readableForeground, withAlpha } = require(path.join(out, "colors.js"));
const { dangerColors } = require(path.join(out, "choice.js"));
const { noirPalette } = require(path.join(out, "noir.js"));

const target = path.join(__dirname, "..", "..", "media", "walkthrough");
fs.mkdirSync(target, { recursive: true });

const FONT = "Segoe UI, system-ui, -apple-system, sans-serif";
const BG = "#0C0C12";

/** Ventana de editor simplificada. `c` = { title, activity, status, detail?, details? }. */
function windowSvg(x, y, w, h, c, name, opts = {}) {
  const fgT = readableForeground(c.title);
  const fgA = readableForeground(c.activity);
  const fgS = readableForeground(c.status);
  const tb = 26, sb = 20, ab = 34, side = Math.round(w * 0.2);
  const editorX = x + ab + side;
  // `opts.palette`: colores de un tema (Noir) para el editor; si falta, una sintaxis genérica.
  const pal = opts.palette;
  const k = pal?.keyword ?? "#C792EA", f = pal?.func ?? "#82AAFF", o = pal?.operator ?? "#89DDFF";
  const ind = pal ? withAlpha(pal.fg, 0.18) : "#ffffff30", txt = pal ? withAlpha(pal.fg, 0.55) : "#ffffff50";
  const n = pal?.number ?? "#F78C6C", s = pal?.string ?? "#C3E88D", t = pal?.type ?? "#FFCB6B";
  const lines = [
    [[k, 30], [f, 64], [o, 12]],
    [[ind, 16], [n, 48], [s, 72]],
    [[ind, 16], [f, 40], [txt, 86]],
    [[ind, 32], [s, 100]],
    [[ind, 32], [t, 40], [txt, 58]],
    [[k, 40], [f, 46]],
  ];
  let code = "";
  lines.forEach((line, i) => {
    let cx = editorX + 14;
    const cy = y + tb + 18 + i * 16;
    if (cy > y + h - sb - 12) return;
    for (const [color, lw] of line) {
      const width = Math.min(lw, x + w - cx - 12);
      if (width <= 0) break;
      code += `<rect x="${cx}" y="${cy}" width="${width}" height="6" rx="3" fill="${color}"/>`;
      cx += lw + 6;
    }
  });
  let side_ = "";
  [70, 85, 55, 90, 60].forEach((p, i) => {
    const sy = y + tb + 14 + i * 14;
    if (sy > y + h - sb - 10) return;
    side_ += `<rect x="${x + ab + 10 + (i % 3 ? 8 : 0)}" y="${sy}" width="${(side - 28) * p / 100}" height="5" rx="2.5" fill="${pal ? withAlpha(pal.fg, 0.22) : "#ffffff22"}"/>`;
  });
  let icons = "";
  for (let i = 0; i < 4; i++) {
    const iy = y + tb + 12 + i * 26;
    if (iy > y + h - sb - 20) break;
    icons += `<rect x="${x + ab / 2 - 7}" y="${iy}" width="14" height="14" rx="3.5" fill="none" stroke="${fgA}" stroke-opacity="${i === 0 ? 1 : 0.5}" stroke-width="1.8"/>`;
  }
  const d = c.details ? c.detail : null;
  const id = `clip${Math.round(x)}${Math.round(y)}`;
  return `
  <g>
    <defs><clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/></clipPath></defs>
    <g clip-path="url(#${id})">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${pal?.bg ?? "#111118"}"/>
      <rect x="${x + ab}" y="${y + tb}" width="${side}" height="${h - tb - sb}" fill="${pal?.chrome ?? "#16161E"}"/>${pal ? `<rect x="${x + ab + side}" y="${y + tb}" width="1" height="${h - tb - sb}" fill="${pal.border}"/>` : ""}
      ${side_}${code}
      <rect x="${x}" y="${y}" width="${w}" height="${tb}" fill="${c.title}"/>
      <circle cx="${x + 14}" cy="${y + tb / 2}" r="4" fill="${fgT}" fill-opacity=".35"/>
      <circle cx="${x + 26}" cy="${y + tb / 2}" r="4" fill="${fgT}" fill-opacity=".35"/>
      <circle cx="${x + 38}" cy="${y + tb / 2}" r="4" fill="${fgT}" fill-opacity=".35"/>
      <text x="${x + w / 2}" y="${y + tb / 2 + 4}" font-family="${FONT}" font-size="11" fill="${fgT}" text-anchor="middle">${opts.title ?? name}</text>
      <rect x="${x}" y="${y + tb}" width="${ab}" height="${h - tb - sb}" fill="${c.activity}"/>
      ${icons}
      <rect x="${x}" y="${y + h - sb}" width="${w}" height="${sb}" fill="${c.status}"/>
      <text x="${x + 10}" y="${y + h - 6}" font-family="${FONT}" font-size="10" fill="${fgS}">${opts.status ?? "⎇ main"}</text>
      <text x="${x + w - 10}" y="${y + h - 6}" font-family="${FONT}" font-size="10" fill="${fgS}" text-anchor="end">◐ ${name}</text>
      ${d ? `<rect x="${x}" y="${y + tb - 1}" width="${w}" height="1" fill="${d}"/>
      <rect x="${x + ab - 1}" y="${y + tb}" width="1" height="${h - tb - sb}" fill="${withAlpha(d, 0.55)}"/>
      <rect x="${x}" y="${y + h - sb}" width="${w}" height="1" fill="${d}"/>` : ""}
    </g>
    <rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="9.5" fill="none" stroke="${opts.border ?? d ?? "#ffffff18"}"/>
  </g>`;
}

const bars = (bc) => ({
  title: bc.byArea?.titleBar ?? bc.background,
  activity: bc.byArea?.activityBar ?? bc.background,
  status: bc.byArea?.statusBar ?? bc.background,
  detail: bc.detail,
  details: bc.details,
});

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
  `<rect width="${w}" height="${h}" rx="14" fill="${BG}"/>${body}</svg>\n`;

const label = (x, y, text, size = 13, color = "#C9C9D6", anchor = "middle", weight = 600) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${text}</text>`;

// 1. Color del proyecto: tres proyectos, tres colores.
{
  const projects = [
    ["Angular", "#C3002F", 30, 30],
    ["Python", "#306998", 90, 95],
    ["TypeScript", "#2D6DB5", 150, 160],
  ];
  let body = "";
  for (const [name, hex, x, y] of projects) {
    body += windowSvg(x, y, 330, 190, bars(styleColor(hex, "vibrant")), name, { title: `app — ${name}` });
  }
  fs.writeFileSync(path.join(target, "color.svg"), svg(520, 380, body));
}

// 2. Estilos: el mismo proyecto en los cuatro estilos.
{
  const styles = [["Vibrant", "vibrant"], ["Aurora", "aurora"], ["Soft", "soft"], ["Midnight", "midnight"]];
  let body = "";
  styles.forEach(([name, style], i) => {
    const x = 20 + (i % 2) * 250, y = 20 + Math.floor(i / 2) * 180;
    body += windowSvg(x, y + 20, 230, 140, bars(styleColor("#2D6DB5", style)), "TypeScript", { title: "api" });
    body += label(x + 115, y + 12, name);
  });
  fs.writeFileSync(path.join(target, "styles.svg"), svg(520, 380, body));
}

// 2b. Tema Noir: oscuro con neón nativo y Paper (claro cálido), con barras Midnight.
{
  let body = "";
  const shots = [
    ["Noir", noirPalette("rose", "neon"), "#2D6DB5", "TypeScript", 20],
    ["Noir Paper", noirPalette("sunset", "paper"), "#42B883", "Vue", 270],
  ];
  for (const [name, pal, hex, stack, x] of shots) {
    body += label(x + 115, 40, name);
    body += windowSvg(x, 56, 230, 170, bars(styleColor(hex, "midnight", "auto", pal.bg === "#121214" ? "dark" : "light")), stack, { title: "app.ts", palette: pal });
  }
  body += label(260, 268, "Native neon · Classic · Light · Paper", 13, "#C9C9D6", "middle", 500);
  fs.writeFileSync(path.join(target, "theme.svg"), svg(520, 300, body));
}

// 3. Título de ventana: barra de tareas con tres ventanas.
{
  const items = [["🟥", "Angular", "storefront"], ["🟩", "Vue", "docs"], ["🟦", "TypeScript", "api"]];
  let body = label(260, 44, "Alt + Tab", 15, "#9A9AAB", "middle", 600);
  items.forEach(([emoji, stack, name], i) => {
    const y = 70 + i * 86;
    const active = i === 2;
    body += `<rect x="40" y="${y}" width="440" height="66" rx="12" fill="${active ? "#1E1E2A" : "#15151D"}" stroke="${active ? "#7C5CFF" : "#ffffff14"}" stroke-width="${active ? 2 : 1}"/>`;
    body += `<text x="64" y="${y + 41}" font-family="Segoe UI Emoji, Apple Color Emoji, sans-serif" font-size="22">${emoji}</text>`;
    body += label(100, y + 30, `${stack} — ${name}`, 15, "#F5F5F7", "start", 600);
    body += label(100, y + 50, "Visual Studio Code", 12, "#8A8A9C", "start", 400);
  });
  fs.writeFileSync(path.join(target, "title.svg"), svg(520, 340, body));
}

// 4. Modo peligro: la misma ventana en una rama normal y en producción.
{
  const base = bars(styleColor("#187388", "vibrant"));
  const danger = dangerColors("#D32F2F");
  const dangerBars = { ...base, status: danger["statusBar.background"] };
  let body = "";
  body += label(135, 34, "feature/login", 13, "#9A9AAB");
  body += windowSvg(20, 46, 230, 160, base, "React", { title: "dashboard", status: "⎇ feature/login" });
  body += label(385, 34, "production", 13, "#FF8A80");
  body += windowSvg(270, 46, 230, 160, dangerBars, "React", {
    title: "⚠ production · dashboard",
    status: "⚠ ⎇ production",
    border: danger["window.activeBorder"],
  });
  body += label(260, 250, "Danger mode · branches &amp; remote connections", 13, "#C9C9D6", "middle", 500);
  fs.writeFileSync(path.join(target, "danger.svg"), svg(520, 280, body));
}

console.log("Walkthrough media written to", path.relative(process.cwd(), target));
