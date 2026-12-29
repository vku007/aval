import { describe, expect, it } from 'vitest';
import { periodAt, previousPeriod } from './Period.js';
import { ValidationError } from '../../shared/errors/index.js';

const DAY = 86_400_000;

describe('Period', () => {
  it('places 2026-12-13 12:00 UTC on that day, week 50, and season 4', () => {
    const now = Date.UTC(2026, 11, 13, 12, 0, 0, 0);

    const day = periodAt(now, 'day');
    expect(day).toEqual({
      clock: 'day',
      periodKey: '2026-12-13',
      startAt: Date.UTC(2026, 11, 13),
      endAt: Date.UTC(2026, 11, 14)
    });

    const week = periodAt(now, 'week');
    expect(week).toEqual({
      clock: 'week',
      periodKey: '2026-W50',
      startAt: Date.UTC(2026, 11, 7),
      endAt: Date.UTC(2026, 11, 14)
    });
    expect(new Date(week.startAt).getUTCDay()).toBe(1);

    const season = periodAt(now, 'season');
    expect(season).toEqual({
      clock: 'season',
      periodKey: '2026-Q4',
      startAt: Date.UTC(2026, 9, 1),
      endAt: Date.UTC(2027, 0, 1)
    });
  });

  it('keeps 1 Jan 2027 in ISO week 2026-W53 and season 2027-Q1', () => {
    const now = Date.UTC(2027, 0, 1, 12, 0, 0, 0);

    expect(periodAt(now, 'day')).toEqual({
      clock: 'day',
      periodKey: '2027-01-01',
      startAt: Date.UTC(2027, 0, 1),
      endAt: Date.UTC(2027, 0, 2)
    });

    const week = periodAt(now, 'week');
    expect(week).toEqual({
      clock: 'week',
      periodKey: '2026-W53',
      startAt: Date.UTC(2026, 11, 28),
      endAt: Date.UTC(2027, 0, 4)
    });
    expect(new Date(week.startAt).getUTCDay()).toBe(1);

    expect(periodAt(now, 'season')).toEqual({
      clock: 'season',
      periodKey: '2027-Q1',
      startAt: Date.UTC(2027, 0, 1),
      endAt: Date.UTC(2027, 3, 1)
    });
  });

  it('keeps 31 Dec 2020 in week 2020-W53 and season 2020-Q4', () => {
    const now = Date.UTC(2020, 11, 31, 12, 0, 0, 0);

    expect(periodAt(now, 'day').periodKey).toBe('2020-12-31');
    expect(periodAt(now, 'day').endAt).toBe(Date.UTC(2021, 0, 1));

    const week = periodAt(now, 'week');
    expect(week.periodKey).toBe('2020-W53');
    expect(week.startAt).toBe(Date.UTC(2020, 11, 28));
    expect(week.endAt).toBe(Date.UTC(2021, 0, 4));
    expect(new Date(week.startAt).getUTCDay()).toBe(1);

    expect(periodAt(now, 'season')).toEqual({
      clock: 'season',
      periodKey: '2020-Q4',
      startAt: Date.UTC(2020, 9, 1),
      endAt: Date.UTC(2021, 0, 1)
    });
  });

  it('starts season 2026-Q4 at 1 Oct 2026 and ends at 1 Jan 2027', () => {
    const start = Date.UTC(2026, 9, 1);
    expect(periodAt(start, 'season')).toEqual({
      clock: 'season',
      periodKey: '2026-Q4',
      startAt: start,
      endAt: Date.UTC(2027, 0, 1)
    });
    expect(periodAt(start - 1, 'season').periodKey).toBe('2026-Q3');
  });

  it('treats endAt as the exclusive boundary', () => {
    const day = periodAt(Date.UTC(2026, 11, 13, 12), 'day');
    expect(periodAt(day.endAt - 1, 'day').periodKey).toBe('2026-12-13');
    expect(periodAt(day.endAt, 'day').periodKey).toBe('2026-12-14');

    const week = periodAt(Date.UTC(2026, 11, 13, 12), 'week');
    expect(week.endAt - week.startAt).toBe(7 * DAY);
    expect(periodAt(week.endAt, 'week').periodKey).toBe('2026-W51');

    const season = periodAt(Date.UTC(2026, 9, 1), 'season');
    expect(periodAt(season.endAt, 'season').periodKey).toBe('2027-Q1');
  });

  it('steps back one window, including across the year', () => {
    const day = periodAt(Date.UTC(2027, 0, 1, 12), 'day');
    const previousDay = previousPeriod(day);
    expect(previousDay.periodKey).toBe('2026-12-31');
    expect(previousDay.endAt).toBe(day.startAt);

    const week = periodAt(Date.UTC(2027, 0, 1, 12), 'week');
    const previousWeek = previousPeriod(week);
    expect(previousWeek.periodKey).toBe('2026-W52');
    expect(previousWeek.endAt).toBe(week.startAt);
    expect(previousWeek.startAt).toBe(Date.UTC(2026, 11, 21));

    const season = periodAt(Date.UTC(2027, 0, 1, 12), 'season');
    const previousSeason = previousPeriod(season);
    expect(previousSeason).toEqual({
      clock: 'season',
      periodKey: '2026-Q4',
      startAt: Date.UTC(2026, 9, 1),
      endAt: Date.UTC(2027, 0, 1)
    });
  });

  it('names the first ISO week of 2026 from the Thursday', () => {
    const week = periodAt(Date.UTC(2026, 0, 1, 12), 'week');
    expect(week.periodKey).toBe('2026-W01');
    expect(week.startAt).toBe(Date.UTC(2025, 11, 29));
    expect(new Date(week.startAt).getUTCDay()).toBe(1);
  });

  it('names a leap day', () => {
    const day = periodAt(Date.UTC(2024, 1, 29, 12), 'day');
    expect(day.periodKey).toBe('2024-02-29');
    expect(day.endAt).toBe(Date.UTC(2024, 2, 1));
    expect(periodAt(Date.UTC(2024, 1, 29, 12), 'season').periodKey).toBe('2024-Q1');
  });

  it('rejects a non-integer instant and an unknown clock', () => {
    expect(() => periodAt(1.5, 'day')).toThrow(ValidationError);
    expect(() => periodAt(Date.UTC(2026, 11, 13), 'month' as 'day')).toThrow(ValidationError);
  });
});
