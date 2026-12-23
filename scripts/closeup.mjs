// Close-up screenshot of one part of the page, after opening the gift.
// Use: node scripts/closeup.mjs <css selector> <out name> [phone|laptop] [click selectors, comma separated]
// Needs the preview server: npx astro preview --port 4321 --host 127.0.0.1
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const [selector, out, size = 'laptop', clicks = ''] = process.argv.slice(2);
const vp = size === 'phone' ? { width: 390, height: 844 } : { width: 1366, height: 820 };
mkdirSync('shots', { recursive: true });

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 2, isMobile: size === 'phone', hasTouch: size === 'phone' });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://127.0.0.1:4321/');
await page.waitForTimeout(800);
await page.click('[data-gift-open]');
await page.waitForTimeout(4200);
await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), selector);
await page.waitForTimeout(1500);
for (const c of clicks.split(',').filter(Boolean)) {
  await page.click(c, { force: true });
  await page.waitForTimeout(2600);
}
const box = await page.locator(selector).boundingBox();
const pad = 24;
await page.screenshot({
  path: `shots/${out}.png`,
  clip: { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: Math.min(vp.width, box.width + pad * 2), height: box.height + pad * 2 },
});
console.log(`shots/${out}.png`, errors.length ? errors : 'no errors');
await browser.close();
