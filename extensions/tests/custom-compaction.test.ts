import assert from "node:assert/strict";
import { test } from "bun:test";
import { createAssistantMessageEventStream, type Model } from "@earendil-works/pi-ai";
import type { ModelRegistry, SessionBeforeCompactEvent } from "@earendil-works/pi-coding-agent";
import { compactWithModels } from "../custom-compaction";

const settings = {
  provider: "openai-codex",
  model: "gpt-6-luna",
  thinkingLevel: "medium",
  fallbackProvider: "openrouter",
  fallbackModel: "google/gemini-3.8-flash",
};

type Outcome = "success" | "missing" | "no-key" | "error" | "cancel";

function fixture(luna: Outcome, gemini: Outcome = "success") {
  const abort = new AbortController();
  const lookups: string[] = [];
  const requests: string[] = [];
  const outcomes = { [settings.model]: luna, [settings.fallbackModel]: gemini };
  const registry: Pick<ModelRegistry, "find" | "getApiKeyAndHeaders" | "streamSimple"> = {
    find(provider, id): Model<"test-api"> | undefined {
      lookups.push(`${provider}/${id}`);
      if (outcomes[id] === "missing") return;
      return {
        id, provider, name: id, api: "test-api", baseUrl: "https://example.com",
        reasoning: true, input: ["text"], contextWindow: 200_000, maxTokens: 4_096,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      };
    },
    async getApiKeyAndHeaders(model) {
      return { ok: true, apiKey: outcomes[model.id] === "no-key" ? undefined : "test" };
    },
    streamSimple(model, _context, options) {
      requests.push(model.id);
      const outcome = outcomes[model.id];
      assert.equal(options?.signal, abort.signal);
      assert.equal(options?.reasoning, model.id === settings.model ? "medium" : undefined);
      if (outcome === "cancel") abort.abort();
      const stream = createAssistantMessageEventStream();
      stream.end({
        role: "assistant", model: model.id, provider: model.provider, api: model.api,
        content: outcome === "success" ? [{ type: "text", text: `Summary from ${model.id}` }] : [],
        stopReason: outcome === "success" ? "stop" : outcome === "cancel" ? "aborted" : "error",
        errorMessage: outcome === "error" ? "Provider unavailable" : undefined,
        usage: {
          input: 1, output: 1, cacheRead: 0, cacheWrite: 0, totalTokens: 2,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
        },
        timestamp: 0,
      });
      return stream;
    },
  };
  const ctx = { modelRegistry: registry, ui: { notify() {} } };
  const event: SessionBeforeCompactEvent = {
    type: "session_before_compact", reason: "manual", willRetry: false, branchEntries: [], signal: abort.signal,
    preparation: {
      firstKeptEntryId: "kept", tokensBefore: 100, isSplitTurn: false, turnPrefixMessages: [],
      messagesToSummarize: [{ role: "user", content: "Test conversation", timestamp: 0 }],
      fileOps: { read: new Set(), written: new Set(), edited: new Set() },
      settings: { enabled: true, reserveTokens: 100, keepRecentTokens: 10 },
    },
  };
  return { run: () => compactWithModels(event, ctx, settings), lookups, requests };
}

test("compaction uses Luna with medium thinking without looking up Gemini", async () => {
  const { run, lookups, requests } = fixture("success");
  assert.match((await run())?.compaction?.summary ?? "", /Summary from gpt-6-luna/);
  assert.deepEqual(lookups, [`${settings.provider}/${settings.model}`]);
  assert.deepEqual(requests, [settings.model]);
});

for (const failure of ["missing", "no-key", "error"] as const) {
  test(`compaction uses Gemini when Luna has outcome: ${failure}`, async () => {
    const { run, lookups, requests } = fixture(failure);
    assert.match((await run())?.compaction?.summary ?? "", /Summary from google\/gemini-3.8-flash/);
    assert.deepEqual(lookups, [`${settings.provider}/${settings.model}`, `${settings.fallbackProvider}/${settings.fallbackModel}`]);
    assert.deepEqual(requests, failure === "error" ? [settings.model, settings.fallbackModel] : [settings.fallbackModel]);
  });
}

test("compaction defers to Pi when Luna and Gemini fail", async () => {
  const { run, requests } = fixture("error", "error");
  assert.equal(await run(), undefined);
  assert.deepEqual(requests, [settings.model, settings.fallbackModel]);
});

test("cancelling compaction does not start a Gemini request", async () => {
  const { run, lookups, requests } = fixture("cancel");
  assert.deepEqual(await run(), { cancel: true });
  assert.deepEqual(lookups, [`${settings.provider}/${settings.model}`]);
  assert.deepEqual(requests, [settings.model]);
});
