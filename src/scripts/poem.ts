import { gsap } from 'gsap';

/** The hidden poem: words seen through moving water, made clear by one touch. */
export function setupPoem(reduced: boolean) {
  const root = document.querySelector<HTMLElement>('[data-poem]');
  if (!root) return;
  const stage = root.querySelector<HTMLElement>('[data-poem-stage]')!;
  const open = root.querySelector<HTMLButtonElement>('[data-poem-open]')!;
  const text = root.querySelector<HTMLElement>('[data-poem-text]')!;
  const water = Array.from(root.querySelectorAll<HTMLElement>('.poem-water .poem-line'));
  const clear = Array.from(text.querySelectorAll<HTMLElement>('.poem-line'));

  // rings spreading over the water from where she touched it
  const ripple = (x: number, y: number) => {
    for (let i = 0; i < 3; i++) {
      const ring = document.createElement('span');
      ring.className = 'poem-ripple';
      ring.setAttribute('aria-hidden', 'true');
      ring.style.left = `${x}px`;
      ring.style.top = `${y}px`;
      stage.append(ring);
      gsap.fromTo(
        ring,
        { scale: 0.06, opacity: 0.9 },
        {
          scale: 1 + i * 0.35,
          opacity: 0,
          duration: 2.4,
          delay: i * 0.3,
          ease: 'power2.out',
          onComplete: () => ring.remove(),
        },
      );
    }
  };

  open.addEventListener('click', (event) => {
    root.classList.add('is-open');
    open.setAttribute('aria-expanded', 'true');
    text.focus({ preventScroll: true });

    if (reduced) {
      gsap.to(water, { opacity: 0, duration: 0.5 });
      gsap.to(clear, { opacity: 1, duration: 0.8 });
      return;
    }

    // a keyboard press has no position: start the ripples in the middle
    const r = stage.getBoundingClientRect();
    const fromPointer = event.detail > 0;
    ripple(fromPointer ? event.clientX - r.left : r.width / 2, fromPointer ? event.clientY - r.top : r.height / 2);

    // the water calms line by line and each line comes clear
    const tl = gsap.timeline();
    clear.forEach((line, i) => {
      const at = 0.3 + i * 0.55;
      tl.to(water[i], { opacity: 0, duration: 1.2, ease: 'power2.out' }, at).fromTo(
        line,
        { opacity: 0, y: 6, filter: 'blur(8px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.6, ease: 'power2.out', clearProps: 'filter,transform' },
        at + 0.1,
      );
    });
  });
}
