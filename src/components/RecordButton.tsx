import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Recorder } from "@/lib/audio";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";

export function RecordButton({ instrument, name }: { instrument: string; name: string }) {
  const { user, ready } = useSession();
  const rec = useRef<Recorder | null>(null);
  const [state, setState] = useState<"idle" | "rec" | "saving">("idle");
  const [msg, setMsg] = useState("");

  if (!ready) return null;
  if (!user) return <p className="text-center">录音功能需 <Link to="/login" className="underline">登录</Link> 后使用</p>;

  const start = () => { rec.current = new Recorder(); rec.current.start(); setState("rec"); setMsg("录音中…"); };
  const stop = async () => {
    setState("saving"); setMsg("正在上传到云端…");
    const { blob, durationMs, ext } = await rec.current!.stop();
    const id = crypto.randomUUID();
    const path = `${user.id}/${id}.${ext}`;
    const up = await supabase.storage.from("recordings").upload(path, blob, { contentType: blob.type });
    if (up.error) { setMsg("上传失败：" + up.error.message); setState("idle"); return; }
    const title = `${name} ${new Date().toLocaleString("zh-CN")}`;
    const { error } = await supabase.from("recordings").insert({ id, user_id: user.id, title, instrument, storage_path: path, duration_ms: durationMs });
    setMsg(error ? "保存失败：" + error.message : "已保存到云端 ✓");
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
