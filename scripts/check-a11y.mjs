// Keyboard-only walkthrough + basic accessibility checks.
import { chromium } from 'playwright-core';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4321/';
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1366, height: 820 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(BASE, { waitUntil: 'networkidle' });

const focused = () => page.evaluate(() => {
  const el = document.activeElement;
  const r = el.getBoundingClientRect();
  const label = el.getAttribute('aria-label') || el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40);
  const outline = getComputedStyle(el).outlineStyle;
  return `${el.tagName.toLowerCase()} "${label}" ${outline !== 'none' ? '(focus ring)' : ''} ${r.bottom < 0 || r.top > innerHeight ? '[OFF SCREEN]' : ''}`;
});

await page.keyboard.press('Tab');
console.log('1st Tab ->', await focused());
await page.keyboard.press('Enter');
await page.waitForTimeout(5500);
console.log('after Enter ->', await focused());
const order = [];
for (let i = 0; i < 12; i++) {
  await page.keyboard.press('Tab');
  await page.waitForTimeout(250);
  order.push(await focused());
}
console.log('Tab order:\n  ' + order.join('\n  '));

// open the letter with the keyboard
await page.focus('[data-seal]');
await page.keyboard.press('Enter');
await page.waitForTimeout(4500);
console.log('after opening letter ->', await focused());

// images and labels
const audit = await page.evaluate(() => ({
  imgsWithoutAlt: [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length,
  buttonsWithoutName: [...document.querySelectorAll('button')].filter((b) => !(b.getAttribute('aria-label') || b.textContent.trim())).length,
  h1: document.querySelectorAll('h1').length,
  headings: [...document.querySelectorAll('h1,h2')].map((h) => h.tagName + ': ' + h.textContent.trim().replace(/\s+/g, ' ')),
  smallTargets: [...document.querySelectorAll('button, a')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44); }).map((b) => (b.getAttribute('aria-label') || b.textContent.trim()).slice(0, 30) + ` ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`),
}));
console.log(audit);
console.log(errors.length ? errors : 'no page errors');
await browser.close();
