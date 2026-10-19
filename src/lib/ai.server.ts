import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";

const MODEL = "openai/gpt-6-astra";

// One-shot gateway call; streamed and consumed server-side.
export async function askAi(system: string, prompt: string, opts: { webSearch?: boolean } = {}) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI 未配置");
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
  });
  const result = streamText({
    model: provider.responses(MODEL),
    system,
    prompt,
    maxRetries: 0,
    ...(opts.webSearch ? { tools: { web_search: provider.tools.webSearch({}) as any } } : {}),
    providerOptions: {
      openai: { forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", store: false, include: ["reasoning.encrypted_content"] },
    },
  });
  try {
    return await result.text;
  } catch (e: any) {
    const status = e?.statusCode ?? e?.lastError?.statusCode;
    if (status === 429) throw new Error("AI 请求太频繁，请稍后再试");
    if (status === 402) throw new Error("AI 额度已用完，请联系管理员充值");
    throw new Error("AI 暂时不可用：" + (e?.message ?? "未知错误"));
  }
}

export function extractJson<T>(text: string): T {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = m ? m[1]! : text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return JSON.parse(raw) as T;
}

// Audio-understanding call: the model listens to the recording itself.
export async function askAudio(system: string, prompt: string, audioBase64: string, format: string) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI 未配置");
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-3.8-flash",
      messages: [
        { role: "system", content: system },
        { role: "user", content: [{ type: "text", text: prompt }, { type: "input_audio", input_audio: { data: audioBase64, format } }] },
      ],
    }),
  });
  if (res.status === 429) throw new Error("AI 请求太频繁，请稍后再试");
  if (res.status === 402) throw new Error("AI 额度已用完，请联系管理员充值");
  if (!res.ok) { console.error("audio ai", res.status, await res.text()); throw new Error("AI 暂时无法听这段录音，请稍后再试"); }
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = j.choices?.[0]?.message?.content;
  if (!text) throw new Error("AI 没有返回分析结果");
  return text;
}
