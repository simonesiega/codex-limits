# Codex Limits Documentation Hub

[← Project README](../README.md) · [npm package](https://www.npmjs.com/package/@simonesiega/codex-limits)

This documentation is organized by task. The root README is the product overview, while the guides below provide the canonical reference for specific areas.

The npm package includes the reference guides, schemas, and examples for offline use. Repository-only documents, source files, and media link to GitHub and require an internet connection.

[Compatibility](guides/compatibility.md) owns support requirements, [`SECURITY.md`](../SECURITY.md) owns deep safety behavior, [Troubleshooting](guides/troubleshooting.md) owns cross-surface diagnosis, and each agent guide owns that integration's setup, removal, and troubleshooting.

## Start here

- **Installing or using the CLI?** Begin with the [quick start](../README.md#quick-start), then use the [command reference](../README.md#usage).
- **Writing a script or integration?** Read [JSON output](guides/json-output.md) and use the schema for [complete limits](schema/codex-limits.schema.json), [coupons](schema/codex-limits-coupons.schema.json), or [doctor diagnostics](schema/codex-limits-doctor.schema.json).
- **Enabling command completion?** Follow the [Bash, Zsh, Fish, PowerShell, or Nushell setup](guides/shell-completions.md).
- **Installing or removing an agent command?** Open the [agent integrations guide](guides/agent-integrations.md), then choose [OpenCode](guides/agents/opencode.md), [pi](guides/agents/pi.md), or [GitHub Copilot CLI](guides/agents/copilot.md).
- **Diagnosing an environment?** Run `codex-limits doctor`, then use [Troubleshooting](guides/troubleshooting.md) and check the relevant [compatibility requirements](guides/compatibility.md).
- **Contributing?** Start with [Contributing](https://github.com/simonesiega/codex-limits/blob/main/CONTRIBUTING.md), beginning with [Finding work](https://github.com/simonesiega/codex-limits/blob/main/CONTRIBUTING.md#finding-work).

## Documentation index

### CLI and automation

| Guide                                                                                                           | Use it when                                                                                      |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [Quick start](../README.md#quick-start)                                                                         | Installing the published package and opening the dashboard for the first time.                   |
| [Command reference](../README.md#usage)                                                                         | Using `status`, `coupons`, `reset`, `doctor`, `completions`, `agents`, or compatible `init`.     |
| [JSON output](guides/json-output.md)                                                                            | Consuming stable machine-readable limits, coupon, or doctor documents.                           |
| [Shell completions](guides/shell-completions.md)                                                                | Installing generated completions and understanding registry-driven generation.                   |
| [Compatibility](guides/compatibility.md)                                                                        | Checking Node.js, operating-system, terminal, Codex-data, network, or agent requirements.        |
| [Troubleshooting](guides/troubleshooting.md)                                                                    | Resolving Codex data, authentication, network, coupon, terminal, JSON, reset, or agent problems. |
| [Issue forms](https://github.com/simonesiega/codex-limits/issues/new/choose)                                    | Structured bug reports and feature requests.                                                     |
| [Pull Request template](https://github.com/simonesiega/codex-limits/blob/main/.github/pull_request_template.md) | Required contribution context, validation, and safety checks.                                    |

### Agent integrations

| Guide                                              | Covers                                                                                       |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [Agent integrations](guides/agent-integrations.md) | Supported-agent index, shared lifecycle modes, adapter architecture, and contribution rules. |
| [OpenCode](guides/agents/opencode.md)              | Canonical OpenCode setup, usage, removal, and troubleshooting.                               |
| [pi](guides/agents/pi.md)                          | Canonical pi setup, usage, removal, and troubleshooting.                                     |
| [GitHub Copilot CLI](guides/agents/copilot.md)     | Canonical Copilot CLI setup, usage, removal, and troubleshooting.                            |

### Development and security

| Guide                                                                                       | Covers                                                                                                |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [Contributing](https://github.com/simonesiega/codex-limits/blob/main/CONTRIBUTING.md)       | Repository setup, architecture boundaries, tests, documentation rules, and pull-request expectations. |
| [Test inventory](https://github.com/simonesiega/codex-limits/blob/main/tests/TEST.md)       | Every test's protected behavior, shared fixtures, and separate package/host validation checks.        |
| [Code of Conduct](https://github.com/simonesiega/codex-limits/blob/main/CODE_OF_CONDUCT.md) | Community behavior, private conduct reporting, and enforcement guidelines.                            |
| [Security](../SECURITY.md)                                                                  | Responsible disclosure, local-data and network boundaries, command safety, and release security.      |
| [Changelog](../CHANGELOG.md)                                                                | Released behavior and current unreleased changes.                                                     |

### Schemas, examples and assets

| Resource                                                                                                                  | Purpose                                                           |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [Complete limits example](examples/codex-limits-output.example.json) and [schema](schema/codex-limits.schema.json)        | Resources for validating `codex-limits --json`.                   |
| [Coupon example](examples/codex-limits-coupons-output.example.json) and [schema](schema/codex-limits-coupons.schema.json) | Resources for validating `coupons --json`.                        |
| [Doctor example](examples/codex-limits-doctor-output.example.json) and [schema](schema/codex-limits-doctor.schema.json)   | Resources for validating `doctor --json`.                         |
| [Product showcase](https://github.com/simonesiega/codex-limits/blob/main/SHOWCASE.md)                                     | Visual tour of the dashboard, compact CLI, and agent integration. |
| [`assets/`](https://github.com/simonesiega/codex-limits/tree/main/docs/assets)                                            | Documentation screenshots and project identity assets.            |
