import { gsap } from 'gsap';

type Light = {
  u: number; // 0 top .. 1 bottom
  angle: number;
  radius: number; // 0..1 of cone radius at this height
  size: number;
  hue: 0 | 1 | 2; // warm, gold, pale
  tw: number;
  ph: number;
};

type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number };

const COLORS = [
  [255, 196, 128],
  [255, 222, 170],
  [255, 242, 222],
];

/** A slowly turning cone of tiny warm lights, drawn on a canvas. */
class LightTree {
  private ctx: CanvasRenderingContext2D;
  private lights: Light[] = [];
  private sparks: Spark[] = [];
  private sprites: HTMLCanvasElement[];
  private sparkSprite: HTMLCanvasElement;
  private apex = 0; // y of the tree top, just under the star
  private w = 0;
  private h = 0;
  private dpr = 1;
  private raf = 0;
  private last = 0;
  private time = 0;
  private spin = 0;
  private running = false;
  private onScreen = false;
  private paused = false;
  progress = { p: 0 }; // 0 dark .. 1 fully lit (climbs from the base)

  constructor(
    private canvas: HTMLCanvasElement,
    private reduced: boolean,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.sprites = COLORS.map((c) => this.makeSprite(c));
    this.sparkSprite = this.makeSprite([255, 226, 172]);
    this.build();
    this.resize();
    new ResizeObserver(() => {
      this.resize();
      this.draw(0);
    }).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
      this.sync();
    }).observe(canvas);
    document.addEventListener('visibilitychange', () => this.sync());
  }

  private makeSprite([r, g2, b]: number[]) {
    const s = 48;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255,250,240,1)');
    grad.addColorStop(0.12, `rgba(${r},${g2},${b},0.95)`);
    grad.addColorStop(0.38, `rgba(${r},${g2},${b},0.26)`);
    grad.addColorStop(1, `rgba(${r},${g2},${b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    return c;
  }

  private build() {
    const add = (n: number, turns: number, offset: number, hue: 0 | 1 | 2, size: number) => {
      for (let i = 0; i < n; i++) {
        const u = 0.04 + (i / (n - 1)) * 0.96;
        this.lights.push({
          u,
          angle: u * turns * Math.PI * 2 + offset,
          radius: 1,
          size: size * (0.8 + Math.random() * 0.45),
          hue,
          tw: 1.2 + Math.random() * 2.2,
          ph: Math.random() * Math.PI * 2,
        });
      }
    };
    add(230, 6.5, 0, 0, 1);
    add(150, 6.5, Math.PI, 1, 0.85);
    for (let i = 0; i < 60; i++) {
      this.lights.push({
        u: 0.08 + Math.random() * 0.9,
        angle: Math.random() * Math.PI * 2,
        radius: 0.3 + Math.random() * 0.6,
        size: 0.7 + Math.random() * 0.5,
        hue: 2,
        tw: 1.5 + Math.random() * 3,
        ph: Math.random() * Math.PI * 2,
      });
    }
  }

  private resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // the star is centred 2.75rem from the top of the stage (see Finale.astro)
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    this.apex = rem * 2.75 + rem * 1.7;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.sync();
  }

  private sync() {
    const should = this.onScreen && !this.paused && !this.reduced && document.visibilityState === 'visible';
    if (should && !this.running) {
      this.running = true;
      this.last = performance.now();
      this.loop();
    } else if (!should && this.running) {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }
    if (!this.running) this.draw(0);
  }

  private loop = () => {
    this.raf = requestAnimationFrame((now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.draw(dt);
      this.loop();
    });
  };

  burst(x: number, y: number) {
    if (this.reduced) return;
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 120;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 20,
        life: 0,
        max: 1.2 + Math.random() * 1.4,
        size: 0.6 + Math.random() * 1.2,
      });
    }
  }

  draw(dt: number) {
    const { ctx, w, h } = this;
    this.time += dt;
    this.spin += dt * 0.16;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    const cx = w / 2;
    const top = this.apex;
    const height = Math.max(120, h - top - 18);
    const R = Math.min(w * 0.42, height * 0.4);
    const p = this.progress.p;

    // warm floor glow under the tree once it is lit
    if (p > 0) {
      const gx = cx;
      const gy = top + height - R * 0.18;
      const gr = Math.min(R * 1.05, w * 0.48);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(1, 0.22);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, gr);
      g.addColorStop(0, `rgba(255,190,120,${0.2 * p})`);
      g.addColorStop(1, 'rgba(255,190,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, gr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const l of this.lights) {
      const a = l.angle + this.spin;
      const r = l.u * R * l.radius;
      const x = cx + Math.sin(a) * r;
      const y = top + l.u * height + Math.cos(a) * r * 0.08;
      const z = Math.cos(a); // -1 back .. 1 front
      const front = (z + 1) / 2;

      // the light climbs from the base (u=1) to the star (u=0)
      const climb = 1 - l.u;
      const lit = p >= 1 ? 1 : Math.max(0, Math.min(1, (p * 1.08 - climb) / 0.06));
      const edge = p > 0 && p < 1 ? Math.max(0, 1 - Math.abs(p * 1.08 - climb) / 0.05) : 0;
      const twinkle = 0.72 + 0.28 * Math.sin(this.time * l.tw + l.ph);
      const base = 0.07 + 0.05 * Math.sin(this.time * 0.8 + l.ph);
      const alpha = (base * (1 - lit) + lit * twinkle) * (0.3 + 0.7 * front) + edge * 0.6;
      if (alpha < 0.01) continue;

      const size = (3.2 + l.size * 4.2) * (0.7 + 0.45 * front) * (1 + edge * 0.8);
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(this.sprites[l.hue], x - size, y - size, size * 2, size * 2);
    }

    // golden sparks from the star
    if (this.sparks.length) {
      for (const s of this.sparks) {
        s.life += dt;
        s.vy += 30 * dt;
        s.vx *= 1 - dt * 0.9;
        s.vy *= 1 - dt * 0.9;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const k = 1 - s.life / s.max;
        if (k <= 0) continue;
        ctx.globalAlpha = k * 0.9;
        ctx.drawImage(this.sparkSprite, s.x - s.size * 4, s.y - s.size * 4, s.size * 8, s.size * 8);
      }
      this.sparks = this.sparks.filter((s) => s.life < s.max);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

type Options = { reduced: boolean; scrollTo: (target: HTMLElement) => void };

export function setupFinale({ reduced, scrollTo }: Options) {
  const root = document.querySelector<HTMLElement>('[data-finale]');
  if (!root) return { setPaused: (_: boolean) => {} };
  const canvas = root.querySelector<HTMLCanvasElement>('[data-tree-canvas]')!;
  const star = root.querySelector<HTMLButtonElement>('[data-star]')!;
  const glow = root.querySelector<HTMLElement>('[data-star-glow]')!;
  const hint = root.querySelector<HTMLElement>('[data-finale-hint]')!;
  const message = root.querySelector<HTMLElement>('[data-finale-message]')!;
  const items = root.querySelectorAll<HTMLElement>('[data-finale-item]');
  const replay = root.querySelector<HTMLButtonElement>('[data-replay]')!;

  const tree = new LightTree(canvas, reduced);
  gsap.set(items, { autoAlpha: 0, y: reduced ? 0 : 18 });
  let lit = false;

  star.addEventListener('click', () => {
    if (lit) return;
    lit = true;
    star.setAttribute('aria-pressed', 'true');

    const reveal = () => {
      star.classList.add('is-lit');
      const sr = star.getBoundingClientRect();
      const cr = canvas.getBoundingClientRect();
      tree.burst(sr.left + sr.width / 2 - cr.left, sr.top + sr.height / 2 - cr.top);
      gsap.fromTo(glow, { opacity: 0.9, scale: 0.3 }, { opacity: 0.85, scale: 1, duration: 1.6, ease: 'expo.out' });
      gsap.to(items, {
        autoAlpha: 1,
        y: 0,
        duration: reduced ? 0.6 : 1.1,
        ease: 'power3.out',
        stagger: reduced ? 0 : 0.28,
        delay: reduced ? 0 : 0.5,
      });
      const rect = message.getBoundingClientRect();
      if (rect.bottom > window.innerHeight) window.setTimeout(() => scrollTo(message), reduced ? 0 : 900);
    };

    gsap.to(hint, { autoAlpha: 0, duration: 0.4 });
    if (reduced) {
      tree.progress.p = 1;
      tree.draw(0);
      reveal();
      return;
    }
    gsap
      .timeline()
      .to(glow, { opacity: 0.5, scale: 0.6, duration: 0.5, ease: 'power2.out' })
      .to(tree.progress, { p: 1, duration: 3, ease: 'power1.inOut' }, 0.15)
      .add(reveal, '-=0.15');
  });

  replay.addEventListener('click', () => {
    window.scrollTo(0, 0);
    window.location.reload();
  });

  return { setPaused: (paused: boolean) => tree.setPaused(paused) };
}
