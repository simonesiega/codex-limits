/**
 * @fileoverview Behavioral coverage for codex paths. The cases document the supported contract and isolate filesystem, network, or host state where applicable.
 */
import {expect, test} from "bun:test";
import {mkdir, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {detectCodexHome, getCodexHomeCandidatePaths} from "@/package/core/codex/paths";
import {withTempDirectory} from "@tests/helpers/temp-directory";

test("detectCodexHome respects CODEX_LIMITS_HOME", async () => {
  await withTempDirectory("codex-limits-home-", async (root) => {
    const home = join(root, "product-home");
    const nativeHome = join(root, "native-home");
    await Promise.all([mkdir(home), mkdir(nativeHome), mkdir(join(root, ".codex"))]);
    const detection = await detectCodexHome({
      env: {CODEX_LIMITS_HOME: home, CODEX_HOME: nativeHome},
      homeDirectory: root,
    });

    expect(detection.overrideHome).toBe(home);
    expect(detection.foundHome).toBe(home);
    expect(detection.candidates[0]).toMatchObject({source: "env", exists: true});
  });
});

test("detectCodexHome respects CODEX_HOME", async () => {
  await withTempDirectory("codex-home-", async (home) => {
    const filePath = join(home, "not-a-directory");
    await writeFile(filePath, "{}", "utf8");

    for (const override of [undefined, join(home, "missing"), filePath]) {
      const detection = await detectCodexHome({
        env: {CODEX_LIMITS_HOME: override, CODEX_HOME: home},
        homeDirectory: join(home, "unused-home"),
      });

      expect(detection.foundHome, override ?? "no product override").toBe(home);
      expect(detection.candidates.find((candidate) => candidate.path === home)).toMatchObject({
        source: "env",
        exists: true,
      });
    }
  });
});

test("detectCodexHome ignores files as home directories", async () => {
  await withTempDirectory("codex-limits-home-file-", async (home) => {
    const filePath = join(home, "not-a-directory");
    await writeFile(filePath, "{}", "utf8");

    const detection = await detectCodexHome({
      env: {CODEX_LIMITS_HOME: filePath},
      homeDirectory: join(home, "unused-home"),
    });

    expect(detection.foundHome).toBeNull();
    expect(detection.candidates[0]?.exists).toBe(false);
  });
});

test("getCodexHomeCandidatePaths includes platform defaults", () => {
  const home = join(tmpdir(), "codex-limits-synthetic-home");
  const appData = join(home, "AppData", "Roaming");
  const localAppData = join(home, "AppData", "Local");
  const paths = getCodexHomeCandidatePaths({
    env: {
      CODEX_LIMITS_HOME: join(home, "product-home"),
      CODEX_HOME: join(home, "native-home"),
    },
    homeDirectory: home,
    appData,
    localAppData,
  });

  expect(paths).toEqual([
    {path: join(home, "product-home"), source: "env"},
    {path: join(home, "native-home"), source: "env"},
    {path: join(home, ".codex"), source: "default"},
    {path: join(home, ".config", "codex"), source: "default"},
    {path: join(home, "Library", "Application Support", "Codex"), source: "default"},
    {
      path: join(home, "Library", "Application Support", "Parall", "Codex", ".codex"),
      source: "default",
    },
    {path: join(appData, "Codex"), source: "default"},
    {path: join(localAppData, "Codex"), source: "default"},
  ]);

  const duplicatePaths = getCodexHomeCandidatePaths({
    env: {
      CODEX_LIMITS_HOME: join(home, ".codex"),
      CODEX_HOME: join(home, ".codex", "."),
    },
    homeDirectory: home,
    appData,
    localAppData,
  });
  expect(duplicatePaths).toEqual([{path: join(home, ".codex"), source: "env"}, ...paths.slice(3)]);
});
