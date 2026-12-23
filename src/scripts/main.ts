import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { Snow } from './snow';
import { MusicBox } from './music-box';
import { setupHero } from './hero';
import { setupLetter } from './letter';
import { setupWishes } from './wishes';
import { setupFinale } from './finale';
import { setupPoem } from './poem';

gsap.registerPlugin(ScrollTrigger, SplitText);

const html = document.documentElement;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

window.scrollTo(0, 0);

/* ---------------- smooth scrolling (not with reduced motion) ---------------- */
let lenis: Lenis | null = null;
function startSmoothScroll() {
  if (reduced || lenis) return;
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

function scrollTo(target: HTMLElement) {
  if (lenis) lenis.scrollTo(target, { offset: -32, duration: 1.4 });
  else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

/** If something sits below the bottom of the screen, glide down just enough to show it. */
function bringIntoView(el: HTMLElement, margin = 28) {
  const over = el.getBoundingClientRect().bottom - (window.innerHeight - margin);
  if (over <= 0) return;
  const y = window.scrollY + over;
  if (lenis) lenis.scrollTo(y, { duration: 1.1 });
  else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
}

document.querySelectorAll<HTMLAnchorElement>('[data-scroll-link]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const target = document.querySelector<HTMLElement>(a.getAttribute('href')!);
    if (!target) return;
    e.preventDefault();
    scrollTo(target);
  });
});

/* ---------------- snow ---------------- */
const snow = new Snow($<HTMLCanvasElement>('[data-snow]'));
if (reduced) snow.still();
else snow.start();

/* ---------------- sections ---------------- */
const hero = setupHero(reduced);
// recalculate scroll positions just after the screen has updated, not before
const refresh = () => requestAnimationFrame(() => setTimeout(() => ScrollTrigger.refresh(), 60));
setupLetter({ reduced, scrollTo, onLayoutChange: refresh });
setupWishes(reduced, bringIntoView);
setupPoem(reduced);
const finale = setupFinale({ reduced, scrollTo });

/* ---------------- sections off screen pause their CSS animations ---------------- */
const away = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.target.classList.toggle('is-away', !e.isIntersecting)),
  { rootMargin: '10% 0px' },
);
document.querySelectorAll('main > section').forEach((s) => away.observe(s));

/* ---------------- quiet reveals for the section titles and the arch photo ---------------- */
function setupReveals() {
  if (reduced) return;
  document.fonts.ready.then(() => {
    document.querySelectorAll<HTMLElement>('[data-reveal-title]').forEach((title) => {
      SplitText.create(title, {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit: (self) =>
          gsap.from(self.lines, {
            yPercent: 110,
            duration: 1.1,
            ease: 'expo.out',
            stagger: 0.1,
            scrollTrigger: { trigger: title, start: 'top 86%', once: true },
          }),
      });
    });

    const clip = document.querySelector<HTMLElement>('[data-arch-clip]');
    const inner = document.querySelector<HTMLElement>('[data-arch-inner]');
    const line = document.querySelector<HTMLElement>('[data-arch-line]');
    if (clip && inner && line) {
      gsap
        // trigger on the frame, not on the moving photo, so it starts on time
        .timeline({ scrollTrigger: { trigger: clip.parentElement!, start: 'top 85%', once: true } })
        .fromTo(clip, { yPercent: 100 }, { yPercent: 0, duration: 1.4, ease: 'expo.out' }, 0)
        .fromTo(inner, { yPercent: -100, scale: 1.18 }, { yPercent: 0, scale: 1, duration: 1.4, ease: 'expo.out' }, 0)
        .fromTo(
          line,
          { clipPath: 'inset(100% 0% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: 2, ease: 'power2.inOut' },
          0.3,
        );
    }
    ScrollTrigger.refresh();
  });
}

/* ---------------- controls ---------------- */
const music = new MusicBox();
// record the song in the background straight away, so it is ready when she taps "Open"
window.setTimeout(() => music.record(), 300);
// get the (silent) music engine ready while she reads the gift screen
const whenIdle = (cb: () => void) => {
  // Safari has no requestIdleCallback
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(cb, { timeout: 2500 });
  else setTimeout(cb, 1200);
};
window.addEventListener('load', () => whenIdle(() => music.prepare()), { once: true });
const controls = $('[data-controls]');
const soundBtn = $<HTMLButtonElement>('[data-sound]');
const motionBtn = $<HTMLButtonElement>('[data-motion]');

soundBtn.addEventListener('click', () => {
  const on = soundBtn.getAttribute('aria-pressed') !== 'true';
  soundBtn.setAttribute('aria-pressed', String(on));
  music.start();
  music.setMuted(!on);
});

let motionPaused = false;
motionBtn.addEventListener('click', () => {
  motionPaused = !motionPaused;
  motionBtn.setAttribute('aria-pressed', String(motionPaused));
  html.classList.toggle('motion-paused', motionPaused);
  if (motionPaused) snow.pause();
  else if (!reduced) snow.start();
  finale.setPaused(motionPaused);
  hero.setPaused(motionPaused);
});

/* ---------------- the gift screen ---------------- */
const giftScreen = $('[data-gift]');
const openBtn = $<HTMLButtonElement>('[data-gift-open]');
const giftLight = $('[data-gift-light]');
const giftFades = giftScreen.querySelectorAll<HTMLElement>('[data-gift-fade]');
const main = $('main');
const heroImg = $<HTMLImageElement>('[data-hero-img]');

html.classList.add('is-locked');
main.inert = true;

function photoReady() {
  const decoded = heroImg.complete && heroImg.naturalWidth > 0 ? Promise.resolve() : heroImg.decode().catch(() => {});
  const timeout = new Promise<void>((r) => setTimeout(r, 3500));
  return Promise.race([decoded, timeout]);
}

openBtn.addEventListener(
  'click',
  async () => {
    openBtn.disabled = true;
    music.start(); // must happen inside the tap

    // a small sign that the tap worked while the photo finishes loading
    gsap.to(giftLight, { scale: 1.25, duration: 0.6, ease: 'power2.out' });
    await photoReady();

    const finish = () => {
      giftScreen.hidden = true;
      html.classList.remove('is-locked');
      main.inert = false;
      $<HTMLElement>('#hero-title').focus({ preventScroll: true });
      startSmoothScroll();
      hero.enableScrollDepth();
      setupReveals();
      gsap.to(controls, { autoAlpha: 1, duration: 0.8, delay: reduced ? 0 : 1.5 });
    };

    if (reduced) {
      gsap.to(giftScreen, { autoAlpha: 0, duration: 0.5, onComplete: finish });
      hero.intro();
      return;
    }

    gsap
      .timeline({ onComplete: finish })
      .to(giftFades, { autoAlpha: 0, y: -12, duration: 0.5, ease: 'power2.in', stagger: 0.05 }, 0)
      .to(giftLight, { scale: 9, opacity: 0, duration: 1.6, ease: 'power2.in' }, 0.1)
      .to(giftScreen, { autoAlpha: 0, duration: 1.1, ease: 'power1.inOut' }, 0.55)
      .add(() => {
        hero.intro();
      }, 0.6);
  },
  { once: true },
);
