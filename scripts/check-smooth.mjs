// Scroll through the whole site and measure smoothness (frame times), on a slowed-down CPU.
// Use: node scripts/check-smooth.mjs [cpu slowdown, default 4] [variant] [laptop|phone]
// phone scrolls the native way, like a finger (the smooth-scroll library leaves touch alone)
// variant switches one feature off to find what costs the most:
//   none | no-snow | no-sway | no-twinkle | no-cue-anim | no-seal-ring | no-orn-sway | no-grain | no-cues | no-shadows | no-blend
// Needs the preview server: npx astro preview --port 4321 --host 127.0.0.1
import { chromium } from 'playwright-core';

const slow = Number(process.argv[2] ?? 4);
const variant = process.argv[3] ?? 'none';
const phone = process.argv[4] === 'phone';

const css = {
  'no-sway': '.orn, .orn-swing, .hero-light::before, .tap-cue, .seal::before, .star-glow { animation: none !important; }',
  'no-twinkle': '.hero-light::before { animation: none !important; }',
  'paused-twinkle': '.hero-light::before { animation-play-state: paused !important; }',
  'no-cue-anim': '.tap-cue { animation: none !important; }',
  'no-seal-ring': '.seal::before { animation: none !important; }',
  'no-orn-sway': '.orn, .orn-swing { animation: none !important; }',
  'no-grain': 'body::after { display: none !important; }',
  'no-cues': '.tap-cue { display: none !important; }',
  'no-shadows': '.orn-ball, .orn-ball::before { box-shadow: none !important; } .tap-cue svg { filter: none !important; } .tap-cue-text { text-shadow: none !important; }',
  'no-blend': '.orn-light, .hero-lights, [class*="hero-"] { mix-blend-mode: normal !important; }',
}[variant] ?? '';

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage(
  phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
    : { viewport: { width: 1366, height: 768 } },
);
const cdp = await page.context().newCDPSession(page);
await page.goto('http://127.0.0.1:4321/');
if (css) await page.addStyleTag({ content: css });
if (variant === 'no-snow') await page.addStyleTag({ content: '.snow { display: none !important; }' });
await page.waitForTimeout(800);
await page.click('[data-gift-open]');
await page.waitForTimeout(4500);
// warm-up pass: the first time each part is drawn costs extra, once
const height = await page.evaluate(() => document.documentElement.scrollHeight);
// scroll like a finger: a steady native scroll, a little each frame, until the end
const nativeScroll = (speed) =>
  page.evaluate(
    (speed) =>
      new Promise((done) => {
        const step = () => {
          const before = window.scrollY;
          window.scrollBy(0, speed);
          if (window.scrollY === before) return done();
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    speed,
  );
if (phone) {
  await nativeScroll(40);
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, 0));
} else {
  await page.mouse.move(683, 400);
  for (let y = 0; y < height; y += 240) { await page.mouse.wheel(0, 240); await page.waitForTimeout(40); }
  await page.waitForTimeout(800);
  for (let y = 0; y < height + 2000; y += 480) { await page.mouse.wheel(0, -480); await page.waitForTimeout(30); }
}
await page.waitForTimeout(1500);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });

// record frame times while scrolling down with the mouse wheel, section by section
await page.evaluate(() => {
  window.__frames = [];
  let last = performance.now();
  const tick = (t) => {
    const section = [...document.querySelectorAll('main > section')].find((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= innerHeight / 2 && r.bottom >= innerHeight / 2;
    });
    window.__frames.push({ dt: t - last, at: section?.id || 'hero' });
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
if (phone) await nativeScroll(12);
else {
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.mouse.move(683, 400);
  for (let y = 0; y < total; y += 120) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(60);
  }
}
await page.waitForTimeout(1500);

const frames = await page.evaluate(() => window.__frames.slice(2));
const by = {};
for (const f of frames) (by[f.at] ??= []).push(f.dt);
const report = {};
for (const [k, list] of Object.entries(by)) {
  const sorted = [...list].sort((a, b) => a - b);
  report[k] = {
    frames: list.length,
    fps: Math.round(1000 / (list.reduce((a, b) => a + b, 0) / list.length)),
    'janky %': Math.round((list.filter((d) => d > 25).length / list.length) * 100),
    'p95 ms': Math.round(sorted[Math.floor(sorted.length * 0.95)]),
  };
}
console.log(`cpu x${slow}, variant: ${variant}, ${phone ? 'phone' : 'laptop'}`);
console.table(report);
await browser.close();
