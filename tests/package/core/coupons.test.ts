/**
 * @fileoverview Behavioral coverage for coupons. The cases document the supported contract and isolate filesystem, network, or host state where applicable.
 */
import {expect, test} from "bun:test";
import {writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {getResetCoupons} from "@/package/core/coupons/reset-coupons";
import type {FetchLike} from "@/package/core/types";
import {createFetchResponse} from "@tests/helpers/fetch-response";
import {withTempDirectory} from "@tests/helpers/temp-directory";

test("getResetCoupons fetches live coupons with explicit env credentials", async () => {
  const calls: Array<{authorization: string; accountId: string}> = [];
  const fetchMock: FetchLike = async (_url, init) => {
    calls.push({
      authorization: init.headers.Authorization ?? "",
      accountId: init.headers["ChatGPT-Account-ID"] ?? "",
    });

    return createFetchResponse(
      JSON.stringify({
        available_count: 2,
        total_earned_count: 3,
        credits: [
          {
            id: "RateLimitResetCredit_test-1",
            reset_type: "codex_rate_limits",
            status: "available",
            granted_at: "2026-06-11T20:38:07Z",
            expires_at: "2026-07-17T18:42:45Z",
          },
          {
            id: "RateLimitResetCredit_test-2",
            reset_type: "codex_rate_limits",
            status: "available",
            granted_at: "2026-06-17T18:42:45Z",
            expires_at: "2026-07-11T20:38:07Z",
          },
        ],
      })
    );
  };

  const result = await getResetCoupons({
    env: {
      CODEX_LIMITS_ACCESS_TOKEN: "fake-access-token",
      CODEX_LIMITS_ACCOUNT_ID: "fake-account-id",
    },
    fetch: fetchMock,
    now: new Date("2026-07-10T20:38:07Z"),
  });

  expect(result.status).toBe("available");
  expect(result.available).toBe(2);
  expect(result.nextExpirationIn).toBe("1d");
  expect(result.items.map((item) => item.id)).toEqual([
    "RateLimitResetCredit_test-2",
    "RateLimitResetCredit_test-1",
  ]);
  expect(result.items.map((item) => item.resetType)).toEqual([
    "codex_rate_limits",
    "codex_rate_limits",
  ]);
  expect(calls[0]?.authorization).toBe("Bearer fake-access-token");
  expect(calls[0]?.accountId).toBe("fake-account-id");
  expect(JSON.stringify(result)).not.toContain("fake-access-token");
  expect(JSON.stringify(result)).not.toContain("fake-account-id");
});

test("getResetCoupons validates untrusted coupon fields before public output", async () => {
  const result = await getResetCoupons({
    env: {
      CODEX_LIMITS_ACCESS_TOKEN: "fake-access-token",
      CODEX_LIMITS_ACCOUNT_ID: "fake-account-id",
    },
    transport: async () => ({
      ok: true,
      status: 200,
      transport: "fetch",
      payload: {
        credits: [
          {
            status: "Bearer fake-response-secret",
            granted_at: "fake-private-account-id",
            expires_at: "fake-secret-token",
          },
          {
            id: " RateLimitResetCredit_trimmed",
            reset_type: "codex_rate_limits",
            status: "available",
            expires_at: "2026-07-11T20:38:07Z",
          },
        ],
      },
    }),
  });

  expect(result.status).toBe("partial");
  expect(result.items).toEqual([]);
  expect(result.warnings).toEqual(["Live reset coupon endpoint ignored malformed coupon entries."]);
  expect(JSON.stringify(result)).not.toContain("fake-response-secret");
  expect(JSON.stringify(result)).not.toContain("fake-private-account-id");
  expect(JSON.stringify(result)).not.toContain("fake-secret-token");
});

test("getResetCoupons rejects malformed timestamps and extra untrusted text", async () => {
  const secret = "sk-fake-response-secret-value";
  const result = await getResetCoupons({
    env: {
      CODEX_LIMITS_ACCESS_TOKEN: "fake-access-token",
      CODEX_LIMITS_ACCOUNT_ID: "fake-account-id",
    },
    transport: async () => ({
      ok: true,
      status: 200,
      transport: "fetch",
      payload: {
        credits: [
          {
            status: "available",
            granted_at: `Mon, 01 Jan 2024 00:00:00 GMT (${secret})`,
            expires_at: `Tue, 01 Jan 2030 00:00:00 GMT (${secret})`,
          },
          {
            status: "available",
            granted_at: "2026-02-30T00:00:00Z",
            expires_at: "2026-03-30T00:00:00Z",
          },
        ],
      },
    }),
  });

  expect(result.status).toBe("partial");
  expect(result.items).toEqual([]);
  expect(result.warnings).toEqual(["Live reset coupon endpoint ignored malformed coupon entries."]);
  expect(JSON.stringify(result)).not.toContain(secret);
});

test("getResetCoupons reports inconsistent coupon availability", async () => {
  const result = await getResetCoupons({
    env: {
      CODEX_LIMITS_ACCESS_TOKEN: "fake-access-token",
      CODEX_LIMITS_ACCOUNT_ID: "fake-account-id",
    },
    transport: async () => ({
      ok: true,
      status: 200,
      transport: "fetch",
      payload: {
        available_count: 2,
        credits: [
          {
            status: "available",
            expires_at: "2026-07-11T20:38:07Z",
          },
        ],
      },
    }),
  });

  expect(result.status).toBe("partial");
  expect(result.warnings).toEqual([
    "Live reset coupon endpoint returned inconsistent availability data.",
  ]);
});

test("getResetCoupons bounds the rendered coupon list", async () => {
  const credits = Array.from({length: 101}, (_, index) => ({
    id: `coupon-${index + 1}`,
    reset_type: "codex_rate_limits",
    status: "available",
    expires_at: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
  }));
  const result = await getResetCoupons({
    env: {
      CODEX_LIMITS_ACCESS_TOKEN: "fake-access-token",
      CODEX_LIMITS_ACCOUNT_ID: "fake-account-id",
    },
    now: new Date("2026-01-01T00:00:00.000Z"),
    transport: async () => ({
      ok: true,
      status: 200,
      transport: "fetch",
      payload: {available_count: credits.length, credits: [...credits].reverse()},
    }),
  });

  expect(result.status).toBe("partial");
  expect(result.available).toBe(101);
  expect(result.items).toHaveLength(100);
  expect(result.items[0]?.id).toBe("coupon-1");
  expect(result.items.at(-1)?.id).toBe("coupon-100");
  expect(result.nextExpirationIn).toBe("0m");
  expect(result.warnings).toEqual([
    "Live reset coupon endpoint omitted extra coupon entries to keep output bounded.",
  ]);
});

test("getResetCoupons rejects fractional and unsafe coupon counts", async () => {
  for (const [availableCount, earnedCount] of [
    [1.5, 2.5],
    [Number.MAX_SAFE_INTEGER + 1, Number.MAX_SAFE_INTEGER + 2],
  ]) {
    const result = await getResetCoupons({
      env: {
        CODEX_LIMITS_ACCESS_TOKEN: "fake-access-token",
        CODEX_LIMITS_ACCOUNT_ID: "fake-account-id",
      },
      transport: async () => ({
        ok: true,
        status: 200,
        transport: "fetch",
        payload: {
          available_count: availableCount,
          total_earned_count: earnedCount,
          credits: [],
        },
      }),
    });

    expect(result.status).toBe("partial");
    expect(result.available).toBeNull();
    expect(result.earnedThisPeriod).toBeNull();
    expect(result.warnings).toEqual([
      "Live reset coupon endpoint ignored malformed summary fields.",
    ]);
  }
});

test("getResetCoupons reads detected Codex auth file without exposing secrets", async () => {
  await withAuthHome(async (home) => {
    const headers: Array<Record<string, string>> = [];
    const result = await getResetCoupons({
      env: {CODEX_LIMITS_HOME: home},
      homeDirectory: join(home, "unused"),
      fetch: async (_url, init) => {
        headers.push(init.headers);
        return createFetchResponse(
          JSON.stringify({credits: [{status: "available", expires_at: "2026-07-11T20:38:07Z"}]})
        );
      },
      now: new Date("2026-07-10T20:38:07Z"),
    });

    expect(result.status).toBe("available");
    expect(headers).toHaveLength(1);
    expect(headers[0]).toMatchObject({
      Authorization: "Bearer fake-secret-token",
      "ChatGPT-Account-ID": "fake-account-id",
    });
    expect(JSON.stringify(result)).not.toContain("fake-secret-token");
    expect(JSON.stringify(result)).not.toContain("fake-account-id");
  });
});

test("getResetCoupons returns unavailable without credentials", async () => {
  const missingHome = join(tmpdir(), `codex-limits-missing-auth-${crypto.randomUUID()}`);
  let requests = 0;
  const result = await getResetCoupons({
    env: {},
    homeDirectory: missingHome,
    fetch: async () => {
      requests += 1;
      return createFetchResponse(JSON.stringify({available_count: 0, credits: []}));
    },
  });

  expect(requests).toBe(0);
  expect(result.status).toBe("unavailable");
  expect(result.warnings.join("\n")).toContain("Live reset coupons require");
});

function withAuthHome(run: (home: string) => Promise<void>): Promise<void> {
  return withTempDirectory("codex-limits-coupons-auth-", async (home) => {
    await writeFile(
      join(home, "auth.json"),
      JSON.stringify({tokens: {access_token: "fake-secret-token", account_id: "fake-account-id"}}),
      "utf8"
    );
    await run(home);
  });
}
