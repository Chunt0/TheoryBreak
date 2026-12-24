// A resynthesizer rack module, after Hologram Electronics' Infinite Jets and its manual.
// It listens for notes, samples each one, and sustains it as a new sound on one of two
// sampler channels (A and B) that take turns, sound together (Poly), or are played from
// two footswitches (Manual). Ten voices in four styles:
//
//   Blur (0, +1, −1, ±1)  freezes the frequencies of a note or chord, without its attack
//                         or decay, and mixes in octaves of it
//   Synth (A, B)          finds the notes in the sample and plays them on a hard digital
//                         synth, or an airy chorused pad, through a low-pass filter
//   Glitch (A, B)         loops the first moments of each note at one of four lengths, or
//                         stores loops in six blocks at random and jumps between them
//   Swell (A, B)          no sampling: a volume envelope on what you play, B with a fuzz
//
// Envelope Shape and Time shape each channel's volume; Dimension means something else in
// each voice (space, filter, loop length, block) and can be moved by an LFO, an envelope
// or a recorded turn of the knob. Drive, Tone, Dry and Master Volume come last.
//
// The manual gives no internals or numbers, so the times, lengths, ranges and algorithms
// here are this module's own: the frozen note is a bank of sines at the peaks of its
// spectrum, which holds a chord for ever without an audible loop.

import { BLOCK, HIGH, Mod, TAU, blep, ftanh, onePole, rand, type RackView } from './base';
import { JETS_EXP_IDS, MOVE_RATE, jetsRate, jetsShape, jetsTime, type ModuleType } from './modules';
import { fft } from './visual';

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Footswitch presses and releases, and the calibrate button, sent as the hidden `cmd` param (sequence × 8 + command). */
export const J_A = 1, J_A_UP = 2, J_B = 3, J_B_UP = 4, J_CAL = 5;

const POLY = 0, MONO = 1, MANUAL = 2; // Trigger Mode
const TOGGLE = 0, LATCH = 1; // footswitch modes (2 = momentary)
const SQUARE = 2, RANDOM = 5; // Envelope Shape
/** voices: 0–3 Blur, 4–5 Synth, 6 Glitch A, 7 Glitch B, 8–9 Swell */
const SYNTH_A = 4, SYNTH_B = 5, GLITCH_A = 6, GLITCH_B = 7, SWELL_A = 8, SWELL_B = 9;
const BLUR = 0, SYNTH = 1, LOOP = 2;
const kindOf = (v: number): number => (v < SYNTH_A ? BLUR : v < GLITCH_A ? SYNTH : LOOP);

/** Glitch A's four loop lengths, seconds */
export const GLITCH_LENGTHS = [0.06, 0.12, 0.24, 0.48];
const LOOP_MAX = 0.5;
/** each voice's Blur mix: the note, an octave up, an octave down */
const OCTAVES = [[1, 0, 0], [0.8, 0.5, 0], [0.8, 0, 0.6], [0.7, 0.4, 0.5]];
const PARTIALS = 56;
const NOTES = 6;
/** with Envelope Time on ∞, how long a shape's attack and decay take, seconds */
const INF_FADE = 1;
const POOL = 6;
/** how far the level must jump to be a new note: any less, and a held low chord's own beating sets it off */
const JUMP = 1.7;
/** a second press this soon clears a latched note, seconds */
const DOUBLE = 0.35;

/** One cycle of an envelope or LFO shape, 0–1 (random is held by its owner). */
function shapeAt(z: number, t: number, held: number): number {
  switch (z) {
    case 0: return 1 - t;
    case 1: return t < 0.5 ? 2 * t : 2 - 2 * t;
    case SQUARE: return 1;
    case 3: return 0.5 - 0.5 * Math.cos(TAU * t);
    case 4: return t;
    default: return held;
  }
}
/** A shape over and over: square needs an off half to be heard. */
const cycleAt = (z: number, t: number, held: number): number => (z === SQUARE ? (t < 0.5 ? 1 : 0) : shapeAt(z, t, held));
/** Only the attack portion of a shape, then held open. x = time over Envelope Time. */
function attackAt(z: number, x: number, held: number): number {
  switch (z) {
    case 1: return Math.min(1, 2 * x);
    case 3: return x >= 0.5 ? 1 : 0.5 - 0.5 * Math.cos(TAU * x);
    case 4: return Math.min(1, x);
    case RANDOM: return held;
    default: return 1;
  }
}

/** A sine bank: each partial a rotating vector at half its frequency, so squaring it gives the note and squaring again the octave up. */
class Bank {
  n = 0;
  readonly f = new Float64Array(PARTIALS);
  readonly a = new Float64Array(PARTIALS);
  private re = new Float64Array(PARTIALS);
  private im = new Float64Array(PARTIALS);
  private cr = new Float64Array(PARTIALS);
  private ci = new Float64Array(PARTIALS);
  private wob = new Float64Array(PARTIALS);
  private wr = new Float64Array(PARTIALS);
  private now = new Float64Array(PARTIALS);
  private blk = 0;

  set(n: number, f: Float64Array, a: Float64Array, sr: number): void {
    this.n = n;
    for (let k = 0; k < n; k++) {
      this.f[k] = f[k];
      this.a[k] = this.now[k] = a[k];
      const w = (Math.PI * f[k]) / sr, ph = rand() * TAU;
      this.re[k] = Math.cos(ph);
      this.im[k] = Math.sin(ph);
      this.cr[k] = Math.cos(w);
      this.ci[k] = Math.sin(w);
      this.wob[k] = rand() * TAU;
      this.wr[k] = (0.15 + 0.5 * rand()) * TAU * (BLOCK / sr) * 8;
    }
  }

  /** Add n samples to out: the note × m, an octave up × u, an octave down × d. */
  render(out: Float64Array, n: number, m: number, u: number, d: number): void {
    const turn = this.blk++ & 7;
    for (let k = 0; k < this.n; k++) {
      // each partial's level drifts slowly by itself: a haze rather than an organ
      if ((k & 7) === turn) {
        this.wob[k] += this.wr[k];
        this.now[k] = this.a[k] * (1 + 0.3 * Math.sin(this.wob[k]));
      }
      let re = this.re[k], im = this.im[k];
      const cr = this.cr[k], ci = this.ci[k], a = this.now[k];
      for (let i = 0; i < n; i++) {
        const t = re * cr - im * ci;
        im = re * ci + im * cr;
        re = t;
        const s = 2 * re * im;
        out[i] += a * (m * s + d * im + u * 2 * s * (re * re - im * im));
      }
      const g = 1.5 - 0.5 * (re * re + im * im);
      this.re[k] = re * g;
      this.im[k] = im * g;
    }
  }
}

/** The notes found in a sample, played on one of the two synths. */
class Osc {
  n = 0;
  readonly f = new Float64Array(NOTES);
  readonly a = new Float64Array(NOTES);
  private ph = Float64Array.from({ length: NOTES * 3 }, () => rand());

  set(n: number, f: Float64Array, a: Float64Array): void {
    this.n = n;
    for (let k = 0; k < n; k++) {
      this.f[k] = f[k];
      this.a[k] = a[k];
    }
  }

  render(out: Float64Array, n: number, soft: boolean, sr: number): void {
    const { ph } = this;
    for (let k = 0; k < this.n; k++) {
      const dt = this.f[k] / sr, a = this.a[k];
      if (soft) {
        // Synth B: three saws a few cents apart
        for (let u = 0; u < 3; u++) {
          const d = dt * (1 + (u - 1) * 0.0042);
          // the middle one strongest, so they beat without ever cancelling
          const amp = a * (u === 1 ? 1 : 0.36);
          let p = ph[k * 3 + u];
          for (let i = 0; i < n; i++) {
            p += d;
            if (p >= 1) p -= 1;
            out[i] += amp * (2 * p - 1 - blep(p, d));
          }
          ph[k * 3 + u] = p;
        }
      } else {
        // Synth A: a saw and a narrow pulse, hard edges and all
        let p = ph[k * 3];
        for (let i = 0; i < n; i++) {
          p += dt;
          if (p >= 1) p -= 1;
          let q = p + 0.72;
          if (q >= 1) q -= 1;
          const saw = 2 * p - 1 - blep(p, dt);
          const saw2 = 2 * q - 1 - blep(q, dt);
          out[i] += a * (0.75 * saw + 0.55 * (saw - saw2));
        }
        ph[k * 3] = p;
      }
    }
  }
}

/** A recorded fragment: a moment of history, then what comes in live until it is full. */
class Fragment {
  readonly d: Float32Array;
  n = 0;
  /** record up to here */
  max = 0;
  /** loop length (Glitch B: fixed per block) */
  L = 0;
  /** when it last took in a block (two notes may share a fragment for a moment) */
  at = -1;
  constructor(size: number) {
    this.d = new Float32Array(size);
  }
}

/** One sampled note as it sounds. A channel's old note carries on fading here while the new one starts. */
class Sound {
  on = false;
  ch = 0;
  kind = BLUR;
  /** seconds since it started, and since it was let go (−1 = not yet) */
  t = 0;
  rt = -1;
  relT = 0;
  relFrom = 1;
  relCurve = false;
  /** held by a footswitch */
  held = false;
  /** a fixed length instead of Envelope Time (Glitch B), seconds */
  dur = 0;
  env = 0;
  g = 0;
  rnd = rand();
  rndT = 0;
  // Blur and Synth: the bank playing, and the one it takes over from when the sample is refined
  bank = [new Bank(), new Bank()];
  osc = [new Osc(), new Osc()];
  cur = 0;
  x = 1;
  // Glitch
  readonly own: Fragment;
  frag: Fragment;
  pos = 0;
  q = 0;
  xq = 0;

  constructor(size: number) {
    this.own = this.frag = new Fragment(size);
  }
}

class JetsMod extends Mod {
  // what it heard last, and the note detector
  private ring: Float32Array;
  private RM: number;
  private w = 0;
  private fast = 0;
  private slow = 0;
  private lock = 0;
  private trigV = 0;
  private av = 0;
  private bv = 0;
  // calibration: the loudest moment of each note played
  private cal = false;
  private calT = 0;
  private calN = 0;
  private calSum = 0;
  private calPk = 0;

  private lastCmd = 0;
  private lastTrig = -1;
  private lastVoice = -1;
  /** the channel that takes the next note */
  private next = 0;
  /** samples since a note began that is waiting to be sampled (−1 = none), its channel, and the sound to refine */
  private wait = -1;
  private waitCh = 0;
  private refine: Sound | null = null;
  private refAt = 0;
  private pool: Sound[] = [];
  private down = [false, false];
  private pressed = [-1e9, -1e9];
  private clock = 0;

  // analysis
  private N1: number;
  private N2: number;
  private skip: number;
  private re: Float64Array;
  private im: Float64Array;
  private win: Float64Array[];
  private winSum: number[];
  private pf = new Float64Array(PARTIALS);
  private pa = new Float64Array(PARTIALS);
  private pn = 0;
  private nf = new Float64Array(NOTES);
  private na = new Float64Array(NOTES);
  private nn = 0;

  // control: Dimension after modulation, the LFO, the envelope generator, Repeat Waveform
  private dim = -1;
  private rawDim = 0;
  private lph = 0;
  private lrnd = rand();
  private egT = 1e9;
  private egStep = -1;
  private rep = 0;
  private moveT: Record<string, number> = { dim: 0, drive: 0 };
  private kv: Record<string, number> = {};
  private zone = SQUARE;
  private rate = 1;
  private T = 1;
  private oct = [1, 0, 0];

  // Swell
  private swT = 1e9;
  private swG = 0;
  private swRnd = 1;
  private swRndT = 0;
  private swCh = 0;
  private fz = 0;
  private fzLp = 0;

  // Synth's filter and chorus
  private s1 = new Float64Array(4);
  private cho = new Float32Array(2048);
  private cw = 0;
  private cph = 0;

  // Glitch
  private blocks: Fragment[];
  private blockAt = -1;
  private xf: number;
  private pre: number;
  private gate = 0;

  // the space after Blur and Swell
  private line = new Float32Array(1 << 17);
  private lw = 0;
  private lT = 48;
  private lz = 0;
  private apb = [new Float32Array(241), new Float32Array(383)];
  private api = [0, 0];

  // output
  private drv = 0;
  private dryG = 0;
  private wetG = 1;
  private tz = 0;
  private tz2 = 0;

  private tmp = new Float64Array(BLOCK);
  private one = new Float64Array(BLOCK);
  private old = new Float64Array(BLOCK);
  private inb = new Float32Array(BLOCK);

  constructor(id: string, type: ModuleType, sr: number) {
    super(id, type, sr);
    const k = sr > 70000 ? 2 : 1;
    this.N1 = 4096 * k;
    this.N2 = 8192 * k;
    this.skip = Math.round(0.012 * sr);
    this.ring = new Float32Array(32768 * k);
    this.RM = this.ring.length - 1;
    this.re = new Float64Array(this.N2);
    this.im = new Float64Array(this.N2);
    this.win = [this.N1, this.N2].map((n) => Float64Array.from({ length: n }, (_, i) => 0.42 - 0.5 * Math.cos((TAU * i) / (n - 1)) + 0.08 * Math.cos((2 * TAU * i) / (n - 1))));
    this.winSum = this.win.map((w) => w.reduce((a, b) => a + b, 0));
    fft(this.re, this.im); // builds the tables now rather than on the first note
    const size = Math.ceil(LOOP_MAX * sr) + 1024;
    this.pool = Array.from({ length: POOL }, () => new Sound(size));
    this.blocks = Array.from({ length: 6 }, () => new Fragment(size));
    this.pre = Math.round(0.004 * sr);
    this.xf = Math.round(0.0033 * sr);
    // footswitch presses arrive here; not a knob, so never saved with the patch
    this.p.cmd = 0;
  }

  process(n: number): void {
    this.setCh(1);
    const p = this.p, sr = this.sr;
    const voice = clamp(Math.round(p.voice), 0, 9);
    const trig = clamp(Math.round(p.trig), 0, 2);
    if (voice !== this.lastVoice || trig !== this.lastTrig) {
      // another style, or leaving Manual, lets go of what is sounding (Blur's octaves and the two synths change over live)
      const swap = this.lastVoice >= 0 && (kindOf(voice) !== kindOf(this.lastVoice) || Math.max(voice, this.lastVoice) >= GLITCH_A) && voice !== this.lastVoice;
      const left = this.lastTrig >= 0 && trig !== this.lastTrig && (trig === MANUAL || this.lastTrig === MANUAL);
      if (swap || left) {
        for (const s of this.pool) if (s.on) this.cut(s, true);
        this.wait = -1;
        this.refine = null;
        this.down.fill(false);
      }
      if (voice !== this.lastVoice) this.blockAt = -1;
      this.lastVoice = voice;
      this.lastTrig = trig;
    }
    this.controls(n);

    const hit = this.listen(n);
    this.clock += n;
    for (const s of this.pool) if (s.on && s.kind === LOOP) this.feed(s.frag, n);
    if (hit) this.note(voice, trig);
    if (p.cmd !== this.lastCmd) {
      this.lastCmd = p.cmd;
      const c = Math.round(p.cmd) & 7;
      if (c === J_CAL) {
        this.cal = !this.cal;
        this.calT = this.calN = this.calSum = this.calPk = 0;
      } else if (c >= J_A && c <= J_B_UP) {
        const ch = c >= J_B ? 1 : 0, down = c === J_A || c === J_B;
        // a tap so quick that its release overwrote its press before this block
        if (!down && !this.down[ch]) this.foot(ch, true, voice, trig);
        this.foot(ch, down, voice, trig);
      }
    }
    this.gates(voice, trig);
    this.capture(n, voice);
    if (voice === GLITCH_B) this.scroll(trig);

    const out = this.tmp;
    out.fill(0);
    if (voice >= SWELL_A) this.swell(out, n, voice, trig);
    let synth = false;
    for (const s of this.pool) {
      if (!s.on) continue;
      if (s.kind === SYNTH) synth = true;
      this.sound(s, out, n, voice, trig);
    }
    if (synth || this.s1[0] !== 0) this.filter(out, n, voice, synth);
    this.space(out, n, voice);
    this.output(out, n, voice);
  }

  override view(): RackView {
    const lv = [0, 0];
    for (const s of this.pool) if (s.on && s.g > lv[s.ch]) lv[s.ch] = s.g;
    if (this.lastVoice >= SWELL_A) lv[this.swCh] = Math.max(lv[this.swCh], this.swG);
    const r = (v: number) => Math.round(clamp(v, 0, 1) * 100) / 100;
    return { k: 'jets', a: r(lv[0]), b: r(lv[1]), in: r(this.fast / 5), mod: r(this.dim), cal: this.cal, notes: this.calN, level: this.p.level };
  }

  // ------------------------------------------------------------- controls

  /** A recorded knob movement at its place now, or null. */
  private moved(key: string, n: number): number | null {
    const m = this.moves?.[key];
    if (!m || m.length < 2) {
      this.moveT[key] = 0;
      return null;
    }
    const at = this.moveT[key] % m.length;
    this.moveT[key] = at + (n * MOVE_RATE) / this.sr;
    const i = Math.floor(at);
    return m[i] + (m[Math.min(i + 1, m.length - 1)] - m[i]) * (at - i);
  }

  /** The knobs once a block, moved by recordings, EXP, and (Dimension) the LFO or the envelope generator. */
  private controls(n: number): void {
    const p = this.p, k = this.kv, sr = this.sr;
    k.shape = p.shape;
    k.etime = p.etime;
    k.dry = p.dry;
    k.drive = this.moved('drive', n) ?? p.drive;
    k.dim = this.moved('dim', n) ?? p.dim;
    const exp = this.ins.exp;
    if (exp.on) {
      const id = JETS_EXP_IDS[clamp(Math.round(p.exp), 0, JETS_EXP_IDS.length - 1)];
      k[id] = clamp(k[id] + exp.buf[exp.off(0)] / 10, 0, 1);
    }
    const { zone, pos } = jetsShape(k.shape);
    this.zone = zone;
    this.rate = jetsRate(pos);
    this.T = jetsTime(k.etime);
    this.rep += (n * this.rate) / sr;
    this.rep -= Math.floor(this.rep);

    const lz = clamp(Math.round(p.lshape), 0, 5);
    this.lph += (n * p.lfreq) / sr;
    if (this.lph >= 1) {
      this.lph -= Math.floor(this.lph);
      this.lrnd = rand();
    }
    this.egT += n / sr;
    let d = k.dim;
    if (p.ldep > 0.001) {
      if (p.lmode < 0.5) d += p.ldep * 0.5 * (2 * cycleAt(lz, this.lph, this.lrnd) - 1);
      else {
        // the envelope generator: the LFO's shape once per note, upward from the knob
        const x = this.egT * p.lfreq;
        const st = Math.floor(x * 8);
        if (lz === RANDOM && st !== this.egStep) {
          this.egStep = st;
          this.lrnd = rand();
        }
        if (x < 1) d += p.ldep * shapeAt(lz, x, this.lrnd);
      }
    }
    d = clamp(d, 0, 1);
    this.rawDim = d;
    this.dim = this.dim < 0 ? d : this.dim + (d - this.dim) * (1 - Math.exp(-n / (0.012 * sr)));
  }

  /** Take in a block and look for a new note: a level that jumps past the threshold and well above where it was. */
  private listen(n: number): boolean {
    const { in: inp, trig } = this.ins;
    const sr = this.sr;
    const thr = this.cal ? 0.05 : 0.35 * this.p.level;
    const rf = Math.exp(-1 / (0.05 * sr)), up = 1 / (0.03 * sr), dn = 1 / (0.06 * sr);
    const wired = trig.on, to = trig.off(0);
    let hit = false;
    for (let i = 0; i < n; i++) {
      const x = this.sum(inp, i);
      this.inb[i] = x;
      this.ring[this.w] = x;
      this.w = (this.w + 1) & this.RM;
      const a = x < 0 ? -x : x;
      this.fast = a > this.fast ? a : this.fast * rf;
      if (this.lock > 0) {
        this.lock--;
        if (this.fast > this.slow) this.slow = this.fast;
      } else {
        if (this.fast > thr && this.fast > JUMP * this.slow) {
          if (!wired) hit = true;
          this.heard();
          this.slow = this.fast;
          this.lock = Math.round(0.08 * sr);
        } else this.slow += (this.fast - this.slow) * (this.fast > this.slow ? up : dn);
      }
      if (this.cal && this.fast > this.calPk) this.calPk = this.fast;
      if (wired) {
        const v = trig.buf[to + i];
        if (v >= HIGH && this.trigV < HIGH) hit = true;
        this.trigV = v;
      }
    }
    if (this.cal) this.calibrate(n);
    return hit;
  }

  /** Calibration heard a note: bank the last one's peak. */
  private heard(): void {
    if (!this.cal) return;
    if (this.calN > 0) this.calSum += this.calPk;
    this.calN++;
    this.calT = 0;
    this.calPk = 0;
  }

  /** Calibration ends after four notes, or a pause once it has heard any, and expects notes about that loud from then on. */
  private calibrate(n: number): void {
    this.calT += n / this.sr;
    const done = this.calN >= 4 ? this.calT > 0.3 : this.calN > 0 ? this.calT > 2.5 : false;
    if (done) {
      this.p.level = clamp((this.calSum + this.calPk) / this.calN, 0.1, 10);
      this.cal = false;
    } else if (this.calT > 12) this.cal = false;
  }

  // ------------------------------------------------------------- channels

  /** A new note was played. */
  private note(voice: number, trig: number): void {
    this.egT = 0;
    if (trig === MANUAL) return;
    const ch = this.next;
    this.next = 1 - ch;
    if (voice >= SWELL_A) {
      this.swT = 0;
      this.swCh = ch;
      return;
    }
    if (voice === GLITCH_B) {
      // Envelope Time is how often a note is taken: rarely at 0, always at ∞
      if (rand() < Math.min(1, 0.05 + 0.95 * (this.kv.etime / 0.8) ** 1.5)) this.interrupt(ch, trig, false);
      return;
    }
    if (voice === GLITCH_A) {
      const s = this.start(ch, LOOP, trig);
      this.record(s, s.own, 0);
      return;
    }
    // sampled once enough of it has gone by after the attack; one still waiting is taken as it is
    if (this.wait > this.skip + this.N1 / 2) this.take(voice, this.waitCh, this.lastTrig);
    this.refine = null;
    this.wait = 0;
    this.waitCh = ch;
  }

  /** The A and B jacks are the footswitches: high is down. */
  private gates(voice: number, trig: number): void {
    const { a, b } = this.ins;
    if (a.on) {
      const v = a.buf[a.off(0)];
      if (v >= HIGH !== this.av >= HIGH) this.foot(0, v >= HIGH, voice, trig);
      this.av = v;
    }
    if (b.on) {
      const v = b.buf[b.off(0)];
      if (v >= HIGH !== this.bv >= HIGH) this.foot(1, v >= HIGH, voice, trig);
      this.bv = v;
    }
  }

  /** A footswitch goes down or up: only Manual listens to them. */
  private foot(ch: number, down: boolean, voice: number, trig: number): void {
    if (trig !== MANUAL) return;
    this.down[ch] = down;
    if (voice >= SWELL_A) {
      if (down) {
        this.swCh = ch;
        this.egT = 0;
      }
      return;
    }
    const mode = Math.round(this.p.foot);
    const live = this.pool.find((s) => s.on && s.ch === ch && s.held && s.rt < 0);
    if (!down) {
      if (mode !== TOGGLE && mode !== LATCH && live) this.cut(live, false);
      return;
    }
    const again = this.clock - this.pressed[ch] < DOUBLE * this.sr;
    this.pressed[ch] = this.clock;
    if (live && (mode === TOGGLE || (mode === LATCH && again))) {
      this.cut(live, false);
      this.pressed[ch] = -1e9;
      return;
    }
    // the note is already sounding, so it is sampled at once from what was just heard
    this.egT = 0;
    if (voice === GLITCH_B) this.interrupt(ch, trig, true);
    else if (voice === GLITCH_A) {
      const s = this.start(ch, LOOP, trig);
      s.held = true;
      this.record(s, s.own, Math.round(GLITCH_LENGTHS[this.lengthAt()] * this.sr));
    } else {
      this.analyse(1);
      const s = this.load(null, voice, ch, trig);
      if (s) s.held = true;
    }
  }

  /** Let a sound go: a footswitch's note through its shape's decay; a replaced one quickly, or on ∞ through the decay too. */
  private cut(s: Sound, replaced: boolean): void {
    if (s.rt >= 0) return;
    const z = this.zone;
    const decays = z === 0 || z === 1 || z === 3 || z === RANDOM;
    const long = this.T === Infinity ? INF_FADE : this.T > 0 && !replaced ? this.T : 0;
    s.rt = 0;
    s.relFrom = s.env;
    s.relCurve = decays && long > 0;
    s.relT = s.relCurve ? Math.max(0.012, z === 1 || z === 3 ? long / 2 : long) : this.T < 0 ? 0.05 : 0.012;
    if (this.refine === s) this.refine = null;
  }

  /** A free voice for a new note on a channel, letting go of what it replaces. */
  private start(ch: number, kind: number, trig: number): Sound {
    const both = trig === MONO || (kind === LOOP && this.lastVoice === GLITCH_B && trig !== MANUAL);
    let s: Sound | null = null;
    for (const o of this.pool) {
      if (o.on && (both || o.ch === ch)) this.cut(o, true);
      if (!o.on) s = o;
    }
    if (!s) {
      // every voice busy: the quietest one that was let go
      for (const o of this.pool) if (o.rt >= 0 && (!s || o.g < s.g)) s = o;
      s ??= this.pool[0];
    }
    s.on = true;
    s.ch = ch;
    s.kind = kind;
    s.t = 0;
    s.rt = -1;
    s.held = false;
    s.dur = 0;
    s.env = s.g = 0;
    s.x = 1;
    s.rnd = rand();
    s.rndT = 0;
    return s;
  }

  // ------------------------------------------------------------- sampling

  /** Sample a waiting note once its attack is past, and again with a longer, sharper look if it is still going. */
  private capture(n: number, voice: number): void {
    if (this.wait >= 0) {
      this.wait += n;
      if (this.wait >= this.skip + this.N1) {
        const s = this.take(voice, this.waitCh, this.lastTrig);
        this.refine = s;
        this.refAt = this.wait;
        this.wait = -1;
      }
    } else if (this.refine) {
      this.refAt += n;
      if (this.refAt >= this.skip + this.N2) {
        const s = this.refine;
        this.refine = null;
        if (s.on && s.rt < 0 && this.analyse(1)) this.load(s, voice, s.ch, this.lastTrig);
      }
    }
  }

  private take(voice: number, ch: number, trig: number): Sound | null {
    this.analyse(0);
    return this.load(null, voice, ch, trig);
  }

  /**
   * The strongest peaks of the last N1 or N2 samples' spectrum, as frequencies and levels
   * (into pf, pa). Levels are set by the loudest quarter, so a plucked note is held as loud
   * as it was struck. False if the sound had died away before the end.
   */
  private analyse(which: 0 | 1): boolean {
    const N = which ? this.N2 : this.N1, F = this.N2, sr = this.sr;
    const { re, im, ring, RM } = this;
    const win = this.win[which];
    re.fill(0);
    im.fill(0);
    const q = [0, 0, 0, 0];
    const Q = N >> 2;
    for (let i = 0; i < N; i++) {
      const x = ring[(this.w - N + i) & RM];
      q[(i / Q) | 0] += x * x;
      re[i] = x * win[i];
    }
    const loud = Math.max(...q);
    this.pn = 0;
    if (loud / Q < 1e-5) return false;
    fft(re, im);
    const half = F >> 1, scale = 2 / this.winSum[which];
    // magnitudes in place
    let top = 0;
    for (let k = 0; k <= half; k++) {
      re[k] = Math.hypot(re[k], im[k]) * scale;
      if (k > 2 && re[k] > top) top = re[k];
    }
    const lo = Math.max(3, Math.ceil((30 * F) / sr)), hi = Math.min(half - 1, Math.floor((11000 * F) / sr));
    const floor = top * 0.0032; // −50 dB
    const { pf, pa } = this;
    let m = 0;
    for (let k = lo; k < hi; k++) {
      const v = re[k];
      if (v < floor || v <= re[k - 1] || v < re[k + 1]) continue;
      // keep the strongest, ordered loud to quiet
      if (m === PARTIALS && v <= pa[m - 1]) continue;
      const a = Math.log(re[k - 1] + 1e-12), b = Math.log(v), c = Math.log(re[k + 1] + 1e-12);
      const off = (0.5 * (a - c)) / (a - 2 * b + c || -1);
      let j = m < PARTIALS ? m++ : m - 1;
      while (j > 0 && pa[j - 1] < v) {
        pa[j] = pa[j - 1];
        pf[j] = pf[j - 1];
        j--;
      }
      pa[j] = v;
      pf[j] = ((k + clamp(off, -0.5, 0.5)) * sr) / F;
    }
    this.pn = m;
    let e = 0;
    for (let k = 0; k < m; k++) e += pa[k] * pa[k] * 0.5;
    const g = e > 0 ? Math.min(6, 0.8 * Math.sqrt(loud / Q / e)) : 0;
    for (let k = 0; k < m; k++) pa[k] *= g;
    return m > 0 && q[3] > 0.02 * loud;
  }

  /** The notes behind the partials (into nf, na): the fundamental that explains most, take its harmonics away, and again. */
  private findNotes(): void {
    const { pf, pa, pn, nf, na } = this;
    const left = pa.slice(0, pn);
    let rms = 0;
    for (let k = 0; k < pn; k++) rms += (pa[k] * pa[k]) / 2;
    rms = Math.sqrt(rms);
    this.nn = 0;
    let first = 0, a0 = 0;
    const near = (f: number, h: number): number => {
      let best = -1, bd = 0.02;
      for (let j = 0; j < pn; j++) {
        const d = Math.abs(pf[j] / (f * h) - 1);
        if (d < bd) (bd = d), (best = j);
      }
      return best;
    };
    while (this.nn < NOTES) {
      let bi = -1, bs = 0;
      for (let k = 0; k < Math.min(pn, 28); k++) {
        if (pf[k] < 32 || pf[k] > 2600 || left[k] < 0.12 * a0 || left[k] <= 0) continue;
        let s = 0;
        for (let h = 1; h <= 10; h++) {
          const j = h === 1 ? k : near(pf[k], h);
          if (j >= 0) s += Math.sqrt(left[j]) * 0.84 ** (h - 1);
        }
        if (s > bs) (bs = s), (bi = k);
      }
      if (bi < 0 || bs < 0.3 * first) break;
      const f = pf[bi], a = left[bi];
      if (!this.nn) (first = bs), (a0 = a);
      // the pitch, averaged over its harmonics
      let fs = 0, ws = 0;
      for (let h = 1; h <= 14; h++) {
        const j = h === 1 ? bi : near(f, h);
        if (j < 0) continue;
        if (h <= 6 && left[j] > 0) {
          fs += (pf[j] / h) * left[j];
          ws += left[j];
        }
        left[j] = h === 1 ? 0 : Math.max(0, left[j] - (1.4 * a) / Math.sqrt(h));
      }
      nf[this.nn] = ws > 0 ? fs / ws : f;
      na[this.nn++] = Math.sqrt(a);
    }
    let s2 = 0;
    for (let k = 0; k < this.nn; k++) s2 += na[k] * na[k];
    for (let k = 0; k < this.nn; k++) na[k] *= (rms * 1.35) / Math.sqrt(s2);
  }

  /** What was just analysed, as a new sound, or into one already playing (cross-fading). */
  private load(s: Sound | null, voice: number, ch: number, trig: number): Sound | null {
    if (!this.pn) return null;
    const kind = kindOf(voice);
    if (kind === SYNTH) {
      this.findNotes();
      if (!this.nn) return null;
    }
    if (s) {
      if (s.kind !== kind) return null;
      s.cur = 1 - s.cur;
      s.x = 0;
    } else s = this.start(ch, kind, trig);
    if (kind === SYNTH) s.osc[s.cur].set(this.nn, this.nf, this.na);
    else s.bank[s.cur].set(this.pn, this.pf, this.pa, this.sr);
    return s;
  }

  // -------------------------------------------------------------- glitch

  private lengthAt(): number {
    return Math.min(3, Math.floor(this.rawDim * 4));
  }

  /** Begin a fragment with `back` samples of what was just heard (at least a few ms, for the attack); feed() adds the rest. */
  private record(s: Sound, f: Fragment, back: number): void {
    const n = Math.max(this.pre, back);
    f.max = f.d.length;
    for (let i = 0; i < n; i++) f.d[i] = this.ring[(this.w - n + i) & this.RM];
    f.n = n;
    f.L = 0;
    f.at = this.clock;
    s.frag = f;
    s.pos = s.q = s.xq = 0;
  }

  private feed(f: Fragment, n: number): void {
    if (f.at === this.clock) return;
    f.at = this.clock;
    for (let i = 0; i < n && f.n < f.max; i++) f.d[f.n++] = this.inb[i];
  }

  /** Glitch B: a note goes into one of the six blocks at random, and loops for a while. */
  private interrupt(ch: number, trig: number, held: boolean): void {
    const s = this.start(ch, LOOP, trig);
    const b = Math.floor(rand() * 6);
    const L = Math.round((0.05 + 0.22 * rand() ** 1.5) * this.sr);
    this.record(s, this.blocks[b], held ? L : 0);
    s.frag.L = L;
    s.frag.max = Math.min(s.frag.d.length, Math.max(s.frag.n, L + this.xf + 8));
    s.held = held;
    s.dur = clamp((L / this.sr) * (3 + Math.floor(rand() * 6)), 0.3, 1.6);
  }

  /** Glitch B: moving Dimension plays the block it lands on. */
  private scroll(trig: number): void {
    const b = Math.min(5, Math.floor(this.rawDim * 6));
    if (b === this.blockAt) return;
    const first = this.blockAt < 0;
    this.blockAt = b;
    const f = this.blocks[b];
    if (first || f.n < f.L + this.xf || !f.L) return;
    if (trig === MANUAL) {
      // held notes jump to the block instead
      for (const s of this.pool) if (s.on && s.held && s.rt < 0) {
        s.frag = f;
        s.pos = s.xq = 0;
      }
      return;
    }
    const s = this.start(this.next, LOOP, trig);
    this.next = 1 - this.next;
    s.frag = f;
    s.pos = s.q = s.xq = 0;
    s.dur = clamp((f.L / this.sr) * 4, 0.3, 1.2);
  }

  // -------------------------------------------------------------- playing

  /** The volume a sound's envelope asks for now, or −1 once it is over. */
  private level(s: Sound, dt: number, trig: number): number {
    s.t += dt;
    s.rndT += dt;
    if (s.rndT * this.rate >= 1) {
      s.rndT = 0;
      s.rnd = rand();
    }
    const z = this.zone;
    if (s.rt >= 0) {
      s.rt += dt;
      const x = s.rt / s.relT;
      if (x >= 1) return -1;
      return s.relFrom * (s.relCurve && z === 3 ? 0.5 + 0.5 * Math.cos(Math.PI * x) : 1 - x);
    }
    const T = s.dur > 0 && !s.held ? s.dur : this.T;
    if (T < 0) {
      let ph = this.rep + (trig === POLY && s.ch === 1 ? 0.5 : 0);
      if (ph >= 1) ph -= 1;
      return cycleAt(z, ph, s.rnd);
    }
    if (T === Infinity) return attackAt(z, s.t / INF_FADE, s.rnd);
    const x = s.t / T;
    if (s.held) return attackAt(z, x, s.rnd);
    return x >= 1 ? -1 : shapeAt(z, x, s.rnd);
  }

  private sound(s: Sound, out: Float64Array, n: number, voice: number, trig: number): void {
    const lv = this.level(s, n / this.sr, trig);
    if (lv >= 0) s.env = lv;
    const to = lv < 0 ? 0 : lv;
    if (lv < 0 && s.g < 1e-3) {
      s.on = false;
      return;
    }
    const one = this.one;
    one.fill(0);
    if (s.kind === LOOP) this.loop(s, one, n, voice);
    else {
      const c = s.cur;
      const play = (k: number, buf: Float64Array) => {
        if (s.kind === SYNTH) s.osc[k].render(buf, n, voice === SYNTH_B, this.sr);
        else s.bank[k].render(buf, n, this.oct[0], this.oct[1], this.oct[2]);
      };
      if (s.kind === BLUR && voice < SYNTH_A) for (let k = 0; k < 3; k++) this.oct[k] += (OCTAVES[voice][k] - this.oct[k]) * 0.02;
      play(c, one);
      if (s.x < 1) {
        // refined: the first quick sample hands over to the better one
        const old = this.old;
        old.fill(0);
        play(1 - c, old);
        const d = 1 / (0.05 * this.sr);
        for (let i = 0; i < n; i++) {
          const x = Math.min(1, s.x + i * d);
          one[i] = one[i] * Math.sin((x * Math.PI) / 2) + old[i] * Math.cos((x * Math.PI) / 2);
        }
        s.x = Math.min(1, s.x + n * d);
      }
    }
    const sm = 1 - Math.exp(-1 / (0.0015 * this.sr));
    let g = s.g;
    for (let i = 0; i < n; i++) {
      g += (to - g) * sm;
      out[i] += one[i] * g;
    }
    s.g = g;
  }

  /** A fragment going round; the head cross-fades where it jumps back. */
  private loop(s: Sound, out: Float64Array, n: number, voice: number): void {
    const f = s.frag, XF = this.xf;
    const L = voice === GLITCH_A || !f.L ? Math.round(GLITCH_LENGTHS[this.lengthAt()] * this.sr) : f.L;
    const rd = (at: number): number => (at < f.n ? f.d[at] : 0);
    for (let i = 0; i < n; i++) {
      if (s.pos >= L) {
        s.q = s.pos;
        s.xq = XF;
        s.pos %= L;
      }
      let v = rd(s.pos++);
      if (s.xq > 0) {
        const x = s.xq-- / XF;
        v += (rd(s.q++) - v) * x;
      }
      out[i] += v;
    }
  }

  /** Swell: the envelope on the sound itself. Poly plays the whole shape, Mono its attack; in Manual a footswitch lets it through. */
  private swell(out: Float64Array, n: number, voice: number, trig: number): void {
    const dt = n / this.sr, z = this.zone, T = this.T;
    this.swT += dt;
    this.swRndT += dt;
    if (this.swRndT * this.rate >= 1) {
      this.swRndT = 0;
      this.swRnd = rand();
    }
    let to: number;
    const trem = T < 0 ? cycleAt(z, this.rep, this.swRnd) : 1;
    if (trig === MANUAL) to = this.down[0] || this.down[1] ? trem : 0;
    else if (T < 0) to = trem;
    else {
      const x = this.swT / (T === Infinity ? INF_FADE : T);
      if (trig === MONO) to = x >= 1 ? 1 : attackAt(z, x, this.swRnd);
      else if (T === Infinity) to = this.swT > 1e8 ? 0 : attackAt(z, x, this.swRnd);
      else to = x >= 1 ? 0 : shapeAt(z, x, this.swRnd);
    }
    const sm = 1 - Math.exp(-1 / (0.003 * this.sr));
    const fuzz = voice === SWELL_B;
    const rel = Math.exp(-1 / (0.06 * this.sr)), lp = onePole(3800, this.sr);
    const gate = 0.06 * this.p.level;
    let g = this.swG;
    for (let i = 0; i < n; i++) {
      let x = this.inb[i];
      const a = x < 0 ? -x : x;
      this.fz = a > this.fz ? this.fz + (a - this.fz) * 0.02 : this.fz * rel;
      if (fuzz) {
        // waveshaping: levelled first, so the note sings at one volume until it is nearly gone
        const k = this.fz / (this.fz + gate);
        const y = ftanh((7 * x) / (this.fz + gate * 0.5));
        this.fzLp += (y - this.fzLp) * lp;
        x = 3.6 * this.fzLp * k * k;
      }
      g += (to - g) * sm;
      out[i] += x * g;
    }
    this.swG = g;
  }

  // ---------------------------------------------------- filter, space, output

  /** Synth: a resonant low-pass at Dimension (steeper on A), and B's chorus. */
  private filter(out: Float64Array, n: number, voice: number, live: boolean): void {
    const sr = this.sr, st = this.s1;
    const soft = voice === SYNTH_B;
    const g = Math.tan((Math.PI * Math.min(sr * 0.42, 110 * (15000 / 110) ** this.dim)) / sr);
    const k = soft ? 1.15 : 0.55;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const b1 = 1 / (1 + g * (g + 1.8)), b2 = g * b1, b3 = g * b2;
    let e = 0;
    for (let i = 0; i < n; i++) {
      let x = out[i];
      let v3 = x - st[1], v1 = a1 * st[0] + a2 * v3, v2 = st[1] + a2 * st[0] + a3 * v3;
      st[0] = 2 * v1 - st[0];
      st[1] = 2 * v2 - st[1];
      x = v2;
      if (!soft) {
        v3 = x - st[3];
        v1 = b1 * st[2] + b2 * v3;
        v2 = st[3] + b2 * st[2] + b3 * v3;
        st[2] = 2 * v1 - st[2];
        st[3] = 2 * v2 - st[3];
        x = v2;
      } else {
        this.cho[this.cw] = x;
        this.cph += 0.55 / sr;
        if (this.cph >= 1) this.cph -= 1;
        const m = Math.sin(TAU * this.cph);
        const tap = (ms: number) => {
          const at = this.cw - (ms / 1000) * Math.min(sr, 96000);
          const j = Math.floor(at), f = at - j;
          const p = this.cho[j & 2047];
          return p + (this.cho[(j + 1) & 2047] - p) * f;
        };
        this.cw = (this.cw + 1) & 2047;
        x = 0.8 * x + 0.27 * tap(9 + 2.2 * m) + 0.27 * tap(13 - 2.6 * m);
      }
      e += x * x;
      out[i] = x;
    }
    if (!live && e < 1e-9) st.fill(0);
  }

  private ap(k: number, x: number): number {
    const b = this.apb[k], j = this.api[k];
    const d = b[j], y = d - 0.55 * x;
    b[j] = x + 0.55 * y;
    this.api[k] = j + 1 === b.length ? 0 : j + 1;
    return y;
  }

  /**
   * Dimension in Blur and Swell: a delay whose time, feedback and damping grow together,
   * from a millisecond (flanging) to more than half a second (a dark, smeared space; twice
   * that in Blur ±1). The time glides like tape, so moving it bends the pitch.
   */
  private space(out: Float64Array, n: number, voice: number): void {
    const sr = this.sr, M = this.line.length - 1, line = this.line;
    const on = voice < SYNTH_A || voice >= SWELL_A;
    const d = this.dim;
    const T = Math.min(M - 8, (0.001 + (voice === 3 ? 1.2 : 0.6) * d * d) * sr);
    const fb = 0.9 * d ** 0.8;
    const lp = onePole(14000 * (2200 / 14000) ** d, sr);
    const wet = 0.85 * Math.min(1, d * 6);
    const kT = 1 / (0.07 * sr);
    for (let i = 0; i < n; i++) {
      const x = on ? out[i] : 0;
      this.lT += clamp((T - this.lT) * kT, -0.6, 0.6);
      const at = this.lw - this.lT;
      const j = Math.floor(at);
      const p = line[j & M];
      const v = p + (line[(j + 1) & M] - p) * (at - j);
      this.lz += (v - this.lz) * lp;
      const back = this.ap(1, this.ap(0, this.lz)) * fb;
      line[this.lw] = x + 8 * ftanh(back / 8);
      this.lw = (this.lw + 1) & M;
      out[i] = out[i] - 0.5 * wet * x + this.lz * wet;
    }
  }

  /** Drive (on the effect), Tone, Master Volume and Dry. */
  private output(out: Float64Array, n: number, voice: number): void {
    const p = this.p, buf = this.outs.out.buf;
    const drv = this.kv.drive, dry = this.kv.dry;
    // equal at 50%; above 75% the effect goes down
    let dg = Math.min(1, 2 * dry), wg = dry > 0.75 ? Math.max(0, (1 - dry) * 4) : 1;
    if (voice === GLITCH_B && dry < 0.15) {
      // the loops interrupt the dry sound
      let on = 0;
      for (const s of this.pool) if (s.on && s.rt < 0 && s.kind === LOOP) on = 1;
      this.gate += (on - this.gate) * (1 - Math.exp(-n / (0.003 * this.sr)));
      dg = 1 - this.gate;
      wg = 1;
    }
    const tone = p.tone >= 0.99 ? 1 : onePole(350 * (18000 / 350) ** p.tone, this.sr);
    const comp = p.comp >= 0.5;
    const d0 = this.drv, g0 = this.dryG, w0 = this.wetG;
    const vol = p.vol;
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n;
      let y = out[i];
      const d = d0 + (drv - d0) * u;
      if (d > 0.0005) {
        const g = 1 + 11 * d;
        let z = 5 * ftanh((g * y) / 5);
        // compensated, a middling signal stays as loud as it was
        if (comp) z /= 2 * ftanh(g / 2);
        const m = Math.min(1, d * 20);
        y += (z - y) * m;
      }
      if (tone < 1) {
        this.tz += (y - this.tz) * tone;
        this.tz2 += (this.tz - this.tz2) * tone;
        y = this.tz2;
      } else this.tz = this.tz2 = y;
      y = y * vol * (w0 + (wg - w0) * u) + this.inb[i] * (g0 + (dg - g0) * u);
      buf[i] = 6 * ftanh(y / 6);
    }
    this.drv = drv;
    this.dryG = dg;
    this.wetG = wg;
    if (!Number.isFinite(buf[n - 1] + this.lz)) this.reset();
  }

  private reset(): void {
    this.outs.out.buf.fill(0);
    for (const b of [this.ring, this.line, this.cho, ...this.apb]) b.fill(0);
    this.s1.fill(0);
    this.lz = this.tz = this.tz2 = this.fz = this.fzLp = this.swG = this.fast = this.slow = 0;
    for (const s of this.pool) s.on = false;
  }
}

export const JETS_CLASSES: Partial<Record<ModuleType, new (id: string, type: ModuleType, sr: number) => Mod>> = {
  jets: JetsMod,
};
