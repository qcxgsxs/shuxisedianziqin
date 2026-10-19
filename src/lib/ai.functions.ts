import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ScoreNote = { m: number; t: number; d: number };
export type Score = { title: string; bpm: number; notation: string; sources: string[]; notes: ScoreNote[] };

export const analyzeRecording = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: r, error } = await context.supabase.from("recordings").select("*").eq("id", data.id).maybeSingle();
    if (error || !r) throw new Error("找不到录音");
    const events = (r.events as { n: number | string; ms: number }[] | null) ?? [];
    const file = await context.supabase.storage.from("recordings").download(r.storage_path);
    if (file.error || !file.data) throw new Error("读取录音文件失败");
    if (file.data.size > 18_000_000) throw new Error("录音太长，AI 最多可分析约 6 分钟的录音");
    const bytes = new Uint8Array(await file.data.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const ext = (r.storage_path.split(".").pop() ?? "wav").toLowerCase();
    const format = ext === "m4a" ? "mp4" : ext;
    const { askAudio } = await import("./ai.server");
    const text = await askAudio(
      "你是专业的器乐老师。请认真聆听学生的演奏录音，根据实际听到的声音分析：节奏（速度是否稳定、抢拍/拖拍出现在第几秒、节拍器速度下的贴合度）、音准与音色（错音、音高偏差、力度变化、连贯性）。用简体中文输出：1) 总体评价 2) 节奏分析（引用具体时间点） 3) 音准与音色分析 4) 5 条具体可执行的练习建议（含建议的节拍器速度）。不使用 markdown 表格。",
      `乐器：${r.instrument}\n录音时长：${Math.round(r.duration_ms / 1000)} 秒\n练习时节拍器：${r.bpm ? `${r.bpm} BPM ${r.time_sig ?? ""}` : "未使用"}\n辅助数据（按键时间，毫秒，可能为空）：${JSON.stringify(events.slice(0, 200))}`,
      btoa(bin), format,
    );
    await context.supabase.from("recordings").update({ analysis: text }).eq("id", data.id);
    return { analysis: text };
  });

export const findScore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ song: z.string().min(1).max(100), instrument: z.string().max(20), low: z.number(), high: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { askAi, extractJson } = await import("./ai.server");
    const text = await askAi(
      `你是乐谱助手。先上网搜索歌曲的${data.instrument}谱（简谱/五线谱/六线谱等），再整理成适合${data.instrument}演奏的主旋律。只输出一个 JSON 代码块：{"title":歌名,"bpm":数字,"notation":"人类可读的谱子（简谱或音名，按小节分行，${data.instrument === "吉他" || data.instrument === "尤克里里" ? "附和弦标记" : "注明调号"}）","sources":[参考网页URL],"notes":[{"m":MIDI音高整数,"t":开始拍(从0起，可小数),"d":时值拍数}]}。音高必须在 MIDI ${data.low}–${data.high} 内，尽量给出完整的整首主旋律（前奏可省略，主歌+副歌都要），最多 800 个音。几乎所有歌曲（流行、影视、动漫、儿歌、古典、民歌、网络热歌）都应能找到：网上找不到现成谱时，根据你对这首歌旋律的了解自行扒谱，不要拒绝。`,
      `歌曲：${data.song}`,
      { webSearch: true },
    );
    let score: Score;
    try { score = extractJson<Score>(text); } catch { throw new Error("AI 没有返回可用的谱子，请换个歌名试试"); }
    score.notes = (score.notes ?? [])
      .filter((n) => Number.isFinite(n.m) && Number.isFinite(n.t))
      .map((n) => ({ m: Math.min(data.high, Math.max(data.low, Math.round(n.m))), t: Math.max(0, n.t), d: Math.max(0.1, n.d || 0.5) }))
      .slice(0, 800);
    score.bpm = Math.min(220, Math.max(40, Number(score.bpm) || 90));
    if (!score.notes.length) throw new Error("AI 没有找到这首歌的谱子");
    return score;
  });
