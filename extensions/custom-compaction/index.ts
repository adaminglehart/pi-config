import type {
  ExtensionAPI,
  ExtensionUIContext,
  ModelRegistry,
  SessionBeforeCompactEvent,
  SessionBeforeCompactResult,
} from "@earendil-works/pi-coding-agent";
import { getSupportedThinkingLevels } from "@earendil-works/pi-ai";
import { compact } from "@earendil-works/pi-coding-agent";
import { findModelAuth } from "../_lib/model-auth.js";
import { getNamespacedConfig } from "../_lib/settings.js";

function readCompactionSettings() {
  return getNamespacedConfig("compaction", {
    provider: "claude-code",
    model: "claude-haiku-5-5",
    thinkingLevel: "",
    fallbackProvider: "openrouter",
    fallbackModel: "google/gemini-3.8-flash",
  });
}

export async function compactWithModels(
  { preparation, customInstructions, signal }: SessionBeforeCompactEvent,
  ctx: {
    modelRegistry: Pick<ModelRegistry, "find" | "getApiKeyAndHeaders" | "streamSimple">;
    ui: Pick<ExtensionUIContext, "notify">;
  },
  settings = readCompactionSettings(),
): Promise<SessionBeforeCompactResult | undefined> {
  for (const [provider, modelId, requestedLevel] of [
    [settings.provider, settings.model, settings.thinkingLevel],
    [settings.fallbackProvider, settings.fallbackModel, ""],
  ]) {
    if (signal.aborted) return { cancel: true };
    try {
      const auth = await findModelAuth(ctx.modelRegistry, provider, modelId);
      if (signal.aborted) return { cancel: true };
      if (!auth.ok) throw new Error(auth.error);
      if (!auth.apiKey) throw new Error("No API key.");

      const thinkingLevel = requestedLevel
        ? getSupportedThinkingLevels(auth.model).find((level) => level === requestedLevel)
        : undefined;
      if (requestedLevel && !thinkingLevel) throw new Error(`Unsupported thinking level: ${requestedLevel}`);

      ctx.ui.notify(
        `Compaction: using ${provider}/${modelId} (${preparation.tokensBefore.toLocaleString()} tokens).`,
        "info",
      );

      // Keep null header deletion markers. Pi's runtime accepts them, but the type does not.
      const headers = auth.headers as Record<string, string> | undefined;
      const result = await compact(
        preparation,
        auth.model,
        auth.apiKey,
        headers,
        customInstructions,
        signal,
        thinkingLevel,
        (requestModel, context, options) =>
          ctx.modelRegistry.streamSimple(requestModel, context, options),
      );
      return signal.aborted ? { cancel: true } : { compaction: result };
    } catch (error) {
      if (signal.aborted) return { cancel: true };
      const message = error instanceof Error ? error.message : String(error);
      ctx.ui.notify(`Compaction with ${provider}/${modelId} failed: ${message}`, "warning");
    }
  }
  ctx.ui.notify("Using Pi's default compaction.", "warning");
}

export default function (pi: ExtensionAPI) {
  pi.on("session_before_compact", compactWithModels);
}
