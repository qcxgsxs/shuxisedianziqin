export const SEARCH_ENGINES = [
  { id: "baidu", label: "百度", base: "https://www.baidu.com/s", param: "wd" },
  { id: "bing", label: "必应", base: "https://www.bing.com/search", param: "q" },
  { id: "google", label: "Google", base: "https://www.google.com/search", param: "q" },
] as const;

export type SearchEngine = (typeof SEARCH_ENGINES)[number]["id"];
export const SCORE_TYPES = ["全部谱子", "简谱", "五线谱", "六线谱"] as const;
export type ScoreType = (typeof SCORE_TYPES)[number];

export function sheetSearchUrl(song: string, instrument: string, engine: SearchEngine, type: ScoreType = "全部谱子", site?: string) {
  const title = song.trim();
  if (!title) return null;
  const provider = SEARCH_ENGINES.find((item) => item.id === engine);
  if (!provider) return null;
  const query = [title, instrument, type === "全部谱子" ? "乐谱 曲谱 sheet music" : type, site ? `site:${site}` : ""].filter(Boolean).join(" ");
  const url = new URL(provider.base);
  url.searchParams.set(provider.param, query);
  return url.toString();
}