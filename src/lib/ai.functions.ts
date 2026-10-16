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
    if (events.length < 3) throw new Error("这条录音记录的音符太少，无法分析（请录一段至少几个音的演奏）");
    const { askAi } = await import("./ai.server");
    const text = await askAi(
      "你是专业的器乐老师。根据学生演奏时按下的音符序列（MIDI 音高或鼓件名 + 毫秒时间）分析节奏稳定性（音符间隔的均匀度、与目标速度的偏差、抢拍/拖拍）和音准/音高选择（音阶是否一致、可能的错音、音域跨度）。用简体中文输出：1) 总体评价 2) 节奏分析（引用具体数据） 3) 音准与音高分析 4) 5 条具体可执行的练习建议（含节拍器速度）。不使用 markdown 表格。",
      `乐器：${r.instrument}\n录音时长：${r.duration_ms}ms\n练习时节拍器：${r.bpm ? `${r.bpm} BPM ${r.time_sig ?? ""}` : "未使用"}\n音符序列（共${events.length}个，最多显示400个）：\n${JSON.stringify(events.slice(0, 400))}`,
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
      `你是乐谱助手。先上网搜索歌曲的${data.instrument}谱（简谱/五线谱/六线谱等），再整理成适合${data.instrument}演奏的主旋律。只输出一个 JSON 代码块：{"title":歌名,"bpm":数字,"notation":"人类可读的谱子（简谱或音名，按小节分行，${data.instrument === "吉他" || data.instrument === "尤克里里" ? "附和弦标记" : "注明调号"}）","sources":[参考网页URL],"notes":[{"m":MIDI音高整数,"t":开始拍(从0起，可小数),"d":时值拍数}]}。音高必须在 MIDI ${data.low}–${data.high} 内，至少前 2 段主旋律，最多 300 个音。`,
      `歌曲：${data.song}`,
      { webSearch: true },
    );
    let score: Score;
    try { score = extractJson<Score>(text); } catch { throw new Error("AI 没有返回可用的谱子，请换个歌名试试"); }
    score.notes = (score.notes ?? [])
      .filter((n) => Number.isFinite(n.m) && Number.isFinite(n.t))
      .map((n) => ({ m: Math.min(data.high, Math.max(data.low, Math.round(n.m))), t: Math.max(0, n.t), d: Math.max(0.1, n.d || 0.5) }))
      .slice(0, 300);
    score.bpm = Math.min(220, Math.max(40, Number(score.bpm) || 90));
    if (!score.notes.length) throw new Error("AI 没有找到这首歌的谱子");
    return score;
  });
