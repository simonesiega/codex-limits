# Compatibility

[← Documentation hub](../README.md) · [Project README](../../README.md)

This page is the canonical compatibility reference for the runtime, operating-system, Codex data, network, terminal, and agent support implemented by the current codebase.

## Runtime and installation

| Environment         | Support                                                 |
| ------------------- | ------------------------------------------------------- |
| Published CLI       | Node.js 20 or newer                                     |
| Package format      | ESM, bundled for Node.js                                |
| Global installation | npm (`npm install -g @simonesiega/codex-limits@latest`) |
| Source development  | Bun 1.3.14, as declared in `package.json`               |
| TypeScript target   | ES2022                                                  |

Bun is used for dependency management, tests, development commands, and production builds. It is not required to run the published CLI. Source checks use Node.js 20 type definitions to match the minimum published CLI runtime. Runtime dependencies are bundled into `dist`, so the published package does not declare separate production dependencies.

### Package interfaces

The package exposes host-specific entry points required by supported agent integrations:

- the root package module resolves to `dist/opencode.js` for OpenCode plugin-loader compatibility;
- `@simonesiega/codex-limits/opencode` and OpenCode's loader-reserved `@simonesiega/codex-limits/tui` subpath resolve to the same module and expose a default plugin plus the named `tui` export;
- `@simonesiega/codex-limits/pi` resolves to the separate `dist/pi.js` extension declared in the package's `pi.extensions` manifest;
- `@simonesiega/codex-limits/copilot` resolves to the executable `dist/copilot.mjs` extension, which the GitHub Copilot CLI installer also copies to its recognized user extension entry point.

These agent-host exports are not a general-purpose JavaScript API and do not install an integration by themselves. The supported general interfaces are the CLI and its documented [JSON output](json-output.md).

There is intentionally no `@simonesiega/codex-limits/core` export. Internal core modules may change without a public API compatibility guarantee.

## Environment overrides

Codex Limits discovers the required local data and credentials automatically for most users. These environment variables provide fallback or advanced configuration:

| Variable                      | Purpose                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `CODEX_LIMITS_HOME`           | Overrides the local Codex data directory before all other candidates.                    |
| `CODEX_HOME`                  | Supplies the next Codex home candidate after `CODEX_LIMITS_HOME`.                        |
| `CODEX_LIMITS_ACCESS_TOKEN`   | Provides an access token for authenticated live usage and reset credit requests.         |
| `CODEX_LIMITS_ACCOUNT_ID`     | Provides the account ID paired with `CODEX_LIMITS_ACCESS_TOKEN`.                         |
| `CODEX_LIMITS_USAGE_ENDPOINT` | Overrides the live usage endpoint with HTTPS or loopback HTTP for advanced setups/tests. |
| `CODEX_LIMITS_SKIP_INIT`      | Suppresses optional global-install setup guidance from the non-interactive postinstall.  |
| `PI_CODING_AGENT_DIR`         | Overrides pi's global agent configuration directory for integration setup and checks.    |
| `COPILOT_HOME`                | Overrides GitHub Copilot CLI's user configuration and extension directory.               |

The credential overrides must be supplied together. Agent-specific directory behavior remains canonical in the [pi](agents/pi.md#configuration) and [GitHub Copilot CLI](agents/copilot.md#extension-file) guides.

## Tested environments

The following environments are covered by the repository's automated checks or latest recorded local validation. Other compatible environments may also work, but they are not tested for every release.

| Area                             | Tested environments                                                                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Source checks and build          | The complete source gate on `ubuntu-latest`, `windows-latest`, and `macos-latest` with Node.js 24                                           |
| Automated packaged CLI           | The same packed-package validation on all three runner operating systems with Node.js 20 and 22                                             |
| npm installation and execution   | Isolated local and global installs, npm-generated binaries, `npm exec`, and local plus ephemeral `npx` on all three operating systems       |
| Filesystem paths                 | Native platform paths plus install, profile, npm cache, and Codex-data paths containing spaces and Unicode                                  |
| Latest recorded local validation | Windows build `10.0.26200` with Node.js 22.20.0 and Bun 1.3.14 (verified 2026-09-23)                                                        |
| Terminal rendering               | Ink rendering and layout tests on all three operating systems plus non-interactive packed-dashboard startup on every runtime matrix entry   |
| Shell completion generation      | All five parsers on Linux, native PowerShell on Windows, and native Bash and Zsh on macOS                                                   |
| OpenCode agent adapter           | Mocked API coverage plus packed install, plugin loading, `/codex-limits` dispatch, and removal in real OpenCode 1.18.14 and latest hosts    |
| pi agent adapter                 | Mocked UI coverage plus packed install, command discovery, dispatch, removal, and post-removal discovery in real pi 0.81.1 and latest hosts |
| Copilot CLI adapter              | Mocked SDK coverage plus packed install, extension loading, `/codex-limits` dispatch, and removal in the latest real Copilot CLI host       |

Linux, Windows, and macOS run the same formatting, documentation, type, coverage, build, and package gate with Node.js 24. Each then receives the same publication-shaped build for packed-runtime checks with Node.js 20 and 22. Package checks exercise ordinary native paths, paths with spaces, Unicode paths, local and isolated global npm installs, `npm exec`, `npx`, CLI commands, and non-interactive dashboard startup.

The supported runtime range is broader than this balanced matrix, so not every future Node.js release is tested. Real-agent compatibility remains on `ubuntu-latest` because the OpenCode and Copilot probes depend on Unix pseudo-terminal tooling; it runs for normal checks and on the weekly schedule so moving `latest` host releases are exercised even when the project has no new commits.

## Operating systems

The CLI supports Windows, macOS, and Linux through Node's cross-platform filesystem and path APIs.

Codex home candidates are checked in this order, skipping missing or unreadable directories and removing duplicates:

1. `CODEX_LIMITS_HOME`
2. `CODEX_HOME`
3. `~/.codex`
4. `~/.config/codex`
5. `~/Library/Application Support/Codex`
6. `~/Library/Application Support/Parall/Codex/.codex`
7. `%APPDATA%/Codex`, when `APPDATA` is available
8. `%LOCALAPPDATA%/Codex`, when `LOCALAPPDATA` is available

`CODEX_LIMITS_HOME` has the highest priority. `CODEX_HOME` is Codex's native override and is used next. Override values must identify readable directories; files and unreadable paths are ignored.

The default home directory is resolved from `HOME`, then `USERPROFILE`, then the operating system's home-directory API.

## Codex data compatibility

For normal use, Codex must have been installed, run, and authenticated at least once. The CLI can use:

- live weekly usage and, when supplied, 5-hour usage from the ChatGPT Codex usage endpoint;
- bounded local `sessions/**/rollout-*.jsonl` data as a usage fallback;
- recognized bounded JSON state files as an additional local fallback;
- `auth.json` in the detected Codex home for live request credentials;
- the paired `CODEX_LIMITS_ACCESS_TOKEN` and `CODEX_LIMITS_ACCOUNT_ID` variables when automatic credential discovery is unavailable.

Both credential environment variables are required together. Supplying only one produces an incomplete-authentication warning and does not initiate an authenticated request.

Local Codex data is inspected read-only. See the [Security policy](../../SECURITY.md#local-data-and-network-behavior) for the canonical traversal, redaction, and file-handling safeguards.

Local state layouts can vary between Codex versions. The parser recognizes common primary/five-hour and secondary/weekly window names and can return partial data when only some fields are understood.

For live responses, declared window durations such as `limit_window_seconds` take precedence over legacy primary/secondary slot names, because the usage service can return weekly usage in `primary_window` without a 5-hour window.

## Network compatibility

Live data uses these defaults:

| Data              | Endpoint                                                                | Offline behavior                    |
| ----------------- | ----------------------------------------------------------------------- | ----------------------------------- |
| Usage windows     | `https://chatgpt.com/backend-api/codex/usage`                           | Falls back to recognized local data |
| Reset credits     | `https://chatgpt.com/backend-api/wham/rate-limit-reset-credits`         | Reported as unavailable             |
| Credit redemption | `https://chatgpt.com/backend-api/wham/rate-limit-reset-credits/consume` | Never attempted automatically       |

These endpoints are implementation details rather than a public API contract and may change when Codex changes its service behavior. A response containing only a recognized weekly window is treated as valid live usage; local discovery is used only when the live response contains no recognized usage window.

Requests require complete Codex credentials and use a 10-second timeout by default. The runtime's `fetch` implementation and native Node HTTP/HTTPS transport are both supported.

See the [Security policy](../../SECURITY.md#local-data-and-network-behavior) for canonical request, response, endpoint, timestamp, and redemption safeguards.

`CODEX_LIMITS_USAGE_ENDPOINT` can override only the live usage endpoint. Supported overrides use HTTPS, with plain HTTP limited to loopback testing on `localhost`, `127.0.0.1`, or `::1`. An explicit override receives the same authentication headers as the default endpoint; configure only a service you trust. See the [network safety policy](../../SECURITY.md#network-requests).

An internet connection is recommended for current live usage and required for coupon data. The CLI remains usable offline when compatible local usage snapshots exist.

## Terminal and automation compatibility

| Surface                     | Requirement                                                |
| --------------------------- | ---------------------------------------------------------- |
| Interactive dashboard       | A terminal capable of running the Ink UI                   |
| `status` and `coupons`      | Any environment that can capture standard output           |
| JSON output                 | Any environment that can capture and parse standard output |
| Generated shell completions | Bash, Zsh, Fish, PowerShell, or Nushell                    |
| Reset coupon redemption     | Both standard input and standard output must be TTYs       |
| Interactive agent lifecycle | Both standard input and standard output must be TTYs       |
| Explicit agent lifecycle    | Install and uninstall work with agent names or `--all`     |

Use [`codex-limits --json`](json-output.md), `codex-limits coupons --json`, or `codex-limits doctor --json` in scripts. Errors use a non-zero exit code and are written to standard error; successful machine-readable output is written to standard output.

Usage thresholds can also return documented non-zero condition codes while preserving complete standard output and leaving standard error empty.

`codex-limits reset` is intentionally interactive and has no JSON or unattended confirmation mode.

`codex-limits completions <shell>` generates a script for Bash, Zsh, Fish, PowerShell, or Nushell from the current command registry. Follow the [shell completion guide](shell-completions.md) for installation and implementation details.

### Tested shell completion generation

The source-check job generates scripts from registry metadata containing quotes, spaces, shell metacharacters, and Unicode, then passes each script to its native parser.

| Shell      | Required CI environments                                                       | Validation                     |
| ---------- | ------------------------------------------------------------------------------ | ------------------------------ |
| Bash       | Runner-provided Bash on `ubuntu-latest` and `macos-latest`                     | `bash --noprofile --norc -n`   |
| Zsh        | Ubuntu package and runner-provided Zsh on `macos-latest`                       | `zsh -f -n`                    |
| Fish       | Ubuntu package on `ubuntu-latest`                                              | `fish --no-execute`            |
| PowerShell | Runner-provided PowerShell on `ubuntu-latest` and native `windows-latest` jobs | PowerShell language parser API |
| Nushell    | Nushell 0.115.1 pinned by release archive digest on `ubuntu-latest`            | `nu -n`                        |

Bash, Zsh, Fish, and PowerShell versions follow their runner or package repositories rather than defining minimum supported versions. Nushell is pinned because it is downloaded separately for syntax validation.

Local tests validate whichever native parsers are installed. CI requires all five on Linux, PowerShell on Windows, and Bash plus Zsh on macOS; this preserves complete renderer coverage while also exercising the shells native to each supported operating system.

## OpenCode compatibility

The integration supports OpenCode hosts that expose either the current keymap layer registration API or the legacy command registration API. Compatibility is detected from the runtime API shape rather than an exact version list.

Automated adapter tests cover both shapes, while the real-host compatibility matrix installs the packed package, dispatches `/codex-limits`, and verifies safe removal in OpenCode 1.18.14 and the latest npm release.

See the [OpenCode integration guide](agents/opencode.md) for canonical installation, configuration, removal, and troubleshooting instructions.

## pi compatibility

The extension is type-checked against `@earendil-works/pi-coding-agent` and `@earendil-works/pi-tui` 1.6.0, which require Node.js 22.19 or newer. The real-host matrix also checks compatibility with pi 0.81.1. Those optional peers are supplied by the pi host and do not change the standalone CLI's Node.js 20 requirement.

Automated real-host checks install the packed package into pi 0.81.1 and the latest npm release, verify that the host discovers `/codex-limits` as an extension command, dispatch it through pi's RPC command path without creating a model-conversation message, uninstall it, and verify that a fresh pi host no longer discovers the command.

Mocked tests continue to cover the interactive overlay with real TUI components; the overlay itself is not terminal-tested against every pi release.

See the [pi integration guide](agents/pi.md) for canonical installation, configuration, removal, and troubleshooting instructions.

## GitHub Copilot CLI compatibility

The integration depends on Copilot CLI's experimental extension mechanism, which may change. npm installations of the current Copilot CLI require Node.js 22 or newer; other official installation methods package the host separately.

The host must provide `@github/copilot-sdk/extension` to the extension process.

The adapter is type-checked against `@github/copilot-sdk` 1.0.34. Automated tests cover registration, timeline output, and safe failures.

The real-host compatibility matrix additionally installs the packed extension into the latest Copilot CLI npm release, dispatches `/codex-limits`, requires its local timeline summary to appear without model authentication, and verifies safe removal through packed diagnostics.

See the [GitHub Copilot CLI integration guide](agents/copilot.md) for canonical installation, configuration, removal, and troubleshooting instructions.

## Support policy

The latest npm release is supported. The current `main` branch is supported for unreleased fixes, while older releases receive best-effort support.

See the [Security policy](../../SECURITY.md#supported-versions) for security support details.

## Related documentation

- [JSON output](json-output.md) — Machine-readable output, fields, warnings, and scripting behavior.
- [Shell completions](shell-completions.md) — Setup and registry-driven generation for every supported shell.
- [Agent integrations](agent-integrations.md) — Supported-agent index, shared lifecycle modes, and adapter architecture.
- [Security policy](../../SECURITY.md) — Data-access safeguards, network behavior, and vulnerability reporting.
- [Troubleshooting](troubleshooting.md) — Diagnosis for Codex data, network, terminal, reset, and agent problems.
- [Documentation hub](../README.md) — Task-oriented index for CLI, automation, agent, development, and security guides.
- [Project README](../../README.md) — Product overview, installation, commands, and configuration.
