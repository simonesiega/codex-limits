/**
 * @fileoverview Behavioral coverage for bounded packed-package subprocess execution.
 */
import {expect, test} from "bun:test";
import {runCommand, type RunCommandOptions} from "@root/scripts/package-validation/command";

interface CommandCase {
  label: string;
  command?: string;
  source?: string;
  options?: RunCommandOptions;
  expectedOutput?: string;
  expectedStderr?: string;
  expectedExitCode?: number;
  expectedError?: string;
}

test("package-validation commands bound runtime and captured output", async () => {
  const cases: CommandCase[] = [
    {
      label: "captures successful output",
      source: 'process.stdout.write("ready"); process.stderr.write("notice");',
      expectedOutput: "ready",
      expectedStderr: "notice",
    },
    {
      label: "permits the caller to close standard output",
      source: "process.exitCode = 0;",
      options: {closeStdout: true},
    },
    {
      label: "rejects excessive output",
      source: 'process.stdout.write("x".repeat(1_024));',
      options: {maxOutputBytes: 128},
      expectedError: "exceeded the package-validation output limit",
    },
    {
      label: "accepts the exact UTF-8 byte limit",
      source: 'process.stdout.write("é".repeat(8));',
      options: {maxOutputBytes: 16},
      expectedOutput: "é".repeat(8),
    },
    {
      label: "counts UTF-8 bytes rather than characters",
      source: 'process.stdout.write("é".repeat(9));',
      options: {maxOutputBytes: 16},
      expectedError: "exceeded the package-validation output limit",
    },
    {
      label: "bounds standard error too",
      source: 'process.stderr.write("x".repeat(1_024));',
      options: {maxOutputBytes: 128},
      expectedError: "exceeded the package-validation output limit",
    },
    {
      label: "combines both output streams for the byte budget",
      source: 'process.stdout.write("x".repeat(70)); process.stderr.write("y".repeat(70));',
      options: {maxOutputBytes: 128},
      expectedError: "exceeded the package-validation output limit",
    },
    {
      label: "preserves an ordinary non-zero command result",
      source: 'process.stderr.write("notice"); process.exitCode = 7;',
      expectedStderr: "notice",
      expectedExitCode: 7,
    },
    {
      label: "rejects a stalled command",
      source: "setInterval(() => undefined, 1_000);",
      options: {timeoutMs: 100},
      expectedError: "timed out during package validation",
    },
    {
      label: "rejects an unavailable executable",
      command: "codex-limits-validation-command-does-not-exist",
      expectedError: "codex-limits-validation-command-does-not-exist",
    },
  ];

  for (const item of cases) {
    const result = runCommand(
      item.command ?? process.execPath,
      item.source ? ["--eval", item.source] : [],
      process.cwd(),
      process.env,
      {
        timeoutMs: 5_000,
        ...item.options,
      }
    );

    if (item.expectedError) {
      await expect(result, item.label).rejects.toThrow(item.expectedError);
      continue;
    }

    expect(await result, item.label).toEqual({
      exitCode: item.expectedExitCode ?? 0,
      stdout: item.expectedOutput ?? "",
      stderr: item.expectedStderr ?? "",
    });
  }
});
