import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const q = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;

/**
 * Hero: "The lights come alive".
 * Darkness warms, a golden glow spreads from the tree beside her, her photo
 * appears while the camera moves in very slowly, the real tree lights switch
 * on one by one, and the greeting rises line by line.
 */
export function setupHero(reduced: boolean) {
  const hero = q('[data-hero]');
  const frame = q('[data-hero-frame]', hero);
  const parallax = q('[data-hero-parallax]', hero);
  const veil = q('[data-hero-veil]', hero);
  const glow = q('[data-hero-glow]', hero);
  const dim = q('[data-hero-dim]', hero);
  const media = q('[data-hero-media]', hero);
  const content = q('[data-hero-content]', hero);
  const lines = hero.querySelectorAll<HTMLElement>('[data-hero-line]');
  const fades = hero.querySelectorAll<HTMLElement>('[data-hero-fade]');
  const name = q('.hero-name', hero);
  const lights = Array.from(hero.querySelectorAll<HTMLElement>('.hero-light'));

  // waiting state, behind the gift screen
  gsap.set(frame, { autoAlpha: 0 });
  gsap.set(veil, { opacity: 1, scale: 1 });
  gsap.set(lines, { yPercent: 115 });
  gsap.set(fades, { autoAlpha: 0, y: reduced ? 0 : 14 });

  function intro() {
    const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });

    if (reduced) {
      tl.to(veil, { opacity: 0, duration: 0.8 }, 0)
        .to(frame, { autoAlpha: 1, duration: 0.8 }, 0)
        .add(() => hero.classList.add('lights-on'), 0.2)
        .to(lines, { yPercent: 0, duration: 0.01 }, 0)
        .from(lines, { opacity: 0, duration: 0.6 }, 0.3)
        .to(fades, { autoAlpha: 1, duration: 0.6 }, 0.5);
      return tl;
    }

    // light origin = the tree lights beside her head
    const rect = frame.getBoundingClientRect();
    const ox = parseFloat(getComputedStyle(glow).left) || rect.width * 0.62;
    const oy = parseFloat(getComputedStyle(glow).top) || rect.height * 0.27;
    const order = lights
      .map((el) => {
        const r = el.getBoundingClientRect();
        const d = Math.hypot(r.left - ox, r.top - oy);
        return { el, d };
      })
      .sort((a, b) => a.d - b.d);
    const maxD = order[order.length - 1]?.d || 1;

    tl.fromTo(glow, { opacity: 0, scale: 0.22 }, { opacity: 0.95, scale: 1.05, duration: 2.6 }, 0)
      .to(glow, { opacity: 0.38, duration: 2.4, ease: 'sine.inOut' }, 2.6)
      .to(veil, { scale: 3.4, duration: 3.6, ease: 'power2.inOut' }, 0.2)
      .to(veil, { opacity: 0, duration: 2.6, ease: 'power1.in' }, 0.9)
      .fromTo(frame, { autoAlpha: 0 }, { autoAlpha: 1, duration: 2.6 }, 0.35)
      .fromTo(frame, { scale: 1 }, { scale: 1.075, duration: 12, ease: 'sine.out' }, 0.35);

    // the lights switch on one by one, outward from the glow. CSS transitions do the work,
    // so slower phones stay smooth.
    order.forEach(({ el, d }) => {
      el.style.setProperty('--on', `${((d / maxD) * 1.5 + Math.random() * 0.2).toFixed(2)}s`);
    });
    tl.add(() => hero.classList.add('lights-on'), 1.15);

    tl.to(lines, { yPercent: 0, duration: 1.25, ease: 'expo.out', stagger: 0.2 }, 1.7)
      .fromTo(name, { backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0', duration: 2.4, ease: 'sine.inOut' }, 2.3)
      .to(fades, { autoAlpha: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.25 }, 2.5);

    return tl;
  }

  function enableScrollDepth() {
    if (reduced) return;
    gsap
      .timeline({
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 },
      })
      .fromTo(media, { yPercent: 0 }, { yPercent: 22, ease: 'none' }, 0)
      .fromTo(dim, { opacity: 0 }, { opacity: 0.7, ease: 'none' }, 0)
      .fromTo(content, { y: 0, opacity: 1 }, { y: -70, opacity: 0, ease: 'none', duration: 0.6 }, 0.12);

    // gentle depth that follows the mouse (computers only)
    if (window.matchMedia('(pointer: fine)').matches) {
      gsap.set(parallax, { scale: 1.035 });
      const toX = gsap.quickTo(parallax, 'xPercent', { duration: 1.4, ease: 'power3.out' });
      const toY = gsap.quickTo(parallax, 'yPercent', { duration: 1.4, ease: 'power3.out' });
      window.addEventListener('pointermove', (e) => {
        if (window.scrollY > window.innerHeight) return;
        toX(-(e.clientX / window.innerWidth - 0.5) * 1.6);
        toY(-(e.clientY / window.innerHeight - 0.5) * 1.2);
      });
    }
    ScrollTrigger.refresh();
  }

  return { intro, enableScrollDepth };
}
