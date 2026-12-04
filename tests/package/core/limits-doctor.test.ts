/**
 * @fileoverview Behavioral coverage for limits doctor. The cases document the supported contract and isolate filesystem, network, or host state where applicable.
 */
import {expect, test} from "bun:test";
import {mkdir, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {getCodexDiagnostics} from "@/package/core/doctor";
import {getCodexLimits} from "@/package/core/limits";
import type {JsonGetFailure, LiveEndpointStatus} from "@/package/core/types";
import {createFetchResponse} from "@tests/helpers/fetch-response";
import {withTempDirectory} from "@tests/helpers/temp-directory";

test("getCodexDiagnostics reports safe local, authentication, and endpoint checks", async () => {
  await withTempDirectory("codex-limits-doctor-", async (home) => {
    await createUsageHome(home);
    const result = await getCodexDiagnostics({
      env: {
        CODEX_LIMITS_HOME: home,
        CODEX_LIMITS_ACCESS_TOKEN: "fake-secret-token",
        CODEX_LIMITS_ACCOUNT_ID: "fake-account-id",
      },
      homeDirectory: join(home, "unused"),
      now: new Date("2026-01-01T00:00:00.000Z"),
      transport: async () => ({
        ok: true,
        status: 200,
        transport: "fetch",
        payload: {
          rate_limit: {
            primary_window: {used_percent: 12, reset_at: 1_767_229_200},
          },
        },
      }),
    });

    expect(result).toEqual({
      codexHomeDetected: true,
      authenticationFound: true,
      localUsageFound: true,
      liveEndpoint: "reachable",
    });
    expect(JSON.stringify(result)).not.toContain(home);
    expect(JSON.stringify(result)).not.toContain("fake-secret-token");
    expect(JSON.stringify(result)).not.toContain("fake-account-id");
  });
});

test("getCodexDiagnostics skips the endpoint safely when authentication is missing", async () => {
  await withTempDirectory("codex-limits-doctor-missing-", async (directory) => {
    const missingHome = join(directory, "missing");
    let transportCalled = false;
    const result = await getCodexDiagnostics({
      env: {CODEX_LIMITS_HOME: missingHome},
      homeDirectory: missingHome,
      appData: missingHome,
      localAppData: missingHome,
      transport: async () => {
        transportCalled = true;
        return {ok: false, code: "network-error", status: null};
      },
    });

    expect(result).toEqual({
      codexHomeDetected: false,
      authenticationFound: false,
      localUsageFound: false,
      liveEndpoint: "not-checked",
    });
    expect(transportCalled).toBe(false);
  });
});

test("getCodexDiagnostics distinguishes reachable, unreachable, and cancelled requests", async () => {
  const cases: Array<{failure: JsonGetFailure; liveEndpoint: LiveEndpointStatus}> = [
    {failure: {ok: false, code: "http-error", status: 401}, liveEndpoint: "reachable"},
    {failure: {ok: false, code: "invalid-json", status: null}, liveEndpoint: "reachable"},
    {failure: {ok: false, code: "response-too-large", status: null}, liveEndpoint: "reachable"},
    {failure: {ok: false, code: "network-error", status: null}, liveEndpoint: "unreachable"},
    {failure: {ok: false, code: "timeout", status: null}, liveEndpoint: "unreachable"},
    {failure: {ok: false, code: "invalid-url", status: null}, liveEndpoint: "unreachable"},
    {failure: {ok: false, code: "unsupported-protocol", status: null}, liveEndpoint: "unreachable"},
    {failure: {ok: false, code: "aborted", status: null}, liveEndpoint: "not-checked"},
  ];

  await withTempDirectory("codex-limits-doctor-http-", async (directory) => {
    for (const {failure, liveEndpoint} of cases) {
      const result = await getCodexDiagnostics({
        env: {
          CODEX_LIMITS_ACCESS_TOKEN: "fake-secret-token",
          CODEX_LIMITS_ACCOUNT_ID: "fake-account-id",
        },
        homeDirectory: join(directory, "missing-home"),
        appData: join(directory, "missing-app-data"),
        localAppData: join(directory, "missing-local-app-data"),
        transport: async () => failure,
      });

      expect(result.authenticationFound, failure.code).toBe(true);
      expect(result.liveEndpoint, failure.code).toBe(liveEndpoint);
    }
  });
});

test("getCodexLimits starts independent live requests concurrently", async () => {
  const started = new Set<"coupons" | "usage">();
  let releaseRequests: () => void = () => undefined;
  const requestGate = new Promise<void>((resolve) => {
    releaseRequests = resolve;
  });
  let markBothStarted: () => void = () => undefined;
  const bothStarted = new Promise<void>((resolve) => {
    markBothStarted = resolve;
  });

  const pending = getCodexLimits({
    env: {
      CODEX_LIMITS_ACCESS_TOKEN: "fake-token",
      CODEX_LIMITS_ACCOUNT_ID: "fake-account",
    },
    transport: async (request) => {
      const kind = request.endpoint.includes("/codex/usage") ? "usage" : "coupons";
      started.add(kind);
      if (started.size === 2) {
        markBothStarted();
      }
      await requestGate;
      return kind === "usage"
        ? {
            ok: true,
            status: 200,
            transport: "fetch",
            payload: {rate_limit: {primary_window: {used_percent: 12}}},
          }
        : {
            ok: true,
            status: 200,
            transport: "fetch",
            payload: {available_count: 0, credits: []},
          };
    },
  });

  // Fail within a bounded interval if a regression serializes the requests.
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const startResult = await Promise.race([
    bothStarted.then(() => "started" as const),
    new Promise<"timeout">((resolve) => {
      timeout = setTimeout(() => resolve("timeout"), 2_000);
    }),
  ]);
  if (timeout) {
    clearTimeout(timeout);
  }
  releaseRequests();
  await pending;

  expect(startResult).toBe("started");
  expect(started).toEqual(new Set(["usage", "coupons"]));
});

test("getCodexLimits combines local usage and live coupons", async () => {
  await withTempDirectory("codex-limits-combined-", async (home) => {
    await createUsageHome(home);
    const result = await getCodexLimits({
      env: {
        CODEX_LIMITS_HOME: home,
        CODEX_LIMITS_ACCESS_TOKEN: "fake-token",
        CODEX_LIMITS_ACCOUNT_ID: "fake-account",
      },
      homeDirectory: join(home, "unused"),
      now: new Date("2026-01-01T00:00:00.000Z"),
      fetch: async () =>
        createFetchResponse(
          JSON.stringify({
            available_count: 1,
            credits: [
              {
                id: "RateLimitResetCredit_internal",
                reset_type: "codex_rate_limits",
                status: "available",
                expires_at: "2026-01-02T00:00:00.000Z",
              },
            ],
          })
        ),
    });

    expect(result.windows.fiveHour?.remainingPercent).toBe(88);
    expect(result.coupons?.available).toBe(1);
    expect(result).not.toHaveProperty("usageSource");
    expect(result.coupons).not.toHaveProperty("source");
    expect(result.coupons?.items[0]).not.toHaveProperty("id");
    expect(result.coupons?.items[0]).not.toHaveProperty("resetType");
    expect(JSON.stringify(result)).not.toContain("fake-token");
    expect(JSON.stringify(result)).not.toContain("RateLimitResetCredit_internal");
    expect(JSON.stringify(result)).not.toContain("codex_rate_limits");
  });
});

async function createUsageHome(home: string): Promise<void> {
  const sessionDir = join(home, "sessions", "2026", "01", "01");
  await mkdir(sessionDir, {recursive: true});
  await writeFile(
    join(sessionDir, "rollout-fake.jsonl"),
    JSON.stringify({
      type: "event_msg",
      timestamp: "2026-01-01T00:00:00.000Z",
      payload: {
        type: "token_count",
        rate_limits: {
          primary: {used_percent: 12, resets_at: "2026-01-01T01:00:00.000Z"},
          secondary: {used_percent: 13, resets_at: "2026-01-01T02:00:00.000Z"},
        },
      },
    }),
    "utf8"
  );
}
