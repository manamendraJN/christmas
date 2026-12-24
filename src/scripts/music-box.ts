/**
 * A music-box "Silent Night" (Franz Gruber, 1818, public domain),
 * synthesised in the browser. No audio file to download.
 *
 * Browsers only allow sound after a tap, so start() must be called
 * inside the "Open your gift" click handler. prepare() records the song
 * in the background beforehand (see MusicBox).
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

const TAIL = 4.5; // seconds of ringing and echo after the last note, folded back to the start
const OPENING = 14; // seconds: a short first recording, ready almost at once, so the music starts on the tap
const FADE_IN = 1.5; // seconds

type AnyContext = BaseAudioContext;
type Played = { at: number; player: AudioBufferSourceNode };

/** A fixed pseudo-random sequence: both recordings must come out exactly the same. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/**
 * The song is recorded in the background before the tap: the notes and the hall echo
 * are rendered into one looping sound. Playing a finished recording costs almost
 * nothing, so a busy page can never make the music stutter or cut out.
 *
 * The full song takes a few seconds to record (longer on phones), so the first
 * 14 seconds are recorded separately as well, which is ready almost at once. The music
 * starts with that, then moves over to the full song at the same point in the music.
 * Both recordings are made from identical notes, so the switch cannot be heard.
 */
export class MusicBox {
  private ctx?: AudioContext;
  private master?: GainNode;
  private opening?: Promise<AudioBuffer | null>;
  private song?: Promise<AudioBuffer | null>;
  private songReady: AudioBuffer | null = null;
  private score = buildScore();
  // the small human timing and touch of each note, the same in both recordings
  private touch = (() => {
    const rand = seeded(11);
    return this.score.events.map(() => ({ shift: (rand() - 0.5) * 0.016, vel: 0.92 + rand() * 0.16 }));
  })();
  private muted = false;
  private hiddenPause = false;
  private started = false;

  get isMuted() {
    return this.muted;
  }

  /**
   * Starts recording the song in the background. Call it early: the recording takes
   * a few seconds (on the audio thread, not the page), and should be ready by the tap.
   */
  record() {
    if (this.song) return;
    this.opening = this.render(OPENING).catch(() => null);
    this.song = this.render(this.score.length + TAIL)
      .then((b) => (this.songReady = this.fold(b)))
      .catch(() => null);
  }

  /**
   * Builds the (silent, suspended) sound engine ahead of time, when the page is idle.
   * Creating it can take 200 ms+ on some computers, so it must not happen during the tap.
   */
  prepare() {
    this.record();
    if (this.ctx) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC({ latencyHint: 'playback' }));
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.master = master;
  }

  /** Call from a tap/click. Safe to call more than once. */
  start() {
    this.prepare();
    const ctx = this.ctx;
    if (!ctx || this.started) return;
    this.started = true;
    void ctx.resume();

    const master = this.master!;
    const play = (buffer: AudioBuffer, loop: boolean, at: number, offset = 0): Played => {
      const player = ctx.createBufferSource();
      player.buffer = buffer;
      player.loop = loop;
      player.connect(master);
      player.start(at, offset);
      return { at: at - offset, player };
    };
    const fadeIn = (at: number) => {
      master.gain.cancelScheduledValues(at);
      master.gain.setValueAtTime(0, at);
      master.gain.linearRampToValueAtTime(this.muted ? 0 : VOLUME, at + FADE_IN);
    };

    // the full song is already recorded: just play it
    if (this.songReady) {
      const at = ctx.currentTime + 0.05;
      play(this.songReady, true, at);
      fadeIn(at);
      return this.watchVisibility();
    }

    // otherwise begin with the opening the moment it is ready, then move to the full song
    let first: Played | null = null;
    void this.opening?.then((opening) => {
      if (!opening || this.songReady) return;
      const at = ctx.currentTime + 0.05;
      first = play(opening, false, at);
      fadeIn(at);
    });
    void this.song?.then((song) => {
      if (!song) return;
      const now = ctx.currentTime + 0.1;
      if (!first) {
        play(song, true, now);
        fadeIn(now);
        return;
      }
      // the start of the full song also carries the echo of its end (for the loop),
      // so it only matches the opening after TAIL seconds
      const at = Math.max(now, first.at + TAIL);
      const offset = Math.min(at - first.at, OPENING);
      if (offset < OPENING) first.player.stop(at);
      play(song, true, offset < OPENING ? at : now, offset);
    });

    this.watchVisibility();
  }

  private watchVisibility() {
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

  /** Records the first `seconds` of the song, with its echo. */
  private async render(seconds: number): Promise<AudioBuffer> {
    const OAC =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    // 24 kHz is plenty for a music box behind a 6.2 kHz soft filter: quicker to record, small to keep
    let off: OfflineAudioContext;
    try {
      off = new OAC(2, Math.ceil(seconds * 24000), 24000);
    } catch {
      off = new OAC(2, Math.ceil(seconds * 44100), 44100);
    }

    const bus = this.hall(off);
    this.score.events.forEach((e, i) => {
      const when = 0.02 + e.at + this.touch[i].shift;
      if (when < seconds) this.note(off, bus, when, e.midi, e.vel * this.touch[i].vel);
    });
    return off.startRendering();
  }

  /** Folds the ringing after the loop's end back onto its start, so the loop has no seam. */
  private fold(rendered: AudioBuffer) {
    const rate = rendered.sampleRate;
    const loopLength = Math.round(this.score.length * rate);
    const song = new AudioBuffer({ numberOfChannels: 2, length: loopLength, sampleRate: rate });
    for (let ch = 0; ch < 2; ch++) {
      const from = rendered.getChannelData(ch);
      const to = song.getChannelData(ch);
      to.set(from.subarray(0, loopLength));
      for (let i = loopLength; i < from.length; i++) to[i - loopLength] += from[i];
    }
    return song;
  }

  /** Soft filter plus a small warm hall; returns the input to send notes into. */
  private hall(ctx: AnyContext) {
    const bus = ctx.createBiquadFilter();
    bus.type = 'lowpass';
    bus.frequency.value = 6200;
    bus.Q.value = 0.4;

    const dry = ctx.createGain();
    dry.gain.value = 0.78;
    bus.connect(dry).connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = this.impulse(ctx, 3.2);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    bus.connect(reverb).connect(wet).connect(ctx.destination);
    return bus;
  }

  /** One plucked music-box tine: a warm fundamental, a soft octave and a tiny metallic "tink". */
  private note(ctx: AnyContext, bus: AudioNode, when: number, midi: number, vel: number) {
    const f = freq(midi);
    const decay = Math.max(1.3, Math.min(3.6, 3.8 - (midi - 60) * 0.07));
    const out = ctx.createGain();
    out.gain.value = 1;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.6, Math.min(0.6, (midi - 74) / 26));
    out.connect(pan).connect(bus);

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
  private impulse(ctx: AnyContext, seconds: number) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    const fade = Math.exp(Math.log(0.001) / length);
    const preDelay = Math.floor(rate * 0.012);
    const rand = seeded(23); // the same hall in both recordings
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let amp = 1;
      for (let i = preDelay; i < length; i++) {
        data[i] = (rand() * 2 - 1) * amp;
        amp *= fade;
      }
    }
    return buffer;
  }
}
