/**
 * @fileoverview Behavioral coverage for package metadata. The cases document the supported contract and isolate filesystem, network, or host state where applicable.
 */
import {expect, test} from "bun:test";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {AGENT_INTEGRATIONS} from "@/agents";
import {PACKAGE_VERSION} from "@/package/version";

interface BunConfiguration {
  test?: {
    coverageReporter?: unknown;
    coverageSkipTestFiles?: unknown;
    coveragePathIgnorePatterns?: unknown;
    coverageThreshold?: unknown;
  };
}

interface PackageMetadata {
  name: string;
  version: string;
  bin: Record<string, string>;
  exports: Record<
    "." | "./opencode" | "./tui" | "./pi" | "./copilot",
    {import: string; types: string}
  >;
  files: string[];
  types: string;
  engines: {node: string};
  devDependencies: Record<string, string>;
  scripts: Record<string, string>;
  keywords: string[];
  dependencies?: Record<string, string>;
  overrides?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, {optional?: boolean}>;
  pi?: {extensions?: string[]};
}

async function readPackageMetadata(): Promise<PackageMetadata> {
  return JSON.parse(
    await readFile(resolve(import.meta.dir, "../../package.json"), "utf8")
  ) as PackageMetadata;
}

test("package metadata preserves the CLI and agent-host module contracts", async () => {
  const packageJson = await readPackageMetadata();

  expect(packageJson.name).toBe("@simonesiega/codex-limits");
  expect(packageJson.version).toBe(PACKAGE_VERSION);
  expect(packageJson.bin).toEqual({"codex-limits": "dist/cli.js"});
  expect(packageJson.exports).toEqual({
    ".": {types: "./types/opencode.d.ts", import: "./dist/opencode.js"},
    "./opencode": {types: "./types/opencode.d.ts", import: "./dist/opencode.js"},
    "./tui": {types: "./types/opencode.d.ts", import: "./dist/opencode.js"},
    "./pi": {types: "./types/pi.d.ts", import: "./dist/pi.js"},
    "./copilot": {types: "./types/copilot.d.ts", import: "./dist/copilot.mjs"},
  });
  expect(
    Object.keys(packageJson.exports)
      .filter((subpath) => subpath !== "." && subpath !== "./tui")
      .sort()
  ).toEqual(AGENT_INTEGRATIONS.map((integration) => `./${integration.id}`).sort());
  expect(packageJson.types).toBe("./types/opencode.d.ts");
  expect(packageJson.engines.node).toBe(">=20");
  expect(packageJson.devDependencies["@types/node"]).toMatch(/^\^20\./);
  expect(packageJson.pi).toEqual({extensions: ["./dist/pi.js"]});
  expect(packageJson.keywords).toContain("pi-package");
  expect(packageJson.keywords).toContain("github-copilot-cli");
});

test("doctor documentation example uses the current package version", async () => {
  const example = JSON.parse(
    await readFile(
      resolve(import.meta.dir, "../../docs/examples/codex-limits-doctor-output.example.json"),
      "utf8"
    )
  ) as {packageVersion?: unknown};

  expect(example.packageVersion).toBe(PACKAGE_VERSION);
});

test("generated declarations expose only the agent-host contracts", async () => {
  const [opencodeDeclaration, piDeclaration, copilotDeclaration] = await Promise.all([
    readFile(resolve(import.meta.dir, "../../types/opencode.d.ts"), "utf8"),
    readFile(resolve(import.meta.dir, "../../types/pi.d.ts"), "utf8"),
    readFile(resolve(import.meta.dir, "../../types/copilot.d.ts"), "utf8"),
  ]);

  expect(opencodeDeclaration).toContain("export interface CodexLimitsTuiPluginModule");
  expect(opencodeDeclaration).toContain(
    "export type CodexLimitsOpencodeExtension = CodexLimitsTuiPluginModule"
  );
  expect(opencodeDeclaration).toContain('id: "codex-limits";');
  expect(opencodeDeclaration).toContain("export default plugin;");
  expect(opencodeDeclaration).toContain("export declare const tui:");
  expect(opencodeDeclaration).not.toContain("src/");
  expect(opencodeDeclaration).not.toContain("@opencode-ai/plugin");

  expect(piDeclaration).toContain("export type CodexLimitsPiExtension");
  expect(piDeclaration).toContain("export default plugin;");
  expect(piDeclaration).not.toContain("src/");
  expect(piDeclaration).not.toContain("@earendil-works/pi-coding-agent");

  expect(copilotDeclaration).toContain("export type CodexLimitsCopilotExtension");
  expect(copilotDeclaration).toContain("export declare const startCopilotExtension:");
  expect(copilotDeclaration).toContain("export default plugin;");
  expect(copilotDeclaration).not.toContain("src/");
  expect(copilotDeclaration).not.toContain("@github/copilot-sdk");
});

test("package metadata includes runtime and offline reference files only", async () => {
  const packageJson = await readPackageMetadata();

  expect(packageJson.files).toEqual([
    "dist",
    "types",
    "docs/README.md",
    "docs/examples",
    "docs/guides",
    "docs/schema",
    "scripts/postinstall.cjs",
    "README.md",
    "CHANGELOG.md",
    "SECURITY.md",
    ".env.example",
    "LICENSE",
  ]);
  expect(packageJson.dependencies ?? {}).toEqual({});
  expect(packageJson.overrides).toMatchObject({
    "brace-expansion": "5.0.12",
    "cross-spawn": "7.1.0",
    "fast-uri": "3.1.9",
    minimatch: "11.0.10",
    "shell-quote": "1.12.0",
    toml: "5.0.1",
    undici: "8.12.4",
    zod: "4.6.7",
  });
  expect(packageJson.peerDependencies).toEqual({
    "@earendil-works/pi-coding-agent": "*",
    "@earendil-works/pi-tui": "*",
  });
  expect(packageJson.peerDependenciesMeta).toEqual({
    "@earendil-works/pi-coding-agent": {optional: true},
    "@earendil-works/pi-tui": {optional: true},
  });
});

test("publishing requires a new tagged version and the complete release matrix", async () => {
  const [publishText, checkText, changelog, packageJson] = await Promise.all([
    readFile(resolve(import.meta.dir, "../../.github/workflows/publish.yml"), "utf8"),
    readFile(resolve(import.meta.dir, "../../.github/workflows/check.yml"), "utf8"),
    readFile(resolve(import.meta.dir, "../../CHANGELOG.md"), "utf8"),
    readPackageMetadata(),
  ]);
  const publish = Bun.YAML.parse(publishText) as {
    permissions?: Record<string, string>;
    jobs?: Record<
      string,
      {needs?: string | string[]; uses?: string; permissions?: Record<string, string>}
    >;
  };
  const check = Bun.YAML.parse(checkText) as {on?: Record<string, unknown>};

  expect("workflow_call" in (check.on ?? {})).toBe(true);
  expect(publish.jobs?.verify?.needs).toBe("preflight");
  expect(publish.jobs?.verify?.uses).toBe("./.github/workflows/check.yml");
  expect(publish.jobs?.publish?.needs).toEqual(["preflight", "verify"]);
  expect(publish.permissions).toEqual({contents: "read"});
  expect(publish.jobs?.publish?.permissions).toEqual({contents: "read", "id-token": "write"});
  expect(publishText).toContain('if [ "$REF_TYPE" != "tag" ]; then');
  expect(publishText).toContain('PUBLISH_TAG="$REF_NAME"');
  expect(publishText).toContain('if [ "$PUBLISH_TAG" != "v$PACKAGE_VERSION" ]; then');
  expect(publishText).toContain(
    'npm view "$PACKAGE_NAME" versions --json --registry=https://registry.npmjs.org'
  );
  expect(publishText).toContain("versions.includes(process.env.PACKAGE_VERSION)");
  expect(changelog).toContain(`## [${packageJson.version}] - `);
});

test("CI and publishing audit the locked dependency graph", async () => {
  const [checkWorkflow, publishWorkflow, packageJson] = await Promise.all([
    readFile(resolve(import.meta.dir, "../../.github/workflows/check.yml"), "utf8"),
    readFile(resolve(import.meta.dir, "../../.github/workflows/publish.yml"), "utf8"),
    readPackageMetadata(),
  ]);

  expect(packageJson.scripts.audit).toBe("bun audit");
  expect(checkWorkflow).toContain("run: bun run audit");
  expect(publishWorkflow).toContain("run: bun run audit");
});

test("CI gives Linux, Windows, and macOS equal source and packed-package coverage", async () => {
  const checkWorkflow = await readFile(
    resolve(import.meta.dir, "../../.github/workflows/check.yml"),
    "utf8"
  );
  const workflow = Bun.YAML.parse(checkWorkflow) as {
    jobs?: Record<
      string,
      {
        defaults?: {run?: {shell?: string}};
        strategy?: {matrix?: {include?: Array<Record<string, unknown>>}};
      }
    >;
  };

  expect(workflow.jobs?.check?.strategy?.matrix?.include).toEqual([
    {
      label: "Linux",
      os: "ubuntu-latest",
      shell: "bash",
      completion_shells: "bash,zsh,fish,powershell,nushell",
      publish_artifacts: true,
    },
    {
      label: "Windows",
      os: "windows-latest",
      shell: "pwsh",
      completion_shells: "powershell",
      publish_artifacts: false,
    },
    {
      label: "macOS",
      os: "macos-latest",
      shell: "bash",
      completion_shells: "bash,zsh",
      publish_artifacts: false,
    },
  ]);
  expect(workflow.jobs?.["packed-runtime"]?.strategy?.matrix?.include).toEqual(
    [
      ["Linux", "ubuntu-latest", "bash"],
      ["Windows", "windows-latest", "pwsh"],
      ["macOS", "macos-latest", "bash"],
    ].flatMap(([label, os, shell]) =>
      [20, 22].map((nodeVersion) => ({
        label,
        os,
        "node-version": nodeVersion,
        shell,
      }))
    )
  );
  expect(workflow.jobs?.check?.defaults?.run?.shell).toBe("${{ matrix.shell }}");
  expect(workflow.jobs?.["packed-runtime"]?.defaults?.run?.shell).toBe("${{ matrix.shell }}");
  expect(checkWorkflow).toContain("name: Source checks and build (${{ matrix.label }}, Node 24)");
  expect(checkWorkflow).toContain(
    "name: Packed runtime (${{ matrix.label }}, Node ${{ matrix.node-version }})"
  );
});

test("source coverage is reported, enforced, and published by the validation workflow", async () => {
  const [packageJson, bunfigText, checkWorkflow, readme] = await Promise.all([
    readPackageMetadata(),
    readFile(resolve(import.meta.dir, "../../bunfig.toml"), "utf8"),
    readFile(resolve(import.meta.dir, "../../.github/workflows/check.yml"), "utf8"),
    readFile(resolve(import.meta.dir, "../../README.md"), "utf8"),
  ]);
  const bunfig = Bun.TOML.parse(bunfigText) as BunConfiguration;

  expect(packageJson.scripts["test:coverage"]).toBe("bun test --coverage");
  expect(packageJson.scripts.check).toContain("bun run test:coverage");
  expect(bunfig.test).toEqual({
    coverageReporter: ["text", "lcov"],
    coverageSkipTestFiles: true,
    coveragePathIgnorePatterns: ["tests/**"],
    coverageThreshold: {lines: 0.84, functions: 0.9},
  });
  expect(checkWorkflow).toContain("run: bun run check");
  expect(checkWorkflow).toContain("id-token: write");
  expect(checkWorkflow).toMatch(/uses: codecov\/codecov-action@[a-f0-9]{40}/);
  expect(checkWorkflow).toContain("files: ./coverage/lcov.info");
  expect(checkWorkflow).toContain("use_oidc: true");
  expect(readme).toContain(
    "https://codecov.io/gh/simonesiega/codex-limits/branch/main/graph/badge.svg"
  );
  expect(readme).not.toContain("img.shields.io/badge/coverage-");
});

test("validation and prepack scripts do not recurse", async () => {
  const packageJson = await readPackageMetadata();

  expect(packageJson.scripts["docs:link"]).toBe("bun run scripts/check-doc-links.ts");
  expect(packageJson.scripts["docs:schema"]).toBe("bun run scripts/check-doc-schema.ts");
  expect(packageJson.scripts["docs:check"]).toBe("bun run docs:link && bun run docs:schema");
  expect(packageJson.scripts["agents:compat"]).toBe("bun run scripts/check-agent-compatibility.ts");
  expect(packageJson.scripts.check).toContain("format:check");
  expect(packageJson.scripts.check).toContain("docs:check");
  expect(packageJson.scripts.check).toContain("package:validate");
  expect(packageJson.scripts.prepack).toBe("bun run build");
  expect(packageJson.scripts.prepack).not.toContain("check");
});
