import { supabase } from "@/integrations/supabase/client";
import { nextRecordingTitle } from "./naming";

export async function saveRecording(opts: {
  userId: string; instrument: string; name: string; isAi: boolean;
  blob: Blob; ext: string; durationMs: number;
  events?: unknown; bpm?: number | null | undefined; timeSig?: string | null | undefined;
}) {
  const id = crypto.randomUUID();
  const path = `${opts.userId}/${id}.${opts.ext}`;
  const up = await supabase.storage.from("recordings").upload(path, opts.blob, { contentType: opts.blob.type });
  if (up.error) throw new Error("上传失败：" + up.error.message);
  const { data: rows } = await supabase.from("recordings").select("title").like("title", `%${opts.name}演奏%`);
  const title = nextRecordingTitle(opts.name, opts.isAi, (rows ?? []).map((r) => r.title));
  const { error } = await supabase.from("recordings").insert({
    id, user_id: opts.userId, title, instrument: opts.instrument, storage_path: path, duration_ms: opts.durationMs,
    is_ai: opts.isAi, events: (opts.events ?? []) as never, bpm: opts.bpm ?? null, time_sig: opts.timeSig ?? null,
  });
  if (error) throw new Error("保存失败：" + error.message);
  return title;
}
