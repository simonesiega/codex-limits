# Changelog

All notable changes to codex-limits are documented in this file.

## [Unreleased]

### Breaking Changes

### Added

### Changed

### Fixed

### Removed

### Security

## [1.4.0] - 2026-12-04

### Changed

- Updated Copilot SDK, OpenCode plugin, and Prettier dependencies and the pinned CodeQL scanning action.
- Updated pi host SDKs, React, and Bun type definitions while preserving Node.js 20 CLI compatibility.
- Kept automated Node.js type updates on the supported Node.js 20 major version.
- Updated pi, Copilot, and OpenCode SDKs, Bun type definitions, and Prettier to compatible releases.
- Changed Dependabot version updates for Bun dependencies and GitHub Actions from weekly to monthly.

### Fixed

- Fixed documentation validation accepting heading anchors found only in code examples or HTML comments, including multiline CRLF comments.
- Fixed real-agent compatibility checks stalling during OpenCode dependency setup or Copilot extension approval.
- Fixed anomalous usage reset timestamps producing JSON that does not match the published schema.
- Fixed documentation links in npm packages pointing to excluded repository files and media.
- Fixed pi compatibility checks rejecting the host's expected no-model warning when running without provider credentials.
- Fixed Copilot CLI compatibility checks submitting `/codex-limits` before the host finished registering the extension command.
- Fixed current Copilot CLI compatibility checks aborting on removed remote-session startup flags.
- Fixed intermittent release checks timing out while starting native shell parsers, including PowerShell on Linux.

### Security

- Clarified that explicit usage endpoint overrides receive authentication headers and must identify a trusted service.
- Updated locked `cross-spawn`, `minimatch`, and `ws` dependencies to patched releases.
- Kept oversized streamed responses rejected when body cancellation fails, preventing unintended transport retries.
- Updated the transitive `effect` dependency to fix a cookie attribute injection vulnerability.
- Updated the transitive `shell-quote` dependency to fix a command-injection vulnerability.
- Kept authenticated response parsing bounded by rejecting non-streaming fetch bodies rather than reading them without a size limit.
- Updated locked `brace-expansion`, `fast-uri`, and `undici` dependencies to patched releases.
- Updated vulnerable `minimatch`, `fast-uri`, `toml`, `undici`, and `zod` dependencies to restore the CI security-audit gate.

## [1.3.1] - 2026-09-23

### Added

- Added equal native Linux, Windows, and macOS CI gates, including PowerShell, npm installation and execution, path-with-spaces and Unicode-path coverage, and basic packed CLI and dashboard startup checks.

### Changed

- Reduced the published npm package by excluding GitHub-only promotional media and repository-focused documentation while retaining runtime files and offline reference guides.
- Raised the enforced per-file function coverage floor from 33% to 90%.

### Fixed

- Fixed native completion-parser validation timing out under slower CI load or invoking unusable shell launchers.
- Fixed local session fallback to select the newest timestamped rate-limit event even when records within one session file are out of order.
- Restored Node.js 20 type checks so development validation matches the CLI's minimum supported runtime.

### Security

- Added explicit timeouts and bounded output capture to packed-package command validation so stalled child processes cannot hang release checks indefinitely.
- Replaced personal workstation paths in public documentation media with synthetic examples.
- Prevented OpenCode dialog failures from exposing raw host error details.
- Required release-tagged platform and agent checks before publishing and rejected npm versions that were already published.

## [1.3.0] - 2026-09-07

### Added

- Added repeatable `--threshold` usage checks to `status` and root JSON output, with deterministic exit codes for breached conditions and unavailable usage data.
- Added an automated Codecov badge backed by LCOV reports from the existing coverage-enforced CI run.
- Added built-in Bun coverage reporting with baseline-derived per-file regression floors enforced by local validation and CI.
- Added generated Bash, Zsh, Fish, PowerShell, and Nushell completions through `codex-limits completions <shell>`, with native syntax validation for every supported shell.

### Changed

- Moved published documentation guides and visual assets into the clearer `docs/guides` and `docs/assets` directories.
- Split the real-agent compatibility harness into focused host probes and shared process utilities to keep CI compatibility coverage maintainable.

### Fixed

- Fixed development type checks to use Node.js 20 definitions, matching the published CLI's minimum supported runtime.
- Fixed type checking to cover every TypeScript build, documentation, package-validation, and compatibility script.
- Fixed agent lifecycle writes to keep serialized OpenCode and pi configuration within host file limits and reject changes that cannot fit safely.
- Fixed install restart guidance to appear only when at least one selected agent configuration changed, including partial multi-agent successes.

### Security

- Added CodeQL scanning with GitHub's default JavaScript and TypeScript security queries for pull requests, main-branch changes, and weekly analysis.
- Updated locked `fast-uri` and `toml` development dependencies to patched releases.
- Prevented closed CLI output pipes from exposing Node.js stack traces and private installation paths.
- Bound rendered coupon lists and tied local state reads to opened file identities verified inside the detected Codex home.

## [1.2.0] - 2026-08-09

### Added

- Added a project Code of Conduct with private reporting and enforcement guidance.
- Added JSON Schemas and sanitized example documents for `codex-limits coupons --json` and `codex-limits doctor --json`.
- Added `codex-limits agents uninstall` with interactive, named, multi-agent, and `--all` modes for removing recognized OpenCode, pi, and GitHub Copilot CLI integrations.
- Added automated packed-package compatibility checks that install, load, dispatch, and uninstall `/codex-limits` integrations in real OpenCode, pi, and GitHub Copilot CLI releases.

### Changed

- Changed the npm package description to include cross-platform CLI and agent integration support.

### Fixed

- Fixed OpenCode TUI plugin discovery in current hosts by exposing the loader-reserved `@simonesiega/codex-limits/tui` alias.
- Fixed malformed coupon counters outside JavaScript's safe-integer range to be reported as partial data instead of reaching public output.

### Security

- Kept agent removal scoped to recognized Codex Limits registrations, revalidating bounded mutation targets before changing them and refusing stale, malformed, symbolic-link, or unrecognized targets while preserving unrelated agent configuration.
- Hardened local session discovery against sessions-directory replacement races, pinned affected development dependencies to patched `fast-uri` 3.1.5 and `undici` 8.10.0 releases, and added dependency audits to CI and publishing.

## [1.1.0] - 2026-07-31

### Added

- Added explicit OpenCode, pi, and GitHub Copilot CLI package subpath exports while keeping the package root dedicated to OpenCode loading and the internal core private.

### Changed

- Changed package safety messaging to distinguish read-only inspection commands from the explicitly confirmed `reset` remote mutation.
- Changed packed-runtime checks to validate the packed CLI on macOS with Node.js 22.

### Fixed

- Fixed packed-package validation for canonical temporary-directory paths on macOS.
- Fixed inconsistent reset-coupon counts to be reported as partial data instead of complete availability.
- Fixed agent summaries to label unknown usage percentages as unknown instead of displaying them as 0%.

### Security

- Kept usage endpoint metadata and coupon redemption identifiers outside the combined limits data supplied to read-only TUI and agent renderers, and enforced resolved-path containment for local state reads.
- Bounded pi integration filter matching against adversarial configuration patterns and updated the locked `brace-expansion` dependency to a non-vulnerable release.

## [1.0.0] - 2026-07-23

### Added

- Added `codex-limits reset` for consuming a numbered or soonest-expiring reset coupon after an interactive recap and explicit `y` confirmation.
- Added the GitHub Copilot CLI integration with `codex-limits agents install copilot` and a read-only `/codex-limits` extension command that does not send limit data to the LLM.
- Added a task-oriented documentation hub and included the complete guides, JSON Schema, and sanitized example in published npm packages.
- Added weekly Dependabot updates for the Bun dependency graph.

### Changed

- Changed the packaged OpenCode runtime entry point to the agent-specific `dist/opencode.js` bundle while preserving the package root plugin exports.
- Changed `codex-limits doctor` text output to align every diagnostic value with the longest integration label.

### Fixed

- Fixed local session fallback to select the newest bounded event timestamp when file modification times are misleading.
- Fixed combined dashboard loading to start independent usage and reset-coupon requests concurrently.

### Security

- Hardened bounded session and native HTTP reads against path-replacement races and unbounded error-body draining, and made `reset --soonest` fail closed when coupon expirations cannot be verified.
- Prevented private Codex paths, free-form local reset text, and malformed coupon timestamp content from reaching public output.
- Required manual npm publishing runs to use the version tag matching the package metadata.

## [0.1.6] - 2026-07-22

### Added

- Added `codex-limits doctor` and `codex-limits doctor --json` for safe environment, connectivity, local usage, authentication, OpenCode, and pi integration diagnostics.
- Added the pi agent integration with `codex-limits agents install pi` and a read-only `/codex-limits` overlay that does not send limit data to the LLM.

## [0.1.5] - 2026-07-22

### Added

- Added bundled third-party license notices to published package artifacts.
- Added the `codex-limits agents` command group with named, interactive, and all-agent integration installation while keeping the existing `init` syntax supported.

### Changed

- Changed CI to run source checks once and validate packed artifacts across Node.js 20, 22, and 24 on Linux and Windows.
- Changed CLI parsing and help to use one command definition source, with generated nested help and order-independent supported options.

### Fixed

- Fixed authenticated request cancellation when a caller abort coincided with request startup.
- Fixed CLI help to describe credential overrides for both live usage and reset-credit requests.
- Fixed very small text dashboards to stay within the available terminal rows when coupon entries are truncated.
- Fixed Windows checkouts to preserve LF line endings so local formatting checks remain stable.
- Fixed weekly-only usage data to use declared window durations across live and local sources, avoid stale local fallback for recognized live windows, and omit unavailable 5-hour sections from terminal dashboards and the OpenCode integration.
- Fixed clean production builds and kept terminal rendering compatible with Node.js 20.

### Security

- Refused symbolic-link files and path-replacement races when reading bounded local files, including agent configurations.
- Disabled dependency lifecycle scripts during CI installs, pinned workflow actions to immutable commits, and explicitly requested npm provenance for published packages.
- Shortened agent configuration paths under the user home to `~/...` and redacted paths outside it before printing installation results.
- Sanitized and bounded command and agent errors, and rejected control characters in command metadata before terminal output.

## [0.1.4] - 2026-07-13

### Added

- Added responsive dashboard layouts for wide, compact, short, and very small terminals.
- Added GitHub Actions checks and npm Trusted Publishing workflows.
- Added consistent Prettier formatting and package-artifact smoke validation.

### Changed

- Changed npm artifacts to use self-contained runtime bundles and TypeScript-generated root plugin declarations, reducing installation dependencies while preserving the default and named `tui` exports.
- Changed `bun run check` to verify formatting, types, tests, production builds, package metadata, and isolated packed artifacts.
- Changed malformed, duplicate, conflicting, and extra CLI arguments to fail deterministically on stderr.

### Fixed

- Fixed partial live usage windows being discarded when local usage data was unavailable.
- Fixed malformed, oversized, timed-out, aborted, and non-successful live responses to produce stable warnings and safe local fallback behavior.
- Fixed OpenCode registration and disposal to remain idempotent while supporting both command APIs.

### Security

- Bounded local traversal, file sizes, JSONL line sizes, credential files, and live response bodies while skipping nested symbolic links.
- Prevented authenticated redirects, rejected unsafe endpoint protocols, and removed raw exception details from CLI and OpenCode errors.
- Strengthened warning and JSON redaction so credentials, private paths, authenticated headers, and internal source metadata do not reach public output.

## [0.1.3] - 2026-07-09

### Fixed

- Fixed `codex-limits init --opencode` to install the scoped OpenCode plugin package.
- Fixed OpenCode command registration to keep `/codex-limits` available with both legacy and current TUI plugin APIs.

## [0.1.0] - 2026-07-05

### Added

- Added the shared core API for Codex usage limits and reset-credit coupons.
- Added the read-only Ink terminal dashboard with usage limit cards and reset coupon panels.
- Added non-interactive `status`, `coupons`, and JSON command output.
- Added an opencode plugin that registers `/codex-limits` without sending a prompt to the LLM.
- Added `codex-limits init` and npm postinstall setup for optional agent integrations.
