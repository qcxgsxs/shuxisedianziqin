import { useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SEARCH_ENGINES, SCORE_TYPES, sheetSearchUrl, type SearchEngine, type ScoreType } from "@/lib/sheet-search";

const HOT = ["小星星", "孤勇者", "晴天", "稻香", "青花瓷", "起风了", "卡农", "致爱丽丝", "天空之城", "茉莉花"];
const SITES = [
  { label: "中国曲谱网", domain: "qupu123.com" },
  { label: "虫虫钢琴", domain: "gangqinpu.com" },
  { label: "IMSLP 国际乐谱库", domain: "imslp.org" },
];

export function SheetSearch({ instrument = "" }: { instrument?: string }) {
  const [song, setSong] = useState("");
  const [engine, setEngine] = useState<SearchEngine>("baidu");
  const [type, setType] = useState<ScoreType>("全部谱子");
  const [searched, setSearched] = useState("");
  const url = sheetSearchUrl(song, instrument, engine, type);

  return (
    <section aria-label="全网搜谱" className="mx-auto w-full max-w-3xl space-y-3 px-4 py-4">
      <h2 className="text-center text-2xl">全网搜谱{instrument ? ` · ${instrument}` : ""}</h2>
      <div role="group" aria-label="搜索引擎" className="flex flex-wrap justify-center gap-2">
        {SEARCH_ENGINES.map((item) => <Button key={item.id} variant="photo" aria-pressed={engine === item.id} className={engine === item.id ? "pressed" : ""} onClick={() => setEngine(item.id)}>{item.label}</Button>)}
      </div>
      <div role="group" aria-label="谱子类型" className="flex flex-wrap justify-center gap-2">
        {SCORE_TYPES.map((item) => <Button key={item} variant="photo" aria-pressed={type === item} className={type === item ? "pressed" : ""} onClick={() => setType(item)}>{item}</Button>)}
      </div>
      <form action={SEARCH_ENGINES.find((item) => item.id === engine)?.base} method="get" target="_blank" rel="noopener noreferrer" onSubmit={(event) => { if (!url) event.preventDefault(); else setSearched(song.trim()); }} className="flex flex-wrap justify-center gap-2">
        <input aria-label="歌曲名" className="ghost-input min-w-0 flex-1 basis-56" required placeholder="输入歌曲名或歌手＋歌名" value={song} onChange={(event) => setSong(event.target.value)} />
        <input type="hidden" name={SEARCH_ENGINES.find((item) => item.id === engine)?.param} value={url ? new URL(url).searchParams.get(SEARCH_ENGINES.find((item) => item.id === engine)?.param ?? "q") ?? "" : ""} />
        <Button type="submit" variant="photo" className="h-auto" disabled={!url}><Search aria-hidden="true" />搜索谱子<ExternalLink aria-hidden="true" /></Button>
      </form>
      <div className="flex flex-wrap justify-center gap-2">
        {HOT.map((title) => <Button key={title} variant="photo" size="sm" onClick={() => setSong(title)}>{title}</Button>)}
      </div>
      {url && <div className="flex flex-wrap justify-center gap-2">
        {SITES.map((site) => <Button key={site.domain} variant="photo" asChild><a href={sheetSearchUrl(song, instrument, engine, type, site.domain) ?? undefined} target="_blank" rel="noopener noreferrer">{site.label}<ExternalLink aria-hidden="true" /></a></Button>)}
      </div>}
      {searched && <p role="status" className="text-center text-sm">已在新窗口搜索《{searched}》</p>}
    </section>
  );
}