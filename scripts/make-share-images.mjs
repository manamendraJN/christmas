// Renders public/og.jpg (WhatsApp link preview) and public/apple-touch-icon.png
// using the installed Microsoft Edge. Run: node scripts/make-share-images.mjs
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// fonts are embedded as data URLs: pages made with setContent cannot read local files
const font = (f) =>
  'data:font/woff2;base64,' +
  readFileSync(path.join(root, 'node_modules/@fontsource-variable/cormorant-garamond/files', f)).toString('base64');

const star = (size, fill) => `
<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="overflow:visible">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff6e2"/><stop offset=".45" stop-color="#ecd29c"/><stop offset="1" stop-color="#b8975e"/>
  </linearGradient></defs>
  <path d="M50 22 L55 45 L78 50 L55 55 L50 78 L45 55 L22 50 L45 45Z" transform="rotate(45 50 50)" fill="${fill}" opacity=".7"/>
  <path d="M50 2 Q53.4 46.6 98 50 Q53.4 53.4 50 98 Q46.6 53.4 2 50 Q46.6 46.6 50 2Z" fill="${fill}"/>
</svg>`;

const og = `<!doctype html><html><head><style>
@font-face{font-family:C;src:url('${font('cormorant-garamond-latin-wght-normal.woff2')}');font-weight:300 700}
@font-face{font-family:C;font-style:italic;src:url('${font('cormorant-garamond-latin-wght-italic.woff2')}');font-weight:300 700}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;background:
 radial-gradient(38% 55% at 50% 36%, rgba(255,194,122,.22), transparent 70%),
 radial-gradient(80% 60% at 50% 120%, rgba(74,18,29,.55), transparent 65%),
 radial-gradient(60% 60% at 50% 40%, #183024 0%, #0b1410 75%);
 display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:C,serif;color:#f4ede1;position:relative}
.thread{position:absolute;left:50%;top:0;width:1px;height:150px;background:linear-gradient(transparent,rgba(216,191,142,.65))}
.glow{position:absolute;left:50%;top:205px;width:420px;height:420px;transform:translate(-50%,-50%);border-radius:50%;
 background:radial-gradient(circle,rgba(255,226,176,.55) 0%,rgba(255,180,110,.18) 28%,transparent 62%)}
.star{position:relative;margin-top:-40px;filter:drop-shadow(0 0 18px rgba(255,210,150,.55))}
.k{position:relative;margin-top:34px;font-style:italic;font-size:44px;color:#c9c0ae}
.t{position:relative;margin-top:2px;font-size:84px;font-weight:500;letter-spacing:-.01em}
.t em{font-weight:400;color:#ecdcb6}
</style></head><body>
<div class="thread"></div><div class="glow"></div>
<div class="star">${star(118, 'url(#g)')}</div>
<p class="k">A little Christmas gift</p>
<p class="t">just <em>for you</em></p>
</body></html>`;

const icon = `<!doctype html><html><head><style>
*{margin:0}body{width:180px;height:180px;display:grid;place-items:center;overflow:hidden;
background:radial-gradient(circle at 50% 50%,rgba(255,200,130,.28),transparent 60%),#0b1410}
</style></head><body>${star(124, 'url(#g)')}</body></html>`;

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(og, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(root, 'public/og.jpg'), type: 'jpeg', quality: 88 });

await page.setViewportSize({ width: 180, height: 180 });
await page.setContent(icon, { waitUntil: 'load' });
await page.screenshot({ path: path.join(root, 'public/apple-touch-icon.png'), type: 'png' });
await browser.close();
console.log('Wrote public/og.jpg and public/apple-touch-icon.png');
