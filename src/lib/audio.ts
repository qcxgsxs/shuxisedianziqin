// Web Audio synth engine + recorder for all instruments.
export type Timbre = "piano" | "pluck" | "bow" | "wind" | "mallet" | "organ" | "reed";

// Even without the pedal, a released note fades out instead of stopping abruptly.
export function naturalReleaseSeconds(timbre: Timbre) {
  const seconds: Record<Timbre, number> = {
    piano: 0.65,
    pluck: 0.9,
    bow: 0.3,
    wind: 0.25,
    mallet: 1.1,
    organ: 0.2,
    reed: 0.25,
  };
  return seconds[timbre];
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let streamDest: MediaStreamAudioDestinationNode | null = null;
const ksCache = new Map<string, AudioBuffer>();

export function getCtx() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.6;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ctx.destination);
    streamDest = ctx.createMediaStreamDestination();
    comp.connect(streamDest);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return { ctx, master: master!, streamDest: streamDest! };
}

export const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const midiName = (m: number) => `${NAMES[m % 12]}${Math.floor(m / 12) - 1}`;
export const isBlack = (m: number) => [1, 3, 6, 8, 10].includes(m % 12);

function karplus(c: AudioContext, freq: number, bright: number, seconds: number) {
  const key = `${freq.toFixed(2)}-${bright}`;
  const hit = ksCache.get(key);
  if (hit) return hit;
  const sr = c.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = c.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const period = Math.max(2, Math.round(sr / freq));
  const ring = new Float32Array(period);
  for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
  let idx = 0;
  const decay = 0.996 + Math.min(0.0035, 0.002 * (110 / freq));
  for (let i = 0; i < len; i++) {
    const next = (idx + 1) % period;
    const v = ring[idx]!;
    d[i] = v;
    ring[idx] = decay * (bright * v + (1 - bright) * 0.5 * (v + ring[next]!));
    idx = next;
  }
  ksCache.set(key, buf);
  return buf;
}

export type Voice = { stop: () => void };

// Note-event bus: recordings log what was played so AI can analyse rhythm & pitch.
export type NoteEvent = { n: number | string; t: number };
const noteListeners = new Set<(e: NoteEvent) => void>();
export function onNote(fn: (e: NoteEvent) => void) { noteListeners.add(fn); return () => { noteListeners.delete(fn); }; }
function emitNote(n: number | string) { const t = performance.now(); noteListeners.forEach((f) => f({ n, t })); }

// ---- Real instrument samples (FluidR3 GM soundfont, one mp3 per note) ----
const SF = "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/";
const FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const sampleBuf = new Map<string, AudioBuffer>();
const sampleLoad = new Map<string, Promise<AudioBuffer | null>>();
const clampSample = (m: number) => Math.min(108, Math.max(21, m));
export function loadSample(gm: string, midi: number): Promise<AudioBuffer | null> {
  const m = clampSample(midi);
  const key = `${gm}:${m}`;
  const hit = sampleBuf.get(key);
  if (hit) return Promise.resolve(hit);
  let p = sampleLoad.get(key);
  if (!p) {
    p = fetch(`${SF}${gm}-mp3/${FLAT[m % 12]}${Math.floor(m / 12) - 1}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((b) => getCtx().ctx.decodeAudioData(b))
      .then((buf) => { sampleBuf.set(key, buf); return buf; })
      .catch(() => { sampleLoad.delete(key); return null; });
    sampleLoad.set(key, p);
  }
  return p;
}
export async function preloadSamples(gm: string, low: number, high: number, onProgress?: (done: number, total: number, failed:number) => void) {
  const notes: number[] = [];
  for (let m = clampSample(low); m <= clampSample(high); m++) notes.push(m);
  let done = 0;
  let failed = 0;
  const queue = [...notes];
  const worker = async () => { while (queue.length) { const note=queue.shift(); if(note === undefined) break; if(!await loadSample(gm, note)) failed++; onProgress?.(++done, notes.length, failed); } };
  await Promise.all(Array.from({ length: 6 }, worker));
}

export function playNote(midi: number, timbre: Timbre, velocity = 0.8, silent = false, sample?: string, loop = false): Voice {
  if (sample) {
    const m = clampSample(midi);
    const buf = sampleBuf.get(`${sample}:${m}`);
    if (buf) {
      if (!silent) emitNote(midi);
      const { ctx: c, master: out } = getCtx();
      const src = c.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.pow(2, (midi - m) / 12);
      if (loop && buf.duration > 1.2) { src.loop = true; src.loopStart = 0.6; src.loopEnd = buf.duration - 0.3; }
      const g = c.createGain();
      g.gain.value = velocity * 1.2;
      src.connect(g); g.connect(out);
      const t = c.currentTime;
      src.start(t);
      let stopped=false;
      const release = naturalReleaseSeconds(timbre);
      return { stop: () => { if(stopped) return; stopped=true; const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(Math.max(.001,g.gain.value), n); g.gain.exponentialRampToValueAtTime(0.001, n + release); src.stop(n + release + 0.05); } };
    }
    void loadSample(sample, midi);
  }
  return synthNote(midi, timbre, velocity, silent);
}

function synthNote(midi: number, timbre: Timbre, velocity: number, silent: boolean): Voice {
  if (!silent) emitNote(midi);
  const { ctx: c, master: out } = getCtx();
  const f = midiToFreq(midi);
  const t = c.currentTime;
  const g = c.createGain();
  g.connect(out);
  const nodes: AudioScheduledSourceNode[] = [];
  let release = 0.3;

  if (timbre === "pluck") {
    const src = c.createBufferSource();
    src.buffer = karplus(c, f, 0.5, f < 100 ? 4 : 2.5);
    g.gain.value = velocity;
    src.connect(g);
    src.start(t);
    nodes.push(src);
    release = 1.2;
  } else if (timbre === "piano") {
    const partials = [1, 2, 3, 4, 5];
    const amps = [1, 0.45, 0.22, 0.12, 0.06];
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(Math.min(12000, f * 10), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 2), t + 2);
    lp.connect(g);
    partials.forEach((p, i) => {
      const o = c.createOscillator();
      o.type = i === 0 ? "triangle" : "sine";
      o.frequency.value = f * p * (1 + 0.0004 * p * p);
      const pg = c.createGain();
      pg.gain.value = amps[i]!;
      o.connect(pg);
      pg.connect(lp);
      o.start(t);
      nodes.push(o);
    });
    const sustain = Math.max(1.2, 6 - (midi - 21) * 0.06);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(velocity * 0.35, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + sustain);
    release = 0.4;
  } else if (timbre === "bow") {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = f;
    const vib = c.createOscillator();
    vib.frequency.value = 5.5;
    const vg = c.createGain();
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(f * 0.006, t + 0.4);
    vib.connect(vg);
    vg.connect(o.frequency);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = Math.min(6000, f * 6);
    lp.Q.value = 1.5;
    const bp = c.createBiquadFilter();
    bp.type = "peaking";
    bp.frequency.value = 2500;
    bp.gain.value = 4;
    o.connect(lp);
    lp.connect(bp);
    bp.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(velocity * 0.22, t + 0.12);
    o.start(t);
    vib.start(t);
    nodes.push(o, vib);
    release = 0.25;
  } else if (timbre === "wind") {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const o2 = c.createOscillator();
    o2.type = "triangle";
    o2.frequency.value = f * 2;
    const g2 = c.createGain();
    g2.gain.value = 0.15;
    o2.connect(g2);
    g2.connect(g);
    o.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(velocity * 0.3, t + 0.08);
    o.start(t);
    o2.start(t);
    nodes.push(o, o2);
    release = 0.15;
  } else if (timbre === "mallet") {
    [1, 4, 10].forEach((p, i) => {
      const o = c.createOscillator();
      o.type = "sine";
      o.frequency.value = f * p;
      const pg = c.createGain();
      pg.gain.setValueAtTime([1, 0.3, 0.1][i]!, t);
      pg.gain.exponentialRampToValueAtTime(0.001, t + [1.2, 0.3, 0.1][i]!);
      o.connect(pg);
      pg.connect(g);
      o.start(t);
      nodes.push(o);
    });
    g.gain.value = velocity * 0.4;
    release = 1;
  } else {
    // organ / reed
    const types: OscillatorType[] = timbre === "organ" ? ["sine", "sine", "sine"] : ["square", "sawtooth", "square"];
    const mults = timbre === "organ" ? [1, 2, 4] : [1, 1.003, 0.997];
    types.forEach((ty, i) => {
      const o = c.createOscillator();
      o.type = ty;
      o.frequency.value = f * mults[i]!;
      const pg = c.createGain();
      pg.gain.value = timbre === "organ" ? [0.5, 0.3, 0.15][i]! : 0.12;
      o.connect(pg);
      pg.connect(g);
      o.start(t);
      nodes.push(o);
    });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(velocity * 0.3, t + 0.02);
    release = 0.1;
  }

  release = Math.max(release, naturalReleaseSeconds(timbre));
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    const n = c.currentTime;
    g.gain.cancelScheduledValues(n);
    g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), n);
    g.gain.exponentialRampToValueAtTime(0.0001, n + release);
    nodes.forEach((s) => s.stop(n + release + 0.05));
  };
  // auto-stop decaying timbres
  if (timbre === "pluck" || timbre === "mallet") setTimeout(stop, 4000);
  if (timbre === "piano") setTimeout(stop, 7000);
  return { stop };
}

export function playDrum(kind: string) {
  emitNote(kind);
  const { ctx: c, master: out } = getCtx();
  const t = c.currentTime;
  const g = c.createGain();
  g.connect(out);
  const noise = (dur: number) => {
    const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource();
    s.buffer = b;
    return s;
  };
  const tone = (f0: number, f1: number, dur: number, vol: number) => {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const og = c.createGain();
    og.gain.setValueAtTime(vol, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(og);
    og.connect(g);
    o.start(t);
    o.stop(t + dur);
  };
  const hiss = (hp: number, dur: number, vol: number) => {
    const s = noise(dur);
    const f = c.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = hp;
    const ng = c.createGain();
    ng.gain.setValueAtTime(vol, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f);
    f.connect(ng);
    ng.connect(g);
    s.start(t);
  };
  switch (kind) {
    case "kick": tone(150, 40, 0.5, 1); break;
    case "snare": tone(220, 120, 0.15, 0.5); hiss(1500, 0.2, 0.6); break;
    case "hihat": hiss(7000, 0.06, 0.4); break;
    case "openhat": hiss(7000, 0.4, 0.35); break;
    case "tom1": tone(300, 180, 0.35, 0.8); break;
    case "tom2": tone(200, 110, 0.4, 0.8); break;
    case "floor": tone(130, 70, 0.5, 0.9); break;
    case "crash": hiss(4000, 1.5, 0.4); break;
    case "ride": hiss(5000, 0.9, 0.25); tone(3000, 2900, 0.6, 0.05); break;
    case "clap": hiss(1000, 0.12, 0.6); break;
  }
}

export class Recorder {
  private mr: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private off: (() => void) | null = null;
  events: { n: number | string; ms: number }[] = [];
  start() {
    this.events = [];
    const t0 = performance.now();
    this.off = onNote((e) => this.events.push({ n: e.n, ms: Math.round(e.t - t0) }));
    const { streamDest, ctx: c } = getCtx();
    void c.resume();
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) =>
      typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m),
    );
    this.chunks = [];
    this.mr = new MediaRecorder(streamDest.stream, mime ? { mimeType: mime } : undefined);
    this.mr.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.mr.start(250);
    this.startedAt = Date.now();
  }
  stop(): Promise<{ blob: Blob; durationMs: number; ext: string }> {
    return new Promise((resolve) => {
      const mr = this.mr!;
      this.off?.();
      mr.onstop = () => {
        const type = mr.mimeType || "audio/webm";
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        const raw = new Blob(this.chunks, { type });
        const durationMs = Date.now() - this.startedAt;
        // Convert to WAV so every phone (iPhone & Android) can play and download it.
        toWav(raw).then((wav) => resolve({ blob: wav, durationMs, ext: "wav" }))
          .catch(() => resolve({ blob: raw, durationMs, ext }));
      };
      mr.stop();
    });
  }
}

// Decode any recorded blob and re-encode as 16-bit mono 22.05 kHz WAV.
export async function toWav(blob: Blob, rate = 22050): Promise<Blob> {
  const { ctx: c } = getCtx();
  const decoded = await c.decodeAudioData(await blob.arrayBuffer());
  const len = Math.max(1, Math.ceil(decoded.duration * rate));
  const off = new OfflineAudioContext(1, len, rate);
  const src = off.createBufferSource();
  src.buffer = decoded; src.connect(off.destination); src.start();
  const data = (await off.startRendering()).getChannelData(0);
  const buf = new ArrayBuffer(44 + data.length * 2);
  const v = new DataView(buf);
  const w = (o: number, str: string) => [...str].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + data.length * 2, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, data.length * 2, true);
  for (let i = 0; i < data.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i]!)) * 0x7fff, true);
  return new Blob([buf], { type: "audio/wav" });
}
