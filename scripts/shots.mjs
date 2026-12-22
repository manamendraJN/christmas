// Walks through the whole gift like she would, and saves screenshots.
// Needs the preview server: npx astro preview --port 4321
// Usage: node scripts/shots.mjs [viewportName ...] [--reduced]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4321/';
const OUT = 'shots';
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = {
  phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { width: 768, height: 1024, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  laptop: { width: 1366, height: 820, deviceScaleFactor: 1 },
  desktop: { width: 1920, height: 1080, deviceScaleFactor: 1 },
};

const args = process.argv.slice(2);
const reduced = args.includes('--reduced');
const names = args.filter((a) => !a.startsWith('--'));
const list = names.length ? names : Object.keys(VIEWPORTS);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge', args: ['--autoplay-policy=no-user-gesture-required'] });

for (const name of list) {
  const vp = VIEWPORTS[name];
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.deviceScaleFactor,
    isMobile: vp.isMobile ?? false,
    hasTouch: vp.hasTouch ?? false,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && problems.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));

  const tag = `${name}${reduced ? '-reduced' : ''}`;
  const shot = (step) => page.screenshot({ path: `${OUT}/${tag}-${step}.png` });

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await wait(1200);
  await shot('0-gift');

  await page.click('[data-gift-open]');
  await wait(1700);
  await shot('1a-hero-reveal');
  await wait(reduced ? 1500 : 4300);
  await shot('1b-hero');

  const scrollToSel = async (sel, offset = 0) => {
    await page.evaluate(
      ([s, o]) => {
        const el = document.querySelector(s);
        const y = el.getBoundingClientRect().top + window.scrollY + o;
        window.scrollTo(0, y);
      },
      [sel, offset],
    );
    await wait(1600);
  };

  // half-way out of the hero, to check the scroll depth effect
  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.5));
  await wait(1200);
  await shot('1c-hero-scroll');

  await scrollToSel('#letter', 0);
  await shot('2a-envelope');
  await page.click('[data-seal]');
  await wait(reduced ? 1500 : 5200);
  await scrollToSel('#letter-paper', -40);
  await shot('2b-letter');
  await scrollToSel('#letter-paper', vp.height * 0.6);
  await shot('2c-letter-end');

  await scrollToSel('#wishes', 0);
  await shot('3a-wishes');
  const orns = await page.$$('[data-orn]');
  for (const [i, o] of orns.entries()) {
    await o.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await wait(300);
    await o.click({ force: true }); // they sway gently, so they are never "still"
    await wait(i === 0 ? 1400 : 700);
    if (i === 0) await shot('3b-wish-one');
  }
  await wait(1500);
  await scrollToSel('[data-branch]', -vp.height * 0.15);
  await shot('3c-wishes-all');
  await scrollToSel('[data-wish-photo]', -vp.height * 0.2);
  await shot('3d-wish-photo');

  await scrollToSel('#finale', 0);
  await shot('4a-finale');
  await page.click('[data-star]');
  await wait(reduced ? 1500 : 2000);
  await shot('4b-finale-lighting');
  await wait(reduced ? 500 : 3500);
  await shot('4c-finale-lit');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await wait(1400);
  await shot('4d-finale-end');
  await scrollToSel('[data-poem]', -vp.height * 0.25);
  await wait(600);
  await shot('4e-poem-hidden');
  await page.click('[data-poem-open]');
  await wait(reduced ? 300 : 900);
  await shot('4f-poem-clearing');
  await wait(reduced ? 900 : 3300);
  await shot('4g-poem-open');

  // scroll back up through everything
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(1600);
  await shot('5-back-to-top');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(`\n[${tag}] horizontal overflow: ${overflow}px`);
  console.log(problems.length ? problems.map((p) => '  ' + p).join('\n') : '  no console errors');
  await ctx.close();
}

await browser.close();
