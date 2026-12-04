/**
 * @fileoverview Integration coverage for isolated interactive-host startup and dispatch.
 */
import {expect, test} from "bun:test";
import {writeFile} from "node:fs/promises";
import {join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {runCommand} from "@root/scripts/package-validation/command";
import {withTempDirectory} from "../helpers/temp-directory";

const cases = [
  {name: "no startup prompts", prompts: [], showSummary: true},
  {name: "workspace confirmation", prompts: ["Confirm isolated workspace"], showSummary: true},
  {
    name: "workspace and extension confirmation",
    prompts: ["Confirm isolated workspace", "Launch extension user:codex-limits"],
    showSummary: true,
  },
  {name: "a startup summary is not a dispatched result", prompts: [], showSummary: false},
];

// The production probe uses util-linux script, which is not the BSD script shipped on macOS.
if (process.platform === "linux") {
  test("interactive hosts confirm every startup prompt before dispatch and require fresh output", async () => {
    for (const {name, prompts, showSummary} of cases) {
      await withTempDirectory("codex-limits-interactive 'café'-", async (directory) => {
        const controller = join(directory, "controller.ts");
        const harnessUrl = pathToFileURL(
          resolve(import.meta.dir, "../../scripts/agent-compatibility/harness.ts")
        ).href;
        const probeUrl = pathToFileURL(
          resolve(import.meta.dir, "../../scripts/agent-compatibility/interactive-host.ts")
        ).href;
        const fixture = resolve(import.meta.dir, "../helpers/interactive-host-fixture.ts");
        await writeFile(
          controller,
          `import {CompatibilityHarness} from ${JSON.stringify(harnessUrl)};
import {probeInteractiveHost} from ${JSON.stringify(probeUrl)};
await probeInteractiveHost({
  harness: new CompatibilityHarness(${JSON.stringify(directory)}),
  command: process.execPath,
  args: [${JSON.stringify(fixture)}, ${JSON.stringify(JSON.stringify({prompts, showSummary}))}],
  cwd: ${JSON.stringify(directory)},
  environment: {PATH: process.env.PATH, HOME: ${JSON.stringify(directory)}, TERM: "xterm-256color"},
  readiness: /commands/i,
  expectedOutput: /Live usage requires Codex authentication/i,
  commandCompletion: /Check Codex limits, resets, and credits/i,
  startupConfirmations: ${JSON.stringify(prompts)}.map((prompt) => new RegExp(prompt, "i")),
});
console.log("dispatch verified");
`
        );
        const result = await runCommand(process.execPath, [controller], directory, process.env, {
          timeoutMs: 8_000,
        });

        expect(result.exitCode, name).toBe(showSummary ? 0 : 1);
        if (showSummary) {
          expect(result.stdout, name).toBe("dispatch verified\n");
          expect(result.stderr, name).toBe("");
        } else {
          expect(result.stdout, name).toBe("");
          expect(result.stderr, name).toContain("ended before expected output");
        }
      });
    }
  }, 20_000);
}
