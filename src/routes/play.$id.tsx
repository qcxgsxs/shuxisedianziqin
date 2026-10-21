import { createFileRoute, notFound } from "@tanstack/react-router";
import { Page } from "@/components/Page";
import { InstrumentPlayer } from "@/components/InstrumentPlayer";
import { RecordButton } from "@/components/RecordButton";
import { Metronome } from "@/components/Metronome";
import { SheetSearch } from "@/components/SheetSearch";
import { useCallback, useState } from "react";
import { getInstrument } from "@/lib/instruments";

export const Route = createFileRoute("/play/$id")({
  loader: ({ params }) => {
    const inst = getInstrument(params.id);
    if (!inst) throw notFound();
    return { id: inst.id, name: inst.name, desc: inst.desc };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.name}演奏 · 七彩星光电子琴` : "乐器 · 七彩星光电子琴" },
      { name: "description", content: loaderData ? `在线演奏${loaderData.name}（${loaderData.desc}）` : "在线演奏乐器" },
      { property: "og:title", content: loaderData ? `${loaderData.name} · 七彩星光电子琴` : "七彩星光电子琴" },
      { property: "og:description", content: "按下琴键即可发声，登录后可录音存云端。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Play,
});

function Play() {
  const { id } = Route.useLoaderData();
  const inst = getInstrument(id);
  const [tempo, setTempo] = useState({ bpm: 90, sig: "4/4", on: true });
  const onBpm = useCallback((bpm: number, sig: string) => setTempo({ bpm, sig, on: true }), []);
  if (!inst) throw notFound();
  return (
    <Page bg={inst.bg} back="/">
      <div className="space-y-5 py-4">
        <div className="px-4 text-center">
          <h1 className="text-3xl">{inst.name}</h1>
          <p className="text-sm">{inst.desc}</p>
        </div>
        <InstrumentPlayer key={inst.id} inst={inst} />
        <Metronome onBpm={onBpm} />
        <RecordButton instrument={inst.id} name={inst.name} tempo={tempo} />
        <SheetSearch instrument={inst.name} />
        <p className="px-4 text-center text-xs">提示：手机横屏演奏效果更好</p>
      </div>
    </Page>
  );
}
