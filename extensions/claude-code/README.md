# Local Claude Code extension

Source: https://github.com/earendil-works/pi-claude-code
Commit: `70abb65186592ca788b29b3db22c3160d629c41f`
License: MIT. See `LICENSE`.

This copy replaces the upstream Git package in the primary Pi agent.
Pi loads `index.ts`, which loads the upstream entry point in `src/index.ts`.
Pi supplies the peer dependencies at runtime.

## Local changes

`setCacheBreakpoint` removes the message's existing cache markers before it
marks the last content block. This prevents a fifth marker on Fable requests
after a tool result.

Upstream issue: https://github.com/earendil-works/pi-claude-code/issues/10
Upstream proposed fix: https://github.com/earendil-works/pi-claude-code/pull/11

LiteLLM routing uses the change from `adaminglehart/pi-claude-code` commit
`8723afb22c9710e288aa0dd2adbc624fe5f84f2a`.

## Checks

Run from `~/dev/pi-config`:

```bash
pnpm --dir extensions/claude-code test
pnpm --dir extensions/claude-code run check
just apply
```

The local tests are `tests/cache-breakpoints.test.ts` and
`tests/litellm.test.ts`.

## Return to upstream

First confirm that an upstream version passes the local regression test.
Then restore the upstream package in `config/settings.base.jsonc`, remove
`claude-code` from `pi.jsonc`, remove this local copy, and run `just apply`.

## Runtime

Claude Code must be installed and logged in. The provider uses that login.
The `/claude-code-status` command checks the executable and login.

Optional environment variables:

- `PI_CLAUDE_CODE_COMMAND`: Claude Code executable path or name.
- `PI_CLAUDE_CODE_CONFIG_DIR`: Claude Code configuration directory.
- `PI_CLAUDE_CODE_LITELLM_BASE_URL`: LiteLLM root URL, without `/v1`.
- `PI_CLAUDE_CODE_LITELLM_API_KEY`: LiteLLM virtual key.

Set both LiteLLM variables to route Claude model requests through the gateway.
The home `fnox.toml` sets both variables and uses `LITELLM_PI_API_KEY` for the
gateway key. Claude Code still manages its subscription login. A gateway
failure does not cause a direct retry. If neither variable is set, the
provider connects directly to Anthropic.

Requests count against the Claude subscription's usage limits. Anthropic
can change this billing policy.
