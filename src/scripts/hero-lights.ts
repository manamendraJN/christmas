import lightData from '../content/lights.json';

/**
 * The real tree lights in the hero photo, twinkling.
 * All of them are drawn on one canvas: 71 separately animated elements made
 * scrolling stutter, one canvas layer does not. Same look and timing as before:
 * each light breathes between dim and bright on its own slow rhythm.
 */

type Light = {
  x: number;
  y: number; // position on the tall (phone) photo
  wy?: number; // position on the wide photo; missing = hidden there
  size: number;
  dur: number; // seconds for one dim-to-bright swing
  delay: number;
  on: number; // seconds after "switch on" when this light comes alive
};

const WIDE = '(min-aspect-ratio: 1/1)';
const FADE_IN = 0.7;

// A fixed pseudo-random sequence so every visit looks the same.
let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const easeInOut = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);

function makeSprite() {
  const s = 96;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,248,232,1)');
  grad.addColorStop(0.11, 'rgba(255,218,158,0.9)');
  grad.addColorStop(0.28, 'rgba(255,176,96,0.42)');
  grad.addColorStop(0.52, 'rgba(255,140,60,0.12)');
  grad.addColorStop(0.7, 'rgba(255,140,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

export class HeroLights {
  private ctx: CanvasRenderingContext2D;
  private sprite = makeSprite();
  private lights: Light[];
  private w = 0;
  private h = 0;
  private dpr = 1;
  private wide = false;
  private raf = 0;
  private running = false;
  private onScreen = true;
  private paused = false;
  private onAt = -1; // time the lights were switched on, -1 = still dark
  private drawnAt = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private reduced: boolean,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.lights = lightData.lights.map((l) => ({
      x: l.x,
      y: l.y,
      wy: (l as { wy?: number }).wy,
      size: l.s,
      dur: 2.4 + rand() * 2.8,
      delay: -rand() * 5,
      on: 0,
    }));
    this.resize();
    new ResizeObserver(() => {
      this.resize();
      this.draw(this.now());
    }).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
      this.sync();
    }).observe(canvas);
    document.addEventListener('visibilitychange', () => this.sync());
  }

  private now() {
    return performance.now() / 1000;
  }

  private resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.max(1, Math.round(this.w * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.h * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.wide = window.matchMedia(WIDE).matches;
  }

  /** Where a light sits on the canvas, or null when this photo does not show it. */
  private place(l: Light) {
    const y = this.wide ? l.wy : l.y;
    if (y === undefined) return null;
    return { x: l.x * this.w, y: y * this.h };
  }

  /**
   * Switch the lights on, one by one outward from a point (in canvas pixels).
   * With no point they all come on together.
   */
  switchOn(origin?: { x: number; y: number }) {
    if (origin && !this.reduced) {
      const d = this.lights.map((l) => {
        const p = this.place(l);
        return p ? Math.hypot(p.x - origin.x, p.y - origin.y) : 0;
      });
      const maxD = Math.max(1, ...d);
      this.lights.forEach((l, i) => (l.on = (d[i] / maxD) * 1.5 + Math.random() * 0.2));
    }
    this.onAt = this.now();
    this.sync();
    this.draw(this.onAt);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.sync();
  }

  private sync() {
    const should =
      this.onAt >= 0 && this.onScreen && !this.paused && !this.reduced && document.visibilityState === 'visible';
    if (should && !this.running) {
      this.running = true;
      this.loop();
    } else if (!should && this.running) {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }
  }

  private loop = () => {
    this.raf = requestAnimationFrame(() => {
      if (!this.running) return;
      // the twinkle is a slow 2-5 second breath: about 30 redraws a second look the same
      // and leave more of each frame for smooth scrolling
      const t = this.now();
      if (t - this.drawnAt > 0.03) {
        this.drawnAt = t;
        this.draw(t);
      }
      this.loop();
    });
  };

  private draw(t: number) {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.onAt < 0) return;

    for (const l of this.lights) {
      const p = this.place(l);
      if (!p) continue;

      let alpha = 1;
      let scale = 1;
      if (!this.reduced) {
        // switching on: a 0.7s fade, like the old CSS transition
        const since = t - this.onAt - l.on;
        if (since <= 0) continue;
        const fade = since < FADE_IN ? easeOut(since / FADE_IN) : 1;

        // twinkle: there and back, dim to bright (0.2 → 0.85 → 1, size 0.7 → 1.12)
        const cycle = (t - l.delay) / l.dur;
        const k = Math.floor(cycle);
        let f = cycle - k;
        if (k % 2) f = 1 - f;
        const glow =
          f < 0.6 ? 0.2 + 0.65 * easeInOut(f / 0.6) : 0.85 + 0.15 * easeInOut((f - 0.6) / 0.4);
        alpha = glow * fade;
        scale = 0.7 + 0.42 * easeInOut(f);
      }

      const d = l.size * 0.023 * this.w * scale;
      ctx.globalAlpha = alpha;
      ctx.drawImage(this.sprite, p.x - d / 2, p.y - d / 2, d, d);
    }
    ctx.globalAlpha = 1;
  }
}
