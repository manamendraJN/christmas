// Lists what moves on screen (layout shifts) and how long each tap takes.
import { chromium } from 'playwright-core';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4321/';
const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.addInitScript(() => {
  window.__shifts = [];
  window.__events = [];
  const name = (n) => (n ? `${n.nodeName.toLowerCase()}${n.className && typeof n.className === 'string' ? '.' + n.className.split(' ').slice(0, 2).join('.') : ''}` : '?');
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(3), recent: e.hadRecentInput, src: (e.sources || []).map((s) => name(s.node)).join(', ') }))).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__events.push({ type: e.name, dur: Math.round(e.duration), inputDelay: Math.round(e.processingStart - e.startTime), proc: Math.round(e.processingEnd - e.processingStart), paintDelay: Math.round(e.startTime + e.duration - e.processingEnd), target: name(e.target) }))).observe({ type: 'event', buffered: true, durationThreshold: 16 });
});
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.tap('[data-gift-open]');
await page.waitForTimeout(4500);
await page.evaluate(() => window.scrollTo(0, innerHeight * 1.2));
await page.waitForTimeout(1500);
await page.tap('[data-seal]');
await page.waitForTimeout(4000);
console.log(await page.evaluate(() => window.__shifts.filter((s) => s.v > 0.001)));
console.log(await page.evaluate(() => window.__events));
await browser.close();
