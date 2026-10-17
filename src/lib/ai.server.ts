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
