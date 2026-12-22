/**
 * A music-box "Silent Night" (Franz Gruber, 1818, public domain),
 * synthesised in the browser. No audio file to download.
 *
 * Browsers only allow sound after a tap, so start() must be called
 * inside the "Open your gift" click handler.
 */

// Melody in C major, 6/8 time. [MIDI note, length in eighth notes]
const MELODY: [number, number][] = [
  [67, 1.5], [69, 0.5], [67, 1], [64, 3],
  [67, 1.5], [69, 0.5], [67, 1], [64, 3],
  [74, 2], [74, 1], [71, 3],
  [72, 2], [72, 1], [67, 3],
  [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1],
  [67, 1.5], [69, 0.5], [67, 1], [64, 3],
  [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1],
  [67, 1.5], [69, 0.5], [67, 1], [64, 3],
  [74, 2], [74, 1], [77, 1.5], [74, 0.5], [71, 1],
  [72, 3], [76, 3],
  [72, 1.5], [67, 0.5], [64, 1], [67, 1.5], [65, 0.5], [62, 1],
  [60, 6],
];

// One chord per half bar (a dotted quarter). Root, fifth, third above.
const C = [48, 55, 64];
const G = [43, 50, 59];
const F = [41, 48, 57];
const CHORDS = [C, C, C, C, G, G, C, C, F, F, C, C, F, F, C, C, G, G, C, C, C, G, C, C];

const OCTAVE_UP = 12; // music boxes sing high
const EIGHTH = 0.43; // seconds: slow and gentle
const LOOP_GAP = 4; // eighths of silence before it starts again
const VOLUME = 0.42;

type NoteEvent = { at: number; midi: number; vel: number };

function buildScore(): { events: NoteEvent[]; length: number } {
  const events: NoteEvent[] = [];
  let t = 0;
  for (const [midi, len] of MELODY) {
    events.push({ at: t, midi: midi + OCTAVE_UP, vel: 0.62 });
    t += len;
  }
  CHORDS.forEach((chord, i) => {
    const start = i * 3;
    // a soft broken chord: root, fifth, third
    chord.forEach((n, k) => events.push({ at: start + k, midi: n + OCTAVE_UP, vel: k === 0 ? 0.3 : 0.2 }));
  });
  const total = t + LOOP_GAP;
  return {
    events: events.sort((a, b) => a.at - b.at).map((e) => ({ ...e, at: e.at * EIGHTH })),
    length: total * EIGHTH,
  };
}

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export class MusicBox {
  private ctx?: AudioContext;
  private master?: GainNode;
  private bus?: BiquadFilterNode;
  private loopStart = 0;
  private index = 0;
  private score = buildScore();
  private muted = false;
  private hiddenPause = false;

  get isMuted() {
    return this.muted;
  }

  private started = false;

  /**
   * Builds the (silent, suspended) sound engine ahead of time, when the page is idle.
   * Creating it can take 200 ms+ on some computers, so it must not happen during the tap.
   */
  prepare() {
    if (this.ctx) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC({ latencyHint: 'playback' });
    this.build(this.ctx);
  }

  /** Call from a tap/click. Safe to call more than once. */
  start() {
    this.prepare();
    const ctx = this.ctx;
    if (!ctx || this.started) return;
    this.started = true;
    void ctx.resume();

    const master = this.master!;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(this.muted ? 0 : VOLUME, now + 4);

    this.loopStart = now + 0.35;
    this.index = 0;
    window.setInterval(this.schedule, 60);

    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.visibilityState === 'hidden') {
        this.hiddenPause = true;
        void this.ctx.suspend();
      } else if (this.hiddenPause) {
        this.hiddenPause = false;
        if (!this.muted) void this.ctx.resume();
      }
    });
  }

  private build(ctx: AudioContext) {
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.master = master;

    const bus = ctx.createBiquadFilter();
    bus.type = 'lowpass';
    bus.frequency.value = 6200;
    bus.Q.value = 0.4;
    this.bus = bus;

    const dry = ctx.createGain();
    dry.gain.value = 0.78;
    bus.connect(dry).connect(master);

    const reverb = ctx.createConvolver();
    reverb.buffer = this.impulse(ctx, 3.2);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    bus.connect(reverb).connect(wet).connect(master);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    const { ctx, master } = this;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    if (muted) {
      master.gain.linearRampToValueAtTime(0, now + 0.6);
      window.setTimeout(() => this.muted && void ctx.suspend(), 700);
    } else {
      void ctx.resume().then(() => {
        const t = ctx.currentTime;
        master.gain.setValueAtTime(0, t);
        master.gain.linearRampToValueAtTime(VOLUME, t + 1.2);
      });
    }
  }

  private schedule = () => {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const horizon = ctx.currentTime + 0.35;
    const { events, length } = this.score;
    // never pile up notes after a long pause
    if (this.loopStart + (events[this.index]?.at ?? length) < ctx.currentTime - 0.5) {
      this.loopStart = ctx.currentTime + 0.1;
      this.index = 0;
    }
    while (true) {
      if (this.index >= events.length) {
        this.loopStart += length;
        this.index = 0;
      }
      const e = events[this.index];
      const when = this.loopStart + e.at;
      if (when > horizon) break;
      const human = (Math.random() - 0.5) * 0.016;
      this.note(when + human, e.midi, e.vel * (0.92 + Math.random() * 0.16));
      this.index++;
    }
  };

  /** One plucked music-box tine: a warm fundamental, a soft octave and a tiny metallic "tink". */
  private note(when: number, midi: number, vel: number) {
    const ctx = this.ctx!;
    const f = freq(midi);
    const decay = Math.max(1.3, Math.min(3.6, 3.8 - (midi - 60) * 0.07));
    const out = ctx.createGain();
    out.gain.value = 1;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.6, Math.min(0.6, (midi - 74) / 26));
    out.connect(pan).connect(this.bus!);

    const partial = (ratio: number, gain: number, dur: number, detune = 0) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f * ratio;
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(gain * vel, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(g).connect(out);
      osc.start(when);
      osc.stop(when + dur + 0.05);
    };

    partial(1, 0.32, decay);
    partial(1, 0.09, decay * 0.9, 7); // slight shimmer
    partial(2, 0.07, decay * 0.45);
    partial(5.95, 0.028, 0.16); // the "tink"
  }

  /** A small, warm hall made from noise that fades away (about -60 dB at the end). */
  private impulse(ctx: AudioContext, seconds: number) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    const fade = Math.exp(Math.log(0.001) / length);
    const preDelay = Math.floor(rate * 0.012);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let amp = 1;
      for (let i = preDelay; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * amp;
        amp *= fade;
      }
    }
    return buffer;
  }
}
