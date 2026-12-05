// Gera os ícones PNG do PWA (192, 512, maskable, apple-touch) e o og-image.png
// a partir de public/favicon.svg e public/thumbnail.svg, usando o Chromium do Playwright.
// Uso: npm run icons   (requer `playwright` disponível no ambiente)
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fav = await readFile(path.join(root, 'public/favicon.svg'), 'utf8');
const thumb = await readFile(path.join(root, 'public/thumbnail.svg'), 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage();

async function render(svg, w, h, out, { pad = 0, bg = 'transparent' } = {}) {
  await page.setViewportSize({ width: w, height: h });
  const inner = w - pad * 2;
  await page.setContent(
    `<html><body style="margin:0;background:${bg};display:grid;place-items:center;width:${w}px;height:${h}px">
      <div style="width:${inner}px;height:${(inner * h) / w}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
    </body></html>`
  );
  await page.screenshot({ path: path.join(root, out), omitBackground: bg === 'transparent' });
  console.log('gerado', out);
}

await render(fav, 192, 192, 'public/icons/icon-192.png');
await render(fav, 512, 512, 'public/icons/icon-512.png');
await render(fav, 512, 512, 'public/icons/icon-maskable-512.png', { pad: 56, bg: '#0d0b1e' });
await render(fav, 180, 180, 'public/apple-touch-icon.png', { bg: '#0d0b1e' });
await render(thumb, 1200, 630, 'public/og-image.png');
await browser.close();
