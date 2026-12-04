# Security Policy

[← Project README](README.md) · [Contributing](https://github.com/simonesiega/codex-limits/blob/main/CONTRIBUTING.md) · [Documentation hub](docs/README.md)

This policy defines supported versions, responsible vulnerability disclosure, and the canonical security boundaries for local data, network access, reset redemption, agent integrations, diagnostics, commands, dependencies, and releases.

## Supported versions

Security fixes are handled for the latest published version of `@simonesiega/codex-limits` and for the current `main` branch.

| Version            | Support                        |
| ------------------ | ------------------------------ |
| Latest npm release | Supported                      |
| `main` branch      | Supported for unreleased fixes |
| Older releases     | Best effort only               |

## Reporting a vulnerability

If you discover a vulnerability, a way to expose private Codex data, or a behavior that could leak sensitive information, **do not open a public issue**.

Report it privately using one of the following methods:

| Contact                             | Value                                                                                          |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| GitHub private vulnerability report | [Submit a private report](https://github.com/simonesiega/codex-limits/security/advisories/new) |
| Email                               | [simonesiega1@gmail.com](mailto:simonesiega1@gmail.com)                                        |

Do not include real access tokens, credentials, or unredacted private Codex files in the report. Use redacted examples whenever possible.

Please include:

| Field                | Why it matters                                                            |
| -------------------- | ------------------------------------------------------------------------- |
| Short description    | Explains what the issue is.                                               |
| Impact               | Explains what data, command, output, or integration is affected.          |
| Reproduction steps   | Makes the issue easier to verify and fix.                                 |
| Environment          | Helps isolate OS, Bun, Node, Codex, terminal, or agent-specific behavior. |
| Suggested mitigation | Optional, but useful if you already found a safe fix.                     |

## What to expect

After receiving a report, the maintainer will:

1. Confirm receipt of the report.
2. Investigate and reproduce the issue.
3. Share relevant progress when possible.
4. Coordinate a fix and disclosure before publishing details.

Please do not publicly disclose the vulnerability until a fix is available or disclosure has been coordinated. No specific response time is promised, but reports will be handled as promptly as reasonably possible.

## Local data and network behavior

This section is the canonical reference for deep data-access, network, redaction, installer, diagnostic, and mutation safety behavior. Other guides summarize these guarantees and link here.

### Local data

`codex-limits` keeps raw local Codex files out of public output and uses discovered credentials only for authenticated requests to the default ChatGPT Codex endpoints or an explicitly configured usage endpoint. It sends a reset credit redemption request only after the user invokes and confirms `codex-limits reset`.

The CLI performs bounded, read-only inspection of recognized Codex home candidates. It reads small non-sensitive JSON state files, bounded `sessions/**/rollout-*.jsonl` logs, and `auth.json` only for credential resolution. Traversal depth, directory entries, file counts, file sizes, JSONL line sizes, response sizes, and rendered coupon counts are limited; nested symbolic links are skipped, and each opened state file must retain an identity that resolves inside the detected Codex home. Filesystem diagnostics are path-free, and fallback reset-duration text is accepted only in a compact normalized form. Raw local files, private paths, and credentials are never returned by the public CLI or JSON contracts.

### Network requests

For live usage and coupon information, the project contacts the default ChatGPT Codex endpoints. The only environment endpoint override is `CODEX_LIMITS_USAGE_ENDPOINT`, mainly for testing or advanced setups. Overrides must use HTTPS, except for loopback HTTP during local testing; embedded credentials and other protocols are rejected. An override receives the same bearer token and account-ID headers as the default usage endpoint, so it must identify a service the user trusts. HTTPS validation does not establish service ownership. Authenticated requests reject redirects, use a 10-second timeout and 1 MB response limit by default, and never include credential headers in diagnostics.

### Reset redemption

The reset command first refreshes the coupon list and matches either the requested display index or the available coupon with the earliest expiration. Coupon timestamps must be bounded RFC 3339 values before they can reach public output or participate in selection. Redemption requires an exact internal service ID and the recognized `codex_rate_limits` reset type; `--soonest` refuses incomplete or inconsistent availability details rather than selecting a different coupon. It requires an interactive terminal, a displayed recap, and an explicit `y` or `yes` answer. The consume request includes the selected coupon's internal service ID and a fresh UUID idempotency key; transport fallback reuses the same request body. Coupon IDs and reset types remain internal and are not added to text or JSON coupon output. Known no-op service outcomes are reported without claiming that a coupon was used, and malformed or ambiguous responses are reported as unconfirmed.

### Agent integrations and installers

Agent integrations follow the same safety model: they should display a read-only summary by reusing the shared core, not send the request or limits data to the LLM, and not expose sensitive values inside the agent UI. Before combined limits data reaches TUI or agent renderers, the core removes usage endpoint metadata, opaque coupon identifiers, and coupon reset types needed only by the confirmed reset flow. The pi extension runs only its local command handler and does not inject a user or custom message into the model context. The GitHub Copilot CLI extension registers only a local session command, writes its safe result to the host timeline, and does not call the SDK's model-message methods.

Agent lifecycle operations use bounded reads, bound serialized replacements to the same size limits, revalidate each mutation target against its bounded source snapshot immediately before changing it, use owner-only atomic replacements for configuration rewrites, refuse symbolic-link or malformed configuration targets, and redact unexpected output paths. Uninstallers fail closed instead of rewriting stale or malformed configuration or deleting changed or unrecognized targets. OpenCode install and uninstall operations limit configurations to 1 MB and change only recognized `@simonesiega/codex-limits` entries in plugin arrays. Pi operations limit settings to 1 MB; installation uses bounded package-filter matching and registers the already installed local package root without downloads or lifecycle scripts, while uninstallation removes only exact recognized local-root or `npm:@simonesiega/codex-limits` package registrations, including registrations added through pi's native package manager. Copilot operations limit extension files to 5 MB; installation copies the bounded bundle already present in the package and refuses unrecognized or competing entry points, while uninstallation refuses competing entry points, removes only an `extension.mjs` carrying the Codex Limits management marker, and preserves other sibling files.

### Diagnostics

The `codex-limits doctor` command exposes only package/runtime labels and bounded availability statuses. Its Codex, OpenCode, pi, and GitHub Copilot CLI checks never return credential values, private paths, endpoint URLs, configuration contents, or raw local files. When complete credentials are available, the live reachability check uses the same authenticated, bounded, redirect-free usage transport as the dashboard; otherwise the endpoint is not checked.

### Command safety boundaries

Every CLI command declares one enforced safety category. Inspection and reporting commands such as the `codex-limits` dashboard, `status`, `coupons`, and `doctor` are read-only and receive no write or account-mutation services. Agent installation and uninstallation are local-write operations scoped to selected, recognized agent configuration. Reset is a `remote-mutation` command with a dedicated consume capability; the router requires an interactive terminal, and the handler requires the recap plus an explicit positive answer before calling that capability.

The legacy `codex-limits init` command remains supported for backward compatibility and shares the same local-write installation implementation as the preferred `codex-limits agents install` command. `codex-limits agents uninstall` provides named, all-agent, and installed-only interactive removal. A selected absent integration is a successful no-op; adapter failures are isolated per agent. None of these agent-management commands modifies Codex data or sends an LLM prompt.

## What to report

Please report any issue that could expose private data, write local Codex data, or redeem a reset credit without the documented confirmation flow.

Relevant examples include:

- access tokens printed in terminal output, JSON output, logs, tests, or screenshots;
- account IDs exposed without redaction;
- auth headers, cookies, or private environment values reaching user-visible output;
- raw local Codex files being printed, logged, snapshotted, or committed;
- agent integrations exposing private Codex data inside the agent UI;
- unexpected writes to local Codex data;
- a reset credit redeemed without a positive interactive answer;
- duplicate reset credit redemption after one confirmed action;
- unexpected network behavior related to usage, coupon discovery, or coupon redemption;
- unsafe handling of `CODEX_LIMITS_HOME`, `CODEX_LIMITS_ACCESS_TOKEN`, `CODEX_LIMITS_ACCOUNT_ID`, `CODEX_LIMITS_USAGE_ENDPOINT`, `PI_CODING_AGENT_DIR`, or `COPILOT_HOME`.

## Safety expectations

`codex-limits` is intended to be safe by default.

The project should:

- remain read-only for local Codex data and read-only remote commands;
- isolate reset redemption behind the explicit remote-mutation confirmation flow;
- keep sensitive values out of CLI output, TUI output, JSON output, tests, logs, and screenshots;
- treat closed output pipes as normal pipeline termination and suppress raw stack traces for other stream failures;
- centralize data discovery, parsing, normalization, warnings, and redaction in the shared core;
- keep agent integrations thin and reuse the shared core instead of reimplementing security-sensitive parsing;
- use placeholders or redacted values in documentation, examples, and test fixtures;
- convert network, payload, authentication, and filesystem failures into deterministic safe warnings rather than raw exception messages.

## Dependency and release security

- Keep `bun.lock` committed and use frozen, script-disabled dependency installation in CI and publishing workflows.
- Keep third-party GitHub Actions pinned to immutable revisions and review automated updates before merging.
- Use CodeQL's default JavaScript and TypeScript security queries for pull requests, main-branch changes, and scheduled source scanning.
- Upload generated LCOV coverage metadata to Codecov with GitHub OIDC instead of storing a long-lived Codecov token. Reports contain source paths and execution counts, not credentials or private runtime data.
- Run `bun run audit` and `bun run check` before publishing. CI and publishing enforce the dependency audit; the project check rebuilds every bundle, validates generated declarations and notices, packs the npm artifact, and smoke-tests supported runtime surfaces.
- Publish only from a release tag whose version matches `package.json` and `src/package/version.ts`, has dated changelog notes, has not already been published on npm, and passes the full tagged-source platform, packed-runtime, and real-agent compatibility matrix.
- Use npm Trusted Publishing with provenance rather than a long-lived npm token.
- Keep agent host SDKs external where the host owns them, and keep bundled third-party license notices synchronized with production artifacts.
- Do not publish from a dirty tree or bypass package validation, release-version checks, lifecycle-script restrictions, or provenance.

## Related documentation

- [Compatibility](docs/guides/compatibility.md) — Supported runtimes, operating systems, Codex data, networks, terminals, and agent hosts.
- [JSON output](docs/guides/json-output.md) — Public machine-readable fields and deliberately omitted sensitive data.
- [Troubleshooting](docs/guides/troubleshooting.md) — Safe diagnosis for data, network, terminal, reset, and integration problems.
- [Agent integrations](docs/guides/agent-integrations.md) — Supported-agent index, shared lifecycle modes, and adapter architecture.
- [Contributing](https://github.com/simonesiega/codex-limits/blob/main/CONTRIBUTING.md) — Development workflow, safety rules, and review expectations.
- [Code of Conduct](https://github.com/simonesiega/codex-limits/blob/main/CODE_OF_CONDUCT.md) — Community standards and private conduct-reporting guidance.
- [Documentation hub](docs/README.md) — Task-oriented index for CLI, automation, agent, development, and security guides.
- [Project README](README.md) — Product overview, installation, commands, and configuration.
