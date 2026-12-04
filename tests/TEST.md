# Test inventory and review

[← Documentation hub](../docs/README.md) · [Validation workflow](../CONTRIBUTING.md#validation) · [Security policy](../SECURITY.md)

This inventory explains every test under `tests/`. Keep tests that protect correct usage discovery, stable output, privacy, bounded data access, explicit reset confirmation, conservative agent configuration changes, or a supported installation journey. A short test can protect an important boundary; test count and coverage alone do not establish usefulness.

Each table row identifies an exact test title. A table-driven row covers **all** its cases; the explanation describes the varied inputs or failure paths. Helpers, fixtures, and checks outside the Bun test suite are listed separately. Update this inventory when adding, moving, renaming, or changing the purpose of a test.

Before consolidating or removing a test, compare its setup, assertions, implementation, and neighboring coverage. Similar assertions at different boundaries are not necessarily duplicates: core normalization, CLI serialization, terminal rendering, and installed-package behavior can fail independently. Preserve the safety boundaries in the [security policy](../SECURITY.md#local-data-and-network-behavior) and the regression floors in the [contribution guide](../CONTRIBUTING.md#validation).

## Contents

- [Running the checks](#running-the-checks)
- [Core data and safety tests](#core-data-and-safety-tests)
- [CLI command tests](#cli-command-tests)
- [Agent integration tests](#agent-integration-tests)
- [Terminal UI tests](#terminal-ui-tests)
- [Package and tooling tests](#package-and-tooling-tests)
- [Helpers and fixtures](#helpers-and-fixtures)
- [Checks outside the test suite](#checks-outside-the-test-suite)

## Running the checks

Run commands from the repository root:

```bash
bun run audit
bun test
bun run check
bun run build
```

For a focused run:

```bash
bun test tests/package/core/authenticated-json-get.test.ts
bun test tests/package/commands/reset-command.test.ts
bun run test:coverage
```

The [validation guide](../CONTRIBUTING.md#validation) owns the complete gate, coverage policy, and platform requirements. The [compatibility guide](../docs/guides/compatibility.md#tested-environments) owns the tested runtime and host matrix.

Tests use synthetic data, temporary configuration directories, injected external responses, and real loopback HTTP where transport behavior matters. They do not require Codex credentials or contact the live Codex service. Shell parser tests use installed native parsers; required CI parsers must be present. Tests guarded by `process.platform !== "win32"` exercise symbolic links on Linux and macOS and are not registered on Windows; the bounded-file test also has a non-Windows symbolic-link branch. The synthetic interactive-host test runs only on Linux because the production probe requires util-linux `script`, not the BSD implementation on macOS.

## Core data and safety tests

### Authenticated JSON transport

Source: [package/core/authenticated-json-get.test.ts](package/core/authenticated-json-get.test.ts).

| Test                                                                                      | Behavior protected                                                                                                                                        |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `authenticatedJsonGet validates endpoints before sending credentials`                     | Malformed URLs, embedded credentials, non-HTTP protocols, and non-loopback plain HTTP are rejected before the fetch dependency is called.                 |
| `authenticatedJsonGet returns bounded fetch JSON without exposing headers`                | Successful JSON is returned with safe transport metadata, redirects are disabled, and credential headers do not enter the result.                         |
| `authenticatedJsonGet parses bounded streamed fetch JSON`                                 | JSON split across multiple stream chunks is assembled and parsed correctly.                                                                               |
| `authenticatedJsonGet rejects a fetch response without a readable bounded body`           | A response exposing only an unbounded text reader is rejected without calling that reader.                                                                |
| `authenticatedJsonGet cancels a streamed fetch body that exceeds its byte limit`          | Reading stops at the byte ceiling and cancellation is attempted once; a cancellation exception cannot hide the size rejection or cause a transport retry. |
| `authenticatedJsonGet cancels non-successful fetch bodies without reading them`           | An HTTP error returns only its safe status, cancels the body, and never reads error content.                                                              |
| `authenticatedJsonGet classifies HTTP, malformed, oversized, timeout, and abort failures` | HTTP failures, malformed JSON, declared oversize, actual timeout, and an already-aborted caller receive distinct stable failure codes.                    |
| `authenticatedJsonGet propagates an abort during signal setup`                            | Cancellation occurring between the initial caller check and listener setup reaches the request signal instead of being lost.                              |
| `authenticatedJsonGet honors caller aborts while fetch is in flight`                      | Caller cancellation interrupts an active fetch and remains classified as an abort rather than a timeout.                                                  |
| `authenticatedJsonRequest preserves a POST body in the native fallback`                   | A real loopback server receives the original POST method and exact serialized redemption body after fetch fails.                                          |
| `authenticatedJsonGet closes native HTTP error bodies without draining them`              | A streaming error response is disconnected before all chunks are sent; error bodies cannot be drained without a bound.                                    |
| `authenticatedJsonGet bounds streamed native response bodies`                             | A real native HTTP response without a useful declared length is stopped when streamed bytes exceed the limit.                                             |
| `authenticatedJsonGet falls back from fetch to the bounded native transport`              | A fetch exception can recover through native loopback HTTP without returning the raw exception or credentials.                                            |

### Bounded local files

Source: [package/core/bounded-file.test.ts](package/core/bounded-file.test.ts).

| Test                                                               | Behavior protected                                                                                                                                           |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `readBoundedUtf8File enforces byte limits for UTF-8 content`       | Limits count encoded bytes rather than characters, accepting a two-byte character exactly at the bound and rejecting it below that bound.                    |
| `readBoundedUtf8File safely classifies missing and non-file paths` | Missing files and directories produce path-free typed errors instead of raw filesystem exceptions.                                                           |
| `readBoundedUtf8FileWithin binds the opened file to its real root` | In-root files are readable and outside files are rejected; non-Windows cases also allow a linked root while refusing escape through a nested directory link. |

### Credential discovery

Source: [package/core/codex-auth.test.ts](package/core/codex-auth.test.ts).

| Test                                                                         | Behavior protected                                                                                                                                                             |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `credential discovery classifies complete and partial environment overrides` | Complete paired overrides beat a usable auth file; either token-only or account-only overrides fail closed rather than borrowing file credentials, with path-free diagnostics. |
| `credential discovery safely classifies malformed and oversized auth files`  | Invalid JSON and an oversized auth file produce distinct safe classifications without leaking token text or the temporary path.                                                |

### Codex home discovery

Source: [package/core/codex-paths.test.ts](package/core/codex-paths.test.ts).

| Test                                                    | Behavior protected                                                                                                                                                               |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `detectCodexHome respects CODEX_LIMITS_HOME`            | The product override wins over simultaneously usable native and default homes and retains its environment-source classification.                                                 |
| `detectCodexHome respects CODEX_HOME`                   | The native override remains usable when the product override is absent, missing, or a regular file.                                                                              |
| `detectCodexHome ignores files as home directories`     | An existing regular file cannot be mistaken for a readable Codex home.                                                                                                           |
| `getCodexHomeCandidatePaths includes platform defaults` | All eight documented candidates retain their priority and source classifications; equivalent override/default paths are deduplicated without losing the highest-priority source. |

### Coupon reads and payload validation

Source: [package/core/coupons.test.ts](package/core/coupons.test.ts).

| Test                                                                      | Behavior protected                                                                                                                                                               |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getResetCoupons fetches live coupons with explicit env credentials`      | Paired synthetic credentials reach the request, coupons sort by expiration, internal redemption fields are retained for reset selection, and credentials stay out of the result. |
| `getResetCoupons validates untrusted coupon fields before public output`  | Credential-like field content and an identifier with leading whitespace are rejected rather than displayed or silently repaired.                                                 |
| `getResetCoupons rejects malformed timestamps and extra untrusted text`   | Free-form dates containing private text and calendar rollover dates cannot become coupon timestamps.                                                                             |
| `getResetCoupons reports inconsistent coupon availability`                | A summary count that disagrees with the available item list makes the response partial and adds a stable warning.                                                                |
| `getResetCoupons bounds the rendered coupon list`                         | More than 100 sorted coupons are truncated with a warning while the service's full availability count and earliest expiration remain truthful.                                   |
| `getResetCoupons rejects fractional and unsafe coupon counts`             | Fractional and out-of-safe-integer counters become unknown with partial availability, never public numeric totals.                                                               |
| `getResetCoupons reads detected Codex auth file without exposing secrets` | A coupon request sends exactly the credentials read from the isolated auth file once, without returning those values in its result.                                              |
| `getResetCoupons returns unavailable without credentials`                 | A missing isolated home produces unavailable coupon data and setup guidance with zero fetch calls, even when the injected fetch would return valid coupons.                      |

### Dates and durations

Source: [package/core/date-time.test.ts](package/core/date-time.test.ts).

| Test                                                                     | Behavior protected                                                                                                                                                                                         |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `formatDuration returns bounded minute-level output by default`          | Negative and sub-minute durations normalize to `0m`, composite durations omit seconds, and explicitly requested seconds remain supported.                                                                  |
| `parseDateValue accepts supported timestamps and rejects invalid values` | Seconds, milliseconds, numeric strings, ISO dates, and the four-digit UTC year boundaries work; extended years, extreme timestamps, invalid dates, non-finite numbers, and unsupported types are rejected. |
| `date display helpers format local calendar fields consistently`         | Long dates, short date/time, clock labels, and same-local-day comparisons agree without depending on the machine's time zone.                                                                              |

### Combined limits and diagnostics

Source: [package/core/limits-doctor.test.ts](package/core/limits-doctor.test.ts).

| Test                                                                               | Behavior protected                                                                                                                                            |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getCodexDiagnostics reports safe local, authentication, and endpoint checks`      | Real synthetic local state and an injected live response yield only safe availability flags, not paths or credentials.                                        |
| `getCodexDiagnostics skips the endpoint safely when authentication is missing`     | Missing credentials prevent the transport from running and report the endpoint as not checked.                                                                |
| `getCodexDiagnostics distinguishes reachable, unreachable, and cancelled requests` | HTTP denials and invalid or oversized response bodies still prove reachability; endpoint/transport failures are unreachable, and cancellation is not checked. |
| `getCodexLimits starts independent live requests concurrently`                     | Promise gates require both usage and coupon requests to start before either completes; a bounded watchdog catches accidental serialization.                   |
| `getCodexLimits combines local usage and live coupons`                             | Local fallback and live coupon data combine while endpoint provenance, coupon IDs, reset types, and credential values are removed before renderer access.     |

### Live usage and fallback

Source: [package/core/live-usage.test.ts](package/core/live-usage.test.ts).

| Test                                                                              | Behavior protected                                                                                                                              |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `getLiveUsage fetches current usage with Codex credentials`                       | Synthetic authenticated usage responses normalize both windows, percentages, resets, and internal source metadata without credential leakage.   |
| `getLiveUsage retries with native request after a fetch HTTP error`               | Usage's explicitly permitted HTTP-error fallback reaches a real loopback server with the required headers and returns fresh normalized windows. |
| `getUsageLimits accepts the weekly-only live API contract without local fallback` | A weekly-duration window in the legacy primary slot remains authoritative live data even when no five-hour or local window exists.              |
| `getUsageLimits reports unsafe endpoint overrides without crashing`               | A file-protocol override yields a safe unavailable warning without exposing its private path.                                                   |
| `mapLiveUsagePayload recognizes direct named usage windows`                       | A directly named weekly window is accepted without requiring an API wrapper.                                                                    |
| `mapLiveUsagePayload recognizes arrays of duration-labeled windows`               | Array-based five-hour and weekly windows are classified by duration and normalized together.                                                    |
| `mapLiveUsagePayload bounds traversal of unusually wide payloads`                 | Recognized data beyond the traversal budget is not searched indefinitely or mistaken for a successful response.                                 |
| `getUsageLimits falls back to local sessions when live usage is unavailable`      | An unavailable live response falls back to real synthetic session files and preserves their normalized usage percentages.                       |

### Redaction

Source: [package/core/redact.test.ts](package/core/redact.test.ts).

| Test                                                          | Behavior protected                                                                                                                                             |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `redactSensitiveText removes supported credential shapes`     | Header credentials, JSON tokens, query account IDs, hyphenated keys, plain and quoted passwords, UUIDs, and JWT-like text are replaced with redaction markers. |
| `public warning redaction strips controls from every warning` | Every warning has terminal control characters neutralized as well as credentials redacted.                                                                     |

### Reset redemption and selection

Source: [package/core/reset-coupon.test.ts](package/core/reset-coupon.test.ts). Redemption uses injected transport or fetch responses, never a real coupon mutation.

| Test                                                                                | Behavior protected                                                                                                                                            |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `consumeResetCoupon sends an exact coupon ID with one idempotency key`              | Exactly one injected POST carries the exact selected ID, UUID request key, JSON content type, and credential headers; the returned outcome omits credentials. |
| `consumeResetCoupon uses the bounded POST transport and default consume endpoint`   | The real shared fetch transport receives a POST at the recognized consume endpoint with the supplied idempotency key.                                         |
| `consumeResetCoupon normalizes every safe service outcome`                          | Reset, already-redeemed, nothing-to-reset, and no-credit codes map to distinct outcomes; unknown codes remain unconfirmed.                                    |
| `consumeResetCoupon ignores malformed reset-window counters`                        | Negative, fractional, unsafe-integer, and string counters cannot become a trusted windows-reset count.                                                        |
| `consumeResetCoupon rejects unverifiable requests before transport`                 | Invalid coupon IDs, invalid idempotency keys, and missing isolated credentials stop before any injected transport call.                                       |
| `consumeResetCoupon returns unconfirmed when the service result cannot be verified` | Transport failures, transport exceptions, and malformed payloads cannot claim a successful redemption.                                                        |
| `selectResetCoupon selects an available coupon by display index`                    | A one-based displayed index resolves to the corresponding available coupon.                                                                                   |
| `selectResetCoupon classifies unsafe indexed selections`                            | Missing indices, redeemed coupons, missing IDs, and unsupported reset types produce the appropriate refusal rather than a selection.                          |
| `selectResetCoupon chooses the earliest verified expiration`                        | Soonest selection uses expiration time rather than input-array order.                                                                                         |
| `selectResetCoupon fails closed when the soonest coupon cannot be verified`         | Partial responses, count mismatches, missing IDs or expirations, and unsupported reset types prevent soonest selection.                                       |
| `selectResetCoupon distinguishes no coupons from missing coupon details`            | A verified empty list is a harmless no-op, while a positive count without item details is unverifiable.                                                       |

### Local state and sessions

Source: [package/core/state-sessions.test.ts](package/core/state-sessions.test.ts).

| Test                                                                             | Behavior protected                                                                                                                              |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `readCodexState reads safe JSON and skips sensitive files`                       | Recognized state JSON is read while an auth-looking file is omitted without exposing its content.                                               |
| `readCodexState bounds malformed and oversized JSON files`                       | Invalid JSON and over-limit state files produce safe warnings; oversized files are not included as parsed state.                                |
| `readCodexState parses at most 25 discovered files`                              | Sorted selection applies the parse cap deterministically and reports omitted files.                                                             |
| `readCodexState does not inspect JSON below its traversal-depth limit`           | A file at the supported depth is inspected while a deeper file is excluded.                                                                     |
| `local readers support a symbolic-link Codex home without escaping it`           | On non-Windows systems, an explicitly linked home supports in-root state and sessions without treating the whole home as an unsafe nested link. |
| `local readers do not follow nested symbolic links`                              | On non-Windows systems, linked state files, session files, and nested session directories cannot import outside data.                           |
| `local state warnings do not expose relative file paths`                         | Malformed files under confidential-looking directory and file names produce only fixed path-free warnings.                                      |
| `readCodexSessions extracts latest token-count rate-limit snapshot`              | Session metadata, malformed-line recovery, token-count extraction, and shared normalization cooperate on a real JSONL file.                     |
| `readCodexSessions prefers event timestamps over file modification times`        | A recently touched stale log cannot displace an older-mtime file containing a newer event.                                                      |
| `readCodexSessions selects the newest timestamped snapshot within one file`      | Out-of-order older and undated events cannot replace the newest event; later lines win equal timestamps.                                        |
| `readCodexSessions skips an oversized JSONL line without losing later snapshots` | One oversized line is discarded while a later bounded snapshot is retained, with no raw line or filename in warnings.                           |
| `readCodexSessions rejects files above its inspection-size limit`                | An over-limit session file is classified without parsing a snapshot from it.                                                                    |
| `readCodexSessions sorts candidates before applying its 20-file parse limit`     | A newly modified useful session is considered before the parse cap despite many older candidates.                                               |

### Transport diagnostics

Source: [package/core/transport-diagnostics.test.ts](package/core/transport-diagnostics.test.ts).

| Test                                                         | Behavior protected                                                                                                                                        |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `transport failures map to stable endpoint-free diagnostics` | Every transport failure category, including HTTP errors with and without a status, maps to its expected safe diagnostic code, source, severity, and text. |

### Usage normalization

Source: [package/core/usage-normalizer.test.ts](package/core/usage-normalizer.test.ts).

| Test                                                                               | Behavior protected                                                                                                     |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `parseUsageFromState normalizes remaining and used percentages`                    | Numeric and percentage-string fields derive complementary percentages and normalized reset durations.                  |
| `parseUsageWindowsFromRateLimits uses declared durations before legacy slot names` | A declared weekly duration overrides the historical primary-slot meaning.                                              |
| `parseUsageFromState honors declared durations in local data`                      | Both wrapped and direct local weekly-duration records avoid creating a false five-hour window.                         |
| `parseUsageFromState returns partial for incomplete data`                          | A useful percentage without a reset remains partial rather than unavailable or falsely complete.                       |
| `parseUsageFromState only accepts normalized compact reset durations`              | Free-form private text is rejected while supported day/hour/minute/second input becomes canonical minute-level output. |
| `unavailableLocalUsage preserves safe warnings`                                    | The canonical unavailable result keeps safe diagnostic context and empty usage windows.                                |

### Usage thresholds

Source: [package/core/usage-threshold.test.ts](package/core/usage-threshold.test.ts).

| Test                                                               | Behavior protected                                                                                                                                                                        |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `usage thresholds handle boundary, breach, and unavailable values` | No conditions, zero/equal/100% boundaries, decimal breaches, multiple windows, missing windows or percentages, and unavailable-over-breach precedence produce the correct domain outcome. |

## CLI command tests

### Argument parsing

Source: [package/commands/cli-parser.test.ts](package/commands/cli-parser.test.ts).

| Test                                                                        | Behavior protected                                                                                                                                                                                                             |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `parser accepts root, nested, compatibility, and order-independent options` | Supported dashboard, inspection, reset, completions, agent lifecycle, legacy init, help, version, and repeatable-threshold forms resolve to the right command and values.                                                      |
| `parser rejects malformed combinations with structured sanitized errors`    | Duplicate, unknown, conflicting, missing, invalid, and unexpected inputs receive stable error categories and contextual help subjects; credential arguments, paths, UUIDs, controls, and oversized option names are sanitized. |
| `parser resolves command aliases and repeatable value options`              | An alias, a value option before the command, and repeated inline/separate values preserve the intended command and argument order.                                                                                             |
| `parser reports a missing value against the selected command`               | A trailing value option without its argument retains command-specific error context.                                                                                                                                           |
| `parser enforces declared option conflicts`                                 | Registry conflict keys prevent incompatible options from being accepted together.                                                                                                                                              |
| `parser treats values after -- as positionals`                              | An option-looking operand after the terminator is not parsed as a flag.                                                                                                                                                        |
| `parser falls back to positionals declared by the default command`          | A registry-supported default positional can accept an unmatched root operand without inventing an unknown-command error.                                                                                                       |

### Registry, help, and safety categories

Source: [package/commands/command-registry.test.ts](package/commands/command-registry.test.ts).

| Test                                                                               | Behavior protected                                                                                                                                 |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `generated command help includes registered usage, options, and safety notes`      | Every registered command contributes its declared usage, options, and applicable safety notes to help output.                                      |
| `registry formally separates read-only, local-write, and remote-mutation commands` | Current public commands retain their intentional safety classifications, with reset as the sole remote mutation.                                   |
| `registry validation rejects unsafe defaults and duplicate paths`                  | A writing default command and colliding command paths fail registry construction.                                                                  |
| `registry validation requires a boolean confirmation option for remote mutations`  | Option-confirmed mutations must declare an actual boolean confirmation flag, not a missing or value-taking option.                                 |
| `registry validation rejects command shapes that make parsing ambiguous`           | Shared option spellings cannot disagree on token shape, and nested commands require a registered parent group.                                     |
| `registry validation rejects unsafe or drifting contributor metadata`              | Terminal controls, wrong-program usage, nonexclusive actions, global-key redefinitions, and unsafe integration display metadata fail validation.   |
| `remote mutations cannot execute without their declared confirmation`              | The shared safety gate rejects absent explicit option confirmation and noninteractive execution of an interactively confirmed mutation.            |
| `root and nested help are generated from registry metadata`                        | Public command ordering, environment help, lifecycle usage, and inherited global options remain synchronized across root, group, and command help. |
| `README covers every public command path`                                          | Every non-root public command remains discoverable in the product README.                                                                          |

### Shell completions

Source: [package/commands/completions.test.ts](package/commands/completions.test.ts).

| Test                                                                            | Behavior protected                                                                                                                                              |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `completions command generates a native script for every supported shell`       | All five shell names emit native registration, lifecycle candidates, and a final newline without stderr or any usage, coupon, diagnostic, or reset data access. |
| `completions shell names come from positional registry choices`                 | Accepted shell choices and generated shell-name candidates share the same registry-driven list.                                                                 |
| `completion execution uses the registry created for the current invocation`     | A dynamically supplied integration appears in generated completions instead of being lost to a cached default registry.                                         |
| `Nushell output declares nested externs and typed choice completers`            | Nested commands, typed positional completers, short-option syntax, and optional coupon indices use the expected Nushell declarations.                           |
| `completion candidates are derived from awkward but valid registry metadata`    | Additional commands, flags, space-containing choices, Unicode, and hostile-looking descriptions survive every renderer.                                         |
| `generated bash script passes its native shell parser`                          | Installed Bash parses the generated awkward-metadata script; required CI parsers cannot be skipped, and runtime/output remain bounded.                          |
| `generated zsh script passes its native shell parser`                           | Installed Zsh parses the generated awkward-metadata script with its own cold-start deadline.                                                                    |
| `generated fish script passes its native shell parser`                          | Installed Fish parses the generated awkward-metadata script with its own cold-start deadline.                                                                   |
| `generated powershell script passes its native shell parser`                    | Installed PowerShell parses the generated awkward-metadata script with a bounded cold-start allowance and background telemetry/update checks disabled.          |
| `generated nushell script passes its native shell parser`                       | Installed Nushell parses the generated awkward-metadata script with its own cold-start deadline.                                                                |
| `native parser subprocesses tolerate cold startup and preserve syntax failures` | A real subprocess exceeding the former five-second startup deadline succeeds, while a non-zero syntax-error result remains a failure.                           |

### Agent installation orchestration

Source: [package/commands/agent-install.test.ts](package/commands/agent-install.test.ts). Adapter doubles count mutations; real configuration writes are covered in the adapter suites.

| Test                                                                         | Behavior protected                                                                                                         |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `agents install supports named and all selections`                           | Explicit selection and `--all` invoke the chosen adapter once and safely report all returned paths.                        |
| `agent installation prints restart guidance only when a target changed`      | Unchanged installs omit restart advice, while a changed target still receives advice when a sibling fails.                 |
| `agent installation safely shortens configuration paths under the user home` | Home-contained paths display as `~/...` without printing the actual home directory.                                        |
| `agent installation bounds displayed configuration paths`                    | Large path lists show a bounded prefix and omitted-count indicator.                                                        |
| `init remains a backward-compatible installation command`                    | Legacy named flags and `--all` use the same installation lifecycle successfully.                                           |
| `agent installation handles an empty integration registry`                   | An empty registry returns a successful explanatory no-op.                                                                  |
| `agent installation handles non-interactive mode without prompting`          | An unspecified noninteractive selection prints actionable explicit-install guidance instead of starting interactive setup. |
| `shared parsing rejects invalid selections before writing`                   | Invalid init flags, duplicates, conflicting all/named targets, and unknown agents are rejected before adapter mutation.    |
| `interactive installation prompts once per integration`                      | The interactive flow asks once for each registered integration, installs affirmative selections, and closes the prompt.    |
| `interactive setup hides prompt creation and answer failures`                | Prompt initialization and answer exceptions produce only fixed safe errors, with cleanup after an answer failure.          |
| `a prompt close failure does not overwrite successful installation`          | Cleanup failure cannot turn an already successful adapter change into a reported failure.                                  |
| `interactive installation skips integrations declined by the user`           | A negative answer performs no installation and reports that nothing was selected.                                          |
| `agent installation hides raw adapter failures and permits safe errors`      | Raw failures and unsafe marked errors become fixed messages; deliberately safe bounded adapter errors remain actionable.   |
| `output failures are not misreported as adapter installation failures`       | A failure while reporting a completed write belongs to the command router, not the adapter's install-error classification. |

### Agent removal orchestration

Source: [package/commands/agent-uninstall.test.ts](package/commands/agent-uninstall.test.ts).

| Test                                                                          | Behavior protected                                                                                                                    |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `agents uninstall supports named and all selections`                          | Named and all-agent removals route correctly, report absent integrations as no-ops, and give restart guidance after changes.          |
| `interactive uninstall prompts only for integrations known to be installed`   | Only positively recognized installations are offered; absent, unknown, and throwing inspections cannot authorize interactive removal. |
| `interactive uninstall is conservative when nothing is selected or installed` | A blank answer performs no removal, and a wholly absent registry reports no recognized installed integrations.                        |
| `agents uninstall handles an empty integration registry`                      | Empty registry removal succeeds without attempting a mutation.                                                                        |
| `agents uninstall requires explicit targets in non-interactive mode`          | Unspecified noninteractive removal prints explicit-target guidance instead of choosing integrations automatically.                    |
| `interactive uninstall hides prompt creation and answer failures`             | Prompt setup and answer failures yield safe static messages and close a created prompt.                                               |
| `uninstall output failures are reported by the command router`                | Reporting failure after an adapter removal is distinguished from an adapter failure.                                                  |
| `multiple uninstall failures are isolated and safely reported`                | A failed integration does not prevent sibling removal; safe errors survive while raw and unsafe marked messages are hidden.           |

### Reset command

Source: [package/commands/reset-command.test.ts](package/commands/reset-command.test.ts). The consume service records selected IDs rather than performing remote writes.

| Test                                                                             | Behavior protected                                                                                                                                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reset uses the soonest-expiring coupon only after the recap and y confirmation` | Recorded events enforce fresh load → recap → affirmative answer → one consume call, alongside the selected-ID, warning, success-output, and prompt-cleanup contract.                         |
| `reset accepts a displayed coupon index and does not consume it when declined`   | An indexed selection is recapped but a negative answer cancels without consuming it.                                                                                                         |
| `reset accepts only explicit y or yes answers`                                   | `y`, `yes`, and normalized uppercase/whitespace variants redeem the selected index; blank, negative, boolean-like, and extra-word answers do not.                                            |
| `reset requires an interactive terminal`                                         | The router blocks noninteractive reset before even loading coupon data.                                                                                                                      |
| `reset rejects unavailable or unverifiable selections without prompting`         | Unavailable data, verified empty availability, missing indices, redeemed items, partial soonest details, and missing IDs produce the proper no-op or refusal with no prompt or consume call. |
| `reset never consumes a coupon when interactive confirmation fails`              | Prompt creation and answer failures cannot redeem a coupon or leak their exception text.                                                                                                     |
| `reset keeps a confirmed redemption when prompt cleanup fails`                   | Closing the prompt cannot undo or misreport an explicitly confirmed redemption.                                                                                                              |
| `reset reports non-consuming service outcomes and ambiguous results honestly`    | No-credit is a truthful no-op, while an unconfirmed outcome returns failure with guidance rather than claiming success.                                                                      |

### Reset formatting

Source: [package/commands/reset-format.test.ts](package/commands/reset-format.test.ts).

| Test                                                            | Behavior protected                                                                                                        |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `formatResetOutcome describes every normalized service outcome` | Every reset/no-op/unconfirmed outcome has truthful stable wording, including singular, plural, and unknown window counts. |
| `formatResetRecap safely formats available expiration details`  | Date-plus-duration, duration-only, date-only, and unknown expiration recaps remain useful without exposing the coupon ID. |

### CLI routing and JSON contracts

Source: [package/commands/run-cli.test.ts](package/commands/run-cli.test.ts).

| Test                                                                               | Behavior protected                                                                                                                                                                     |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `runCli passes loaded limits to the default TUI command`                           | The default command loads limits and passes the result to the dashboard renderer.                                                                                                      |
| `runCli preserves the complete limits JSON contract`                               | Complete JSON has exactly the public windows, coupon summary, and warning fields in stable order, without internal coupon redemption metadata.                                         |
| `limits JSON stays schema-valid when local reset timestamps have extended years`   | Real synthetic local state flows through core and CLI serialization into schema-valid JSON; extreme and negative extended-year resets become unknown without losing usage percentages. |
| `runCli returns deterministic usage-threshold exit codes at boundaries`            | Equal and breached remaining-usage thresholds return the documented status codes while retaining the text summary and empty stderr.                                                    |
| `runCli preserves JSON when a configured usage threshold is unavailable`           | Missing requested usage returns the unavailable-condition exit code without corrupting or withholding JSON.                                                                            |
| `runCli keeps threshold JSON machine-readable when the condition is breached`      | Multiple threshold checks can return a breach while stdout remains the complete ordinary JSON document.                                                                                |
| `runCli rejects invalid thresholds before loading usage data`                      | Out-of-range, unknown-window, and repeated-window conditions fail before data loading and omit sensitive input values.                                                                 |
| `runCli preserves the complete coupon JSON contract`                               | Coupon-only JSON preserves its complete public shape and omits internal identifiers and reset types.                                                                                   |
| `runCli prints safe doctor text and JSON diagnostics`                              | Doctor routes the same safe diagnostic data to exactly aligned text and predictable JSON with all configured integrations.                                                             |
| `runCli writes no partial doctor JSON or sensitive errors when a core check fails` | A failing diagnostic loader writes no partial stdout and replaces private exception content with the fixed command error.                                                              |
| `runCli isolates unsafe agent inspection failures as unknown diagnostics`          | One throwing agent inspection becomes unknown without failing the whole doctor result or leaking details.                                                                              |
| `runCli writes no partial JSON when a loader fails`                                | Limits-loader failure produces no half-written JSON and no raw credential or path content.                                                                                             |
| `runCli routes plain-text usage commands`                                          | Status and coupon commands invoke their respective loaders and plain-text formatters.                                                                                                  |
| `runCli prints generated root help`                                                | The root help action exits successfully and exposes public usage and integration commands.                                                                                             |
| `runCli prints the configured package version`                                     | Version output uses runtime package metadata rather than a hard-coded release string.                                                                                                  |
| `runCli generates nested and compatibility command help`                           | Group, lifecycle, and legacy init help remain reachable through the router with their intended command choices.                                                                        |
| `runCli returns non-zero with relevant help for invalid input`                     | An unknown nested agent command fails with a contextual explanation and usage.                                                                                                         |
| `coupon JSON omits source metadata and redacts warning credentials`                | Coupon output explicitly excludes endpoint/provenance fields and redacts credentials inside warnings.                                                                                  |

### Plain-text formatting

Source: [package/commands/plain-text-format.test.ts](package/commands/plain-text-format.test.ts).

| Test                                                             | Behavior protected                                                                |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `formatStatus omits usage windows that were not provided`        | Weekly-only data does not produce a misleading five-hour or generic unknown card. |
| `formatStatus appends normalized warnings`                       | Safe usage warnings remain visible in the ordinary text summary.                  |
| `formatCoupons appends normalized warnings for unavailable data` | Unavailable coupon data preserves unknown counters and diagnostic context.        |
| `formatCoupons labels incomplete coupon fields as unknown`       | Missing status and expiration duration are labeled unknown rather than invented.  |
| `formatCoupons omits private coupon redemption metadata`         | Text coupon output never includes internal coupon IDs or reset types.             |

### Doctor formatting

Source: [package/commands/doctor-format.test.ts](package/commands/doctor-format.test.ts).

| Test                                                            | Behavior protected                                                                                                                         |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `formatDoctor labels unavailable and unknown diagnostic states` | False checks, unreachable endpoints, absent/unknown integrations, and an integration missing from the result use aligned, explicit labels. |
| `formatDoctor labels an endpoint that was not checked`          | Not-checked is distinguished from unreachable even with no integration rows.                                                               |

### Runtime resources

Source: [package/commands/runtime.test.ts](package/commands/runtime.test.ts).

| Test                                                                                      | Behavior protected                                                                                             |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `createCliRuntime writes output through the production stdout stream`                     | The default output service is wired to the real process stream; its temporary spy is always restored.          |
| `createCliRuntime loads and delegates to the dashboard only when requested`               | Constructing a runtime does not eagerly load Ink; explicit dashboard rendering loads and delegates once.       |
| `createCliRuntime creates a terminal prompt that can be closed without asking a question` | The production readline prompt exposes usable cleanup and can be created and closed without interactive input. |

### Safe public errors

Source: [package/commands/safe-error.test.ts](package/commands/safe-error.test.ts).

| Test                                                      | Behavior protected                                                                                                                              |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `sanitizePublicErrorMessage rejects unsafe public errors` | Credential-bearing, embedded-path, and oversized messages fall back to fixed wording; terminal controls are neutralized in otherwise safe text. |

### Postinstall notice

Source: [package/commands/postinstall.test.ts](package/commands/postinstall.test.ts). Each subprocess runs in a temporary install-shaped directory with relevant ambient npm/CI settings controlled and bounded runtime/output.

| Test                                                                                 | Behavior protected                                                                                                                |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `postinstall only prints explicit agent setup guidance for global installs`          | A normal global install emits exactly the optional explicit-setup notice and no stderr.                                           |
| `postinstall stays silent in non-global, CI, source, skipped, and OpenCode installs` | All suppressed installation contexts remain silent and successful instead of prompting or automatically configuring integrations. |

## Agent integration tests

### Shared atomic configuration writes

Source: [agents/shared/atomic-file.test.ts](agents/shared/atomic-file.test.ts).

| Test                                                                     | Behavior protected                                                                                                                           |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `agent file replacement requires the bounded read snapshot`              | Existing or stale targets cannot be overwritten without the matching snapshot; a valid replacement succeeds without leaving temporary files. |
| `agent file batches validate every snapshot before replacing any target` | A stale sibling prevents the entire prepared batch from starting replacements and leaves original bytes and directory contents intact.       |
| `agent file batches reject duplicate targets before writing`             | Repeated targets are rejected before creating a configuration file.                                                                          |
| `agent file removal refuses content changed after inspection`            | A stale removal snapshot cannot delete changed content, while a current exact snapshot permits removal.                                      |

### Shared agent presentation

Source: [agents/shared/format.test.ts](agents/shared/format.test.ts).

| Test                                                           | Behavior protected                                                                                                                    |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `formatAgentLimits renders the complete compact agent view`    | Exact shared text protects window health, remaining capacity, ASCII bars, resets, and coupon-summary formatting across host adapters. |
| `formatAgentLimits preserves unknown usage percentages`        | Unknown usage stays explicitly unknown instead of being rendered as zero.                                                             |
| `formatAgentLimits omits usage windows that were not provided` | Weekly-only results produce only a weekly section while preserving reset credits.                                                     |
| `formatAgentLimits renders safe unavailable data and warnings` | Empty usage/coupon data has explicit placeholders and retains safe warnings in the shared summary.                                    |

### OpenCode installation and removal

Source: [agents/opencode/install.test.ts](agents/opencode/install.test.ts). All configurations are real temporary files.

| Test                                                                                    | Behavior protected                                                                                                                                              |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `inspectOpencodePlugin reports installed, absent, and unknown configurations safely`    | Inspection distinguishes empty configuration, a recognized pinned registration, and malformed sibling configuration without requiring both files to be healthy. |
| `installOpencodePlugin creates global plugin config`                                    | Fresh installation creates both supported global configuration files with their schemas and package registration.                                               |
| `uninstallOpencodePlugin does not create missing configurations`                        | Removing an absent integration is a no-op and does not create either configuration file.                                                                        |
| `uninstallOpencodePlugin removes only recognized entries from both configurations`      | Exact and pinned tuple registrations are removed, while unrelated settings and near-match package names survive; repeated removal is idempotent.                |
| `uninstallOpencodePlugin fails before rewriting when either configuration is malformed` | A malformed sibling blocks rewriting the otherwise valid configuration and preserves its original bytes.                                                        |
| `installOpencodePlugin rejects invalid plugin config`                                   | A non-array plugin field is rejected instead of overwritten.                                                                                                    |
| `installOpencodePlugin reports safe malformed and oversized config errors`              | Invalid JSON, oversized files, non-object JSON, and directory targets fail with deliberate safe messages.                                                       |
| `installOpencodePlugin refuses to replace a symbolic-link config`                       | On non-Windows systems, install and uninstall refuse a linked configuration without changing its target or replacing the link.                                  |
| `installOpencodePlugin keeps serialized rewrites within the config limit`               | Large valid input may use compact output to stay within 1 MB; a change that cannot fit fails without changing source bytes.                                     |
| `installOpencodePlugin preserves a version-pinned tuple plugin`                         | An existing pinned tuple with options is recognized and left unchanged in both files.                                                                           |
| `installOpencodePlugin changes when one config is missing`                              | A registration in one file does not prevent creation of the missing compatibility configuration.                                                                |
| `installOpencodePlugin preserves existing config while adding the plugin`               | Adding a missing registration preserves existing models, themes, and unrelated plugins.                                                                         |
| `installOpencodePlugin preserves existing config and avoids duplicates`                 | Already configured string registrations remain unchanged and do not accumulate duplicates.                                                                      |

### OpenCode host command

Source: [agents/opencode/plugin.test.ts](agents/opencode/plugin.test.ts). Host API doubles expose the exercised registration, lifecycle, and dialog boundaries; data loading is injected for command dispatch.

| Test                                                                      | Behavior protected                                                                                                         |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `opencode plugin registers the slash command through legacy command api`  | The legacy API receives one correctly named slash command and its disposer is called.                                      |
| `opencode plugin prefers the current keymap command api`                  | A current keymap-capable host gets one palette command, no duplicate legacy registration, and one disposal.                |
| `opencode plugin reports a safe registration failure`                     | A raw host registration exception is replaced by the fixed registration error.                                             |
| `opencode plugin cleans up when lifecycle registration fails`             | A successfully registered command is disposed if attaching host lifecycle cleanup fails.                                   |
| `opencode registration and disposal are idempotent for the same API`      | Reinitialization cannot duplicate a command, and repeated disposal cannot unregister twice.                                |
| `/codex-limits loads shared core data directly without an LLM prompt`     | Local dispatch clears the dialog, shows loading, and presents the shared summary using only the supplied UI/data surfaces. |
| `/codex-limits keeps the newest result when requests finish out of order` | Explicit promise handshakes complete a later invocation first and prevent an older result from replacing it.               |
| `/codex-limits hides host display failures`                               | Dialog exceptions become a fixed safe display error rather than leaking host paths or credentials.                         |
| `/codex-limits presents a safe static error`                              | Data-loader failure renders and toasts only the safe load-error message.                                                   |

### Pi installation and removal

Source: [agents/pi/install.test.ts](agents/pi/install.test.ts). Tests use temporary manifests, bundles, and global-settings-shaped files; they do not download packages.

| Test                                                                                | Behavior protected                                                                                                                          |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `installPiPlugin registers the package while preserving pi settings`                | A local package root is added without disturbing other packages or settings; repeat installation is unchanged and inspection recognizes it. |
| `uninstallPiPlugin removes recognized local and npm registrations only`             | Exact local and pinned npm registrations are removed while unrelated package objects and settings remain; repeat removal is a no-op.        |
| `uninstallPiPlugin does not create missing settings and rejects malformed settings` | Missing settings permit harmless removal, while malformed JSON fails closed.                                                                |
| `installPiPlugin creates missing global settings from PI_CODING_AGENT_DIR`          | The environment directory override and blank-override default both resolve to the intended global settings path.                            |
| `installPiPlugin recognizes pinned npm registration and enables its extension`      | An existing pinned npm package with disabled extension resources is enabled without changing its version or unrelated resource filters.     |
| `installPiPlugin enables an autoload delta without changing unrelated filters`      | Ordered delta mode moves the exact enabling filter after a disabling filter while preserving autoload policy and themes.                    |
| `installPiPlugin enables an autoload delta with no resource list`                   | Delta mode without an extension list gains only the explicit bundle include and preserves unrelated skills.                                 |
| `installPiPlugin preserves package filters that already enable its bundle`          | Exact paths, basenames, and supported wildcard forms that already enable the extension remain byte-meaningfully unchanged.                  |
| `installPiPlugin handles bounded adversarial glob filters`                          | A long adversarial wildcard pattern is handled conservatively and the explicit bundle include is added without discarding the pattern.      |
| `installPiPlugin force-enables only its extension when filters exclude it`          | Conflicting exclusion filters are adjusted only for the managed bundle; unrelated filters and themes are preserved.                         |
| `installPiPlugin recognizes bare relative local package paths`                      | Settings-relative local registration is recognized without adding a duplicate absolute source.                                              |
| `installPiPlugin accepts an existing npm registration without a local bundle`       | A host-managed npm registration does not require the current CLI's local bundle to be present.                                              |
| `inspectPiPlugin reports absent and unsafe settings without exposing paths`         | Missing settings report not installed; malformed settings report unknown rather than disclosing their path.                                 |
| `installPiPlugin safely rejects malformed and oversized settings`                   | Invalid JSON, non-object roots, malformed package lists, and oversized settings fail with fixed adapter errors.                             |
| `installPiPlugin keeps serialized rewrites within the settings limit`               | Large rewrites compact when possible; changes that cannot stay within 1 MB fail while preserving source bytes.                              |
| `installPiPlugin refuses an unavailable integration package`                        | Missing package roots and manifests without the extension declaration cannot be registered as a working local bundle.                       |
| `installPiPlugin refuses to replace symbolic-link settings`                         | On non-Windows systems, install and uninstall refuse a settings symlink without changing its target or replacing the link.                  |

### Pi host command

Source: [agents/pi/plugin.test.ts](agents/pi/plugin.test.ts). The host API is a double, but overlay content uses real pi TUI components.

| Test                                                                                | Behavior protected                                                                                                                                             |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pi plugin registers /codex-limits and loads the shared core without an LLM prompt` | Local registration displays loading status, renders a width-bounded overlay, closes on Enter, clears status, and never calls the supplied user-message method. |
| `pi plugin presents a safe static loading error`                                    | A loader exception produces only a fixed notification and overlay message without private detail.                                                              |
| `pi plugin hides custom UI failures`                                                | A failing custom overlay produces only the safe display-error notification.                                                                                    |
| `pi plugin skips data loading outside the interactive TUI`                          | Print, JSON, and RPC contexts return before loading data or attempting terminal UI.                                                                            |

### Copilot installation and removal

Source: [agents/copilot/install.test.ts](agents/copilot/install.test.ts).

| Test                                                                              | Behavior protected                                                                                                                        |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `installCopilotIntegration installs the bundled user extension idempotently`      | A fresh install copies exactly the local marked bundle, inspection recognizes it, and a repeated identical install changes nothing.       |
| `uninstallCopilotIntegration removes only a recognized managed entry`             | Managed removal deletes the entry and empty dedicated directory; inspection and repeated removal report absence.                          |
| `uninstallCopilotIntegration preserves sibling files and refuses unknown entries` | Removal preserves unrelated sibling files and refuses an unrecognized replacement entry without changing its bytes.                       |
| `installCopilotIntegration uses the default home and honors COPILOT_HOME`         | Default, explicit environment, and blank-override home resolution install into the correct managed extension location.                    |
| `installCopilotIntegration upgrades only a managed extension file`                | An older marked entry is replaced by the current bundle without touching sibling files.                                                   |
| `installCopilotIntegration refuses to overwrite another extension`                | An unmarked existing extension is preserved and cannot be claimed by the installer.                                                       |
| `installCopilotIntegration refuses a competing extension entry point`             | A competing CJS entry prevents both install and removal from acting on an ambiguous host directory.                                       |
| `installCopilotIntegration rejects unavailable bundles and oversized targets`     | An unmarked bundle is unavailable; an over-limit target cannot be installed over or removed and inspection reports unknown.               |
| `Copilot lifecycle operations refuse a symbolic-link extension directory`         | On non-Windows systems, a linked dedicated directory blocks install, removal, and positive inspection while leaving the target untouched. |
| `installCopilotIntegration refuses to replace a symbolic-link entry`              | On non-Windows systems, a linked extension file cannot be installed over or removed; the link and target content survive.                 |

### Copilot host command

Source: [agents/copilot/plugin.test.ts](agents/copilot/plugin.test.ts).

| Test                                                                                     | Behavior protected                                                                                                                                   |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Copilot extension registers /codex-limits and logs shared limits without an LLM prompt` | The extension registers its local session command, writes the shared summary once to the timeline, and does not call the supplied model-send method. |
| `Copilot extension presents a safe static loading error`                                 | A data-loader exception yields one fixed error-level timeline message without raw details or model traffic.                                          |
| `Copilot extension hides timeline failures`                                              | Host logging exceptions are replaced by the safe display-error message.                                                                              |

## Terminal UI tests

Source: [package/tui/app.test.tsx](package/tui/app.test.tsx). Rendering uses Ink's testing library and normalized synthetic results; frames are unmounted after inspection.

| Test                                                                       | Behavior protected                                                                                                                                   |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `renderApp renders once and waits for the terminal view to exit`           | The production render wrapper delegates once and remains pending until Ink's exit promise resolves.                                                  |
| `App renders available data without footer actions`                        | A wide dashboard shows both usage windows and coupon summary/list, omits private-source/debug/footer labels, and avoids second-level duration noise. |
| `App renders one merged weekly card when the API omits the 5-hour window`  | Both boxed and text-summary layouts omit a missing five-hour window rather than fabricating it.                                                      |
| `App renders missing data fallbacks without secrets`                       | Missing usage and coupons produce explicit empty states, while credential-like warning input is not displayed by the dashboard.                      |
| `Reset Coupons panel strips seconds from TUI durations`                    | Summary and row durations containing seconds are displayed at minute granularity.                                                                    |
| `App uses a compact stacked layout for narrow terminals`                   | A narrow terminal retains readable stacked usage cards, compact branding, and coupon rows.                                                           |
| `App uses a text summary when the terminal is too short for boxes`         | A short terminal gets a box-free summary with the essential usage and coupon information.                                                            |
| `App keeps boxed panels at the short-height cutoff`                        | A sufficiently tall narrow terminal keeps full panels instead of unnecessarily switching to summary text.                                            |
| `App remains readable in very small terminals and truncates extra coupons` | Tiny layouts respect row and line-width budgets, reserve an overflow indicator, and remain bounded even at four rows.                                |
| `createTuiViewModel maps usage tone thresholds and unknown percentages`    | Unknown, critical, warning-boundary, and healthy-boundary percentages map to the right tone, label, and relative reset text.                         |
| `createTuiViewModel safely formats incomplete coupon rows`                 | Missing status and expiration data produce explicit unknown fields, not fabricated availability or dates.                                            |
| `layout boundaries are deterministic from startup dimensions`              | Representative wide, standard, compact, short, and ultra-small dimensions select the intended layout and summary mode.                               |
| `buildProgressBar clamps percentages and invalid widths`                   | Normal, unknown, below-zero, above-100, negative-width, and non-finite-width inputs cannot create invalid progress bars.                             |

## Package and tooling tests

### Package metadata and release gates

Source: [package/package-metadata.test.ts](package/package-metadata.test.ts). These tests inspect repository contracts; packed execution is checked separately below.

| Test                                                                              | Behavior protected                                                                                                                                                           |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package metadata preserves the CLI and agent-host module contracts`              | Package identity/version, executable target, explicit host exports, private-core boundary, minimum Node version, Node 20 types, and pi discovery metadata stay synchronized. |
| `doctor documentation example uses the current package version`                   | The sanitized doctor example cannot silently drift behind the package release version.                                                                                       |
| `generated declarations expose only the agent-host contracts`                     | Checked-in declarations expose the intended OpenCode/pi/Copilot contracts without private source paths or host SDK type imports.                                             |
| `package metadata includes runtime and offline reference files only`              | The publication allowlist excludes repository-only content, runtime dependencies remain bundled, reviewed dependency overrides persist, and pi host peers remain optional.   |
| `publishing requires a new tagged version and the complete release matrix`        | Workflow dependencies, restricted publication permissions, tag/version agreement, registry version-history checks, and dated release notes remain enforced.                  |
| `CI and publishing audit the locked dependency graph`                             | Both source CI and publication retain the shared dependency-audit step.                                                                                                      |
| `CI gives Linux, Windows, and macOS equal source and packed-package coverage`     | The source and packed-runtime matrices preserve native shells and balanced supported-platform/runtime coverage.                                                              |
| `source coverage is reported, enforced, and published by the validation workflow` | Coverage stays in the check gate with the configured per-file floors, test exclusions, LCOV output, OIDC Codecov upload, and nonfabricated README badge.                     |
| `validation and prepack scripts do not recurse`                                   | Documentation and compatibility scripts stay correctly wired, the full gate includes package validation, and prepack only builds rather than recursively invoking the gate.  |

### Documentation heading normalization

Source: [scripts/documentation-heading.test.ts](scripts/documentation-heading.test.ts).

| Test                                                         | Behavior protected                                                                                                                                |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HTML tag stripping cannot expose an HTML opening delimiter` | Ordinary tags, nested opening delimiters, incomplete tags, and stray closing delimiters normalize without leaving angle brackets in heading text. |

### Documentation link validation

Source: [scripts/check-doc-links.test.ts](scripts/check-doc-links.test.ts).

| Test                                                                                 | Behavior protected                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `documentation links validate rendered anchors while ignoring comments and examples` | Real checker subprocesses exclude LF, CRLF, adjacent, and unterminated comments plus fenced examples, reject hidden heading and HTML anchors, preserve inline-code delimiters, and retain diagnostic line numbers. |

### Interactive-host startup and dispatch

Source: [scripts/interactive-host.test.ts](scripts/interactive-host.test.ts). Linux cases run a synthetic host through a real util-linux pseudo-terminal, without provider credentials or external downloads.

| Test                                                                                      | Behavior protected                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `interactive hosts confirm every startup prompt before dispatch and require fresh output` | Zero, one, and two startup confirmations precede command input despite prompt redraws and premature readiness wording; command completion precedes submission, old output cannot prove dispatch, and paths with quotes and Unicode survive shell quoting. |

### Package-validation subprocesses

Source: [scripts/package-validation-command.test.ts](scripts/package-validation-command.test.ts).

| Test                                                            | Behavior protected                                                                                                                                                                                         |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package-validation commands bound runtime and captured output` | Real subprocesses verify successful and non-zero exits, caller-closed stdout, exact UTF-8 byte boundaries, combined stdout/stderr limits, stalled-command termination, and unavailable-executable failure. |

## Helpers and fixtures

These files support tests; they are not independent test suites and are excluded from source coverage.

| File                                                                       | Role                                                                                                                                                                            |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [helpers/temp-directory.ts](helpers/temp-directory.ts)                     | Creates a unique temporary directory for each callback and removes it in `finally`, isolating filesystem tests from personal configuration and other tests.                     |
| [helpers/interactive-host-fixture.ts](helpers/interactive-host-fixture.ts) | Simulates terminal startup prompts, redraws, command completion, and fresh or missing summaries; rejects command input before all prompts are confirmed.                        |
| [helpers/http-server.ts](helpers/http-server.ts)                           | Starts an ephemeral `127.0.0.1` server for actual native HTTP behavior and closes it after the callback.                                                                        |
| [helpers/fetch-response.ts](helpers/fetch-response.ts)                     | Supplies the minimal streamed response contract consumed by the bounded fetch transport, using encoded bytes rather than an unbounded JSON/text shortcut.                       |
| [package/fixtures/fake-results.ts](package/fixtures/fake-results.ts)       | Returns fresh synthetic limits and coupon objects so tests can mutate their own data without cross-test contamination; display summaries deliberately omit redemption metadata. |

Local helpers inside suites build synthetic registries, adapter doubles, prompts, host API surfaces, or state documents. They are setup utilities, not separately counted tests. Async ordering tests use explicit promise gates; timers are used for actual timeout behavior or bounded failure watchdogs, not arbitrary success delays.

## Checks outside the test suite

`bun test` does not replace the build, documentation, installed-artifact, or real-host gates.

| Check                                                                                                 | Behavior protected                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`scripts/check-doc-links.ts`](../scripts/check-doc-links.ts)                                         | Validates repository documentation, including this inventory, for existing exact-case local targets, heading anchors, reference definitions, and safe URL syntax; package-root mode checks only files available in the extracted artifact. It does not request external URLs.                                                                                                                  |
| [`scripts/check-doc-schema.ts`](../scripts/check-doc-schema.ts)                                       | Validates the complete-limits, coupons, and doctor examples against their JSON Schemas and requires inline documentation examples to match their external JSON files.                                                                                                                                                                                                                          |
| [`scripts/build.ts`](../scripts/build.ts)                                                             | Builds Node-targeted CLI and host bundles, keeps host-owned imports external, generates source-independent declarations, and collects reviewed third-party license notices.                                                                                                                                                                                                                    |
| [`scripts/validate-package.ts`](../scripts/validate-package.ts)                                       | Checks bundle imports, executable metadata, notices, public exports, package contents and size, extracted documentation links, safe CLI/JSON/dashboard startup, closed output pipes, and packed pi/Copilot lifecycle behavior.                                                                                                                                                                 |
| [`scripts/package-validation/npm-installation.ts`](../scripts/package-validation/npm-installation.ts) | Exercises isolated local/global npm installs, npm binaries, `npm exec`, local and ephemeral `npx`, diagnostics, dashboard startup, and native PowerShell from normal, space-containing, and Unicode paths.                                                                                                                                                                                     |
| [`scripts/check-agent-compatibility.ts`](../scripts/check-agent-compatibility.ts)                     | Installs a packed artifact into isolated real host configurations, requires host discovery and local slash-command dispatch, removes the integration, and verifies diagnostic absence; pi also checks command absence in a fresh host.                                                                                                                                                         |
| [`scripts/agent-compatibility`](../scripts/agent-compatibility)                                       | Host probes verify OpenCode loads the actual packed tarball through a loopback registry, pi dispatch leaves model history empty, and Copilot produces its local timeline summary; OpenCode prepares its matching host SDK before interactive startup, Copilot confirms the isolated workspace and managed extension in order, and shared helpers bound subprocess output, waits, and shutdown. |
| [`bun run audit`](../package.json)                                                                    | Checks the locked dependency graph against published vulnerability advisories; a green test suite cannot substitute for this check.                                                                                                                                                                                                                                                            |
| [CI and release workflows](../.github/workflows)                                                      | Run the documented platform/runtime and real-host matrices and enforce publication identity, restricted permissions, and provenance.                                                                                                                                                                                                                                                           |

See [real-agent compatibility checks](../CONTRIBUTING.md#real-agent-compatibility-checks) before deliberately running external host probes. They download or use external agent releases, are not part of ordinary local `bun run check`, and must use isolated profiles without personal credentials.
