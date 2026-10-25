import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { playableScoreSchema } from "./playable-scores";

export const listSavedScores = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const { data, error } = await context.supabase.from("sheet_scores").select("id, score").eq("user_id", context.userId).order("created_at", {ascending:false});
  if (error) throw new Error("读取云端曲谱失败");
  return (data ?? []).map(row => ({...playableScoreSchema.parse(row.score), id: row.id}));
});
export const importScore = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(data => playableScoreSchema.parse(data)).handler(async ({data,context}) => {
  const { data: row, error } = await context.supabase.from("sheet_scores").insert({user_id: context.userId, title: data.title, score: data}).select("id").single();
  if (error || !row) throw new Error("保存云端曲谱失败");
  return {id:row.id};
});