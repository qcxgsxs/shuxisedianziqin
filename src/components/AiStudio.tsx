import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { onNote, playDrum, playNote, Recorder, type Voice } from "@/lib/audio";
import type { Instrument } from "@/lib/instruments";
import { useSession } from "@/hooks/useSession";
import { findScore, type Score } from "@/lib/ai.functions";
import { saveRecording } from "@/lib/saveRecording";
import { noteRange } from "@/components/InstrumentPlayer";
import { setHint } from "@/lib/hint";
import { aiRecordingTags, jianpu } from "@/lib/score";

const HOT = ["小星星", "孤勇者", "晴天", "稻香", "青花瓷", "起风了", "卡农", "致爱丽丝", "天空之城", "茉莉花"];

export function AiStudio({ inst }: { inst: Instrument }) {
  const { user, ready } = useSession();
  const find = useServerFn(findScore);
  const [song, setSong] = useState("");
  const [score, setScore] = useState<Score | null>(null);
  const [busy, setBusy] = useState<"" | "search" | "play">("");
  const [msg, setMsg] = useState("");
  const [cur, setCur] = useState(-1);
  const [follow, setFollow] = useState(false);
  const cancel = useRef(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const order = score ? [...score.notes].sort((a, b) => a.t - b.t) : [];

  // Follow mode: highlight the next note on the instrument; advance when the player hits it.
  useEffect(() => {
    if (!follow || !order.length) { setHint(null); return; }
    const idx = Math.max(0, cur);
    setHint(order[idx]?.m ?? null);
    return onNote((e) => {
      if (e.n === order[idx]?.m) {
        const next = idx + 1;
        if (next >= order.length) { setFollow(false); setMsg("恭喜，整首弹完了！🎉"); setCur(-1); }
        else setCur(next);
      }
    });
  }, [follow, cur, score]);
  useEffect(() => () => setHint(null), []);
  useEffect(() => {
    stripRef.current?.querySelector(`[data-i="${cur}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [cur]);

  if (!ready) return null;
  if (!user) return <p className="text-center">AI 找谱与 AI 演奏需 <Link to="/login" className="underline">登录</Link> 后使用</p>;

  const search = async (name = song) => {
    if (!name.trim()) return;
    setSong(name); setBusy("search"); setMsg("AI 正在上网找谱…（约需 20–60 秒）"); setScore(null); setFollow(false); setCur(-1);
    try {
      const [low, high] = noteRange(inst);
      const s = await find({ data: { song: name.trim(), instrument: inst.name, low, high } });
      setScore(s); setMsg("");
      return s;
    } catch (e) { setMsg((e as Error).message); return undefined; } finally { setBusy(""); }
  };

  const perform = async (s: Score) => {
    setBusy("play"); setFollow(false); cancel.current = false; setMsg("AI 演奏并录音中…");
    const rec = new Recorder(); rec.start();
    const beat = 60000 / s.bpm;
    const drums = ["kick", "snare", "hihat", "tom1"];
    const start = performance.now();
    const voices: Voice[] = [];
    const notes = [...s.notes].sort((a, b) => a.t - b.t);
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i]!;
      if (cancel.current) break;
      const wait = start + n.t * beat - performance.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      setCur(i);
      if (inst.layout.kind === "drums") playDrum(drums[n.m % drums.length]!);
      else {
        const v = playNote(n.m, inst.timbre, 0.8, true, inst.sample, !!inst.sustain);
        voices.push(v);
        setTimeout(() => v.stop(), n.d * beat);
      }
    }
    await new Promise((r) => setTimeout(r, cancel.current ? 100 : 1500));
    voices.forEach((v) => v.stop());
    setCur(-1);
    setMsg("正在上传到云端…");
    const { blob, durationMs, ext } = await rec.stop();
    try {
      const title = await saveRecording({ userId: user.id, instrument: inst.id, name: inst.name, isAi: true, blob, ext, durationMs, bpm: s.bpm, tags: aiRecordingTags(inst.name, s.title) });
      setMsg(`AI 演奏完成，已保存到云端：${title}（标签：${aiRecordingTags(inst.name, s.title).join("、")}）✓`);
    } catch (e) { setMsg((e as Error).message); }
    setBusy("");
  };

  return (
    <div className="ghost-box mx-auto max-w-3xl space-y-3 rounded-2xl p-4">
      <h2 className="text-center text-xl">AI 找谱 · AI 演奏（{inst.name}）</h2>
      <div className="flex flex-wrap justify-center gap-2">
        <input className="ghost-input !w-56" placeholder="输入任意歌曲名，如：晴天" value={song} onChange={(e) => setSong(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !busy && search()} />
        <button className="ghost-btn !py-1" disabled={!!busy} onClick={() => search()}>AI 找谱</button>
        <button className="ghost-btn !py-1" disabled={!!busy} onClick={async () => { const s = score ?? (await search()); if (s) await perform(s); }}>AI 演奏并录音</button>
        {busy === "play" && <button className="ghost-btn !py-1" onClick={() => { cancel.current = true; }}>停止</button>}
      </div>
      {!score && !busy && (
        <div className="flex flex-wrap justify-center gap-1 text-sm">热门：{HOT.map((h) => <button key={h} className="rounded-full border border-current px-2" onClick={() => search(h)}>{h}</button>)}</div>
      )}
      {msg && <p className="text-center">{msg}</p>}
      {score && (
        <div className="space-y-2">
          <div className="text-center">《{score.title}》 ♩= {score.bpm} · {order.length} 个音</div>
          <div className="flex flex-wrap justify-center gap-2">
            <button className="ghost-btn !py-1 text-base" disabled={busy === "play"} onClick={() => { setCur(follow ? -1 : 0); setFollow(!follow); setMsg(follow ? "" : "跟着发光的键弹，弹对了自动跳到下一个音"); }}>{follow ? "退出跟弹" : "我来跟着谱弹"}</button>
            {follow && <button className="ghost-btn !py-1 text-base" onClick={() => setCur(0)}>从头开始</button>}
          </div>
          <div ref={stripRef} className="flex max-h-56 flex-wrap gap-1 overflow-y-auto p-1">
            {order.map((n, i) => (
              <button key={i} data-i={i} onClick={() => { if (follow) setCur(i); else if (inst.layout.kind !== "drums") { const v = playNote(n.m, inst.timbre, 0.8, false, inst.sample); setTimeout(() => v.stop(), 600); } }}
                className={`ghost-box flex min-w-9 flex-col items-center rounded-md px-1 text-sm leading-tight ${i === cur ? "pressed" : ""}`}
                style={{ marginRight: Number.isInteger(order[i + 1]?.t ?? 0.5) && (order[i + 1]?.t ?? 0) % 4 === 0 ? 10 : 0 }}>
                <span className="text-base">{jianpu(n.m)}</span>
                <span className="text-[10px]">{n.d >= 2 ? "—" : n.d <= 0.5 ? "_" : ""}</span>
              </button>
            ))}
          </div>
          <details><summary className="cursor-pointer text-sm">查看文字谱</summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap text-sm">{score.notation}</pre></details>
          {score.sources?.length > 0 && <div className="text-xs">参考：{score.sources.slice(0, 3).map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="mr-2 underline">{(() => { try { return new URL(u).hostname; } catch { return u; } })()}</a>)}</div>}
        </div>
      )}
    </div>
  );
}
