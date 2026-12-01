import assert from "node:assert/strict";
import test from "node:test";
import { discoverClaudeModels } from "../src/claude-cli.ts";
import { litellmConfig } from "../src/litellm.ts";

const gateway = {
  PI_CLAUDE_CODE_LITELLM_BASE_URL: "https://gateway.example/",
  PI_CLAUDE_CODE_LITELLM_API_KEY: "test-key",
};

test("requires both LiteLLM settings and accepts an HTTPS root URL", () => {
  assert.equal(litellmConfig({}), undefined);
  assert.throws(() => litellmConfig({ PI_CLAUDE_CODE_LITELLM_BASE_URL: "https://gateway.example" }), /Set both/);
  assert.throws(() => litellmConfig({ PI_CLAUDE_CODE_LITELLM_API_KEY: "test-key" }), /Set both/);
  assert.deepEqual(litellmConfig(gateway), { baseUrl: "https://gateway.example", apiKey: "test-key" });
  assert.equal(litellmConfig({ ...gateway, PI_CLAUDE_CODE_LITELLM_BASE_URL: "http://127.0.0.1:4000" })?.baseUrl,
    "http://127.0.0.1:4000");
});

test("rejects insecure gateway URLs and invalid header characters", () => {
  for (const url of ["http://gateway.example", "https://user@gateway.example", "https://gateway.example/v1"]) {
    assert.throws(() => litellmConfig({ ...gateway, PI_CLAUDE_CODE_LITELLM_BASE_URL: url }), /HTTPS LiteLLM root/);
  }
  assert.throws(() => litellmConfig({ ...gateway, PI_CLAUDE_CODE_LITELLM_API_KEY: "test-key\nheader:value" }), /characters/);
});

test("keeps the subscription auth and rejects a duplicate LiteLLM header", async () => {
  await assert.rejects(discoverClaudeModels({ ...gateway, ANTHROPIC_API_KEY: "test-key" }), /ANTHROPIC_API_KEY/);
  await assert.rejects(discoverClaudeModels({
    ...gateway,
    ANTHROPIC_CUSTOM_HEADERS: "X-LiteLLM-Api-Key: Bearer other-test-key",
  }), /Set the LiteLLM key only through/);
});
