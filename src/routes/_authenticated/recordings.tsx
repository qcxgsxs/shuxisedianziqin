import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Page } from "@/components/Page";
import { BG, getInstrument } from "@/lib/instruments";
import { supabase } from "@/integrations/supabase/client";
import { matchesSearch, parseTags } from "@/lib/naming";
import { analyzeRecording } from "@/lib/ai.functions";

export const Route = createFileRoute("/_authenticated/recordings")({
  head: () => ({
    meta: [
      { title: "云端录音 · 七彩星光电子琴" },
      { name: "description", content: "查看、命名、打标签、搜索、AI 分析并下载云端录音。" },
      { property: "og:title", content: "云端录音 · 七彩星光电子琴" },
      { property: "og:description", content: "录音默认保存在云端，AI 给出练习建议。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Recordings,
});

function Recordings() {
  const qc = useQueryClient();
  const analyze = useServerFn(analyzeRecording);
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<{ id: string; title: string; tags: string } | null>(null);
  const [aiBusy, setAiBusy] = useState("");
  const [aiErr, setAiErr] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ["recordings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("recordings").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["recordings"] });
  const list = data.filter((r) => matchesSearch({ title: r.title, tags: r.tags ?? [] }, q));
  const download = async (path: string, title: string) => {
    const ext = path.split(".").pop();
    const { data } = await supabase.storage.from("recordings").createSignedUrl(path, 120, { download: `${title}.${ext}` });
    if (data) window.location.href = data.signedUrl;
  };
  const listen = async (id: string, path: string) => {
    const { data } = await supabase.storage.from("recordings").createSignedUrl(path, 600);
    if (data) setPlaying({ id, url: data.signedUrl });
  };
  const remove = async (id: string, path: string) => {
    if (!confirm("确定删除这条云端录音？")) return;
    await supabase.storage.from("recordings").remove([path]);
    await supabase.from("recordings").delete().eq("id", id);
    refresh();
  };
  const save = async () => {
    if (!edit) return;
    await supabase.from("recordings").update({ title: edit.title.trim() || "未命名录音", tags: parseTags(edit.tags) }).eq("id", edit.id);
    setEdit(null); refresh();
  };
  const runAi = async (id: string) => {
    setAiBusy(id); setAiErr((m) => ({ ...m, [id]: "" }));
    try { await analyze({ data: { id } }); setOpen(id); refresh(); }
    catch (e) { setAiErr((m) => ({ ...m, [id]: (e as Error).message })); }
    finally { setAiBusy(""); }
  };
  return (
    <Page bg={BG.home} back="/home">
      <div className="mx-auto max-w-2xl space-y-3 px-4 py-4">
        <h1 className="text-center text-3xl">云端录音</h1>
        <input className="ghost-input" placeholder="搜索名称或标签…" value={q} onChange={(e) => setQ(e.target.value)} />
        {isLoading ? <p className="text-center">加载中…</p> : list.length === 0 ? <p className="text-center">{data.length ? "没有匹配的录音" : "还没有录音，去演奏页点击「开始录音」吧"}</p> : list.map((r) => (
          <div key={r.id} className="ghost-box space-y-2 rounded-2xl p-4">
            {edit?.id === r.id ? (
              <div className="space-y-2">
                <input className="ghost-input" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder="录音名称" />
                <input className="ghost-input" value={edit.tags} onChange={(e) => setEdit({ ...edit, tags: e.target.value })} placeholder="标签，用逗号或空格分隔" />
                <div className="flex gap-2"><button className="ghost-btn !py-1 text-base" onClick={save}>保存</button><button className="ghost-btn !py-1 text-base" onClick={() => setEdit(null)}>取消</button></div>
              </div>
            ) : (
              <>
                <div className="text-lg">{r.title}</div>
                <div className="text-xs">{getInstrument(r.instrument)?.name ?? r.instrument} · {Math.round(r.duration_ms / 1000)} 秒{r.bpm ? ` · ♩=${r.bpm}` : ""}</div>
                {(r.tags ?? []).length > 0 && <div className="flex flex-wrap gap-1">{r.tags.map((t) => <button key={t} onClick={() => setQ(t)} className="rounded-full border border-current px-2 text-xs">#{t}</button>)}</div>}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <button className="ghost-btn !py-1 text-base" onClick={() => listen(r.id, r.storage_path)}>试听</button>
              <button className="ghost-btn !py-1 text-base" onClick={() => download(r.storage_path, r.title)}>下载到手机</button>
              <button className="ghost-btn !py-1 text-base" onClick={() => setEdit({ id: r.id, title: r.title, tags: (r.tags ?? []).join(", ") })}>改名/标签</button>
              {!r.is_ai && <button className="ghost-btn !py-1 text-base" disabled={aiBusy === r.id} onClick={() => runAi(r.id)}>{aiBusy === r.id ? "AI 分析中…" : r.analysis ? "重新 AI 分析" : "提交 AI 分析"}</button>}
              {r.analysis && <button className="ghost-btn !py-1 text-base" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? "收起建议" : "查看练习建议"}</button>}
              <button className="ghost-btn !py-1 text-base" onClick={() => remove(r.id, r.storage_path)}>删除</button>
            </div>
            {aiErr[r.id] && <p className="text-sm">{aiErr[r.id]}</p>}
            {open === r.id && r.analysis && <div className="whitespace-pre-wrap text-sm">{r.analysis}</div>}
            {playing?.id === r.id && <audio src={playing.url} controls autoPlay className="w-full opacity-60" />}
          </div>
        ))}
      </div>
    </Page>
  );
}
