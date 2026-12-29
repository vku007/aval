import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LadderService, type LadderUserRepository } from './LadderService.js';
import { loadConfig } from '../../config/environment.js';
import { CHAPTER_I } from '../../domain/campaign/ChapterI.js';
import { User } from '../../domain/entity/User.js';
import { foldBoard, type VictoryFact } from '../../domain/ladder/Board.js';
import { rewardedBoardIds } from '../../domain/ladder/Boards.js';
import { periodAt, previousPeriod, type Clock, type PeriodWindow } from '../../domain/ladder/Period.js';
import type { PeriodFile } from '../../domain/ladder/PeriodFile.js';
import { bestStanding, boardChase, closestChase, type OpenBoard } from '../../domain/ladder/Standing.js';
import { PlayerInventory } from '../../domain/player/PlayerInventory.js';
import type { PersonalBests } from '../../domain/player/PersonalBests.js';
import { medalId, PlayerMedal } from '../../domain/player/PlayerMedal.js';
import { FileLadderRepository } from '../../infrastructure/persistence/FileLadderRepository.js';
import { FileUserRepository } from '../../infrastructure/persistence/FileUserRepository.js';
import { LocalJsonStore } from '../../infrastructure/persistence/LocalJsonStore.js';
import { NotFoundError, PreconditionFailedError, ValidationError } from '../../shared/errors/index.js';

const NOW = Date.UTC(2026, 11, 13, 12, 0, 0);

describe('LadderService', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    if (dir) await rm(dir, { recursive: true, force: true });
    dir = '';
  });

  it('writes results once and sets granted only after the user save', async () => {
    const { service, ladders, users } = await boot();
    await ensureUser(users, 'ada');
    const week = rewind('week', 1);
    await writePeriod(ladders, week, [fact('ada', { instanceId: 'week-ada', total: 40 })]);

    const events: string[] = [];
    const snapshots: PeriodFile[] = [];
    const savePeriod = ladders.savePeriod.bind(ladders);
    const saveUser = users.save.bind(users);
    vi.spyOn(ladders, 'savePeriod').mockImplementation(async (file, etag) => {
      snapshots.push(structuredClone(file));
      const granted = file.results.length > 0 && file.results.every(result => result.granted);
      events.push(granted ? 'granted' : 'ungranted');
      return savePeriod(file, etag);
    });
    vi.spyOn(users, 'save').mockImplementation(async (user, opts) => {
      const mid = await ladders.loadPeriod(week.periodKey);
      expect(mid?.file.closed).toBe(true);
      expect(mid?.file.results.every(result => result.granted === false)).toBe(true);
      events.push('user');
      return saveUser(user, opts);
    });

    await service.summary('ada');
    expect(events[0]).toBe('ungranted');
    expect(events.at(-1)).toBe('granted');
    expect(events.filter(event => event === 'user').length).toBeGreaterThan(0);
    expect(events.indexOf('user')).toBeLessThan(events.lastIndexOf('granted'));
    expect(signature(snapshots[0])).toEqual(signature(snapshots[1]));
    const closed = await ladders.loadPeriod(week.periodKey);
    expect(closed?.file.closed).toBe(true);
    expect(closed?.file.facts).toHaveLength(1);
    expect(closed?.file.results.every(result => result.granted)).toBe(true);

    events.length = 0;
    const historyLength = (await ladders.loadHistory('ada'))?.rows.length ?? 0;
    await service.summary('ada');
    expect(events).toEqual([]);
    expect((await ladders.loadHistory('ada'))?.rows).toHaveLength(historyLength);

    vi.restoreAllMocks();
    const loaded = await ladders.loadPeriod(week.periodKey);
    await ladders.savePeriod({
      ...loaded!.file,
      facts: [...loaded!.file.facts, fact('late', { instanceId: 'late', total: 999999 })]
    }, loaded!.etag);
    await service.summary('ada');
    const after = await ladders.loadPeriod(week.periodKey);
    expect(after?.file.results.some(result => result.playerId === 'late')).toBe(false);
    expect(after?.file.results).toHaveLength(loaded!.file.results.length);
  });

  it('walks across a missing week and still closes an older open week inside eight keys', async () => {
    const { service, ladders } = await boot();
    const weeks = rewindMany('week', 9);
    const days = rewindMany('day', 2);
    await writePeriod(ladders, weeks[1], [fact('ghost', { instanceId: 'old-week' })]);
    await writePeriod(ladders, weeks[7], [fact('ghost', { instanceId: 'eighth' })]);
    await writePeriod(ladders, weeks[8], [fact('ghost', { instanceId: 'ninth' })]);
    await writePeriod(ladders, days[0], [fact('ghost', { instanceId: 'ahead' })], NOW + 86_400_000);
    await writePeriod(ladders, days[1], [fact('ghost', { instanceId: 'older-day' })]);

    await service.summary('ada');

    expect(await ladders.loadPeriod(weeks[0].periodKey)).toBeNull();
    expect((await ladders.loadPeriod(weeks[1].periodKey))?.file.closed).toBe(true);
    expect((await ladders.loadPeriod(weeks[7].periodKey))?.file.closed).toBe(true);
    expect((await ladders.loadPeriod(weeks[8].periodKey))?.file.closed).toBe(false);
    expect((await ladders.loadPeriod(weeks[8].periodKey))?.file.results).toEqual([]);
    expect((await ladders.loadPeriod(days[0].periodKey))?.file.closed).toBe(false);
    expect((await ladders.loadPeriod(days[0].periodKey))?.file.results).toEqual([]);
    expect((await ladders.loadPeriod(days[1].periodKey))?.file.closed).toBe(true);
  });

  it('closes the previous day, week, and season on one summary read', async () => {
    const { service, ladders, users } = await boot();
    await ensureUser(users, 'ada');
    const day = rewind('day', 1);
    const week = rewind('week', 1);
    const season = rewind('season', 1);
    await writePeriod(ladders, day, [fact('ada', { instanceId: 'd' })]);
    await writePeriod(ladders, week, [fact('ada', { instanceId: 'w' })]);
    await writePeriod(ladders, season, [fact('ada', { instanceId: 's' })]);

    await service.summary('ada');

    expect((await ladders.loadPeriod(day.periodKey))?.file.closed).toBe(true);
    expect((await ladders.loadPeriod(week.periodKey))?.file.closed).toBe(true);
    expect((await ladders.loadPeriod(season.periodKey))?.file.closed).toBe(true);
    expect(await ladders.loadPeriod(periodAt(NOW, 'day').periodKey)).toBeNull();
    expect(await ladders.loadPeriod(periodAt(NOW, 'week').periodKey)).toBeNull();
    expect(await ladders.loadPeriod(periodAt(NOW, 'season').periodKey)).toBeNull();
  });

  it('gives the caller one gold medal and one history row for top 10% of 40, and a second read adds neither', async () => {
    const { service, ladders, users } = await boot();
    const season = rewind('season', 1);
    const ids = ['ada'];
    const facts: VictoryFact[] = [];
    for (let place = 1; place <= 40; place += 1) {
      const playerId = place === 4 ? 'ada' : `p${String(place).padStart(2, '0')}`;
      if (playerId !== 'ada') ids.push(playerId);
      facts.push(fact(playerId, {
        instanceId: `s-${playerId}`,
        definitionId: 'unpublished',
        total: 1000 - place,
        finishedAt: place
      }));
    }
    await ensureUsers(users, ids);
    await writePeriod(ladders, season, facts);

    await service.summary('ada');

    const user = await users.findById('ada');
    expect(user?.inventory.medals).toHaveLength(1);
    const medal = user?.inventory.medals[0];
    expect(medal?.madeOf).toBe('Gold');
    expect(medal?.weight).toBe(1);
    expect(medal?.createdTime).toBe(NOW);
    expect(medal?.id).toBe(medalId(`${season.periodKey}-score/global/season-ada`));
    expect(medal?.source).toEqual({
      type: 'ladder',
      ladderId: 'score/global/season',
      periodKey: season.periodKey,
      rank: 4,
      topPercent: 10,
      bracket: 'top10'
    });
    const history = await service.history('ada');
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      playerId: 'ada',
      ladderId: 'score/global/season',
      periodKey: season.periodKey,
      endedAt: season.endAt,
      rank: 4,
      n: 40,
      topPercent: 10,
      bracket: 'top10'
    });
    const closed = await ladders.loadPeriod(season.periodKey);
    expect(closed?.file.results.filter(result => result.playerId === 'ada')).toHaveLength(1);

    await service.summary('ada');
    expect((await users.findById('ada'))?.inventory.medals).toHaveLength(1);
    expect((await ladders.loadHistory('ada'))?.rows).toHaveLength(1);
  });

  it('writes a history row and no medal when fewer than 10 players finished', async () => {
    const { service, ladders, users } = await boot();
    const season = rewind('season', 1);
    const ids = Array.from({ length: 9 }, (_, index) => (index === 0 ? 'ada' : `p${index}`));
    await ensureUsers(users, ids);
    await writePeriod(ladders, season, ids.map((playerId, index) => fact(playerId, {
      instanceId: `n-${playerId}`,
      definitionId: 'unpublished',
      total: 100 - index
    })));

    await service.summary('ada');

    expect((await users.findById('ada'))?.inventory.medals).toEqual([]);
    const history = await service.history('ada');
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ bracket: null, n: 9, playerId: 'ada' });
    const closed = await ladders.loadPeriod(season.periodKey);
    expect(closed?.file.results.find(result => result.playerId === 'ada')).toMatchObject({
      bracket: null,
      granted: true
    });

    await service.summary('ada');
    expect((await users.findById('ada'))?.inventory.medals).toEqual([]);
    expect((await ladders.loadHistory('ada'))?.rows).toHaveLength(1);
  });

  it('mints nothing for silver, records, chapter-day score, or season campaigns', async () => {
    const { service, ladders, users } = await boot();
    const day = rewind('day', 1);
    const season = rewind('season', 1);
    const ids = ['ada', ...Array.from({ length: 9 }, (_, index) => `q${index}`)];
    await ensureUsers(users, ids);
    const facts = (prefix: string) => ids.map((playerId, index) => fact(playerId, {
      instanceId: `${prefix}-${playerId}`,
      total: 500 - index,
      silver: 4,
      copper: 2,
      turns: 12 + index
    }));
    await writePeriod(ladders, day, facts('day'));
    await writePeriod(ladders, season, facts('season'));

    await service.summary('ada');

    const dayFile = await ladders.loadPeriod(day.periodKey);
    const seasonFile = await ladders.loadPeriod(season.periodKey);
    expect(new Set(dayFile?.file.results.map(result => result.ladderId))).toEqual(new Set([
      'score/global/day',
      'campaigns/global/day'
    ]));
    expect(new Set(seasonFile?.file.results.map(result => result.ladderId))).toEqual(new Set([
      'score/global/season',
      'score/chapter/chapter-i/season'
    ]));
    const medals = (await users.findById('ada'))?.inventory.medals ?? [];
    expect(medals.map(medal => medal.source.type === 'ladder' ? medal.source.ladderId : '').sort()).toEqual([
      'campaigns/global/day',
      'score/chapter/chapter-i/season',
      'score/global/day',
      'score/global/season'
    ]);
    const historyIds = (await ladders.loadHistory('ada'))?.rows.map(row => row.ladderId) ?? [];
    expect(historyIds.some(id => id.startsWith('silver/') || id.startsWith('record/'))).toBe(false);
    expect(historyIds).not.toContain('score/chapter/chapter-i/day');
    expect(historyIds).not.toContain('campaigns/global/season');
  });

  it('leaves the 26th other participant ungranted until the next read', async () => {
    const { service, ladders, users } = await boot();
    const season = rewind('season', 1);
    const others = Array.from({ length: 27 }, (_, index) => `other-${String(index + 1).padStart(2, '0')}`);
    await ensureUsers(users, ['ada', ...others]);
    const facts = [
      fact('ada', { instanceId: 'ada', definitionId: 'unpublished', total: 20_000 }),
      ...others.map((playerId, index) => fact(playerId, {
        instanceId: playerId,
        definitionId: 'unpublished',
        total: 5_000 - index
      }))
    ];
    await writePeriod(ladders, season, facts);

    await service.summary('ada');

    const first = await ladders.loadPeriod(season.periodKey);
    const pending = first?.file.results.filter(result => result.playerId !== 'ada' && !result.granted) ?? [];
    const written = first?.file.results.filter(result => result.playerId !== 'ada' && result.granted) ?? [];
    expect(written).toHaveLength(25);
    expect(pending.map(result => result.playerId)).toEqual(['other-26', 'other-27']);
    expect(await ladders.loadHistory('other-25')).not.toBeNull();
    expect(await ladders.loadHistory('other-26')).toBeNull();
    expect((await users.findById('ada'))?.inventory.medals).toHaveLength(1);
    expect((await ladders.loadHistory('ada'))?.rows).toHaveLength(1);

    await service.summary('ada');

    const second = await ladders.loadPeriod(season.periodKey);
    expect(second?.file.results.every(result => result.granted)).toBe(true);
    expect(await ladders.loadHistory('other-26')).not.toBeNull();
    expect((await users.findById('ada'))?.inventory.medals).toHaveLength(1);
    expect((await ladders.loadHistory('ada'))?.rows).toHaveLength(1);
  });

  it('keeps a failed user save ungranted and does not write a second history row', async () => {
    const attempts: User[] = [];
    const { service, ladders } = await boot({
      async findById(id: string) {
        return User.create(id, 'Ada Lovelace', 1, undefined, { etag: `etag-${id}` });
      },
      async save(user: User) {
        attempts.push(user);
        throw new PreconditionFailedError('stuck');
      }
    });
    const season = rewind('season', 1);
    const ids = ['ada', ...Array.from({ length: 9 }, (_, index) => `p${index}`)];
    await writePeriod(ladders, season, ids.map((playerId, index) => fact(playerId, {
      instanceId: `f-${playerId}`,
      definitionId: 'unpublished',
      total: 1000 - index
    })));

    await service.summary('ada');

    const callerSaves = attempts.filter(user => user.id === 'ada');
    expect(callerSaves).toHaveLength(2);
    expect(callerSaves[0]?.inventory.medals).toHaveLength(1);
    expect(callerSaves[0]?.inventory.medals[0]?.madeOf).toBe('Gold');
    const closed = await ladders.loadPeriod(season.periodKey);
    expect(closed?.file.closed).toBe(true);
    expect(closed?.file.results.every(result => result.granted === false)).toBe(true);
    expect((await ladders.loadHistory('ada'))?.rows).toHaveLength(1);

    await service.summary('ada');
    expect(attempts.filter(user => user.id === 'ada')).toHaveLength(4);
    expect((await ladders.loadHistory('ada'))?.rows).toHaveLength(1);
    expect((await ladders.loadPeriod(season.periodKey))?.file.results.every(result => result.granted === false)).toBe(true);
  });

  it('caps other grants at 25 results across the day and season files', async () => {
    const { service, ladders, users } = await boot();
    const day = rewind('day', 1);
    const season = rewind('season', 1);
    const dayIds = Array.from({ length: 20 }, (_, index) => `day-${String(index + 1).padStart(2, '0')}`);
    const seasonIds = Array.from({ length: 10 }, (_, index) => `sea-${String(index + 1).padStart(2, '0')}`);
    await ensureUsers(users, ['ada', ...dayIds, ...seasonIds]);
    await writePeriod(ladders, day, dayIds.map((playerId, index) => fact(playerId, {
      instanceId: `d-${playerId}`,
      definitionId: 'unpublished',
      total: 1000 - index,
      finishedAt: index + 1
    })));
    await writePeriod(ladders, season, seasonIds.map((playerId, index) => fact(playerId, {
      instanceId: `s-${playerId}`,
      definitionId: 'unpublished',
      total: 800 - index
    })));

    await service.summary('ada');
    expect(await grantedCount(ladders, day.periodKey)).toBe(25);
    expect(await grantedCount(ladders, season.periodKey)).toBe(0);

    await service.summary('ada');
    expect(await grantedCount(ladders, day.periodKey)).toBe(40);
    expect(await grantedCount(ladders, season.periodKey)).toBe(10);
  });

  it('returns an empty standing and the empty week chase when the player has no score', async () => {
    const { service } = await boot();
    const summary = await service.summary('ada');
    const weekEnd = periodAt(NOW, 'week').endAt;
    expect(summary.serverNow).toBe(NOW);
    expect(summary.standing).toBeNull();
    expect(summary.closestChase).toEqual(closestChase('ada', [], weekEnd));
    expect(summary.closestChase).toMatchObject({ kind: 'empty', period: 'week', resetAt: weekEnd });
    expect(summary.weeklyChase).toEqual(summary.closestChase);
    expect(summary.activity).toEqual({
      count: 0,
      topPercent: null,
      tied: false,
      resetAt: periodAt(NOW, 'day').endAt
    });
    expect(summary.valuableMedal).toBeNull();
  });

  it('matches bestStanding and closestChase, and keeps weeklyChase on the week score board', async () => {
    const { service, ladders, users } = await boot();
    const mastery = new PlayerMedal(medalId('time-gold'), 'Gold', 1, 2, {
      type: 'mastery',
      definitionId: 'chapter-i',
      metric: 'time',
      threshold: 14
    });
    const older = new PlayerMedal(medalId('old-ladder'), 'Silver', 1, 50, {
      type: 'ladder',
      ladderId: 'score/global/week',
      periodKey: '2020-W01',
      rank: 3,
      topPercent: 40,
      bracket: 'top50'
    });
    await ensureUser(users, 'ada', {
      inventory: PlayerInventory.empty().addMedal(older).addMedal(mastery)
    });
    const day = periodAt(NOW, 'day');
    const week = periodAt(NOW, 'week');
    await writePeriod(ladders, day, ranked('day', [
      ['p1', 100], ['p2', 99], ['p3', 98], ['p4', 97], ['p5', 96],
      ['ada', 95], ['p7', 94], ['p8', 93], ['p9', 92], ['p10', 91]
    ]));
    await writePeriod(ladders, week, ranked('week', [
      ['p1', 300], ['p2', 299], ['p3', 298], ['p4', 297], ['p5', 296],
      ['p6', 295], ['p7', 294], ['p8', 293], ['p9', 292], ['ada', 100]
    ]));

    const summary = await service.summary('ada');
    const boards = await openBoards(ladders);
    expect(summary.serverNow).toBe(NOW);
    expect(summary.standing).toEqual(bestStanding('ada', boards));
    expect(summary.closestChase).toEqual(closestChase('ada', boards, week.endAt));
    expect(summary.standing).toMatchObject({
      boardId: 'campaigns/global',
      period: 'week',
      topPercent: 10,
      definitionId: null
    });
    expect(summary.closestChase).toMatchObject({
      kind: 'bracket',
      period: 'day',
      boardId: 'score/global',
      bracket: 50,
      gap: 1
    });
    const weekScore = boards.find(board => board.clock === 'week' && board.boardId === 'score/global');
    expect(summary.weeklyChase).toEqual(boardChase('ada', weekScore!));
    expect(summary.weeklyChase.boardId).toBe('score/global');
    expect(summary.weeklyChase.period).toBe('week');
    expect(summary.activity).toEqual({
      count: 1,
      topPercent: 10,
      tied: true,
      resetAt: day.endAt
    });
    const stored = await users.findById('ada');
    expect(summary.valuableMedal).toEqual(stored?.inventory.mostValuable());
    expect(summary.valuableMedal).toEqual({
      type: 'mastery',
      madeOf: 'Gold',
      periodKey: null,
      boardId: null,
      definitionId: 'chapter-i',
      metric: 'time',
      threshold: 14,
      count: 1
    });
    expect((await ladders.loadPeriod(week.periodKey))?.file.closed).toBe(false);
  });

  it('returns the stored names around the player, and rank 1 with two below', async () => {
    const { service, ladders, users } = await boot();
    await ensureUser(users, 'ada', { name: 'Real Name' });
    const week = periodAt(NOW, 'week');
    const day = periodAt(NOW, 'day');
    await writePeriod(ladders, week, [
      fact('p1', { instanceId: 'w1', name: 'N1', total: 50, finishedAt: 1 }),
      fact('p2', { instanceId: 'w2', name: 'N2', total: 40, finishedAt: 2 }),
      fact('ada', { instanceId: 'w3', name: 'Stored Ada', total: 30, finishedAt: 3 }),
      fact('p4', { instanceId: 'w4', name: 'N4', total: 20, finishedAt: 4 }),
      fact('p5', { instanceId: 'w5', name: 'N5', total: 10, finishedAt: 5 })
    ]);
    await writePeriod(ladders, day, [
      fact('ada', { instanceId: 'd1', name: 'Stored Ada', total: 90 }),
      fact('p2', { instanceId: 'd2', name: 'Second', total: 40 }),
      fact('p3', { instanceId: 'd3', name: 'Third', total: 10 })
    ]);

    const window = await service.board('ada', 'score/global', 'week');
    expect(window.neighbors).toEqual([
      { playerId: 'p1', name: 'N1', value: 50, rank: 1 },
      { playerId: 'p2', name: 'N2', value: 40, rank: 2 },
      { playerId: 'ada', name: 'Stored Ada', value: 30, rank: 3 },
      { playerId: 'p4', name: 'N4', value: 20, rank: 4 },
      { playerId: 'p5', name: 'N5', value: 10, rank: 5 }
    ]);
    expect(window.rewarded).toBe(true);
    expect(window.chase?.boardId).toBe('score/global');
    expect(window.resetAt).toBe(week.endAt);
    expect(window.serverNow).toBe(NOW);

    const top = await service.board('ada', 'score/global', 'day');
    expect(top.neighbors.map(row => row.playerId)).toEqual(['ada', 'p2', 'p3']);
    expect(top.neighbors.map(row => row.name)).toEqual(['Stored Ada', 'Second', 'Third']);
    expect(top.rank).toBe(1);

    const silver = await service.board('ada', 'silver/global', 'week');
    expect(silver.rewarded).toBe(false);
    expect(silver.chase).toBeNull();
    expect(silver.neighbors.map(row => row.name)).toContain('Stored Ada');
    expect(silver.neighbors.map(row => row.name)).not.toContain('Real Name');

    const empty = await service.board('ada', 'record/chapter/chapter-i/time', 'season');
    expect(empty.n).toBe(0);
    expect(empty.neighbors).toEqual([]);
    expect(empty.rank).toBeNull();
    expect(empty.topPercent).toBeNull();
    expect(empty.value).toBeNull();
    expect(empty.chase).toBeNull();

    await expect(service.board('ada', 'not-a-board')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('sorts history by endedAt descending and then ladderId', async () => {
    const { service, ladders, users } = await boot();
    await ensureUser(users, 'ada');
    expect(await service.history('ada')).toEqual([]);
    const day = rewind('day', 1);
    const week = rewind('week', 1);
    await writePeriod(ladders, day, [fact('ada', { instanceId: 'day-ada', total: 10 })]);
    await writePeriod(ladders, week, [fact('ada', { instanceId: 'week-ada', total: 10 })]);

    const rows = await service.history('ada');
    expect(rows.map(row => row.ladderId)).toEqual([
      'campaigns/global/day',
      'score/global/day',
      'campaigns/global/week',
      'score/chapter/chapter-i/week',
      'score/global/week'
    ]);
    expect(day.endAt).toBeGreaterThan(week.endAt);
    expect(rows.slice(0, 2).every(row => row.endedAt === day.endAt)).toBe(true);
    expect(rows.slice(2).every(row => row.endedAt === week.endAt)).toBe(true);
  });

  it('returns chapter records, weekly chase, and 404 for an unknown definition', async () => {
    const { service, ladders, users } = await boot();
    const timeGold = new PlayerMedal(medalId('time-gold'), 'Gold', 1, 3, {
      type: 'mastery', definitionId: 'chapter-i', metric: 'time', threshold: 14
    });
    const timeSilver = new PlayerMedal(medalId('time-silver'), 'Silver', 1, 2, {
      type: 'mastery', definitionId: 'chapter-i', metric: 'time', threshold: 16
    });
    const scoreSilver = new PlayerMedal(medalId('score-silver'), 'Silver', 1, 1, {
      type: 'mastery', definitionId: 'chapter-i', metric: 'score', threshold: 500
    });
    const bests: PersonalBests = {
      'chapter-i': {
        time: { value: 15, instanceId: 'life-time', finishedAt: 10 },
        score: { value: 800, instanceId: 'life-score', finishedAt: 11 }
      }
    };
    await ensureUser(users, 'ada', {
      inventory: PlayerInventory.empty().addMedal(timeSilver).addMedal(timeGold).addMedal(scoreSilver),
      personalBests: bests
    });
    await ensureUser(users, 'bea', { name: 'Bea Player' });
    const season = periodAt(NOW, 'season');
    await writePeriod(ladders, rewind('season', 1), [
      fact('ada', { instanceId: 'old-fast', turns: 5, total: 1 })
    ]);
    await writePeriod(ladders, season, [
      fact('ada', { instanceId: 'ada-season', turns: 12, total: 400, silver: 2, copper: 1, finishedAt: 100 }),
      fact('bea', { instanceId: 'bea-season', turns: 12, total: 900, silver: 2, copper: 0, finishedAt: 90 })
    ]);

    const body = await service.chapter('ada', 'chapter-i');
    expect(body.serverNow).toBe(NOW);
    expect(body.weekly).toBeNull();
    expect(body.weeklyResetAt).toBe(periodAt(NOW, 'week').endAt);
    expect(body.records).toEqual([
      { metric: 'time', you: 15, seasonBest: 12, tied: true, goldAt: 14, silverAt: 16, held: 'Gold' },
      { metric: 'score', you: 800, seasonBest: 400, tied: false, goldAt: 1000, silverAt: 500, held: 'Silver' },
      { metric: 'silver', you: null, seasonBest: 2, tied: true, goldAt: 5, silverAt: 3, held: null },
      { metric: 'copper', you: null, seasonBest: 1, tied: false, goldAt: null, silverAt: null, held: null }
    ]);
    expect(CHAPTER_I.mastery?.time).toEqual({ silver: 16, gold: 14 });

    const week = periodAt(NOW, 'week');
    await writePeriod(ladders, week, [
      fact('rival', { instanceId: 'rival', total: 80, finishedAt: 1 }),
      fact('ada', { instanceId: 'ada-week', total: 40, finishedAt: 2 }),
      fact('tail', { instanceId: 'tail', total: 10, finishedAt: 3 })
    ]);
    const again = await service.chapter('ada', 'chapter-i');
    expect(again.weeklyResetAt).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(again, 'weeklyResetAt')).toBe(false);
    const rows = foldBoard([
      fact('rival', { instanceId: 'rival', total: 80, finishedAt: 1 }),
      fact('ada', { instanceId: 'ada-week', total: 40, finishedAt: 2 }),
      fact('tail', { instanceId: 'tail', total: 10, finishedAt: 3 })
    ], 'score/chapter/chapter-i');
    const open: OpenBoard = {
      boardId: 'score/chapter/chapter-i',
      clock: 'week',
      resetAt: week.endAt,
      rows: rows.map(row => ({ playerId: row.playerId, value: row.value, rank: row.rank }))
    };
    expect(again.weekly).toEqual({
      topPercent: 67,
      rank: 2,
      n: 3,
      tied: false,
      resetAt: week.endAt,
      chase: boardChase('ada', open)
    });

    await expect(service.chapter('ada', 'missing')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('keeps lifetime bests on records while the board value follows the requested period', async () => {
    const { service, ladders, users } = await boot();
    await ensureUser(users, 'ada', {
      personalBests: {
        'chapter-i': { time: { value: 15, instanceId: 'life', finishedAt: 1 } }
      }
    });
    await writePeriod(ladders, periodAt(NOW, 'season'), [
      fact('ada', { instanceId: 'season-time', turns: 12, total: 10 })
    ]);
    await writePeriod(ladders, periodAt(NOW, 'week'), [
      fact('ada', { instanceId: 'week-time', turns: 20, total: 10 })
    ]);

    const season = await service.records('ada', 'chapter-i');
    expect(season.period).toBe('season');
    expect(season.records.find(row => row.metric === 'time')).toMatchObject({ you: 15, seasonBest: 12 });
    const week = await service.records('ada', 'chapter-i', 'week');
    expect(week.records.find(row => row.metric === 'time')).toMatchObject({ you: 15, seasonBest: 20 });
    const day = await service.records('ada', 'chapter-i', 'day');
    expect(day.records.map(row => row.metric)).toEqual(['time', 'score', 'silver', 'copper']);
    expect(day.records.find(row => row.metric === 'time')).toMatchObject({ you: 15, seasonBest: null });
    await expect(service.records('ada', 'missing')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('melts a medal or a stack and leaves periods open', async () => {
    const { service, ladders, users } = await boot();
    const medal = new PlayerMedal(medalId('one'), 'Gold', 2, 5, {
      type: 'mastery', definitionId: 'chapter-i', metric: 'time', threshold: 14
    });
    const finishes = [1, 2, 3].map(time => new PlayerMedal(medalId(`run-${time}`), 'Silver', 1, time, {
      type: 'campaign', definitionId: 'chapter-i', instanceId: `run-${time}`
    }));
    let inventory = PlayerInventory.empty().addMedal(medal);
    for (const finish of finishes) inventory = inventory.addMedal(finish);
    const saved = await ensureUser(users, 'ada', { inventory });
    const day = rewind('day', 1);
    await writePeriod(ladders, day, [fact('ada', { instanceId: 'still-open' })]);

    const melted = await service.melt('ada', { medalId: medal.id }, saved.metadata?.etag ?? '');
    expect(melted.inventory.gold).toBe(2);
    expect(melted.inventory.medals.map(entry => entry.id)).toEqual(finishes.map(entry => entry.id));
    expect(melted.etag).toBe((await users.findById('ada'))?.metadata?.etag);
    expect((await ladders.loadPeriod(day.periodKey))?.file.closed).toBe(false);

    const stacked = await service.melt('ada', { stack: 'campaign:chapter-i', count: 3 }, melted.etag);
    expect(stacked.inventory.silver).toBe(3);
    expect(stacked.inventory.medals).toEqual([]);

    const current = await users.findById('ada');
    await expect(service.melt('ada', { medalId: 'medal-missing' }, current?.metadata?.etag ?? ''))
      .rejects.toBeInstanceOf(ValidationError);
    await expect(service.melt('ada', { stack: 'ladder:score', count: 1 }, current?.metadata?.etag ?? ''))
      .rejects.toBeInstanceOf(ValidationError);
    const restored = await users.save(
      current!.withInventory(current!.inventory.addMedal(finishes[0]!)),
      { ifMatch: current?.metadata?.etag }
    );
    await expect(service.melt('ada', { stack: 'campaign:chapter-i', count: 2 }, restored.metadata?.etag ?? ''))
      .rejects.toBeInstanceOf(ValidationError);
    expect((await users.findById('ada'))?.inventory.medals).toHaveLength(1);
    await expect(service.melt('ada', { medalId: finishes[0]!.id }, 'stale-etag'))
      .rejects.toBeInstanceOf(PreconditionFailedError);
    expect((await ladders.loadPeriod(day.periodKey))?.file.closed).toBe(false);
  });

  it('returns the stored inventory without closing a period', async () => {
    const { service, ladders, users } = await boot();
    const medal = new PlayerMedal(medalId('kept'), 'Gold', 2, 5, {
      type: 'mastery', definitionId: 'chapter-i', metric: 'time', threshold: 14
    });
    const saved = await ensureUser(users, 'ada', {
      inventory: PlayerInventory.empty().addMedal(medal)
    });
    const day = rewind('day', 1);
    await writePeriod(ladders, day, [fact('ada', { instanceId: 'still-open' })]);

    const loaded = await service.inventory('ada');
    expect(loaded.inventory.medals.map(entry => entry.id)).toEqual([medal.id]);
    expect(loaded.inventory.gold).toBe(0);
    expect(loaded.etag).toBe(saved.metadata?.etag);
    expect((await ladders.loadPeriod(day.periodKey))?.file.closed).toBe(false);
    await expect(service.inventory('missing')).rejects.toBeInstanceOf(NotFoundError);
  });
});

let dir = '';

async function boot(users?: LadderUserRepository) {
  dir = await mkdtemp(path.join(tmpdir(), 'aval-ladder-'));
  const store = new LocalJsonStore(dir);
  const config = loadConfig();
  const fileUsers = new FileUserRepository(store, config, (id, name, externalId, etag, metadata) =>
    User.create(id, name, externalId, etag, metadata)
  );
  const ladders = new FileLadderRepository(store, config);
  const service = new LadderService(users ?? fileUsers, ladders, { now: () => NOW });
  return { users: fileUsers, ladders, service };
}

async function ensureUser(
  users: FileUserRepository,
  id: string,
  fields?: { name?: string; inventory?: PlayerInventory; personalBests?: PersonalBests }
) {
  let user = User.create(id, fields?.name ?? `Player ${id}`, 1);
  if (fields?.inventory) user = user.withInventory(fields.inventory);
  if (fields?.personalBests) user = user.withPersonalBests(fields.personalBests);
  return users.save(user);
}

async function ensureUsers(users: FileUserRepository, ids: readonly string[]) {
  for (const id of ids) await ensureUser(users, id);
}

function fact(playerId: string, fields: Partial<VictoryFact> & { instanceId?: string } = {}): VictoryFact {
  return {
    instanceId: fields.instanceId ?? `fact-${playerId}`,
    playerId,
    name: fields.name ?? playerId,
    definitionId: fields.definitionId ?? 'chapter-i',
    finishedAt: fields.finishedAt ?? 1,
    total: fields.total ?? 0,
    turns: fields.turns ?? 10,
    victories: fields.victories ?? 1,
    silver: fields.silver ?? 0,
    copper: fields.copper ?? 0
  };
}

function ranked(prefix: string, rows: readonly (readonly [string, number])[]): VictoryFact[] {
  return rows.map(([playerId, total], index) => fact(playerId, {
    instanceId: `${prefix}-${playerId}`,
    total,
    finishedAt: index + 1
  }));
}

function rewind(clock: Clock, steps: number): PeriodWindow {
  return rewindMany(clock, steps)[steps - 1]!;
}

function rewindMany(clock: Clock, steps: number): PeriodWindow[] {
  const windows: PeriodWindow[] = [];
  let cursor = periodAt(NOW, clock);
  for (let i = 0; i < steps; i += 1) {
    cursor = previousPeriod(cursor);
    windows.push(cursor);
  }
  return windows;
}

async function writePeriod(
  ladders: FileLadderRepository,
  window: PeriodWindow,
  facts: VictoryFact[],
  endAt = window.endAt
) {
  return ladders.savePeriod({
    periodKey: window.periodKey,
    clock: window.clock,
    endAt,
    facts,
    closed: false,
    results: []
  });
}

async function grantedCount(ladders: FileLadderRepository, periodKey: string): Promise<number> {
  const loaded = await ladders.loadPeriod(periodKey);
  return loaded?.file.results.filter(result => result.granted).length ?? 0;
}

async function openBoards(ladders: FileLadderRepository): Promise<OpenBoard[]> {
  const definitionIds = ['chapter-i'];
  const boards: OpenBoard[] = [];
  for (const clock of ['day', 'week', 'season'] as const) {
    const window = periodAt(NOW, clock);
    const loaded = await ladders.loadPeriod(window.periodKey);
    const facts = loaded?.file.facts ?? [];
    for (const boardId of rewardedBoardIds(clock, definitionIds)) {
      const rows = foldBoard(facts, boardId);
      boards.push({
        boardId,
        clock,
        resetAt: window.endAt,
        rows: rows.map(row => ({ playerId: row.playerId, value: row.value, rank: row.rank }))
      });
    }
  }
  return boards;
}

function signature(file: PeriodFile | undefined): string[] {
  return (file?.results ?? []).map(result => {
    return `${result.playerId}:${result.ladderId}:${result.rank}:${result.n}:${result.bracket}`;
  });
}
