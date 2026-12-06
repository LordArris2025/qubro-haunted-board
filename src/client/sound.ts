// All sound is synthesised with the Web Audio API. No audio files are bundled,
// so there is nothing to license and nothing to download.
//
// Two layers:
//   sfx       short one-shot sounds for game events (dice, footsteps, ghost shriek...)
//   ambience  a quiet looping dread bed (drone, wind) with random creaks, whispers,
//             bells and knocks. Starts only after a tap (browsers require one) and
//             stops when muted or when the tab is hidden.

import { readPref, writePref } from './platform';

type AudioCtor = typeof AudioContext;
type WebkitWindow = Window & { webkitAudioContext?: AudioCtor };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let wet: GainNode | null = null;
let reverb: ConvolverNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = readPref('muted') === '1';

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  writePref('muted', value ? '1' : '0');
  if (value) ambience.stop();
  else if (ambience.wanted) ambience.start();
}

function audio(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
      if (!Ctor) return null;
      // iPhone: let Web Audio play even with the silent switch on (iOS 16.4+, ignored elsewhere).
      try {
        (navigator as Navigator & { audioSession?: { type: string } }).audioSession!.type = 'playback';
      } catch {
        /* not supported */
      }
      ctx = new Ctor();
      buildGraph(ctx);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Try to start audio. False if the browser still blocks it (it then needs a tap). True when muted: nothing is needed. */
export async function unlockAudio(): Promise<boolean> {
  const c = audio();
  if (!c) return true;
  try {
    await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 250))]);
  } catch {
    /* fall through to the state check */
  }
  return c.state === 'running';
}

/** master -> compressor -> speakers, plus a cave-like reverb send (generated impulse, no files). */
function buildGraph(c: AudioContext): void {
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 6;
  master = c.createGain();
  master.gain.value = 0.85;
  master.connect(comp).connect(c.destination);

  const len = Math.floor(c.sampleRate * 2.4);
  const impulse = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  reverb = c.createConvolver();
  reverb.buffer = impulse;
  wet = c.createGain();
  wet.gain.value = 0.5;
  reverb.connect(wet).connect(master);
}

function noise(c: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** Connect a node to the speakers, and to the reverb when `room` > 0. */
function route(c: AudioContext, node: AudioNode, room: number, pan = 0): void {
  let out: AudioNode = node;
  if (pan !== 0 && typeof c.createStereoPanner === 'function') {
    const p = c.createStereoPanner();
    p.pan.value = pan;
    out.connect(p);
    out = p;
  }
  if (master) out.connect(master);
  const rev = reverb;
  if (room > 0 && rev) {
    const send = c.createGain();
    send.gain.value = room;
    out.connect(send).connect(rev);
  }
}

type ToneOpts = {
  type?: OscillatorType;
  vol?: number;
  at?: number;
  slideTo?: number;
  room?: number;
  attack?: number;
  vibrato?: { hz: number; cents: number };
  pan?: number;
};

function tone(freq: number, dur: number, o: ToneOpts = {}): void {
  const c = audio();
  if (!c) return;
  const { type = 'sine', vol = 0.08, at = 0, slideTo, room = 0, attack = 0.012, vibrato, pan = 0 } = o;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  if (vibrato) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = vibrato.hz;
    depth.gain.value = (freq * (Math.pow(2, vibrato.cents / 1200) - 1)) | 0;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t0);
    lfo.stop(t0 + dur + 0.05);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  route(c, gain, room, pan);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

type NoiseOpts = { dur: number; vol?: number; at?: number; f0: number; f1?: number; q?: number; filter?: BiquadFilterType; room?: number; pan?: number; attack?: number };

function hiss(o: NoiseOpts): void {
  const c = audio();
  if (!c) return;
  const { dur, vol = 0.05, at = 0, f0, f1, q = 1, filter = 'bandpass', room = 0, pan = 0, attack = 0.01 } = o;
  const t0 = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noise(c);
  src.loop = true;
  const flt = c.createBiquadFilter();
  flt.type = filter;
  flt.Q.value = q;
  flt.frequency.setValueAtTime(f0, t0);
  if (f1 !== undefined) flt.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(flt).connect(gain);
  route(c, gain, room, pan);
  src.start(t0, Math.random());
  src.stop(t0 + dur + 0.05);
}

// ---------- building blocks for the creepy sounds ----------

/** Old wood or a hinge: a wobbling saw through a resonant filter plus a little friction noise. */
function creak(at = 0, dur = 0.9, base = 120, vol = 0.05, pan = 0): void {
  tone(base, dur, { type: 'sawtooth', vol, at, slideTo: base * (0.6 + Math.random() * 0.5), room: 0.5, pan, vibrato: { hz: 14 + Math.random() * 8, cents: 90 }, attack: 0.15 });
  hiss({ dur, vol: vol * 0.7, at, f0: 500 + Math.random() * 300, f1: 900, q: 8, room: 0.4, pan, attack: 0.2 });
}

/** A breathy voice-like murmur: noise through two moving vowel filters, pulsed like syllables. */
function whisper(at = 0, pan = 0, vol = 0.035): void {
  const c = audio();
  if (!c) return;
  const t0 = c.currentTime + at;
  const dur = 1.6 + Math.random() * 1.2;
  const src = c.createBufferSource();
  src.buffer = noise(c);
  src.loop = true;
  const f1 = c.createBiquadFilter();
  f1.type = 'bandpass';
  f1.Q.value = 6;
  f1.frequency.setValueAtTime(500 + Math.random() * 300, t0);
  f1.frequency.linearRampToValueAtTime(350 + Math.random() * 500, t0 + dur);
  const f2 = c.createBiquadFilter();
  f2.type = 'bandpass';
  f2.Q.value = 8;
  f2.frequency.setValueAtTime(1500 + Math.random() * 600, t0);
  f2.frequency.linearRampToValueAtTime(1100 + Math.random() * 1400, t0 + dur);
  const pulse = c.createGain();
  pulse.gain.value = 0.5;
  const lfo = c.createOscillator();
  lfo.frequency.value = 4 + Math.random() * 3;
  const lfoDepth = c.createGain();
  lfoDepth.gain.value = 0.5;
  lfo.connect(lfoDepth).connect(pulse.gain);
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.35);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f1);
  src.connect(f2);
  f1.connect(pulse);
  f2.connect(pulse);
  pulse.connect(env);
  route(c, env, 0.9, pan);
  src.start(t0, Math.random());
  lfo.start(t0);
  src.stop(t0 + dur + 0.05);
  lfo.stop(t0 + dur + 0.05);
}

/** A cold bell: a tritone pair (the "devil's interval") that rings out in the reverb. */
function bell(freq: number, at = 0, vol = 0.045, pan = 0): void {
  tone(freq, 3, { type: 'sine', vol, at, room: 1, pan, attack: 0.005 });
  tone(freq * 1.4142, 2.6, { type: 'sine', vol: vol * 0.6, at, room: 1, pan, attack: 0.005 });
  tone(freq * 2.76, 1.4, { type: 'sine', vol: vol * 0.25, at, room: 1, pan, attack: 0.005 });
}

function thud(at = 0, vol = 0.12, f = 75): void {
  tone(f, 0.28, { type: 'sine', vol, at, slideTo: f * 0.45, attack: 0.004 });
  hiss({ dur: 0.12, vol: vol * 0.5, at, f0: 260, f1: 90, filter: 'lowpass', attack: 0.004 });
}

function beat(at = 0, vol = 0.14): void {
  thud(at, vol, 58);
  thud(at + 0.17, vol * 0.75, 52);
}

let stepSide = 0;

export const sfx = {
  /** Bones rattling in a cup: a handful of hollow clicks, then a knock. */
  roll() {
    for (let i = 0; i < 7; i++) hiss({ dur: 0.04, vol: 0.05, at: i * 0.06 + Math.random() * 0.02, f0: 1800 + Math.random() * 2500, q: 5, room: 0.25 });
    // the die hits the table and bounces, softer each time
    thud(0.5, 0.16, 120);
    thud(0.8, 0.1, 140);
    thud(1.0, 0.06, 160);
    hiss({ dur: 0.05, vol: 0.06, at: 1.12, f0: 2400, q: 4, room: 0.3 });
  },
  /** A footstep on old boards, alternating feet. */
  step() {
    stepSide = 1 - stepSide;
    hiss({ dur: 0.11, vol: 0.07, f0: 320, f1: 110, filter: 'lowpass', room: 0.3, pan: stepSide ? 0.25 : -0.25, attack: 0.004 });
    tone(stepSide ? 92 : 80, 0.1, { type: 'sine', vol: 0.07, slideTo: 50, attack: 0.004 });
  },
  /** Creaking rungs and a dark rising chord. */
  ladder() {
    creak(0, 0.5, 150, 0.04);
    creak(0.22, 0.5, 190, 0.035);
    [196, 233, 294].forEach((f, i) => tone(f, 0.7, { type: 'triangle', vol: 0.035, at: 0.15 + i * 0.1, room: 0.6 }));
  },
  /** The grab: a shriek that falls into a thud, with a breath of wind. */
  ghost() {
    tone(980, 0.75, { type: 'sawtooth', vol: 0.05, slideTo: 240, room: 0.7, vibrato: { hz: 9, cents: 160 } });
    tone(1470, 0.7, { type: 'square', vol: 0.02, slideTo: 380, room: 0.7, vibrato: { hz: 11, cents: 120 } });
    hiss({ dur: 0.8, vol: 0.07, f0: 2600, f1: 500, q: 2, room: 0.6 });
    thud(0.5, 0.16, 70);
    whisper(0.55, 0.4, 0.05);
  },
  /** The charm works: a clean cold bell. */
  blocked() {
    bell(880, 0, 0.06);
    tone(1760, 0.5, { type: 'sine', vol: 0.03, at: 0.05, room: 0.8 });
  },
  /** Chest lid creaks open, a latch clicks, something glints. */
  treasure() {
    creak(0, 0.8, 110, 0.05);
    hiss({ dur: 0.04, vol: 0.09, at: 0.82, f0: 3200, q: 6 });
    bell(1318, 0.95, 0.035);
  },
  tap() {
    hiss({ dur: 0.05, vol: 0.08, f0: 2200, q: 4 });
    tone(180, 0.08, { type: 'triangle', vol: 0.06, slideTo: 90 });
  },
  /** Relief: a minor chord that brightens to major. */
  win() {
    [262, 311, 392].forEach((f, i) => tone(f, 0.55, { type: 'triangle', vol: 0.045, at: i * 0.07, room: 0.7 }));
    [330, 392, 494].forEach((f, i) => tone(f, 0.9, { type: 'triangle', vol: 0.05, at: 0.4 + i * 0.07, room: 0.8 }));
    bell(1047, 0.45, 0.03);
  },
  /** The keeper roars: detuned growl and a pair of heartbeats. */
  lose() {
    tone(95, 0.7, { type: 'sawtooth', vol: 0.06, slideTo: 42, room: 0.5, vibrato: { hz: 18, cents: 70 } });
    tone(99, 0.7, { type: 'sawtooth', vol: 0.05, slideTo: 44, room: 0.5 });
    hiss({ dur: 0.6, vol: 0.07, f0: 700, f1: 120, filter: 'lowpass', room: 0.4 });
    beat(0.5, 0.12);
  },
  /** Escape: the exit door creaks open and warm bells ring. */
  finish() {
    creak(0, 1.0, 100, 0.05);
    [392, 523, 659, 784].forEach((f, i) => bell(f, 0.9 + i * 0.14, 0.04));
    [196, 247, 294].forEach((f, i) => tone(f, 1.6, { type: 'triangle', vol: 0.04, at: 1.0 + i * 0.05, room: 0.9 }));
  },
  /** The escape party: firework whooshes and pops with a shower of bells. Lasts about 3.5 s. */
  cheer() {
    [0.95, 1.45, 1.95, 2.6, 3.25].forEach((at, i) => {
      hiss({ dur: 0.32, vol: 0.04, at: at - 0.3, f0: 600, f1: 3200, q: 2, room: 0.4 });
      hiss({ dur: 0.2, vol: 0.06, at, f0: 3200, f1: 900, q: 1.5, room: 0.5, pan: ((i % 3) - 1) * 0.35 });
      thud(at, 0.1, 150 - i * 8);
      [523, 659, 784, 1047].forEach((f, j) => bell(f, at + 0.05 * j, 0.025, ((i % 3) - 1) * 0.3));
    });
  },
  /** One heartbeat; the duel overlay repeats it while the clock runs. */
  heartbeat() {
    beat(0, 0.15);
  },
  /** The opening: a long gust of cold wind. */
  gust() {
    hiss({ dur: 3.6, vol: 0.05, f0: 180, f1: 620, q: 0.7, room: 0.6, attack: 1.2 });
  },
  /** The opening: one ghostly wail. */
  wail() {
    moan();
  },
  /** The opening: thunder rolling in behind the lightning. */
  thunder() {
    hiss({ dur: 1.8, vol: 0.09, f0: 160, f1: 60, q: 0.6, filter: 'lowpass', room: 0.7, attack: 0.04 });
    thud(0.05, 0.16, 48);
    thud(0.5, 0.1, 40);
  },
  /** The opening: an old door creaking open. */
  creak() {
    tone(150, 1.1, { type: 'sawtooth', vol: 0.03, slideTo: 82, room: 0.5, attack: 0.2, vibrato: { hz: 34, cents: 260 } });
    hiss({ dur: 0.9, vol: 0.015, f0: 900, f1: 300, q: 4, room: 0.3 });
  },
  /** The opening: a rolled board flung open on the floor. */
  unroll() {
    hiss({ dur: 0.75, vol: 0.06, f0: 300, f1: 2600, q: 1, room: 0.4, attack: 0.05 });
    thud(0.7, 0.1, 90);
  },
  /** The opening: a bell as the title lands. */
  chime() {
    [523, 784, 1047].forEach((f, i) => bell(f, i * 0.08, 0.05));
  },
  /** A spirit rising from a grave. */
  rise() {
    tone(180, 0.35, { type: 'sine', vol: 0.04, slideTo: 520, room: 0.8, vibrato: { hz: 8, cents: 80 } });
  },
  /** A silver bullet: sharp crack and a low kick. */
  shot() {
    hiss({ dur: 0.16, vol: 0.12, f0: 3600, f1: 500, q: 0.8, room: 0.5, attack: 0.002 });
    thud(0, 0.12, 95);
  },
  /** A knife whistling through the air into wood. */
  knife() {
    hiss({ dur: 0.18, vol: 0.07, f0: 900, f1: 4200, q: 6 });
    thud(0.17, 0.1, 140);
  },
  /** A spirit destroyed: a falling wail. */
  banish() {
    tone(1100, 0.5, { type: 'sine', vol: 0.045, at: 0.05, slideTo: 200, room: 0.9, vibrato: { hz: 13, cents: 140 } });
    bell(1568, 0.05, 0.025);
  },
  /** One candle of the seance: each has its own note. */
  candle(i: number) {
    tone([220, 261.6, 311.1, 370, 440][i] ?? 220, 0.45, { type: 'triangle', vol: 0.07, room: 0.7 });
  },
  /** Sticky cobwebs. */
  web() {
    hiss({ dur: 0.5, vol: 0.06, f0: 5200, f1: 1400, q: 3, room: 0.4, attack: 0.08 });
    whisper(0.1, -0.4, 0.03);
  },
  /** Bone jaws snapping shut. */
  trap() {
    hiss({ dur: 0.05, vol: 0.14, f0: 2400, q: 3, attack: 0.002 });
    hiss({ dur: 0.05, vol: 0.12, at: 0.07, f0: 1500, q: 3, attack: 0.002 });
    thud(0.08, 0.16, 65);
  },
  /** Dragging an ankle out of a bony grip. */
  pull() {
    thud(0, 0.09, 105);
    hiss({ dur: 0.07, vol: 0.05, f0: 700, f1: 1600, q: 5 });
  },
  /** A silk thread snapping. */
  snip() {
    hiss({ dur: 0.05, vol: 0.1, f0: 5200, q: 7, attack: 0.002 });
    tone(1250, 0.25, { type: 'triangle', vol: 0.04, slideTo: 620, room: 0.5 });
  },
  /** Skulls scraping across stone. */
  shuffle() {
    hiss({ dur: 0.22, vol: 0.05, f0: 420, f1: 900, q: 3, room: 0.4, attack: 0.05 });
    tone(150, 0.08, { type: 'triangle', vol: 0.04, at: 0.2, slideTo: 90 });
  },
  /** A hungry growl, then two wet bites. */
  devour() {
    tone(70, 1.1, { type: 'sawtooth', vol: 0.09, slideTo: 38, room: 0.5, vibrato: { hz: 22, cents: 120 }, attack: 0.1 });
    hiss({ dur: 0.9, vol: 0.06, f0: 300, f1: 900, q: 2, room: 0.5, attack: 0.3 });
    for (const at of [0.62, 1.05]) {
      hiss({ dur: 0.09, vol: 0.14, at, f0: 1500, f1: 300, q: 2, attack: 0.002 });
      thud(at, 0.17, 62);
    }
  },
  /** A shove from behind: a grunt, then a rush of air rising or falling. */
  shove(up: boolean) {
    thud(0.35, 0.14, 90);
    tone(up ? 220 : 520, 0.9, { type: 'triangle', vol: 0.05, at: 0.5, slideTo: up ? 700 : 130, room: 0.7, vibrato: { hz: 12, cents: 110 } });
    hiss({ dur: 0.95, vol: 0.06, at: 0.45, f0: up ? 500 : 2400, f1: up ? 2800 : 300, q: 2, room: 0.5, attack: 0.2 });
  },
  /** A single random scare, played by the ambience loop. */
  whisper() {
    whisper(0, Math.random() * 1.6 - 0.8);
  },
};

// ---------- the dread bed ----------

type Bed = { nodes: AudioScheduledSourceNode[]; gain: GainNode };
let bed: Bed | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let wantedAmbience = false;

function randomEvent(): void {
  const pan = Math.random() * 1.8 - 0.9;
  const r = Math.random();
  if (r < 0.26) creak(0, 0.9 + Math.random() * 0.8, 90 + Math.random() * 90, 0.03, pan);
  else if (r < 0.52) whisper(0, pan, 0.03);
  else if (r < 0.68) bell(330 + Math.random() * 220, 0, 0.03, pan);
  else if (r < 0.84) {
    thud(0, 0.07, 62);
    thud(0.45, 0.06, 60);
  } else {
    // a far-off, thin wail
    tone(520 + Math.random() * 200, 2.2, { type: 'sine', vol: 0.012, slideTo: 380, room: 1, pan, attack: 0.9, vibrato: { hz: 5, cents: 60 } });
  }
}

function scheduleNext(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(
    () => {
      if (bed && !document.hidden) randomEvent();
      if (bed) scheduleNext();
    },
    5000 + Math.random() * 9000,
  );
}

export const ambience = {
  get wanted(): boolean {
    return wantedAmbience;
  },
  /** Start the loop. Call from a tap/click handler. Safe to call repeatedly. */
  start(): void {
    wantedAmbience = true;
    const c = audio();
    if (!c || bed) return;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 3);
    route(c, gain, 0.25);

    const nodes: AudioScheduledSourceNode[] = [];
    // Low drone: three slightly detuned oscillators through a slowly breathing low-pass.
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 170;
    lp.Q.value = 3;
    for (const [f, type, v] of [
      [55, 'sawtooth', 0.05],
      [55.8, 'sawtooth', 0.045],
      [41.2, 'sine', 0.09],
    ] as const) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.value = v;
      o.connect(g).connect(lp);
      o.start();
      nodes.push(o);
    }
    lp.connect(gain);
    const breathe = c.createOscillator();
    breathe.frequency.value = 0.07;
    const breatheDepth = c.createGain();
    breatheDepth.gain.value = 70;
    breathe.connect(breatheDepth).connect(lp.frequency);
    breathe.start();
    nodes.push(breathe);

    // Wind: filtered noise whose pitch drifts.
    const wind = c.createBufferSource();
    wind.buffer = noise(c);
    wind.loop = true;
    const wf = c.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 420;
    wf.Q.value = 1.4;
    const wg = c.createGain();
    wg.gain.value = 0.05;
    wind.connect(wf).connect(wg).connect(gain);
    const sweep = c.createOscillator();
    sweep.frequency.value = 0.045;
    const sweepDepth = c.createGain();
    sweepDepth.gain.value = 260;
    sweep.connect(sweepDepth).connect(wf.frequency);
    wind.start();
    sweep.start();
    nodes.push(wind, sweep);

    bed = { nodes, gain };
    scheduleNext();
  },
  stop(): void {
    wantedAmbience = false;
    if (timer) clearTimeout(timer);
    timer = null;
    if (!bed || !ctx) {
      bed = null;
      return;
    }
    const { nodes, gain } = bed;
    bed = null;
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    for (const n of nodes) {
      try {
        n.stop(t + 0.7);
      } catch {
        // already stopped
      }
    }
  },
};

// Pause everything while the tab is hidden, resume when it comes back.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (!muted) void ctx.resume();
  });
}

// ---- The idle ghost's voice -------------------------------------------------
// Uses the device's own speech synthesis (nothing is downloaded or sent anywhere).
// Only voices that run on the device are used: some browsers offer network voices,
// and the game promises to make no external requests. Browsers load their voice
// list lazily (the first call can return nothing), so the first line waits briefly
// for it. If there is still no on-device English voice, the ghost moans instead
// (synthesised below), so there is always a sound unless the game is muted.

let voiceCache: SpeechSynthesisVoice | null = null;
const PREFERRED = [/whisper/i, /bad news/i, /fred/i, /daniel/i, /alex/i, /david/i, /mark/i, /george/i, /guy/i, /male/i];

function ghostVoice(): SpeechSynthesisVoice | null {
  if (voiceCache) return voiceCache;
  const all = window.speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith('en'));
  let found: SpeechSynthesisVoice | null = null;
  for (const re of PREFERRED) {
    found = all.find((v) => re.test(v.name)) ?? null;
    if (found) break;
  }
  found = found ?? all[0] ?? null;
  if (found) voiceCache = found;
  return found;
}

/** A wordless ghostly "woooo": a wavering low note sliding between two vowel sounds. */
function moan(): void {
  const c = audio();
  if (!c) return;
  const t0 = c.currentTime;
  const dur = 1.6;
  const osc = c.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(170, t0);
  osc.frequency.exponentialRampToValueAtTime(105, t0 + dur);
  const lfo = c.createOscillator();
  const depth = c.createGain();
  lfo.frequency.value = 5.2;
  depth.gain.value = 7;
  lfo.connect(depth).connect(osc.frequency);
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(0.11, t0 + 0.35);
  out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  // two formant filters, sweeping from "oo" towards "aw"
  for (const [a, b, q, g] of [[330, 620, 7, 1], [850, 1050, 9, 0.6]] as const) {
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(a, t0);
    f.frequency.linearRampToValueAtTime(b, t0 + dur * 0.7);
    const gain = c.createGain();
    gain.gain.value = g;
    osc.connect(f).connect(gain).connect(out);
  }
  route(c, out, 0.9);
  osc.start(t0);
  lfo.start(t0);
  osc.stop(t0 + dur + 0.05);
  lfo.stop(t0 + dur + 0.05);
}

let narratorCache: SpeechSynthesisVoice | null = null;
const FEMALE = [/victoria/i, /samantha/i, /karen/i, /moira/i, /tessa/i, /fiona/i, /serena/i, /allison/i, /susan/i, /zira/i, /kate/i, /female|woman/i];

function narratorVoice(): SpeechSynthesisVoice | null {
  if (narratorCache) return narratorCache;
  const all = window.speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith('en'));
  let found: SpeechSynthesisVoice | null = null;
  for (const re of FEMALE) {
    found = all.find((v) => re.test(v.name)) ?? null;
    if (found) break;
  }
  found = found ?? all[0] ?? null;
  if (found) narratorCache = found;
  return found;
}

export const voice = {
  /** A low, slow, eerie woman's voice (on-device voices only). Silent when muted or when none exists. */
  narrate(text: string): void {
    try {
      if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const synth = window.speechSynthesis;
      const speak = () => {
        const v = narratorVoice();
        if (!v) return;
        const u = new SpeechSynthesisUtterance(text);
        u.voice = v;
        u.lang = v.lang;
        u.pitch = 0.55;
        u.rate = 0.7;
        u.volume = 1;
        synth.speak(u);
      };
      if (synth.getVoices().length > 0) {
        speak();
        return;
      }
      let done = false;
      const go = () => {
        if (done) return;
        done = true;
        speak();
      };
      synth.addEventListener('voiceschanged', go, { once: true });
      setTimeout(go, 800);
    } catch {
      /* sound is a bonus */
    }
  },
  /** Get the browser's voice list loading early (call after any tap). */
  prime(): void {
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
    } catch {
      /* ignore */
    }
  },
  /** Say a line in a low, slow voice; moan if the device has no on-device voice. Nothing when muted. */
  say(text: string): void {
    try {
      if (muted || typeof window === 'undefined') return;
      if (!('speechSynthesis' in window)) {
        moan();
        return;
      }
      const synth = window.speechSynthesis;
      const speak = () => {
        const v = ghostVoice();
        if (!v) {
          moan();
          return;
        }
        synth.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.voice = v;
        u.lang = v.lang;
        u.pitch = 0.3;
        u.rate = 0.75;
        u.volume = 1;
        synth.speak(u);
      };
      if (synth.getVoices().length > 0) {
        speak();
        return;
      }
      // The list is still loading: wait for it, but never longer than a moment.
      let done = false;
      const go = () => {
        if (done) return;
        done = true;
        speak();
      };
      synth.addEventListener('voiceschanged', go, { once: true });
      setTimeout(go, 800);
    } catch {
      /* sound is a bonus; never let it break the game */
    }
  },
  hush(): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  },
};

// iOS only starts audio inside a real tap. Unlock on the first touch or click anywhere, with a silent blip.
if (typeof document !== 'undefined') {
  const firstTap = () => {
    document.removeEventListener('pointerdown', firstTap, true);
    document.removeEventListener('touchend', firstTap, true);
    const c = audio();
    if (!c) return;
    void c.resume();
    try {
      const b = c.createBuffer(1, 1, 22050);
      const n = c.createBufferSource();
      n.buffer = b;
      n.connect(c.destination);
      n.start(0);
    } catch {
      /* ignore */
    }
  };
  document.addEventListener('pointerdown', firstTap, true);
  document.addEventListener('touchend', firstTap, true);
}
