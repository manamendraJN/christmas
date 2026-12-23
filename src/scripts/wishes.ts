import { gsap } from 'gsap';

/** Four glass ornaments: each tap swings one, lights it from inside, and shows its wish. */
export function setupWishes(reduced: boolean, bringIntoView: (el: HTMLElement) => void) {
  const root = document.querySelector<HTMLElement>('[data-wishes]');
  if (!root) return;
  const ornaments = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-orn]'));
  const wishes = new Map(
    Array.from(root.querySelectorAll<HTMLElement>('[data-wish]')).map((el) => [el.dataset.wish!, el]),
  );
  const waiting = root.querySelector<HTMLElement>('[data-wish-waiting]')!;
  const card = root.querySelector<HTMLElement>('[data-wish-card]')!;
  const done = root.querySelector<HTMLElement>('[data-wish-done]')!;
  const opened = new Set<string>();
  let current: HTMLElement | null = null;

  const show = (key: string) => {
    const next = wishes.get(key);
    if (!next || next === current) return;
    const prev = current ?? waiting;
    current = next;
    gsap.to(prev, { autoAlpha: 0, y: reduced ? 0 : -8, duration: 0.3, ease: 'power2.in' });
    gsap.fromTo(
      next,
      { autoAlpha: 0, y: reduced ? 0 : 14 },
      { autoAlpha: 1, y: 0, duration: 0.7, delay: 0.18, ease: 'power3.out' },
    );
  };

  ornaments.forEach((orn) => {
    const key = orn.dataset.orn!;
    const swing = orn.querySelector<HTMLElement>('[data-orn-swing]')!;
    orn.addEventListener('click', () => {
      orn.classList.add('is-lit');
      orn.setAttribute('aria-pressed', 'true');
      if (!reduced) {
        gsap.killTweensOf(swing);
        gsap.to(swing, {
          keyframes: [
            { rotation: 11, duration: 0.2, ease: 'power2.out' },
            { rotation: -8, duration: 0.42, ease: 'sine.inOut' },
            { rotation: 5, duration: 0.4, ease: 'sine.inOut' },
            { rotation: -2.5, duration: 0.38, ease: 'sine.inOut' },
            { rotation: 0, duration: 0.42, ease: 'sine.out' },
          ],
        });
      }
      show(key);
      if (!opened.has(key)) {
        opened.add(key);
        if (opened.size === ornaments.length) {
          gsap.to(done, { opacity: 1, duration: 0.9, delay: 0.9, ease: 'power2.out' });
        }
      }
      // make sure she can see the wish: glide down if it is below the screen
      const allOpen = opened.size === ornaments.length;
      window.setTimeout(() => bringIntoView(allOpen ? done : card), 150);
    });
  });
}
