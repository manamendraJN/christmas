// Checks that the music box really plays notes after the tap, and that the controls work.
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'msedge', args: process.env.ALLOW_AUTOPLAY ? ['--autoplay-policy=no-user-gesture-required'] : [] });
const page = await browser.newPage({ viewport: { width: 1366, height: 820 } });
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
await page.addInitScript(() => {
  window.__audio = { contexts: [], notes: 0 };
  const Orig = window.AudioContext;
  window.AudioContext = class extends Orig {
    constructor(...a) { super(...a); window.__audio.contexts.push(this); }
    createOscillator() { window.__audio.notes++; return super.createOscillator(); }
  };
});
await page.goto(process.env.BASE_URL || 'http://127.0.0.1:4321/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const state = () => page.evaluate(() => ({ state: window.__audio.contexts[0]?.state ?? 'none', oscillators: window.__audio.notes }));
console.log('before tap (prepared, silent):', await state());
await page.click('[data-gift-open]');
await page.waitForTimeout(6000);
console.log('6 s after tap:', await state());
await page.click('[data-sound]');
await page.waitForTimeout(1200);
console.log('after music off:', await state());
await page.click('[data-sound]');
await page.waitForTimeout(1500);
console.log('after music on:', await state());
const snowMoving = async () => {
  const a = await page.evaluate(() => document.querySelector('[data-snow]').toDataURL().length);
  await page.waitForTimeout(400);
  const b = await page.evaluate(() => document.querySelector('[data-snow]').toDataURL());
  return b.length !== a;
};
console.log('snow moving:', await snowMoving());
await page.click('[data-motion]');
await page.waitForTimeout(300);
console.log('snow moving after pause:', await snowMoving(), '| html class motion-paused:', await page.evaluate(() => document.documentElement.classList.contains('motion-paused')));
console.log(problems.length ? problems : 'no page errors');
await browser.close();
