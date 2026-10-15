import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Page } from "@/components/Page";
import { BG, getInstrument } from "@/lib/instruments";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/recordings")({
  head: () => ({
    meta: [
      { title: "云端录音 · 七彩星光电子琴" },
      { name: "description", content: "查看、试听并下载保存在云端的录音。" },
      { property: "og:title", content: "云端录音 · 七彩星光电子琴" },
      { property: "og:description", content: "录音默认保存在云端，点击下载到手机。" },
    ],
  }),
  component: Recordings,
});

function Recordings() {
  const qc = useQueryClient();
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ["recordings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("recordings").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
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
    qc.invalidateQueries({ queryKey: ["recordings"] });
  };
  return (
    <Page bg={BG.home} back="/home">
      <div className="mx-auto max-w-2xl space-y-3 px-4 py-4">
        <h1 className="text-center text-3xl">云端录音</h1>
        {isLoading ? <p className="text-center">加载中…</p> : data.length === 0 ? <p className="text-center">还没有录音，去演奏页点击「开始录音」吧</p> : data.map((r) => (
          <div key={r.id} className="ghost-box space-y-2 rounded-2xl p-4">
            <div className="text-lg">{r.title}</div>
            <div className="text-xs">{getInstrument(r.instrument)?.name ?? r.instrument} · {Math.round(r.duration_ms / 1000)} 秒</div>
            <div className="flex flex-wrap gap-2">
              <button className="ghost-btn !py-1 text-base" onClick={() => listen(r.id, r.storage_path)}>试听</button>
              <button className="ghost-btn !py-1 text-base" onClick={() => download(r.storage_path, r.title)}>下载到手机</button>
              <button className="ghost-btn !py-1 text-base" onClick={() => remove(r.id, r.storage_path)}>删除</button>
            </div>
            {playing?.id === r.id && <audio src={playing.url} controls autoPlay className="w-full opacity-60" />}
          </div>
        ))}
      </div>
    </Page>
  );
}
