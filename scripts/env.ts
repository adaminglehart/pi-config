import { hostname } from "node:os";

const HOME_HOSTNAMES = ["MacBook-Pro.local", "agent-mac-mini"];

export function resolveBuildEnvironment(): string {
  return Bun.env.PI_BUILD_ENV ??
    (HOME_HOSTNAMES.includes(hostname()) ? "home" : "work");
}

if (import.meta.main) {
  console.log(resolveBuildEnvironment());
}
