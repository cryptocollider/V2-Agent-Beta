import { SURPLUS_CHAT_ENDPOINT, type ManagerProviderRequest, type ManagerProviderResult } from "../types.js";
import { extractChatText } from "./local.js";

export async function invokeSurplusProvider(request: ManagerProviderRequest): Promise<ManagerProviderResult> {
  const { config, systemPrompt, messages } = request;
  if (config.endpointUrl !== SURPLUS_CHAT_ENDPOINT) {
    throw new Error("Use the official Surplus Intelligence chat-completions endpoint.");
  }
  if (!config.model.trim() || !config.apiKey?.startsWith("inf_")) {
    throw new Error("Set an explicit Surplus model ID and an inference key.");
  }
  const response = await fetch(SURPLUS_CHAT_ENDPOINT, {
    method: "POST",
    headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: config.model,
      messages: [{ role: "system", content: systemPrompt }, ...messages],
      stream: false,
      max_tokens: config.maxOutputTokens ?? 768,
    }),
    redirect: "error",
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) {
    const detail = response.status === 402 ? " (insufficient credit)" : response.status === 429 ? " (rate or quota limit)" : "";
    throw new Error(`Surplus Intelligence HTTP ${response.status}${detail}.`);
  }
  const result = await response.json();
  const text = extractChatText(result);
  if (!text) throw new Error("Surplus Intelligence returned an empty manager response.");
  return {
    provider: "surplusai",
    model: typeof result.model === "string" ? result.model : config.model,
    text,
    usage: result.usage && typeof result.usage === "object" ? result.usage : null,
  };
}
