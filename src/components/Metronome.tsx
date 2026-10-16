import { useEffect, useRef, useState } from "react";
import { getCtx } from "@/lib/audio";

const SIGS = ["2/4", "3/4", "4/4", "6/8"];

// Clicks go straight to the speakers (not the recording bus), so they're not recorded.
export function Metronome({ onBpm }: { onBpm?: (bpm: number, sig: string) => void }) {
  const [bpm, setBpm] = useState(90);
  const [sig, setSig] = useState("4/4");
  const [on, setOn] = useState(false);
  const [beat, setBeat] = useState(-1);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => { onBpm?.(bpm, sig); }, [bpm, sig, onBpm]);

  useEffect(() => {
    if (!on) { setBeat(-1); return; }
    const { ctx } = getCtx();
    const beats = Number(sig.split("/")[0]);
    const interval = (60 / bpm) * (sig === "6/8" ? 0.5 : 1);
    let next = ctx.currentTime + 0.05, i = 0;
    const tick = () => {
      while (next < ctx.currentTime + 0.12) {
        const accent = i % beats === 0;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = accent ? 1600 : 1000;
        g.gain.setValueAtTime(0.5, next);
        g.gain.exponentialRampToValueAtTime(0.001, next + 0.05);
        o.connect(g); g.connect(ctx.destination);
        o.start(next); o.stop(next + 0.06);
        const b = i % beats, delay = (next - ctx.currentTime) * 1000;
        setTimeout(() => setBeat(b), delay);
        next += interval; i++;
      }
    };
    tick();
    timer.current = setInterval(tick, 25);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [on, bpm, sig]);

  const beats = Number(sig.split("/")[0]);
  return (
    <div className="ghost-box mx-auto flex max-w-xl flex-wrap items-center justify-center gap-3 rounded-2xl p-3">
      <span>节拍器</span>
      <button className="ghost-btn !py-1" onClick={() => setBpm((b) => Math.max(30, b - 5))}>−</button>
      <input type="range" min={30} max={240} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="w-32 opacity-70" aria-label="速度" />
      <button className="ghost-btn !py-1" onClick={() => setBpm((b) => Math.min(240, b + 5))}>+</button>
      <span className="w-20 text-center">♩= {bpm}</span>
      <select className="ghost-input !w-auto !py-1" value={sig} onChange={(e) => setSig(e.target.value)} aria-label="拍号">
        {SIGS.map((s) => <option key={s} value={s} className="text-black">{s}</option>)}
      </select>
      <button className={`ghost-btn !py-1 ${on ? "pressed" : ""}`} onClick={() => setOn(!on)}>{on ? "停止" : "开始"}</button>
      <div className="flex w-full justify-center gap-2">
        {Array.from({ length: beats }, (_, i) => (
          <span key={i} className={`h-4 w-4 rounded-full border-2 border-current ${beat === i ? "bg-current" : ""}`} />
        ))}
      </div>
    </div>
  );
}
