// Loading speed on a simulated mid-range phone (4x slower CPU, ~10 Mbps 4G).
import { chromium } from 'playwright-core';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4321/';
const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 90, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await page.addInitScript(() => {
  window.__perf = { lcp: 0, cls: 0, long: 0, inp: 0 };
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__perf.lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__perf.cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
  window.__perf.tasks = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__perf.long += e.duration; window.__perf.tasks.push(`${Math.round(e.startTime)}:${Math.round(e.duration)}`); })).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => {
    // only the events that count as a real tap response (INP)
    if (!['pointerdown', 'pointerup', 'click', 'keydown', 'keyup'].includes(e.name)) return;
    if (e.duration > window.__perf.inp) {
      window.__perf.inp = e.duration;
      window.__perf.slowest = `${e.name} on ${e.target?.className || e.target?.nodeName} (waited ${Math.round(e.processingStart - e.startTime)} ms, handler ${Math.round(e.processingEnd - e.processingStart)} ms)`;
    }
  })).observe({ type: 'event', buffered: true, durationThreshold: 16 });
});
const t0 = Date.now();
await page.goto(BASE, { waitUntil: 'load' });
const loadMs = Date.now() - t0;
await page.waitForTimeout(3000); // she reads the gift screen first
const before = await page.evaluate(() => ({ ...window.__perf }));
const tapOpen = await page.evaluate(() => Math.round(performance.now()));
await page.tap('[data-gift-open]');
await page.waitForTimeout(4000);
await page.evaluate(() => window.scrollTo(0, innerHeight * 1.2));
await page.waitForTimeout(1500);
const tapSeal = await page.evaluate(() => Math.round(performance.now()));
await page.tap('[data-seal]');
await page.waitForTimeout(3000);
const after = await page.evaluate(() => ({ ...window.__perf }));
const bytes = await page.evaluate(() => performance.getEntriesByType('resource').reduce((s, r) => s + (r.transferSize || 0), 0) + (performance.getEntriesByType('navigation')[0]?.transferSize || 0));
console.log({
  'page load (s)': (loadMs / 1000).toFixed(2),
  'LCP (s)': (before.lcp / 1000).toFixed(2),
  'CLS before tap': before.cls.toFixed(3),
  'CLS after taps': after.cls.toFixed(3),
  'slowest tap response (ms)': Math.round(after.inp),
  'slowest tap was': after.slowest,
  'long tasks total (ms)': Math.round(after.long),
  'downloaded (KB)': Math.round(bytes / 1024),
});
if (process.env.TASKS) console.log({ tapOpen, tapSeal, longTasks: after.tasks.join(' ') });
await browser.close();
