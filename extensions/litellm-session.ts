import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.on("before_provider_headers", (event, ctx) => {
    if (ctx.model?.provider !== "litellm") return;

    if (ctx.model.id.startsWith("chatgpt/")) {
      event.headers["x-litellm-session-id"] = ctx.sessionManager.getSessionId();
    } else if (ctx.model.id.startsWith("opencode-go/")) {
      event.headers["x-opencode-session"] = ctx.sessionManager.getSessionId();
      event.headers["x-opencode-client"] = "pi";
    }
  });
}
