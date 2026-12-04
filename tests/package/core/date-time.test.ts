/**
 * @fileoverview Behavioral coverage for date time. The cases document the supported contract and isolate filesystem, network, or host state where applicable.
 */
import {expect, test} from "bun:test";
import {
  formatDuration,
  formatLongDate,
  formatShortDateTime,
  formatTime,
  isSameLocalDate,
  parseDateValue,
} from "@/package/core/utils/date-time";

test("formatDuration returns bounded minute-level output by default", () => {
  const cases = [
    {name: "negative", durationMs: -1_000, expected: "0m"},
    {name: "sub-minute", durationMs: 7_000, expected: "0m"},
    {
      name: "composite",
      durationMs: 7 * 86_400_000 + 4 * 3_600_000 + 38 * 60_000 + 45_000,
      expected: "7d 4h 38m",
    },
  ];

  for (const item of cases) {
    expect(formatDuration(item.durationMs), item.name).toBe(item.expected);
  }
  expect(formatDuration(7_000, {includeSeconds: true})).toBe("7s");
});

test("parseDateValue accepts supported timestamps and rejects invalid values", () => {
  const timestamp = "2026-01-01T00:00:00.000Z";
  const cases = [
    {name: "seconds", value: 1_767_225_600, expected: timestamp},
    {name: "milliseconds", value: 1_767_225_600_000, expected: timestamp},
    {name: "numeric string", value: "1767225600", expected: timestamp},
    {name: "ISO string", value: timestamp, expected: timestamp},
    {
      name: "first four-digit UTC year",
      value: "0000-01-01T00:00:00.000Z",
      expected: "0000-01-01T00:00:00.000Z",
    },
    {
      name: "last four-digit UTC year",
      value: 253_402_300_799_999,
      expected: "9999-12-31T23:59:59.999Z",
    },
    {name: "extreme milliseconds", value: 8_640_000_000_000_000, expected: null},
    {name: "extreme numeric string", value: "8640000000000000", expected: null},
    {name: "year above 9999", value: "+010000-01-01T00:00:00.000Z", expected: null},
    {name: "year below zero", value: "-000001-12-31T23:59:59.999Z", expected: null},
    {name: "invalid date", value: "not-a-date", expected: null},
    {name: "non-finite number", value: Number.NaN, expected: null},
    {name: "unsupported type", value: null, expected: null},
  ];

  for (const {name, value, expected} of cases) {
    expect(parseDateValue(value)?.toISOString() ?? null, name).toBe(expected);
  }
});

test("date display helpers format local calendar fields consistently", () => {
  const date = new Date(2026, 6, 11, 9, 5);

  expect(formatLongDate(date)).toBe("Saturday 11 July 2026");
  expect(formatShortDateTime(date)).toBe("11 Jul 2026 09:05");
  expect(formatTime(date)).toBe("09:05");
  expect(isSameLocalDate(date, new Date(2026, 6, 11, 23, 59))).toBe(true);
  expect(isSameLocalDate(date, new Date(2026, 6, 12, 0, 0))).toBe(false);
});
