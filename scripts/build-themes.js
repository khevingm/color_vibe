// Genera los archivos de tema de ColorVibe Noir a partir de src/noir.ts.
// Uso: npm run themes   (compila primero con tsc a out/)
const fs = require("fs");
const path = require("path");
const { NOIR_VARIANTS, buildNoirTheme } = require("../out/noir.js");

const root = path.join(__dirname, "..");
for (const variant of NOIR_VARIANTS) {
  const file = path.join(root, variant.path);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(buildNoirTheme(variant), null, 2) + "\n");
  console.log(`✓ ${variant.path}`);
}
