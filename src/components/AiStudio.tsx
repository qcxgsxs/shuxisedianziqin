import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { playDrum, playNote, Recorder, type Voice } from "@/lib/audio";
import type { Instrument } from "@/lib/instruments";
import { useSession } from "@/hooks/useSession";
import { findScore, type Score } from "@/lib/ai.functions";
import { saveRecording } from "@/lib/saveRecording";

function range(inst: Instrument): [number, number] {
  const l = inst.layout;
  if (l.kind === "keyboard" || l.kind === "bars") return [l.low, l.high];
  if (l.kind === "strings") return [Math.min(...l.notes), Math.max(...l.notes)];
  if (l.kind === "fretboard") return [Math.min(...l.strings), Math.max(...l.strings) + l.frets];
  return [36, 84];
}

export function AiStudio({ inst }: { inst: Instrument }) {
  const { user, ready } = useSession();
  const find = useServerFn(findScore);
  const [song, setSong] = useState("");
  const [score, setScore] = useState<Score | null>(null);
  const [busy, setBusy] = useState<"" | "search" | "play">("");
  const [msg, setMsg] = useState("");
  const cancel = useRef(false);

  if (!ready) return null;
  if (!user) return <p className="text-center">AI 找谱与 AI 演奏需 <Link to="/login" className="underline">登录</Link> 后使用</p>;

  const search = async () => {
    if (!song.trim()) return;
    setBusy("search"); setMsg("AI 正在上网找谱…（约需 20–60 秒）"); setScore(null);
    try {
      const [low, high] = range(inst);
      const s = await find({ data: { song: song.trim(), instrument: inst.name, low, high } });
      setScore(s); setMsg("");
      return s;
    } catch (e) { setMsg((e as Error).message); return undefined; } finally { setBusy(""); }
  };

  const perform = async (s: Score) => {
    setBusy("play"); cancel.current = false; setMsg("AI 演奏并录音中…");
    const rec = new Recorder(); rec.start();
    const beat = 60000 / s.bpm;
    const drums = ["kick", "snare", "hihat", "tom1"];
    const start = performance.now();
    const voices: Voice[] = [];
    const order = [...s.notes].sort((a, b) => a.t - b.t);
    for (const n of order) {
      if (cancel.current) break;
      const wait = start + n.t * beat - performance.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (inst.layout.kind === "drums") playDrum(drums[n.m % drums.length]!);
      else {
        const v = playNote(n.m, inst.timbre, 0.8, true);
        voices.push(v);
        setTimeout(() => v.stop(), n.d * beat);
      }
    }
    await new Promise((r) => setTimeout(r, cancel.current ? 100 : 1500));
    voices.forEach((v) => v.stop());
    const { blob, durationMs, ext } = await rec.stop();
    try {
      const title = await saveRecording({ userId: user.id, instrument: inst.id, name: inst.name, isAi: true, blob, ext, durationMs, bpm: s.bpm });
      setMsg(`AI 演奏完成，已保存到云端：${title} ✓`);
    } catch (e) { setMsg((e as Error).message); }
    setBusy("");
  };

  return (
    <div className="ghost-box mx-auto max-w-2xl space-y-3 rounded-2xl p-4">
      <h2 className="text-center text-xl">AI 找谱 · AI 演奏（{inst.name}）</h2>
      <div className="flex flex-wrap justify-center gap-2">
        <input className="ghost-input !w-56" placeholder="输入歌曲名，如：小星星" value={song} onChange={(e) => setSong(e.target.value)} />
        <button className="ghost-btn !py-1" disabled={!!busy} onClick={search}>AI 找谱</button>
        <button className="ghost-btn !py-1" disabled={!!busy} onClick={async () => { const s = score ?? (await search()); if (s) await perform(s); }}>AI 演奏并录音</button>
        {busy === "play" && <button className="ghost-btn !py-1" onClick={() => { cancel.current = true; }}>停止</button>}
      </div>
      {msg && <p className="text-center">{msg}</p>}
      {score && (
        <div className="space-y-2">
          <div className="text-center">《{score.title}》 ♩= {score.bpm} · {score.notes.length} 个音</div>
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap text-sm">{score.notation}</pre>
          {score.sources?.length > 0 && <div className="text-xs">参考：{score.sources.slice(0, 3).map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="mr-2 underline">{(() => { try { return new URL(u).hostname; } catch { return u; } })()}</a>)}</div>}
        </div>
      )}
    </div>
  );
}
