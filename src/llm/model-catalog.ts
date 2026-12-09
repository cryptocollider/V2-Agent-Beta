import { SURPLUS_CHAT_ENDPOINT, type LlmProviderId, type ManagerLlmProviderConfig } from "./types.js";

const compatible = new Set<LlmProviderId>(["venice", "openai", "openrouter", "surplusai", "google", "huggingface", "local"]);

export function managerModelCatalogUrl(id: LlmProviderId, endpoint: string): URL {
  if (id === "surplusai" && endpoint !== SURPLUS_CHAT_ENDPOINT) throw new Error("Use the Surplus Intelligence endpoint.");
  const url = new URL(endpoint);
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.hash || url.search || !(url.protocol === "https:" || (url.protocol === "http:" && loopback))) {
    throw new Error("Model discovery requires HTTPS or a loopback HTTP endpoint.");
  }
  if (id === "ollama" && /\/api\/chat\/?$/.test(url.pathname)) {
    url.pathname = url.pathname.replace(/\/chat\/?$/, "/tags");
  } else if (compatible.has(id) && /\/(chat\/completions|responses)\/?$/.test(url.pathname)) {
    url.pathname = url.pathname.replace(/\/(chat\/completions|responses)\/?$/, "/models");
  } else {
    throw new Error("Enter a model ID for this provider.");
  }
  return url;
}

export async function listManagerModels(id: LlmProviderId, config: ManagerLlmProviderConfig, fetchModelCatalog = fetch): Promise<string[]> {
  const url = managerModelCatalogUrl(id, config.endpointUrl);
  const apiKey = config.apiKey || (config.apiKeyEnv ? process.env[config.apiKeyEnv] : null);
  const response = await fetchModelCatalog(url, {
    headers: { accept: "application/json", ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}) },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`The provider model list is unavailable (HTTP ${response.status}).`);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (let result = await reader.read(); !result.done; result = await reader.read()) {
      size += result.value.length;
      if (size > 1024 * 1024) throw new Error("The provider model list is too large.");
      chunks.push(result.value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const rows = id === "ollama" ? body?.models : body?.data;
  if (!Array.isArray(rows)) throw new Error("The provider returned an unsupported model list.");
  return [...new Set<string>(rows.flatMap(row => {
    const name = id === "ollama" ? row?.name ?? row?.model : row?.id;
    return typeof name === "string" && name.length <= 200 && /^[\w.\-:/@+]+$/.test(name) ? [name] : [];
  }))].sort().slice(0, 1000);
}
