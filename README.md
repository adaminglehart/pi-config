# Pi Agent Configuration

This repository is the source of truth for the primary Pi agent deployed to
`~/.pi/agent`. It stages a single agent configuration from root-level sources;
`profiles/personal/` remains untouched as deferred migration input and is not
part of the build or deployment pipeline.

## Structure

```text
~/dev/pi-config/
├── pi.jsonc              # Primary destination and enabled extensions/skills
├── agent/                 # Global AGENTS.md prompt, agent definitions, deploy hook
├── config/                # Base and environment-specific JSON configuration
├── extensions/            # Shared Pi extensions
├── skills/                # Shared task-specific instruction packages
├── shared/lib/            # Shared extension code staged as extensions/_lib/
├── build/agent/           # Generated primary-agent output (gitignored)
├── build.ts               # Primary build pipeline
├── package.json           # Build-tool dependencies
├── tsconfig.json          # Build-tool typecheck configuration
└── Justfile               # Build, deploy, comparison, and cleanup commands
```

Edit source files in this repository, not `~/.pi/agent`.

## Primary manifest

`pi.jsonc` declares the sole active agent's deployment destination and its
extension and skill allowlists. Add an extension or skill to the respective
source directory first, then explicitly add its name to the appropriate
allowlist in `pi.jsonc`.

`skills/` holds only Pi-specific skills. Skills for all agents are in
`~/dev/dotfiles/home/.agents/skills/`, and Pi loads them from
`~/.agents/skills`.

ui.sh skills are shared skills. `just update-ui-skills` downloads every skill
available to `UIDOTSH_TOKEN` into `~/dev/dotfiles/home/.agents/skills/`, links
each one from `~/dev/dotfiles/home/.claude/skills/`, and updates the checked-in
`pi.uiShSkills` list in `pi.jsonc`. The Pi build does not copy these skills.
Updating is explicit so normal builds stay offline and do not change reviewed
skill content. Apply dotfiles after an update.

## Herdr extension ownership

Herdr alone manages `~/.pi/agent/extensions/herdr-agent-state.ts`. This
repository does not build or deploy a copy. Deployment and cleanup preserve
that file. Use `herdr integration install pi` to install or update it, and
`herdr integration status` to check its version.

## Zero Tech Debt skill

Use `/skill:zero-tech-debt` to simplify a change around its intended behavior.
The shared skill is in
`~/dev/dotfiles/home/.agents/skills/zero-tech-debt/SKILL.md`. It checks current callers
before removing compatibility code and keeps cleanup within the requested scope.

## Configuration merge order

Generated `settings.json`, `models.json`, and `mcp.json` merge later
layers over earlier ones (`mcp.json` comes from the `mcp.*` config files
and is read by Pi's built-in MCP support):

1. **Base** — `config/<name>.base.json(.c)`
2. **Environment** — `config/<env>/<name>.json(.c)`
3. **Environment local** — `config/<env>/<name>.local.json(.c)` (gitignored)

The build selects `home` on `MacBook-Pro.local` and `agent-mac-mini`. It selects
`work` on other hosts. To select a different profile, set `PI_BUILD_ENV`, for
example `PI_BUILD_ENV=home just build`.

String values using `${VAR_NAME}` are resolved from the build environment.
Missing variables fail the build. Each `modelAliases` entry has a `model`
(`provider/model`) and a `thinking` level. Use `{{model.fast}}` for the model
and `{{model.fast.thinking}}` for its thinking level in settings or agent files.
The `/fast` and `/default` commands set both values.

## Home model routing

The home default, model cycle, subagents, compaction, and session titles use
`https://litellm.inglehart.io` with the `pi-home` virtual key. Start Pi with
the fnox environment so it can read `LITELLM_PI_API_KEY`.

Codex uses the ChatGPT login on LiteLLM. The Fast models request priority;
the installed LiteLLM version does not send the Ultrafast tier. Claude uses
the local Claude Code subscription login and the same gateway key. Gemini
and the configured homelab chat models also use the gateway.

Pi keeps the provider recorded in a saved session. After you resume a
session that used a direct provider, use `/default` or select a gateway
model before you send a new prompt.

## Commands

```bash
# Download all current ui.sh skills through the fnox-managed token
just update-ui-skills

# Typecheck build tooling and extensions
just check

# Check runtime version, Node compatibility, local lock state, and deployment
just doctor

# Build build/agent/
just build

# Build and deploy the primary agent to the destination in pi.jsonc
just apply
# Alias of `just apply`
just deploy

# Compare build/agent/ with the deployed agent (inspection only)
just diff

# Remove primary generated output and managed deployed files
just clean

# Generate honcho/.env for the detected environment
just honcho-env
```

Deployment runs `agent/run_after_install_extension_deps.sh` in the generated
build under this repository. The hook installs only production dependencies
for each staged extension package. Deployment then syncs each complete
`node_modules` tree to the agent directory without running package install
scripts there.

The deploy flow also stages exact `npm:` package pins from generated
`settings.json` under `build/agent/npm/` using pnpm, then syncs that complete
tree to the destination. Pi supplies the host peer dependencies at runtime.
This keeps native dependency install checks under the
repository, where work-machine execution policy permits them, instead of
letting Pi reconcile packages under `~/.pi/agent/npm/` at startup.

## Troubleshooting a broken installation

Run `just doctor` first. It detects the failure modes that can otherwise look
like extension load failures: an incompatible active Node version, an obsolete
or wrong-family `pi` executable earlier on `PATH`, a stale ignored
`extensions/pnpm-lock.yaml`, or deployed managed packages that do not match
the exact pins in `settings.json`.

The normal config repair is `pnpm --dir extensions install`, followed by
`just apply`. If the doctor reports an obsolete or wrong-family runtime,
install a compatible Node and replace it with
`@earendil-works/pi-coding-agent` at the version declared in
`extensions/package.json`. Do not install dependencies directly under
`~/.pi/agent`: native package install checks may be terminated there by
work-machine execution policy, and `just apply` now stages those dependencies
safely under the repository.

## Setup on a new machine

```bash
git clone <repo-url> ~/dev/pi-config
cd ~/dev/pi-config
mise trust
mise install
cp .env.example .env
# Edit .env with required provider credentials and URLs.
just deploy
```

To use the optional Honcho memory service, run `just honcho-env`, then start it
from `honcho/` using its documented compose configuration.
