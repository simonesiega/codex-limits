/**
 * @fileoverview Behavioral coverage for codex auth. The cases document the supported contract and isolate filesystem, network, or host state where applicable.
 */
import {expect, test} from "bun:test";
import {writeFile} from "node:fs/promises";
import {join} from "node:path";
import {resolveCodexCredentialResult} from "@/package/core/auth/codex-auth";
import {withTempDirectory} from "@tests/helpers/temp-directory";

const SECRET_TOKEN = "fake-secret-access-token";
const SECRET_ACCOUNT = "fake-private-account-id";

test("credential discovery classifies complete and partial environment overrides", async () => {
  await withTempDirectory("codex-limits-auth-precedence-", async (home) => {
    const authFile = join(home, "auth.json");
    await writeFile(
      authFile,
      JSON.stringify({tokens: {access_token: "fake-file-token", account_id: "fake-file-account"}}),
      "utf8"
    );
    const cases = [
      {
        name: "complete overrides take precedence over the auth file",
        env: {
          CODEX_LIMITS_ACCESS_TOKEN: ` ${SECRET_TOKEN} `,
          CODEX_LIMITS_ACCOUNT_ID: ` ${SECRET_ACCOUNT} `,
        },
        status: "configured",
        credentials: {accessToken: SECRET_TOKEN, accountId: SECRET_ACCOUNT},
        diagnosticCodes: [],
      },
      {
        name: "a token alone cannot borrow an account from the auth file",
        env: {CODEX_LIMITS_ACCESS_TOKEN: SECRET_TOKEN},
        status: "partial",
        credentials: null,
        diagnosticCodes: ["auth.environment.partial"],
      },
      {
        name: "an account alone cannot borrow a token from the auth file",
        env: {CODEX_LIMITS_ACCOUNT_ID: SECRET_ACCOUNT},
        status: "partial",
        credentials: null,
        diagnosticCodes: ["auth.environment.partial"],
      },
    ] as const;

    for (const item of cases) {
      const result = await resolveCodexCredentialResult({env: item.env, authFile});

      expect(result.status, item.name).toBe(item.status);
      expect(result.credentials, item.name).toEqual(item.credentials);
      expect(
        result.diagnostics.map((diagnostic) => diagnostic.code),
        item.name
      ).toEqual([...item.diagnosticCodes]);
      expect(JSON.stringify(result.diagnostics), item.name).not.toContain(SECRET_TOKEN);
      expect(JSON.stringify(result.diagnostics), item.name).not.toContain(SECRET_ACCOUNT);
      expect(JSON.stringify(result.diagnostics), item.name).not.toContain(home);
    }
  });
});

test("credential discovery safely classifies malformed and oversized auth files", async () => {
  await withTempDirectory("codex-limits-auth-errors-", async (home) => {
    const malformedPath = join(home, "malformed.json");
    const oversizedPath = join(home, "oversized.json");
    await writeFile(malformedPath, `{"tokens":{"access_token":"${SECRET_TOKEN}"`, "utf8");
    await writeFile(oversizedPath, "x".repeat(1_000_001), "utf8");

    const malformed = await resolveCodexCredentialResult({env: {}, authFile: malformedPath});
    const oversized = await resolveCodexCredentialResult({env: {}, authFile: oversizedPath});

    expect(malformed.status).toBe("malformed");
    expect(malformed.diagnostics[0]?.code).toBe("auth.file.malformed");
    expect(oversized.status).toBe("unreadable");
    expect(oversized.diagnostics[0]?.code).toBe("auth.file.too-large");
    expect(JSON.stringify({malformed, oversized})).not.toContain(SECRET_TOKEN);
    expect(JSON.stringify({malformed, oversized})).not.toContain(home);
  });
});
