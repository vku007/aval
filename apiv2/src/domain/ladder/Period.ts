import { ValidationError } from '../../shared/errors/index.js';

export type Clock = 'day' | 'week' | 'season';

export interface PeriodWindow {
  clock: Clock;
  periodKey: string;
  /** Inclusive UTC instant, milliseconds. */
  startAt: number;
  /** Exclusive UTC instant, milliseconds. This is `resetAt`. */
  endAt: number;
}

const MS_PER_DAY = 86_400_000;
const CLOCKS: readonly Clock[] = ['day', 'week', 'season'];

/**
 * Day, ISO week, and calendar quarter containing `now`.
 * Boundaries are UTC. The week key uses the ISO week-year.
 */
export function periodAt(now: number, clock: Clock): PeriodWindow {
  assertNow(now);
  assertClock(clock);
  if (clock === 'day') {
    return dayWindow(now);
  }
  if (clock === 'week') {
    return weekWindow(now);
  }
  return seasonWindow(now);
}

/** The window immediately before `window`. Its `endAt` is `window.startAt`. */
export function previousPeriod(window: PeriodWindow): PeriodWindow {
  if (!window || typeof window !== 'object') {
    throw new ValidationError('period window is required');
  }
  assertClock(window.clock);
  if (!Number.isInteger(window.startAt)) {
    throw new ValidationError('period startAt must be an integer');
  }
  return periodAt(window.startAt - 1, window.clock);
}

function dayWindow(now: number): PeriodWindow {
  const index = Math.floor(now / MS_PER_DAY);
  const startAt = index * MS_PER_DAY;
  const date = civilFromDays(index);
  return {
    clock: 'day',
    periodKey: dateKey(date.y, date.m, date.d),
    startAt,
    endAt: startAt + MS_PER_DAY
  };
}

function weekWindow(now: number): PeriodWindow {
  const index = Math.floor(now / MS_PER_DAY);
  // 1970-01-01 is Thursday, three days after Monday.
  const monday = index - mod(index + 3, 7);
  const thursday = civilFromDays(monday + 3);
  const isoYear = thursday.y;
  const jan4 = daysFromCivil(isoYear, 1, 4);
  const week1Monday = jan4 - mod(jan4 + 3, 7);
  const week = Math.round((monday - week1Monday) / 7) + 1;
  const startAt = monday * MS_PER_DAY;
  return {
    clock: 'week',
    periodKey: `${isoYear}-W${pad(week, 2)}`,
    startAt,
    endAt: startAt + 7 * MS_PER_DAY
  };
}

function seasonWindow(now: number): PeriodWindow {
  const date = civilFromDays(Math.floor(now / MS_PER_DAY));
  const quarter = Math.floor((date.m - 1) / 3) + 1;
  const startMonth = (quarter - 1) * 3 + 1;
  const startAt = daysFromCivil(date.y, startMonth, 1) * MS_PER_DAY;
  const endMonth = startMonth + 3;
  const endAt = (endMonth > 12 ? daysFromCivil(date.y + 1, 1, 1) : daysFromCivil(date.y, endMonth, 1)) * MS_PER_DAY;
  return {
    clock: 'season',
    periodKey: `${date.y}-Q${quarter}`,
    startAt,
    endAt
  };
}

function assertNow(now: number): void {
  if (typeof now !== 'number' || !Number.isInteger(now)) {
    throw new ValidationError('now must be an integer number of UTC milliseconds');
  }
}

function assertClock(clock: Clock): void {
  if (!CLOCKS.includes(clock)) {
    throw new ValidationError(`Unknown clock: ${String(clock)}`);
  }
}

function dateKey(y: number, m: number, d: number): string {
  return `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`;
}

function pad(n: number, width: number): string {
  return String(Math.trunc(n)).padStart(width, '0');
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** Toward-zero division, matching the civil-date integer formulas. */
function div(a: number, b: number): number {
  return Math.trunc(a / b);
}

/**
 * Gregorian year, month (1–12), and day from days since 1970-01-01.
 * Howard Hinnant's public-domain `civil_from_days`.
 */
function civilFromDays(z: number): { y: number; m: number; d: number } {
  let days = z + 719468;
  const era = days >= 0 ? div(days, 146097) : div(days - 146096, 146097);
  const doe = days - era * 146097;
  const yoe = div(doe - div(doe, 1460) + div(doe, 36524) - div(doe, 146096), 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + div(yoe, 4) - div(yoe, 100));
  const mp = div(5 * doy + 2, 153);
  const d = doy - div(153 * mp + 2, 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: y + (m <= 2 ? 1 : 0), m, d };
}

/** Days since 1970-01-01. Howard Hinnant's public-domain `days_from_civil`. */
function daysFromCivil(y: number, m: number, d: number): number {
  const year = y - (m <= 2 ? 1 : 0);
  const era = year >= 0 ? div(year, 400) : div(year - 399, 400);
  const yoe = year - era * 400;
  const doy = div(153 * (m > 2 ? m - 3 : m + 9) + 2, 5) + d - 1;
  const doe = yoe * 365 + div(yoe, 4) - div(yoe, 100) + doy;
  return era * 146097 + doe - 719468;
}
