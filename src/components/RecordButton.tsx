import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Recorder } from "@/lib/audio";
import { useSession } from "@/hooks/useSession";
import { saveRecording } from "@/lib/saveRecording";

export function RecordButton({ instrument, name, tempo }: { instrument: string; name: string; tempo?: { bpm: number; sig: string; on: boolean } }) {
  const { user, ready } = useSession();
  const rec = useRef<Recorder | null>(null);
  const [state, setState] = useState<"idle" | "rec" | "saving">("idle");
  const [msg, setMsg] = useState("");

  if (!ready) return null;
  if (!user) return <p className="text-center">录音功能需 <Link to="/login" className="underline">登录</Link> 后使用</p>;

  const start = () => { try { rec.current = new Recorder(); rec.current.start(); setState("rec"); setMsg("录音中…"); } catch { setMsg("此浏览器不支持录音，请用最新版 Chrome / Safari"); } };
  const stop = async () => {
    setState("saving"); setMsg("正在上传到云端…");
    const r = rec.current!;
    const { blob, durationMs, ext } = await r.stop();
    try {
      const title = await saveRecording({ userId: user.id, instrument, name, isAi: false, blob, ext, durationMs, events: r.events, bpm: tempo?.bpm, timeSig: tempo?.sig });
      setMsg(`已保存到云端：${title} ✓`);
    } catch (e) { setMsg((e as Error).message); }
    setState("idle");
  };
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {state === "rec"
        ? <button className="ghost-btn pressed" onClick={stop}>■ 停止录音</button>
        : <button className="ghost-btn" disabled={state === "saving"} onClick={start}>● 开始录音</button>}
      <Link to="/recordings" className="ghost-btn">我的云端录音</Link>
      {msg && <span className="w-full text-center">{msg}</span>}
    </div>
  );
}
