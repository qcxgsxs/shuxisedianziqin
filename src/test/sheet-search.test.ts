import { describe, expect, it } from "vitest";
import { sheetSearchUrl, SEARCH_ENGINES } from "@/lib/sheet-search";

describe("free web score search", () => {
  it("uses only public search pages without AI or an API key", () => {
    expect(SEARCH_ENGINES.map((engine) => new URL(engine.base).hostname)).toEqual(["www.baidu.com", "www.bing.com", "www.google.com"]);
    for (const engine of SEARCH_ENGINES) {
      const result = sheetSearchUrl("晴天", "钢琴", engine.id);
      expect(result).not.toBeNull();
      const url = new URL(result ?? "https://invalid.invalid");
      expect(url.origin + url.pathname).toBe(engine.base);
      expect([...url.searchParams.keys()]).toEqual([engine.param]);
      expect(url.searchParams.get(engine.param)).toBe("晴天 钢琴 乐谱 曲谱 sheet music");
    }
  });
  it("supports arbitrary songs rather than restricting searches to a catalog", () => {
    const url = new URL(sheetSearchUrl(" 冷门曲 & 2026新歌 ", "二胡", "bing", "简谱") ?? "https://invalid.invalid");
    expect(url.searchParams.get("q")).toBe("冷门曲 & 2026新歌 二胡 简谱");
  });
  it("can narrow results to a sheet music website", () => {
    const url = new URL(sheetSearchUrl("卡农", "钢琴", "google", "五线谱", "imslp.org") ?? "https://invalid.invalid");
    expect(url.searchParams.get("q")).toBe("卡农 钢琴 五线谱 site:imslp.org");
  });
  it("does not search an empty song", () => expect(sheetSearchUrl("  ", "钢琴", "baidu")).toBeNull());
});