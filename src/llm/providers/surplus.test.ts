import assert from "node:assert/strict";
import test from "node:test";
import { invokeManagerProvider } from "../registry.js";
import { DEFAULT_MANAGER_LLM_CONFIG, SURPLUS_CHAT_ENDPOINT } from "../types.js";

test("Surplus uses the pinned endpoint and the selected model with bounded output", async () => {
  const originalFetch = globalThis.fetch;
  const config = {
    ...DEFAULT_MANAGER_LLM_CONFIG.providers.surplusai,
    enabled: true,
    model: "unpaid-test-model",
    apiKey: "inf_fixture",
    maxOutputTokens: 256,
  };
  let calls = 0;
  globalThis.fetch = async (url, init) => {
    calls++;
    assert.equal(url, SURPLUS_CHAT_ENDPOINT);
    assert.equal(init?.redirect, "error");
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer inf_fixture");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, config.model);
    assert.equal(body.max_tokens, 256);
    assert.equal(body.stream, false);
    return Response.json({ model: config.model, choices: [{ message: { content: " Course ready. " } }], usage: { completion_tokens: 3 } });
  };
  try {
    const request = { config, systemPrompt: "system", messages: [] };
    const result = await invokeManagerProvider("surplusai", request);
    assert.deepEqual(result, { provider: "surplusai", model: config.model, text: "Course ready.", usage: { completion_tokens: 3 } });
    await assert.rejects(invokeManagerProvider("surplusai", {
      ...request, config: { ...config, endpointUrl: "https://invalid.example/v1/chat/completions" },
    }), /official Surplus Intelligence/);
    assert.equal(calls, 1);
    globalThis.fetch = async () => Response.json({ error: "reflected upstream body inf_fixture" }, { status: 402 });
    await assert.rejects(invokeManagerProvider("surplusai", request), {
      message: "Surplus Intelligence HTTP 402 (insufficient credit).",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
