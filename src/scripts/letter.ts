import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';

type Options = {
  reduced: boolean;
  scrollTo: (target: HTMLElement) => void;
  onLayoutChange: () => void;
};

/** Sealed letter: tap the wax seal, the flap opens, the letter rises and the words appear line by line. */
export function setupLetter({ reduced, scrollTo, onLayoutChange }: Options) {
  const root = document.querySelector<HTMLElement>('[data-letter]');
  if (!root) return;
  const seal = root.querySelector<HTMLButtonElement>('[data-seal]')!;
  const envelope = root.querySelector<HTMLElement>('[data-envelope]')!;
  const flap = root.querySelector<HTMLElement>('[data-env-flap]')!;
  const flapShadow = root.querySelector<HTMLElement>('[data-env-flap-shadow]');
  const peek = root.querySelector<HTMLElement>('[data-env-peek]')!;
  const paper = root.querySelector<HTMLElement>('[data-paper]')!;
  const hint = root.querySelector<HTMLElement>('[data-letter-hint]')!;
  const texts = Array.from(paper.querySelectorAll<HTMLElement>('[data-letter-text]'));
  const mark = paper.querySelector<HTMLElement>('.paper-mark');
  let opened = false;

  // The letter takes its full space right away (hidden under the envelope),
  // so nothing on the page moves later while she is reading.
  const reserveSpace = () => {
    gsap.set(paper, { opacity: 0 });
    paper.classList.add('is-open');
    seal.setAttribute('aria-expanded', 'true');
    onLayoutChange();
  };
  const showPaper = () => {
    envelope.hidden = true;
  };

  seal.addEventListener('click', () => {
    if (opened) return;
    opened = true;
    reserveSpace();

    if (reduced) {
      gsap.to([envelope, hint], {
        autoAlpha: 0,
        duration: 0.4,
        onComplete: () => {
          showPaper();
          gsap.fromTo(paper, { opacity: 0 }, { opacity: 1, duration: 0.6 });
          paper.focus({ preventScroll: true });
        },
      });
      return;
    }

    const tl = gsap.timeline();
    tl.to(seal, { scale: 1.12, duration: 0.18, ease: 'power2.out' })
      .to(seal, { y: -26, rotation: -14, scale: 0.85, autoAlpha: 0, duration: 0.5, ease: 'power2.in' })
      .to(hint, { autoAlpha: 0, duration: 0.4 }, '<')
      .to(flap, { rotationX: 180, duration: 0.8, ease: 'power2.inOut' }, '-=0.15')
      .to(flapShadow, { opacity: 0, duration: 0.35, ease: 'power1.out' }, '<')
      .set(flap, { zIndex: 0 }, '-=0.4')
      .to(peek, { yPercent: -46, duration: 0.75, ease: 'power3.out' }, '-=0.25')
      .to(envelope, { y: 40, autoAlpha: 0, duration: 0.55, ease: 'power2.in' }, '+=0.1')
      .add(() => {
        showPaper();
        paper.focus({ preventScroll: true });
        const rect = paper.getBoundingClientRect();
        if (rect.top < 0 || rect.top > window.innerHeight * 0.45) scrollTo(paper);

        const split = SplitText.create(texts, { type: 'lines', mask: 'lines', linesClass: 'letter-line' });
        gsap
          .timeline({ onComplete: () => split.revert() })
          .fromTo(
            paper,
            { opacity: 0, y: 46, scaleY: 0.94, transformOrigin: '50% 0%' },
            { opacity: 1, y: 0, scaleY: 1, duration: 1, ease: 'expo.out' },
          )
          .from(mark, { autoAlpha: 0, scale: 0.6, duration: 0.8, ease: 'power3.out' }, 0.3)
          .from(split.lines, { yPercent: 105, duration: 0.95, ease: 'expo.out', stagger: 0.085 }, 0.45);
      });
  });
}
