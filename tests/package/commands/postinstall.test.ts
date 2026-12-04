/**
 * @fileoverview Behavioral coverage for postinstall. The cases document the supported contract and isolate filesystem, network, or host state where applicable.
 */
import {expect, test} from "bun:test";
import {mkdir} from "node:fs/promises";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {runCommand} from "@root/scripts/package-validation/command";
import {withTempDirectory} from "@tests/helpers/temp-directory";

const postinstallScript = fileURLToPath(import.meta.resolve("@root/scripts/postinstall.cjs"));

test("postinstall only prints explicit agent setup guidance for global installs", async () => {
  await withTempDirectory("codex-limits-postinstall-", async (installRoot) => {
    const {CI: _ci, CODEX_LIMITS_SKIP_INIT: _skipInit, ...env} = process.env;
    const {stdout, stderr, exitCode} = await runCommand(
      process.execPath,
      [postinstallScript],
      installRoot,
      {...env, npm_config_global: "true"},
      {timeoutMs: 5_000, maxOutputBytes: 64 * 1024}
    );

    expect(exitCode).toBe(0);
    expect(stderr).toBe("");
    expect(stdout).toBe(
      "codex-limits: installed. Run `codex-limits agents install` to install optional agent integrations.\n"
    );
  });
});

test("postinstall stays silent in non-global, CI, source, skipped, and OpenCode installs", async () => {
  await withTempDirectory("codex-limits-postinstall-silent-", async (root) => {
    const cases = [
      {name: "non-global", cwd: join(root, "regular"), env: {}},
      {name: "CI", cwd: join(root, "ci"), env: {npm_config_global: "true", CI: "true"}},
      {
        name: "explicit skip",
        cwd: join(root, "skip"),
        env: {npm_config_global: "true", CODEX_LIMITS_SKIP_INIT: "true"},
      },
      {name: "source", cwd: join(root, "source"), env: {npm_config_global: "true"}, src: true},
      {
        name: "OpenCode",
        cwd: join(root, ".opencode", "node_modules", "package"),
        env: {npm_config_global: "true"},
      },
    ];
    const {
      CI: _ci,
      CODEX_LIMITS_SKIP_INIT: _skip,
      npm_config_global: _global,
      npm_config_location: _location,
      ...baseEnv
    } = process.env;

    for (const item of cases) {
      await mkdir(item.cwd, {recursive: true});
      if (item.src) {
        await mkdir(join(item.cwd, "src"));
      }
      const {stdout, stderr, exitCode} = await runCommand(
        process.execPath,
        [postinstallScript],
        item.cwd,
        {...baseEnv, ...item.env},
        {timeoutMs: 5_000, maxOutputBytes: 64 * 1024}
      );

      expect(exitCode, item.name).toBe(0);
      expect(stdout, item.name).toBe("");
      expect(stderr, item.name).toBe("");
    }
  });
});
