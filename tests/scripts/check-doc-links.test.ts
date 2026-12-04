/**
 * @fileoverview Behavioral coverage for documentation links in rendered Markdown.
 */
import {expect, test} from "bun:test";
import {writeFile} from "node:fs/promises";
import {join, resolve} from "node:path";
import {runCommand} from "@root/scripts/package-validation/command";
import {withTempDirectory} from "../helpers/temp-directory";

interface DocumentationCase {
  name: string;
  content: string;
  error?: string;
}

const cases: DocumentationCase[] = [
  {
    name: "multiline comments hide links but preserve surrounding headings",
    content: "# Visible\n<!--\n[ignored](missing.md)\n# Hidden\n-->\n[visible](#visible)\n",
  },
  {
    name: "CRLF comments hide links too",
    content: "# Visible\r\n<!--\r\n[ignored](missing.md)\r\n-->\r\n[visible](#visible)\r\n",
  },
  {
    name: "adjacent comments do not hide a following heading",
    content:
      "<!-- first --> <!-- second\n[ignored](missing.md)\n-->\n# Visible\n[visible](#visible)\n",
  },
  {
    name: "unterminated comments remain hidden through end of file",
    content: "# Visible\n[visible](#visible)\n<!--\n[ignored](missing.md)\n",
  },
  {
    name: "commented headings cannot satisfy anchor references",
    content: "[hidden](#hidden)\n<!--\n# Hidden\n-->\n",
    error: "README.md:1 points to a missing heading anchor: #hidden",
  },
  {
    name: "commented HTML anchors cannot satisfy anchor references",
    content: '[hidden](#hidden)\n<!--\n<a id="hidden"></a>\n-->\n',
    error: "README.md:1 points to a missing heading anchor: #hidden",
  },
  {
    name: "fenced examples cannot satisfy anchor references",
    content: "[hidden](#hidden)\n```markdown\n# Hidden\n```\n",
    error: "README.md:1 points to a missing heading anchor: #hidden",
  },
  {
    name: "long tilde fences and embedded backticks remain examples",
    content:
      "~~~~markdown\n# Hidden\n~~~\n```\n[ignored](missing.md)\n~~~~\n# Visible\n[visible](#visible)\n",
  },
  {
    name: "comment openers in inline code do not hide rendered links",
    content: "`<!--`\n[missing](missing.md)\n",
    error: "README.md:2 points to a missing local target: missing.md",
  },
  {
    name: "masking preserves diagnostic line numbers",
    content: "<!--\n[ignored](missing.md)\n-->\n[missing](missing.md)\n",
    error: "README.md:4 points to a missing local target: missing.md",
  },
];

test("documentation links validate rendered anchors while ignoring comments and examples", async () => {
  for (const {name, content, error} of cases) {
    await withTempDirectory("codex-limits-doc-links-", async (directory) => {
      await writeFile(join(directory, "README.md"), content);
      const result = await runCommand(
        process.execPath,
        [resolve(import.meta.dir, "../../scripts/check-doc-links.ts"), "--package-root", directory],
        process.cwd(),
        process.env,
        {timeoutMs: 5_000}
      );

      expect(result.exitCode, name).toBe(error ? 1 : 0);
      if (error) {
        expect(result.stdout, name).toBe("");
        expect(result.stderr, name).toContain(error);
      } else {
        expect(result.stderr, name).toBe("");
        expect(result.stdout, name).toContain("Documentation links OK");
      }
    });
  }
});
