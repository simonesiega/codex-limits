/**
 * @fileoverview Shared core logic for date time. This module is part of the canonical data, normalization, or safety layer reused by commands, the TUI, and agent adapters.
 */
const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;
const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export interface DurationFormatOptions {
  includeSeconds?: boolean;
}

/** Formats a non-negative compact duration such as `7d 4h 38m`. */
export function formatDuration(durationMs: number, options: DurationFormatOptions = {}): string {
  const includeSeconds = options.includeSeconds ?? false;
  let remainingSeconds = Math.max(Math.floor(durationMs / 1000), 0);
  const days = Math.floor(remainingSeconds / 86_400);
  remainingSeconds %= 86_400;
  const hours = Math.floor(remainingSeconds / 3_600);
  remainingSeconds %= 3_600;
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const parts: string[] = [];

  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (includeSeconds && seconds > 0) parts.push(`${seconds}s`);

  return parts.length > 0 ? parts.join(" ") : includeSeconds ? `${seconds}s` : "0m";
}

/** Parses seconds, milliseconds, or date strings, rejecting UTC years outside RFC 3339's range. */
export function parseDateValue(value: unknown): Date | null {
  let date: Date;
  if (typeof value === "number" && Number.isFinite(value)) {
    const timestampMs = value < 10_000_000_000 ? value * 1000 : value;
    date = new Date(timestampMs);
  } else if (typeof value === "string" && value.trim().length > 0) {
    const trimmed = value.trim();
    const numericValue = Number(trimmed);
    if (Number.isFinite(numericValue)) {
      return parseDateValue(numericValue);
    }
    date = new Date(trimmed);
  } else {
    return null;
  }

  const year = date.getUTCFullYear();
  return year >= 0 && year <= 9999 ? date : null;
}

/** Formats a date with an unambiguous local calendar year for detailed output. */
export function formatLongDate(date: Date): string {
  return `${DAY_NAMES[date.getDay()]} ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

/** Formats a compact local date and minute-precision time for constrained displays. */
export function formatShortDateTime(date: Date): string {
  return `${date.getDate()} ${SHORT_MONTH_NAMES[date.getMonth()]} ${date.getFullYear()} ${formatTime(date)}`;
}

/** Formats local time at minute precision, intentionally omitting noisy seconds. */
export function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Compares local calendar fields rather than elapsed time or UTC dates. */
export function isSameLocalDate(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
