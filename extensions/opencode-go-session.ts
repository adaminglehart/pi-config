import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.on("before_provider_headers", (event, ctx) => {
    if (ctx.model?.provider !== "litellm" || ctx.model.id !== "opencode-go/deepseek-v4.1-flash") return;
    event.headers["x-opencode-session"] = ctx.sessionManager.getSessionId();
    event.headers["x-opencode-client"] = "pi";
  });
}
