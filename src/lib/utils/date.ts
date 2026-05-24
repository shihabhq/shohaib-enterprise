/**
 * Date/time utilities for the Asia/Dhaka timezone (UTC+6).
 *
 * All timestamps are stored as UTC in the database.
 * Always display and compute report ranges in Dhaka local time.
 */

import {
  toZonedTime,
  fromZonedTime,
  format as formatTz,
} from "date-fns-tz";
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  format,
} from "date-fns";

export const DHAKA_TZ = "Asia/Dhaka";

/**
 * Convert a UTC Date to Dhaka local time for display.
 */
export function toDhakaTime(utcDate: Date): Date {
  return toZonedTime(utcDate, DHAKA_TZ);
}

/**
 * Convert a Dhaka local date/time to UTC for DB storage/querying.
 */
export function fromDhakaTime(dhakaDate: Date): Date {
  return fromZonedTime(dhakaDate, DHAKA_TZ);
}

/**
 * Format a UTC date for display in Dhaka timezone.
 * Default format: "dd MMM yyyy, hh:mm a"
 */
export function formatDhakaDate(
  utcDate: Date,
  fmt = "dd MMM yyyy, hh:mm a"
): string {
  return formatTz(utcDate, fmt, { timeZone: DHAKA_TZ });
}

/**
 * Get the UTC range for "today" in Dhaka time.
 */
export function getDhakaToday(): { from: Date; to: Date } {
  const now = new Date();
  const dhakaToday = toZonedTime(now, DHAKA_TZ);
  const from = fromZonedTime(startOfDay(dhakaToday), DHAKA_TZ);
  const to = fromZonedTime(endOfDay(dhakaToday), DHAKA_TZ);
  return { from, to };
}

/**
 * Get the UTC range for a specific day in Dhaka time.
 * @param dhakaDate — a Date representing the desired day in Dhaka local time
 */
export function getDhakaDay(dhakaDate: Date): { from: Date; to: Date } {
  const from = fromZonedTime(startOfDay(dhakaDate), DHAKA_TZ);
  const to = fromZonedTime(endOfDay(dhakaDate), DHAKA_TZ);
  return { from, to };
}

/**
 * Get the UTC range for a calendar month in Dhaka time.
 * "This month" = 1st day → last day of the selected month. NOT rolling 30 days.
 * @param dhakaDate — any date within the desired month in Dhaka local time
 */
export function getDhakaMonth(dhakaDate: Date): { from: Date; to: Date } {
  const from = fromZonedTime(startOfMonth(dhakaDate), DHAKA_TZ);
  const to = fromZonedTime(endOfMonth(dhakaDate), DHAKA_TZ);
  return { from, to };
}

/**
 * Get the UTC range for a week in Dhaka time.
 * Week starts on Saturday (weekStartsOn: 6) — conventional in Bangladesh.
 * @param dhakaDate — any date within the desired week in Dhaka local time
 */
export function getDhakaWeek(dhakaDate: Date): { from: Date; to: Date } {
  const from = fromZonedTime(
    startOfWeek(dhakaDate, { weekStartsOn: 6 }),
    DHAKA_TZ
  );
  const to = fromZonedTime(
    endOfWeek(dhakaDate, { weekStartsOn: 6 }),
    DHAKA_TZ
  );
  return { from, to };
}

/**
 * Format a date as "YYYY-MM-DD" in Dhaka local time (for date inputs).
 */
export function toDhakaDateString(utcDate: Date): string {
  const dhaka = toZonedTime(utcDate, DHAKA_TZ);
  return format(dhaka, "yyyy-MM-dd");
}

/**
 * Parse a "YYYY-MM-DD" string as the start of that day in Dhaka time, returning UTC.
 */
export function parseDhakaDateString(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  const dhakaDate = new Date(year, month - 1, day, 0, 0, 0);
  return fromZonedTime(dhakaDate, DHAKA_TZ);
}
