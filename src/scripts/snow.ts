/**
 * Soft snow on one fixed canvas, in three depths:
 * far (small, slow, dim), middle, and near (large, soft, out of focus).
 * Near flakes react more to scrolling and to the mouse, which gives depth.
 */
type Flake = {
  x: number;
  y: number;
  r: number;
  speed: number;
  sway: number;
  freq: number;
  phase: number;
  alpha: number;
  depth: number; // 0 far .. 1 near
  sprite: 0 | 1;
};

const LAYERS = [
  { share: 0.58, r: [0.7, 1.5], speed: [14, 28], alpha: [0.35, 0.6], depth: 0.15, sprite: 0 as const },
  { share: 0.32, r: [1.6, 2.6], speed: [28, 50], alpha: [0.55, 0.85], depth: 0.5, sprite: 0 as const },
  { share: 0.1, r: [4.5, 9], speed: [55, 85], alpha: [0.14, 0.3], depth: 1, sprite: 1 as const },
];

const between = (a: number, b: number) => a + Math.random() * (b - a);

function makeSprite(size: number, soft: boolean) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  if (soft) {
    grad.addColorStop(0, 'rgba(255,248,236,0.9)');
    grad.addColorStop(0.45, 'rgba(255,244,228,0.45)');
    grad.addColorStop(1, 'rgba(255,240,220,0)');
  } else {
    grad.addColorStop(0, 'rgba(255,251,244,1)');
    grad.addColorStop(0.5, 'rgba(255,248,236,0.8)');
    grad.addColorStop(1, 'rgba(255,246,232,0)');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/** A soft camera-lens light: brighter rim, gentle centre, like real out-of-focus bulbs. */
function makeBokeh(size: number, [r, g, b]: number[]) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d')!;
  const grad = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.85)`);
  grad.addColorStop(0.62, `rgba(${r},${g},${b},0.8)`);
  grad.addColorStop(0.8, `rgba(${r},${g},${b},0.55)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, size, size);
  return c;
}

type Glow = { x: number; y: number; r: number; vx: number; vy: number; alpha: number; phase: number; sprite: number };

const BOKEH_COLORS = [
  [255, 190, 105], // candle
  [255, 216, 150], // champagne
  [255, 166, 92], // amber
  [235, 128, 118], // soft rose, from the burgundy
];

export class Snow {
  private ctx: CanvasRenderingContext2D;
  private flakes: Flake[] = [];
  private glows: Glow[] = [];
  private bokeh = BOKEH_COLORS.map((c) => makeBokeh(128, c));
  private sprites: HTMLCanvasElement[];
  private w = 0;
  private h = 0;
  private dpr = 1;
  private raf = 0;
  private last = 0;
  private time = 0;
  private running = false;
  private stillMode = false;
  private lastScroll = 0;
  private mouseX = 0;
  private mouseTarget = 0;
  private visible = true;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: true })!;
    this.sprites = [makeSprite(64, false), makeSprite(96, true)];
    this.resize();
    this.lastScroll = window.scrollY;

    let lastW = window.innerWidth;
    window.addEventListener('resize', () => {
      // ignore phone address-bar height changes; only redo on real resizes
      if (Math.abs(window.innerWidth - lastW) > 2 || this.canvas.clientHeight > this.h + 120) {
        lastW = window.innerWidth;
        this.resize();
        if (!this.running) this.drawFrame(0);
      }
    });

    if (window.matchMedia('(pointer: fine)').matches) {
      window.addEventListener('pointermove', (e) => {
        this.mouseTarget = (e.clientX / window.innerWidth - 0.5) * 2;
      });
    }

    document.addEventListener('visibilitychange', () => {
      this.visible = document.visibilityState === 'visible';
      if (this.visible && this.running) this.loop();
    });
  }

  private resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = this.canvas.clientWidth || window.innerWidth;
    this.h = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // a few big soft lights, far behind the snow
    const glowCount = Math.round(Math.min(8, Math.max(4, (this.w * this.h) / 150000)));
    this.glows = Array.from({ length: glowCount }, () => ({
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      r: between(16, 46) * (this.w < 600 ? 0.8 : 1),
      vx: between(-3, 3),
      vy: between(-7, -2),
      alpha: between(0.1, 0.2),
      phase: Math.random() * Math.PI * 2,
      sprite: Math.floor(Math.random() * BOKEH_COLORS.length),
    }));

    const count = Math.round(Math.min(200, Math.max(50, (this.w * this.h) / 9000)));
    this.flakes = [];
    for (const layer of LAYERS) {
      const n = Math.round(count * layer.share);
      for (let i = 0; i < n; i++) {
        this.flakes.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h,
          r: between(layer.r[0], layer.r[1]),
          speed: between(layer.speed[0], layer.speed[1]),
          sway: between(6, 22) * (0.5 + layer.depth),
          freq: between(0.25, 0.7),
          phase: Math.random() * Math.PI * 2,
          alpha: between(layer.alpha[0], layer.alpha[1]),
          depth: layer.depth,
          sprite: layer.sprite,
        });
      }
    }
  }

  /** Start falling. */
  start() {
    this.stillMode = false;
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.loop();
  }

  /** Stop and keep the current frame on screen. */
  pause() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** For reduced motion: one calm, still frame. */
  still() {
    this.pause();
    this.stillMode = true;
    this.drawFrame(0);
  }

  private loop = () => {
    cancelAnimationFrame(this.raf);
    if (!this.running || !this.visible) return;
    this.raf = requestAnimationFrame((now) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.drawFrame(dt);
      this.loop();
    });
  };

  private drawFrame(dt: number) {
    const { ctx, w, h } = this;
    this.time += dt;

    const scroll = window.scrollY;
    const scrollDelta = this.stillMode ? 0 : Math.max(-120, Math.min(120, scroll - this.lastScroll));
    this.lastScroll = scroll;
    this.mouseX += (this.mouseTarget - this.mouseX) * Math.min(1, dt * 2.5);

    ctx.clearRect(0, 0, w, h);

    // the lights stay hidden over her photo at the top, and fade in as she scrolls
    const glowFade = Math.min(1, Math.max(0, (scroll - h * 0.35) / (h * 0.65)));
    if (glowFade > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (const g of this.glows) {
        if (dt > 0) {
          g.x += g.vx * dt;
          g.y += g.vy * dt - scrollDelta * 0.06;
          if (g.y < -g.r * 2) { g.y = h + g.r * 2; g.x = Math.random() * w; }
          else if (g.y > h + g.r * 2) { g.y = -g.r * 2; g.x = Math.random() * w; }
          if (g.x < -g.r * 2) g.x = w + g.r * 2;
          else if (g.x > w + g.r * 2) g.x = -g.r * 2;
        }
        const breathe = 0.75 + 0.25 * Math.sin(this.time * 0.35 + g.phase);
        ctx.globalAlpha = g.alpha * breathe * glowFade;
        const d = g.r * 2;
        ctx.drawImage(this.bokeh[g.sprite], g.x + this.mouseX * 8 - g.r, g.y - g.r, d, d);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    for (const f of this.flakes) {
      if (dt > 0) {
        f.y += f.speed * dt - scrollDelta * (0.12 + f.depth * 0.45);
        f.x += Math.sin(this.time * f.freq + f.phase) * f.sway * dt + 6 * dt;
        if (f.y > h + 12) {
          f.y = -12;
          f.x = Math.random() * w;
        } else if (f.y < -14) {
          f.y = h + 10;
          f.x = Math.random() * w;
        }
        if (f.x > w + 12) f.x = -12;
        else if (f.x < -12) f.x = w + 12;
      }
      const px = f.x + this.mouseX * f.depth * 22;
      const size = f.r * (f.sprite ? 3.2 : 2.6);
      ctx.globalAlpha = f.alpha;
      ctx.drawImage(this.sprites[f.sprite], px - size / 2, f.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }
}
