import { z } from "zod";

export const playableScoreSchema = z.object({
  id: z.string().min(1).max(100), title: z.string().min(1).max(100),
  composer: z.string().max(100), bpm: z.number().int().min(30).max(240),
  meter: z.enum(["2/4", "3/4", "4/4", "6/8"]),
  difficulty: z.enum(["入门", "初级", "中级", "高级"]),
  lyrics: z.string().max(10000), tips: z.array(z.string().max(500)).max(20),
  notes: z.array(z.object({ m: z.number().int().min(21).max(108), d: z.number().min(0.125).max(16) })).min(1).max(5000),
});
export type PlayableScore = z.infer<typeof playableScoreSchema>;
const notes = (line: number[], durations?: number[]) => line.map((m, i) => ({ m, d: durations?.[i] ?? 1 }));
export const PUBLIC_SCORES: PlayableScore[] = [
  { id: "twinkle", title: "小星星", composer: "法国传统旋律 · 公版教学改编", bpm: 90, meter: "4/4", difficulty: "入门", lyrics: "Twinkle, twinkle, little star,\nHow I wonder what you are!\nUp above the world so high,\nLike a diamond in the sky.\nTwinkle, twinkle, little star,\nHow I wonder what you are!", tips: ["每小节四拍，长音保持两拍。", "先用右手单音练习，再尝试连贯弹奏。"], notes: notes([60,60,67,67,69,69,67,65,65,64,64,62,62,60,67,67,65,65,64,64,62,67,67,65,65,64,64,62,60,60,67,67,69,69,67,65,65,64,64,62,62,60], Array.from({length:42},(_,i) => i % 7 === 6 ? 2 : 1)) },
  { id: "joy", title: "欢乐颂", composer: "贝多芬 · 公版主题教学改编", bpm: 100, meter: "4/4", difficulty: "初级", lyrics: "纯器乐主题，无歌词。", tips: ["保持每拍力度均匀。", "注意乐句末的附点节奏与半拍音。"], notes: notes([64,64,65,67,67,65,64,62,60,60,62,64,64,62,62,64,64,65,67,67,65,64,62,60,60,62,64,62,60,60],[1,1,1,1,1,1,1,1,1,1,1,1,1.5,.5,2,1,1,1,1,1,1,1,1,1,1,1,1,1.5,.5,2]) },
  { id: "scale", title: "C 大调音阶练习", composer: "七彩星光 · 原创练习", bpm: 70, meter: "4/4", difficulty: "入门", lyrics: "纯器乐练习，无歌词。", tips: ["上行指法 1–2–3–1–2–3–4–5。", "下行指法 5–4–3–2–1–3–2–1。"], notes: notes([60,62,64,65,67,69,71,72,72,71,69,67,65,64,62,60]) },
];
export function scoreMeasures(score: PlayableScore) {
  const beats = Number(score.meter.split("/")[0]) * (4 / Number(score.meter.split("/")[1]));
  let time = 0;
  const measures: { note: PlayableScore["notes"][number]; index: number }[][] = [];
  score.notes.forEach((note, index) => { const bar = Math.floor((time + .00001) / beats); (measures[bar] ??= []).push({note,index}); time += note.d; });
  return measures;
}
export function scorePitch(midi: number, low: number, high: number) {
  let pitch = midi;
  while (pitch < low) pitch += 12;
  while (pitch > high) pitch -= 12;
  return Math.max(low, Math.min(high, pitch));
}