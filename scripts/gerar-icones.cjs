// Gera os ícones do app (PWA) a partir de HTML. Uso: node scripts/gerar-icones.cjs (precisa do Playwright instalado)
const { chromium } = require("playwright");

(async () => {

const html = (tam, raio, escala) => `<html><body style="margin:0;width:${tam}px;height:${tam}px;display:grid;place-items:center;background:${raio ? "transparent" : "#0F5C4A"}">
<div style="width:${tam}px;height:${tam}px;border-radius:${raio}px;background:#0F5C4A;display:grid;place-items:center">
<span style="font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:${tam * escala}px;color:#C8A15A;line-height:1;transform:translateY(-2%)">$</span>
</div></body></html>`;

const alvos = [
  ["public/icones/icone-192.png", 192, 42, 0.6],
  ["public/icones/icone-512.png", 512, 112, 0.6],
  ["public/icones/icone-maskable-512.png", 512, 0, 0.44],
  ["src/app/apple-icon.png", 180, 0, 0.6],
  ["src/app/icon.png", 64, 14, 0.66],
];

const browser = await chromium.launch();
for (const [arquivo, tam, raio, escala] of alvos) {
  const page = await browser.newPage({ viewport: { width: tam, height: tam } });
  await page.setContent(html(tam, raio, escala));
  await page.screenshot({ path: arquivo, omitBackground: true });
  await page.close();
}
await browser.close();
console.log("Ícones gerados.");
})();
