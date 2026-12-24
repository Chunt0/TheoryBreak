// A resynthesizer rack module, after Hologram Electronics' Infinite Jets.
// It listens for notes, samples each one, and sustains it as a new sound on one of two
// sampler channels (A and B) that take turns, sound together (Poly), or are played from
// two footswitches (Manual). Ten voices in four styles:
//
//   Blur (0, +1, −1, ±1)  holds a note or chord as a haze, with octaves of it mixed in
//   Synth (A, B)          loops a short grain of it through a waveshaper and a resonant
//                         low-pass filter: a hard synth, or a softer chorused one
//   Glitch (A, B)         loops the first moments of each note at one of four lengths, or
//                         stores loops in six blocks at random and jumps between them
//   Swell (A, B)          no sampling: a volume envelope on what you play, B with a fuzz
//
// Envelope Shape and Time shape each channel's volume; Dimension means something else in
// each voice (space, filter, loop length, block) and can be moved by an LFO, an envelope
// or a recorded turn of the knob. Drive, Tone, Dry and Master Volume come last.
//
// The controls follow the manual. The sound follows recordings of the pedal, measured:
// everything it holds is made of the recorded note itself. Its Synth repeats every
// 131.8 ms (a short grain, looped), its Glitch loops come in halves and doubles of that, and
// its Blur's partials wander in level by about half, many times a second, behind a diffuse delay.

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

/** the pedal's grain, seconds: what its Synth and its loops are built on */
const GRAIN = 0.1318;
/** Glitch A's four loop lengths, seconds */
export const GLITCH_LENGTHS = [GRAIN / 2, GRAIN, 2 * GRAIN, 4 * GRAIN];
const LOOP_MAX = 4 * GRAIN;
/** the attack that Blur and Synth leave out, and how much after it they need to begin, seconds */
const SKIP = 0.014, ENOUGH = 0.06;
/** Blur draws its grains from the last this much of the recording, seconds */
const SPAN = 0.42;
/** Blur's grains, seconds */
const BLUR_SIZE = 0.2;
/** each voice's Blur mix: the note, an octave up, an octave down */
const OCTAVES = [[0.68, 0, 0], [0.54, 0.36, 0], [0.5, 0, 0.42], [0.45, 0.28, 0.36]];
const RATES = [1, 2, 0.5];
/** with Envelope Time on ∞, how long a shape's attack and decay take, seconds */
const INF_FADE = 1;
const POOL = 8;
/** how far the level must jump to be a new note: any less, and a held low chord's own beating sets it off */
const JUMP = 1.7, HJUMP = 2.6;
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

const WIN = 1024;
const HANN = Float32Array.from({ length: WIN + 2 }, (_, i) => 0.5 - 0.5 * Math.cos((TAU * i) / WIN));

/** Synth's grains: steady in the middle, each fading into the next over this much of its length, so no note of a chord can cancel for long */
const EDGE = 0.3;
const FLAT = Float32Array.from({ length: WIN + 2 }, (_, i) => {
  const x = Math.min(1, Math.min(i, WIN - i) / (EDGE * WIN));
  return x <= 0 ? 0 : 0.5 - 0.5 * Math.cos(Math.PI * x);
});

/** Overlapping grains of a fragment at one speed. Each new one starts where it lines up with the one before, so the note stays whole. */
class Cloud {
  private pos = new Float64Array(4);
  private inc = new Float64Array(4);
  private age = new Float64Array(4).fill(1e9);
  private len = new Float64Array(4).fill(1);
  private amp = new Float64Array(4);
  private last = -1;
  private due = 0;
  private see: number;
  constructor(private rate: number, sr: number) {
    this.see = 0.08 * sr;
  }

  clear(): void {
    this.age.fill(1e9);
    this.last = -1;
    this.due = 0;
  }

  /** Add n samples of f to out × g. still = one after another at one speed (a loop) rather than a haze. */
  render(f: Fragment, out: Float64Array, n: number, g: number, size: number, still: boolean, sr: number): void {
    if ((this.due -= n) <= 0) this.due += this.spawn(f, size, still, sr);
    const d = f.d, win = still ? FLAT : HANN, end = f.n - 2;
    for (let k = 0; k < 4; k++) {
      const len = this.len[k];
      if (this.age[k] >= len) continue;
      const inc = this.inc[k], a = this.amp[k] * g, step = WIN / len, up = inc > 1.5;
      let p = this.pos[k], w = this.age[k] * step;
      for (let i = 0; i < n && w < WIN; i++) {
        const j = p | 0, x = p - j, h = w | 0;
        if (j < end) {
          // an octave up, each sample is read with its neighbour, so what would fold back is gone
          const v = up ? 0.5 * (d[j] + d[j + 1]) : d[j] + (d[j + 1] - d[j]) * x;
          out[i] += a * v * (win[h] + (win[h + 1] - win[h]) * (w - h));
        }
        p += inc;
        w += step;
      }
      this.pos[k] = p;
      this.age[k] += n;
    }
  }

  /** Start a grain; returns samples until the next. */
  private spawn(f: Fragment, size: number, still: boolean, sr: number): number {
    const from = Math.max(f.a, f.n - SPAN * sr), room = f.n - 2 - from;
    let look = Math.min(0.09 * sr, 0.4 * room);
    const len = Math.max(256, Math.min(size, (room - look) / this.rate));
    const need = len * this.rate;
    look = Math.max(0, Math.min(look, room - need));
    // never the same jump twice running: its small error in each note's phase would add up to a note out of tune
    let at = from + rand() * Math.max(0, room - need - look);
    if (this.last >= 0 && look > 8) at = this.align(f, at, look);
    let k = 0;
    for (let j = 1; j < 4; j++) if (this.age[j] / this.len[j] > this.age[k] / this.len[k]) k = j;
    // every grain as loud as the loudest part of the note, however far it had died away
    let e = 0, c = 0;
    for (let i = at | 0, z = Math.min(f.n, at + need); i < z; i += 7, c++) e += f.d[i] * f.d[i];
    e = Math.sqrt(e / Math.max(1, c));
    if (e > f.loud) f.loud = e;
    this.amp[k] = (e > 1e-5 ? Math.min(4, f.loud / e) : 0) * (still ? 1 : 0.5);
    this.pos[k] = at;
    this.inc[k] = this.rate * (1 + (still ? 0 : 0.003 * (rand() - 0.5)));
    this.age[k] = 0;
    this.len[k] = len;
    this.last = k;
    return still ? len * (1 - EDGE) : len / 4;
  }

  /** The place within `look` samples of `at` where the recording best matches what the last grain is playing now. */
  private align(f: Fragment, at: number, look: number): number {
    const d = f.d, a = at | 0, p = this.pos[this.last] | 0;
    // about 80 ms where there is that much: long enough to tell the notes of a chord apart
    const span = Math.min(this.see, f.n - Math.max(p, a + look)), STEP = Math.max(5, Math.round(span / 200)), m = Math.floor(span / STEP);
    if (m < 40) return at;
    let best = -Infinity, off = 0;
    const go = (from: number, to: number, by: number) => {
      for (let o = from; o <= to; o += by) {
        let c = 0, e = 1e-9;
        for (let i = 0, j = a + o, q = p; i < m; i++, j += STEP, q += STEP) {
          c += d[j] * d[q];
          e += d[j] * d[j];
        }
        c /= Math.sqrt(e);
        if (c > best) (best = c), (off = o);
      }
    };
    go(0, look, 7);
    go(Math.max(0, off - 6), Math.min(look, off + 6), 1);
    return a + off;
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
  /** where the note's body begins: what Blur and Synth play from */
  a = 0;
  /** the loudest the note has been: while recording, by the follower; as grains are drawn, their RMS */
  pk = 0;
  loud = 0;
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
  /** a loop on its first time round, when it is only what you are hearing anyway */
  fresh = false;
  /** a fixed length instead of Envelope Time (Glitch B), seconds */
  dur = 0;
  env = 0;
  g = 0;
  rnd = rand();
  rndT = 0;
  /** has enough of the note to play (Blur and Synth) */
  ready = true;
  /** Blur's three octaves; Synth plays the first */
  readonly cloud: Cloud[];
  /** Synth's softening before the shaper, and the shaper's DC */
  lp = 0;
  dc = 0;
  // Glitch
  readonly own: Fragment;
  frag: Fragment;
  pos = 0;
  q = 0;
  xq = 0;

  constructor(size: number, sr: number) {
    this.cloud = RATES.map((r) => new Cloud(r, sr));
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
  /** the same for the highs alone, where a pluck shows over strings still ringing */
  private hp = 0;
  private hFast = 0;
  private hSlow = 0;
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
  /** a note still being listened to, before it replaces what is playing */
  private pend: Sound | null = null;
  /** when the last note began, samples */
  private began = -1e9;
  private pool: Sound[] = [];
  private down = [false, false];
  private pressed = [-1e9, -1e9];
  private clock = 0;

  // listening for a change of note without a new attack: the spectrum lately, last time, and now
  private N: number;
  private re: Float64Array;
  private im: Float64Array;
  private win: Float64Array;
  private was: Float64Array;
  private prev: Float64Array;
  private now: Float64Array;
  private due = 0;
  private known = false;
  private seen = 0;
  private odd = 0;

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
  private lm = 0;
  private apb: Float32Array[];
  private api = [0, 0, 0, 0];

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
    this.N = 4096 * k;
    this.ring = new Float32Array(32768 * k);
    this.RM = this.ring.length - 1;
    this.re = new Float64Array(this.N);
    this.im = new Float64Array(this.N);
    this.win = Float64Array.from({ length: this.N }, (_, i) => 0.5 - 0.5 * Math.cos((TAU * i) / this.N));
    const bins = Math.ceil((6000 * this.N) / sr);
    this.was = new Float64Array(bins);
    this.prev = new Float64Array(bins);
    this.now = new Float64Array(bins);
    this.apb = [0.0071, 0.0113, 0.0179, 0.0293].map((t) => new Float32Array(Math.round(t * sr)));
    fft(this.re, this.im); // builds the tables now rather than on the first note
    const size = Math.ceil(LOOP_MAX * sr) + 2048;
    this.pool = Array.from({ length: POOL }, () => new Sound(size, sr));
    this.blocks = Array.from({ length: 6 }, () => new Fragment(size));
    this.pre = Math.round(0.004 * sr);
    this.xf = Math.round(0.005 * sr);
    // footswitch presses arrive here; not a knob, so never saved with the patch
    this.p.cmd = 0;
  }

  process(n: number): void {
    this.setCh(1);
    const p = this.p, sr = this.sr;
    const voice = clamp(Math.round(p.voice), 0, 9);
    const trig = clamp(Math.round(p.trig), 0, 2);
    if (voice !== this.lastVoice || trig !== this.lastTrig) {
      // another style, or leaving Manual, lets go of what is sounding (Blur and Synth play the same recording, so they change over live)
      const swap = this.lastVoice >= 0 && Math.max(voice, this.lastVoice) >= GLITCH_A && voice !== this.lastVoice;
      const left = this.lastTrig >= 0 && trig !== this.lastTrig && (trig === MANUAL || this.lastTrig === MANUAL);
      if (swap || left) {
        for (const s of this.pool) if (s.on) this.cut(s, true);
        if (this.pend) this.pend.on = false;
        this.pend = null;
        this.down.fill(false);
      } else if (voice < GLITCH_A) for (const s of this.pool) if (s.kind !== LOOP) s.kind = kindOf(voice);
      if (voice !== this.lastVoice) this.blockAt = -1;
      this.lastVoice = voice;
      this.lastTrig = trig;
    }
    this.controls(n);

    const hit = this.listen(n);
    this.clock += n;
    const slid = !hit && this.changed(n, trig);
    for (const s of this.pool) if (s.on) this.feed(s, n);
    if (hit) this.note(voice, trig, 0);
    else if (slid) this.note(voice, trig, Math.round(0.075 * this.sr));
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
    if (this.pend) this.arm(this.pend, trig, false);
    if (voice === GLITCH_B) this.scroll(trig);

    const out = this.tmp;
    out.fill(0);
    if (voice >= SWELL_A) this.swell(out, n, voice, trig);
    let synth = false;
    for (const s of this.pool) {
      if (!s.on || !s.ready) continue;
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
    const hc = onePole(2500, sr), rh = Math.exp(-1 / (0.03 * sr));
    const wired = trig.on, to = trig.off(0);
    let hit = false;
    for (let i = 0; i < n; i++) {
      const x = this.sum(inp, i);
      this.inb[i] = x;
      this.ring[this.w] = x;
      this.w = (this.w + 1) & this.RM;
      const a = x < 0 ? -x : x;
      this.fast = a > this.fast ? a : this.fast * rf;
      this.hp += (x - this.hp) * hc;
      const h = Math.abs(x - this.hp);
      this.hFast = h > this.hFast ? h : this.hFast * rh;
      if (this.lock > 0) {
        this.lock--;
        if (this.fast > this.slow) this.slow = this.fast;
        if (this.hFast > this.hSlow) this.hSlow = this.hFast;
      } else {
        if (this.fast > thr && (this.fast > JUMP * this.slow || (this.hFast > 0.05 * thr && this.hFast > HJUMP * this.hSlow))) {
          if (!wired) hit = true;
          this.heard();
          this.slow = this.fast;
          this.hSlow = this.hFast;
          this.lock = Math.round(0.08 * sr);
        } else {
          this.slow += (this.fast - this.slow) * (this.fast > this.slow ? up : dn);
          this.hSlow += (this.hFast - this.hSlow) * (this.hFast > this.hSlow ? up : dn);
        }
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

  /**
   * The note has changed without a new attack (legato, a glide, a level that never dipped):
   * the spectrum has settled somewhere unlike where it was. Without this the effect would go on
   * holding the old note against the new one.
   */
  private changed(n: number, trig: number): boolean {
    if (trig === MANUAL || this.ins.trig.on) return false;
    if ((this.due -= n) > 0) return false;
    const { N, re, im, ring, RM, win, now, prev, was } = this;
    this.due += N >> 2;
    if (this.fast < 0.35 * this.p.level) {
      this.known = false;
      return false;
    }
    // not until the last note fills the window
    if (this.clock - this.began < N * 1.05) return false;
    for (let i = 0; i < N; i++) re[i] = ring[(this.w - N + i) & RM] * win[i];
    im.fill(0);
    fft(re, im);
    let e = 0;
    // each frequency blurred by a third of a semitone or so either way (im: a running sum), so vibrato is one note
    const top = Math.ceil(now.length * 1.03);
    let sum = 0;
    for (let k = 0; k <= top; k++) im[k] = sum += k < 3 ? 0 : Math.hypot(re[k], im[k]);
    for (let k = 3; k < now.length; k++) {
      const w = k * 0.028, a = Math.max(0, Math.round(k - w) - 1), b = Math.min(top, Math.round(k + w));
      e += now[k] = (im[b] - im[a]) / (b - a);
    }
    // square roots, so the harmonics count as well as the fundamental; e makes it a unit vector
    e = e > 0 ? 1 / Math.sqrt(e) : 0;
    let same = 0, still = 0;
    for (let k = 3; k < now.length; k++) {
      const v = (now[k] = Math.sqrt(now[k]) * e);
      same += v * was[k];
      still += v * prev[k];
      prev[k] = v;
    }
    if (!this.known) {
      was.set(now);
      this.known = true;
      this.odd = this.seen = 0;
      return false;
    }
    this.odd = same < 0.93 ? this.odd + 1 : 0;
    // plainly different: at once; only somewhat: once it has stayed so for longer than a wobble
    if (this.odd >= (same < 0.72 ? 2 : 9) && still > 0.9) {
      this.known = false;
      this.due = N; // let it settle before comparing again
      return true;
    }
    // follow slow changes (a filter opening, a string dying away) without calling them notes
    if (!this.odd) {
      // the first quarter second counts for more: it may have begun at one end of a vibrato
      const by = this.seen++ < 12 ? 0.15 : 0.015;
      for (let k = 3; k < now.length; k++) was[k] += by * (now[k] - was[k]);
    }
    return false;
  }

  /** A new note was played, `back` samples ago. */
  private note(voice: number, trig: number, back: number): void {
    this.egT = 0;
    this.began = this.clock - back;
    if (!back) this.known = false;
    if (trig === MANUAL) return;
    if (voice < GLITCH_A) {
      // what was being recorded ends where this begins
      for (const o of this.pool) if (o.on && o.kind !== LOOP) this.stop(o.frag, back + 2 * this.pre);
      if (this.pend) this.arm(this.pend, trig, true);
      let s = this.pend as Sound | null; // too short to use: this note has its place
      if (!s) {
        s = this.free(this.next, kindOf(voice));
        this.next = 1 - this.next;
      }
      s.ready = false;
      this.record(s, s.own, back);
      s.frag.a = back ? 0 : Math.round(SKIP * this.sr) + this.pre;
      this.pend = s;
      return;
    }
    const ch = this.next;
    this.next = 1 - ch;
    if (voice >= SWELL_A) {
      this.swT = 0;
      this.swCh = ch;
    } else if (voice === GLITCH_B) {
      // Envelope Time is how often a note is taken: rarely at 0, always at ∞
      if (rand() < Math.min(1, 0.05 + 0.95 * (this.kv.etime / 0.8) ** 1.5)) this.interrupt(ch, trig, false);
    } else {
      const s = this.start(ch, LOOP, trig);
      this.record(s, s.own, 0);
      s.fresh = true;
    }
  }

  /** A waiting note takes its place once there is enough of it (or, if it has ended, whatever there is). */
  private arm(s: Sound, trig: number, now: boolean): void {
    const f = s.frag, got = (f.n - f.a) / this.sr;
    if (got < ENOUGH && !(got > 0.02 && (now || f.n >= f.max))) {
      if (f.n >= f.max && !now) {
        s.on = false;
        this.pend = null;
      }
      return;
    }
    s.ready = true;
    this.pend = null;
    this.replace(s, trig);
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
      const sr = this.sr;
      const back = Math.round(clamp((this.clock - this.began) / sr - SKIP, 0.09, SPAN) * sr);
      let e = 0;
      for (let i = 1; i <= back; i++) e += this.ring[(this.w - i) & this.RM] ** 2;
      if (e / back < 1e-5) return;
      const s = this.start(ch, kindOf(voice), trig);
      this.record(s, s.own, back);
      s.frag.a = 0;
      // pressed right on the note: go on listening
      if (back > 0.15 * sr) s.frag.max = s.frag.n;
      s.held = true;
    }
  }

  /** Let a sound go: a footswitch's note through its shape's decay; a replaced one quickly, or on ∞ through the decay too. */
  private cut(s: Sound, replaced: boolean): void {
    if (s.rt >= 0) return;
    const z = this.zone;
    const decays = z === 0 || z === 1 || z === 3 || z === RANDOM;
    const long = this.T === Infinity ? INF_FADE : this.T > 0 ? this.T : 0;
    s.rt = 0;
    s.relFrom = s.env;
    s.relCurve = decays && long > 0 && !replaced;
    // a replaced note melts into the next, the longer it has been held the slower; a loop makes way at once
    if (replaced) s.relT = s.kind === BLUR ? clamp(0.35 * s.t, 0.06, 0.4) : s.kind === SYNTH ? clamp(0.25 * s.t, 0.03, 0.15) : 0.012;
    else s.relT = s.relCurve ? Math.max(0.05, z === 1 || z === 3 ? long / 2 : long) : [0.15, 0.05, 0.012][s.kind];
  }

  /** A voice for a new note on a channel, letting go of what it replaces. */
  private start(ch: number, kind: number, trig: number): Sound {
    const s = this.free(ch, kind);
    this.replace(s, trig);
    return s;
  }

  private replace(s: Sound, trig: number): void {
    const both = trig === MONO || (s.kind === LOOP && this.lastVoice === GLITCH_B && trig !== MANUAL);
    for (const o of this.pool) if (o.on && o !== s && o.ready && (both || o.ch === s.ch)) this.cut(o, true);
  }

  private free(ch: number, kind: number): Sound {
    let s = this.pool.find((o) => !o.on) ?? null;
    // every voice busy: the quietest one that was let go
    if (!s) for (const o of this.pool) if (o.rt >= 0 && (!s || o.g < s.g)) s = o;
    s ??= this.pool[0];
    s.on = s.ready = true;
    s.ch = ch;
    s.kind = kind;
    s.t = 0;
    s.rt = -1;
    s.held = s.fresh = false;
    s.dur = 0;
    s.env = s.g = s.lp = s.dc = 0;
    for (const c of s.cloud) c.clear();
    s.rnd = rand();
    s.rndT = 0;
    return s;
  }

  // ------------------------------------------------------------- sampling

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
    f.a = 0;
    f.pk = this.fast;
    f.loud = 0;
    f.at = this.clock;
    s.frag = f;
    s.pos = s.q = s.xq = 0;
  }

  private feed(s: Sound, n: number): void {
    const f = s.frag;
    if (f.at === this.clock || f.n >= f.max) return;
    f.at = this.clock;
    for (let i = 0; i < n && f.n < f.max; i++) f.d[f.n++] = this.inb[i];
    if (s.kind === LOOP) return;
    // a note that has been let go: the silence after it is no part of it
    if (this.fast > f.pk) f.pk = this.fast;
    else if (this.fast < 0.22 * f.pk) this.stop(f, 0.07 * this.sr);
  }

  /** No more into a fragment, and take off its last few samples. */
  private stop(f: Fragment, trim: number): void {
    if (f.n >= f.max) return;
    f.n = f.max = Math.round(Math.max(Math.min(f.n, f.a + 0.022 * this.sr), f.n - trim));
  }

  /** Glitch B: a note goes into one of the six blocks at random, and loops for a while. */
  private interrupt(ch: number, trig: number, held: boolean): void {
    const s = this.start(ch, LOOP, trig);
    const b = Math.floor(rand() * 6);
    const L = Math.round((1 + Math.floor(rand() * 5)) * (GRAIN / 2) * this.sr);
    this.record(s, this.blocks[b], held ? L : 0);
    s.frag.L = L;
    s.frag.max = Math.min(s.frag.d.length, Math.max(s.frag.n, L + this.xf + 8));
    s.held = held;
    s.dur = clamp((L / this.sr) * (3 + Math.floor(rand() * 4)), 0.26, 1.4);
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
    let to = lv < 0 ? 0 : lv;
    if (lv < 0 && s.g < 1e-3) {
      s.on = false;
      return;
    }
    const one = this.one;
    one.fill(0);
    if (s.kind === LOOP) this.loop(s, one, n, voice);
    else if (s.kind === BLUR) {
      for (let k = 0; k < 3; k++) {
        if (voice < SYNTH_A) this.oct[k] += (OCTAVES[voice][k] - this.oct[k]) * 0.02;
        if (this.oct[k] > 0.004) s.cloud[k].render(s.frag, one, n, this.oct[k], BLUR_SIZE * this.sr, false, this.sr);
      }
      // it gathers behind the note rather than starting with it
      to *= Math.min(1, s.t / 0.1) ** 1.5;
    } else this.synth(s, one, n, voice === SYNTH_B);
    const sm = 1 - Math.exp(-1 / ([0.012, 0.006, 0.0015][s.kind] * this.sr));
    let g = s.g;
    for (let i = 0; i < n; i++) {
      g += (to - g) * sm;
      out[i] += one[i] * g;
    }
    s.g = g;
  }

  /** Synth: one short grain of the note round and round, levelled, softened and shaped: hard and bright, or nearly round. */
  private synth(s: Sound, one: Float64Array, n: number, soft: boolean): void {
    s.cloud[0].render(s.frag, one, n, 1, (GRAIN / (1 - EDGE)) * this.sr, true, this.sr);
    const loud = Math.max(1e-3, s.frag.loud);
    const lp = onePole(soft ? 1000 : 700, this.sr), dc = 1 - Math.exp((-TAU * 12) / this.sr);
    const g = (soft ? 1.4 : 3.2) / loud, lean = soft ? 0.25 : 0.3, amp = (soft ? 0.7 : 0.72) * loud;
    for (let i = 0; i < n; i++) {
      s.lp += (one[i] - s.lp) * lp;
      const y = ftanh(g * s.lp + lean);
      s.dc += (y - s.dc) * dc;
      one[i] = amp * (y - s.dc);
    }
  }

  /** A fragment going round; the head cross-fades where it jumps back. */
  private loop(s: Sound, out: Float64Array, n: number, voice: number): void {
    const f = s.frag, XF = this.xf;
    const L = voice === GLITCH_A || !f.L ? Math.round(GLITCH_LENGTHS[this.lengthAt()] * this.sr) : f.L;
    // the first time round it doubles the note itself, so as much as you hear of that, it waits
    const g0 = s.fresh ? 1 - Math.min(1, 2 * this.kv.dry) : 1;
    const rd = (at: number): number => (at < f.n ? f.d[at] : 0);
    for (let i = 0; i < n; i++) {
      if (s.pos >= L) {
        s.q = s.pos;
        s.xq = XF;
        s.pos %= L;
        s.fresh = false;
      }
      let v = rd(s.pos++);
      if (s.xq > 0) {
        const x = s.xq-- / XF;
        v += (rd(s.q++) - v) * x;
      }
      out[i] += 0.8 * v * (s.fresh ? g0 : 1);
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
    const sm = 1 - Math.exp(-1 / (0.01 * this.sr));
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
        x = 1.7 * this.fzLp * k * k;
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
    const g = Math.tan((Math.PI * Math.min(sr * 0.42, 160 * (12000 / 160) ** this.dim)) / sr);
    const k = soft ? 0.3 : 0.5; // on the recordings a sweep rings out clearly at its cutoff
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
    const d = b[j], y = d - 0.6 * x;
    b[j] = x + 0.6 * y;
    this.api[k] = j + 1 === b.length ? 0 : j + 1;
    return y;
  }

  /**
   * Dimension in Blur and Swell: a delay whose time, feedback and damping grow together,
   * from a millisecond (flanging) to more than half a second (a dark, smeared space; twice
   * that in Blur ±1). Its time drifts a little, and glides like tape, so moving it bends the pitch.
   */
  private space(out: Float64Array, n: number, voice: number): void {
    const sr = this.sr, M = this.line.length - 1, line = this.line;
    const on = voice < SYNTH_A || voice >= SWELL_A;
    const d = this.dim;
    this.lm += (0.55 * n) / sr;
    this.lm -= Math.floor(this.lm);
    const base = 0.001 + (voice === 3 ? 1.1 : 0.58) * d ** 1.6;
    const T = Math.min(M - 8, base * (1 + Math.min(0.25, (voice >= SWELL_A ? 0.0018 : 0.0009) / base) * Math.sin(TAU * this.lm)) * sr);
    const fb = 0.86 * d ** 0.7;
    const lp = onePole(9000 * (2400 / 9000) ** d, sr);
    const wet = 0.9 * Math.min(1, d * 4);
    const kT = 1 / (0.07 * sr);
    for (let i = 0; i < n; i++) {
      const x = on ? out[i] : 0;
      this.lT += clamp((T - this.lT) * kT, -0.6, 0.6);
      const at = this.lw - this.lT;
      const j = Math.floor(at);
      const p = line[j & M];
      const v = p + (line[(j + 1) & M] - p) * (at - j);
      this.lz += (v - this.lz) * lp;
      let y = this.lz;
      for (let k = 0; k < 4; k++) y = this.ap(k, y);
      line[this.lw] = x + 8 * ftanh((y * fb) / 8);
      this.lw = (this.lw + 1) & M;
      out[i] += wet * (y - 0.4 * x);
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
