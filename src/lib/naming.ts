// Default recording names: "钢琴演奏1" for humans, "ai钢琴演奏1" for AI, numbered per user.
export function nextRecordingTitle(instrumentName: string, isAi: boolean, existingTitles: string[]) {
  const prefix = `${isAi ? "ai" : ""}${instrumentName}演奏`;
  const re = new RegExp(`^${prefix}(\\d+)$`);
  let max = 0;
  for (const t of existingTitles) {
    const m = re.exec(t);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${max + 1}`;
}

export function matchesSearch(r: { title: string; tags: string[] }, q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return s.split(/\s+/).every((w) => r.title.toLowerCase().includes(w) || r.tags.some((t) => t.toLowerCase().includes(w)));
}

export const parseTags = (s: string) => [...new Set(s.split(/[,，\s#]+/).map((t) => t.trim()).filter(Boolean))].slice(0, 20);
