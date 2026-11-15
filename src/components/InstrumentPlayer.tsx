import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { getCtx, isBlack, midiName, playDrum, playNote, preloadSamples, type Voice } from "@/lib/audio";
import { useHint } from "@/lib/hint";
import type { Instrument } from "@/lib/instruments";
import { InstrumentView } from "./InstrumentView";

type Hook = { down: (id: string, midi: number) => void; up: (id: string) => void; releaseAll: () => void; active: Set<string>; hint: number | null };

function useVoices(inst: Instrument, pedal: boolean): Hook {
  const voices = useRef(new Map<string, Voice>());
  const sustained = useRef(new Map<string, Voice>());
  const [active, setActive] = useState<Set<string>>(new Set());
  const down = useCallback((id: string, midi: number) => {
    getCtx();
    voices.current.get(id)?.stop();
    sustained.current.get(id)?.stop();
    sustained.current.delete(id);
    voices.current.set(id, playNote(midi, inst.timbre, 0.8, false, inst.sample, !!inst.sustain));
    setActive((s) => new Set(s).add(id));
  }, [inst.timbre, inst.sample, inst.sustain]);
  const up = useCallback((id: string) => {
    const v = voices.current.get(id);
    if (v && pedal) {
      sustained.current.get(id)?.stop();
      sustained.current.set(id, v);
    } else {
      v?.stop();
    }
    voices.current.delete(id);
    setActive((s) => { const n = new Set(s); n.delete(id); return n; });
  }, [pedal]);
  const releaseAll = useCallback(() => {
    voices.current.forEach((v) => v.stop());
    sustained.current.forEach((v) => v.stop());
    voices.current.clear();
    sustained.current.clear();
    setActive(new Set());
  }, []);
  useEffect(() => {
    if (!pedal) {
      sustained.current.forEach((v) => v.stop());
      sustained.current.clear();
    }
  }, [pedal]);
  useEffect(() => () => {
    voices.current.forEach((v) => v.stop());
    sustained.current.forEach((v) => v.stop());
  }, []);
  const hint = useHint();
  return { down, up, releaseAll, active, hint };
}

function press(h: Hook, id: string, midi: number) {
  return {
    onPointerDown: (e: PointerEvent) => { (e.target as Element).releasePointerCapture?.(e.pointerId); h.down(id, midi); },
    onPointerUp: () => h.up(id),
    onPointerCancel: () => h.up(id),
    onPointerLeave: () => h.active.has(id) && h.up(id),
    onPointerEnter: (e: PointerEvent) => e.buttons === 1 && h.down(id, midi),
  };
}

function Keyboard({ low, high, h }: { low: number; high: number; h: Hook }) {
  const W = 38;
  const whites: number[] = [];
  for (let m = low; m <= high; m++) if (!isBlack(m)) whites.push(m);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    const middle = whites.indexOf(60);
    if (el && middle > 0) el.scrollLeft = middle * W - el.clientWidth / 2;
  }, [low, high]);
  return (
    <div ref={scroller} className="overflow-x-auto pb-3 touch-pan-x">
      <div className="relative select-none" style={{ width: whites.length * W, height: 220 }}>
        {whites.map((m, i) => (
          <button key={m} aria-label={midiName(m)} {...press(h, `k${m}`, m)}
            className={`ghost-box absolute top-0 flex items-end justify-center rounded-b-md pb-2 text-[10px] ${h.active.has(`k${m}`) ? "pressed" : h.hint === m ? "hint" : ""}`}
            style={{ left: i * W, width: W, height: 220, touchAction: "pan-x" }}>
            {m % 12 === 0 ? midiName(m) : ""}
          </button>
        ))}
        {Array.from({ length: high - low + 1 }, (_, k) => low + k).filter(isBlack).map((m) => {
          const i = whites.filter((w) => w < m).length;
          return (
            <button key={m} aria-label={midiName(m)} {...press(h, `k${m}`, m)}
              className={`ghost-box absolute top-0 z-10 rounded-b-md ${h.active.has(`k${m}`) ? "pressed" : h.hint === m ? "hint" : ""}`}
              style={{ left: i * W - W * 0.3, width: W * 0.6, height: 135, touchAction: "pan-x", borderWidth: 3 }} />
          );
        })}
      </div>
      <p className="mt-2 text-center text-sm">共 {high - low + 1} 键 · 左右滑动查看全部琴键</p>
    </div>
  );
}

function Fretboard({ strings, frets, fretless, h }: { strings: number[]; frets: number; fretless?: boolean | undefined; h: Hook }) {
  // Real fret spacing: each fret is 2^(-1/12) of the previous one.
  const scale = 1600;
  const pos = (n: number) => scale * (1 - Math.pow(2, -n / 12));
  const widths = Array.from({ length: frets + 1 }, (_, n) => (n === 0 ? 56 : pos(n) - pos(n - 1)));
  const rows = [...strings].reverse(); // highest string on top, like looking down at the instrument
  const total = widths.reduce((a, b) => a + b, 0);
  return (
    <div className="overflow-x-auto pb-3">
      <div className="ghost-box relative select-none rounded-lg" style={{ width: total }}>
        {rows.map((open, si) => (
          <div key={si} className="flex" style={{ height: 52 }}>
            {widths.map((w, f) => {
              const m = open + f;
              const id = `s${si}f${f}`;
              return (
                <button key={f} {...press(h, id, m)} aria-label={midiName(m)}
                  className={`relative flex items-center justify-center text-[10px] ${h.active.has(id) ? "pressed" : h.hint === m ? "hint" : ""}`}
                  style={{ width: w, touchAction: "none", borderRight: f === 0 ? "4px solid var(--outline)" : fretless ? "1px dashed var(--outline-shadow)" : "2px solid var(--outline)" }}>
                  <span className="pointer-events-none absolute inset-x-0 top-1/2" style={{ borderTop: `${1 + (rows.length - si) * 0.4}px solid var(--outline)` }} />
                  <span className="relative">{f === 0 ? `${midiName(m)} 空弦` : w > 36 ? midiName(m) : ""}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex text-[10px]" style={{ width: total }}>
        {widths.map((w, f) => <span key={f} className="text-center" style={{ width: w }}>{f === 0 ? "" : fretless ? (f % 2 ? "" : `${f}半音`) : f}</span>)}
      </div>
      <p className="mt-2 text-center text-sm">{strings.length} 弦 · {fretless ? "无品指板，按住持续拉奏" : `${frets} 品`} · 左右滑动</p>
    </div>
  );
}

function Strings({ notes, h }: { notes: number[]; h: Hook }) {
  return (
    <div className="overflow-x-auto pb-3">
      <div className="flex select-none gap-1" style={{ width: notes.length * 30 }}>
        {notes.map((m, i) => {
          const id = `h${i}`;
          const red = m % 12 === 0; const blue = m % 12 === 5;
          return (
            <button key={i} {...press(h, id, m)} aria-label={midiName(m)}
              className={`flex w-[26px] flex-col items-center justify-end ${h.active.has(id) ? "pressed" : h.hint === m ? "hint" : ""}`}
              style={{ height: 300 - i * (120 / notes.length), touchAction: "none" }}>
              <span className="w-0 flex-1" style={{ borderLeft: `${red || blue ? 3 : 1.5}px ${blue ? "dashed" : "solid"} var(--outline)` }} />
              <span className="text-[9px]">{midiName(m)}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-sm">共 {notes.length} 弦 · 左右滑动</p>
    </div>
  );
}

function Bars({ low, high, h }: { low: number; high: number; h: Hook }) {
  const all = Array.from({ length: high - low + 1 }, (_, k) => low + k);
  const naturals = all.filter((m) => !isBlack(m));
  const sharps = all.filter(isBlack);
  const bar = (m: number) => (
    <button key={m} {...press(h, `b${m}`, m)} aria-label={midiName(m)}
      className={`ghost-box flex w-[34px] shrink-0 items-end justify-center rounded-md pb-1 text-[9px] ${h.active.has(`b${m}`) ? "pressed" : h.hint === m ? "hint" : ""}`}
      style={{ height: 170 - (m - low) * 1.6, touchAction: "none" }}>{midiName(m)}</button>
  );
  return (
    <div className="space-y-3 overflow-x-auto pb-3">
      <div className="flex items-end gap-1" style={{ paddingLeft: 18 }}>{naturals.map((m) => {
        const s = m + 1;
        return <div key={m} className="flex w-[34px] shrink-0 justify-center">{sharps.includes(s) ? bar(s) : null}</div>;
      })}</div>
      <div className="flex items-end gap-1">{naturals.map(bar)}</div>
    </div>
  );
}

const PADS: [string, string][] = [
  ["crash", "吊镲"], ["ride", "叮叮镲"], ["openhat", "开踩镲"], ["hihat", "闭踩镲"], ["tom1", "高嗵鼓"],
  ["tom2", "中嗵鼓"], ["snare", "军鼓"], ["floor", "落地嗵"], ["kick", "底鼓"], ["clap", "拍手"],
];
function Drums() {
  const [hit, setHit] = useState("");
  return (
    <div className="mx-auto grid max-w-xl grid-cols-3 gap-3 px-4 sm:grid-cols-5">
      {PADS.map(([k, n]) => (
        <button key={k} onPointerDown={() => { playDrum(k); setHit(k); setTimeout(() => setHit(""), 120); }}
          className={`ghost-box aspect-square rounded-full text-lg ${hit === k ? "pressed" : ""}`} style={{ touchAction: "none" }}>{n}</button>
      ))}
    </div>
  );
}

export function noteRange(inst: Instrument): [number, number] {
  const l = inst.layout;
  if (l.kind === "keyboard" || l.kind === "bars") return [l.low, l.high];
  if (l.kind === "strings") return [Math.min(...l.notes), Math.max(...l.notes)];
  if (l.kind === "fretboard") return [Math.min(...l.strings), Math.max(...l.strings) + l.frets];
  return [36, 84];
}

export function InstrumentPlayer({ inst }: { inst: Instrument }) {
  const [locked, setLocked] = useState(false);
  const [pedal, setPedal] = useState(false);
  const h = useVoices(inst, pedal);
  const [load, setLoad] = useState<{done:number;total:number;failed:number} | null>(null);
  useEffect(() => {
    if (!inst.sample) return;
    let alive = true;
    const [lo, hi] = noteRange(inst);
    void preloadSamples(inst.sample, lo, hi, (done, total, failed) => {if(alive) setLoad({done,total,failed});});
    return () => {alive = false;};
  }, [inst]);
  return (
    <>
      {inst.sample && load && <p role="status" className="text-center text-sm">{load.done < load.total ? `正在加载真实${inst.name}音色 ${load.done}/${load.total}…` : load.failed ? `${load.failed} 个采样加载失败，暂用合成音色` : `真实${inst.name}采样已就绪`}</p>}
      {inst.layout.kind !== "drums" && <div className="flex flex-col items-center gap-1 px-4">
        <button type="button" className={`ghost-btn ${pedal ? "pressed" : ""}`} aria-pressed={pedal} onClick={() => setPedal((value) => !value)}>
          延音踏板：{pedal ? "已踩下" : "已松开"}
        </button>
        <p className="text-center text-sm">{pedal ? "松键后声音继续保持，关闭踏板后自然淡出。" : "松键后声音也会自然延续片刻，不会立即中断。"}</p>
      </div>}
      <InstrumentView locked={locked} onLock={value=>{h.releaseAll();setPedal(false);setLocked(value);}}><Body inst={inst} h={h} /></InstrumentView>
    </>
  );
}

function Body({ inst, h }: { inst: Instrument; h: Hook }) {
  const l = inst.layout;
  if (l.kind === "keyboard") return <Keyboard low={l.low} high={l.high} h={h} />;
  if (l.kind === "fretboard") return <Fretboard strings={l.strings} frets={l.frets} fretless={l.fretless} h={h} />;
  if (l.kind === "strings") return <Strings notes={l.notes} h={h} />;
  if (l.kind === "bars") return <Bars low={l.low} high={l.high} h={h} />;
  return <Drums />;
}
