const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function loadCopy() {
  const context = { console };
  const source = readFileSync(path.join(__dirname, 'copy.js'), 'utf8');
  runInNewContext(source, context, { filename: 'copy.js' });
  return context.LadderCopy;
}

function list(value) {
  return Array.from(value);
}

test('the script does not construct a Date', () => {
  const source = readFileSync(path.join(__dirname, 'copy.js'), 'utf8');
  assert.equal(/\bDate\b/.test(source), false);
});

test('countdown omits zero units and seconds', () => {
  const copy = loadCopy();
  assert.equal(copy.countdown(0), 'resets in 0m');
  assert.equal(copy.countdown(42 * MINUTE), 'resets in 42m');
  assert.equal(copy.countdown(30 * 1000), 'resets in 0m');
  assert.equal(copy.countdown(59 * MINUTE + 59 * 1000), 'resets in 59m');
  assert.equal(copy.countdown(5 * HOUR + 12 * MINUTE), 'resets in 5h 12m');
  assert.equal(copy.countdown(5 * HOUR), 'resets in 5h');
  assert.equal(copy.countdown(HOUR), 'resets in 1h');
  assert.equal(copy.countdown(12 * DAY + 4 * HOUR), 'resets in 12d 4h');
  assert.equal(copy.countdown(2 * DAY + 4 * HOUR), 'resets in 2d 4h');
  assert.equal(copy.countdown(2 * DAY), 'resets in 2d');
  assert.equal(copy.countdown(DAY), 'resets in 1d');
  assert.equal(copy.countdown(DAY + 30 * MINUTE), 'resets in 1d');
});

test('period labels for the three clocks and the twelve months', () => {
  const copy = loadCopy();
  assert.equal(copy.periodLabel('2026-W50'), 'Week 50 2026');
  assert.equal(copy.periodLabel('2026-W05'), 'Week 5 2026');
  assert.equal(copy.periodLabel('2026-12-13'), '13 Dec 2026');
  assert.equal(copy.periodLabel('2026-Q4'), 'Season 4 2026');
  assert.equal(copy.periodLabel('2027-Q1'), 'Season 1 2027');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  months.forEach((name, index) => {
    const month = String(index + 1).padStart(2, '0');
    assert.equal(copy.periodLabel(`2026-${month}-01`), `1 ${name} 2026`);
  });
});

test('menu standing prefers the rewarded line and hides when it is absent', () => {
  const copy = loadCopy();
  assert.equal(copy.standing(null), null);
  assert.equal(
    copy.standing({ period: 'season', scope: 'global', topPercent: 8 }),
    'Top 8% · season score'
  );
  assert.equal(
    copy.standing({
      period: 'season',
      scope: 'chapter',
      topPercent: 8,
      definitionId: 'chapter-i',
      title: 'Chapter I'
    }),
    'Top 8% · season score · Chapter I'
  );
  assert.equal(
    copy.standing({ period: 'season', scope: 'chapter', topPercent: 8, definitionId: 'chapter-ii' }),
    'Top 8% · season score · chapter-ii'
  );
  assert.equal(
    copy.standing({ period: 'season', topPercent: 8, definitionId: 'chapter-i' }),
    'Top 8% · season score · chapter-i'
  );
  assert.equal(
    copy.standing({ period: 'day', scope: 'global', metric: 'campaigns', topPercent: 40 }),
    'Top 40% · today · campaigns'
  );
  assert.equal(
    copy.standing({ boardId: 'score/global', period: 'week', topPercent: 18, definitionId: null }),
    'Top 18% · week score'
  );
  assert.equal(
    copy.standing({ boardId: 'campaigns/global', period: 'week', topPercent: 40, definitionId: null }),
    'Top 40% · this week · campaigns'
  );
  assert.equal(
    copy.standing({ period: 'day', metric: 'score', topPercent: 20 }),
    'Top 20% · day score'
  );
});

test('menu chase uses the period word and appends the countdown', () => {
  const copy = loadCopy();
  const week = 2 * DAY + 4 * HOUR;
  const soon = 5 * HOUR + 12 * MINUTE;
  assert.equal(
    copy.chase({ kind: 'bracket', period: 'week', bracket: 10, gap: 12 }, week),
    '12 points to top 10% this week · resets in 2d 4h'
  );
  assert.equal(
    copy.chase({ kind: 'bracket', period: 'week', bracket: 'top50', gap: 12 }, week),
    '12 points to top 50% this week · resets in 2d 4h'
  );
  assert.equal(
    copy.chase({ kind: 'lead', period: 'week', gap: 40 }, week),
    '40 points to 1st this week · resets in 2d 4h'
  );
  assert.equal(
    copy.chase({ kind: 'ahead', period: 'week', gap: 40 }, week),
    'Leading this week by 40 · resets in 2d 4h'
  );
  assert.equal(
    copy.chase({ kind: 'ahead', period: 'week', gap: null }, soon),
    'Leading this week · resets in 5h 12m'
  );
  assert.equal(
    copy.chase({ kind: 'ahead', period: 'week' }, soon),
    'Leading this week · resets in 5h 12m'
  );
  assert.equal(
    copy.chase({ kind: 'next', period: 'week', gap: 20 }, week),
    '20 points to 1st this week · resets in 2d 4h'
  );
  assert.equal(
    copy.chase({ kind: 'empty', period: 'week' }, week),
    'Play a chapter · week resets in 2d 4h'
  );
  assert.equal(copy.standing(null), null);
  assert.equal(
    copy.chase({ kind: 'empty', period: 'week' }, week),
    'Play a chapter · week resets in 2d 4h'
  );
  assert.equal(
    copy.chase({ kind: 'bracket', period: 'week', bracket: 10, gap: 1 }, week),
    '1 point to top 10% this week · resets in 2d 4h'
  );
});

test('choose a game shows today and the global weekly chase', () => {
  const copy = loadCopy();
  const week = 2 * DAY + 4 * HOUR;
  assert.equal(
    copy.activity({ count: 3, topPercent: 40, tied: false }),
    '3 campaigns today · top 40%'
  );
  assert.equal(copy.activity({ count: 0, topPercent: null, tied: false }), '0 campaigns today');
  assert.equal(
    copy.activity({ count: 3, topPercent: 40, tied: true }),
    '3 campaigns today · top 40%, tied'
  );
  assert.equal(copy.activity({ count: 1, topPercent: 40, tied: false }), '1 campaign today · top 40%');
  assert.equal(
    copy.chase({ kind: 'bracket', period: 'week', bracket: 10, gap: 12 }, week),
    '12 points to top 10% this week · resets in 2d 4h'
  );
  assert.equal(
    copy.chase({ kind: 'bracket', period: 'day', bracket: 10, gap: 12 }, 5 * HOUR + 12 * MINUTE),
    '12 points to top 10% today · resets in 5h 12m'
  );
  assert.equal(
    copy.chase({ kind: 'ahead', period: 'season', gap: 40 }, 12 * DAY + 4 * HOUR),
    'Leading this season by 40 · resets in 12d 4h'
  );
  assert.equal(
    copy.chase({ kind: 'empty', period: 'day' }, HOUR),
    'Play a chapter · today resets in 1h'
  );
  assert.equal(
    copy.chase({ kind: 'empty', period: 'season' }, 2 * DAY),
    'Play a chapter · season resets in 2d'
  );
  assert.equal(
    copy.chase({ kind: 'lead', gap: 40 }, week),
    '40 points to 1st this week · resets in 2d 4h'
  );
});

test('chapter scene record lines cover season scope and the records period switch', () => {
  const copy = loadCopy();
  const chapter = {
    metric: 'time',
    you: 15,
    seasonBest: 12,
    tied: false,
    goldAt: 14,
    silverAt: 16,
    held: null
  };
  assert.equal(copy.recordLine(chapter), 'Time · you 15 · season best 12 · gold at 14');
  assert.equal(
    copy.recordsBlurb('season'),
    'Your best, then this season. Yellow is the gold line: that many turns or fewer, or that much score and silver or more. Held means you already have it.'
  );
  assert.equal(
    copy.recordsBlurb('week'),
    'Your best, then this week. Yellow is the gold line: that many turns or fewer, or that much score and silver or more. Held means you already have it.'
  );
  assert.equal(
    copy.recordsBlurb('day'),
    'Your best, then today. Yellow is the gold line: that many turns or fewer, or that much score and silver or more. Held means you already have it.'
  );
  assert.equal(
    copy.recordLine(Object.assign({}, chapter, { period: 'season' })),
    'Time · you 15 · season best 12 · gold at 14'
  );
  assert.equal(
    copy.recordLine(Object.assign({}, chapter, { held: 'Gold' })),
    'Time · you 15 · season best 12 · gold held'
  );
  assert.equal(
    copy.recordLine(Object.assign({}, chapter, { held: 'Silver' })),
    'Time · you 15 · season best 12 · gold at 14'
  );
  assert.equal(
    copy.recordLine(Object.assign({}, chapter, { you: null })),
    'Time · season best 12 · gold at 14'
  );
  assert.equal(
    copy.recordLine(Object.assign({}, chapter, { seasonBest: null })),
    'Time · you 15 · gold at 14'
  );
  assert.equal(
    copy.recordLine(Object.assign({}, chapter, { tied: true })),
    'Time · you 15 · season best 12, tied · gold at 14'
  );
  assert.equal(
    copy.recordLine({
      metric: 'copper',
      you: 4,
      seasonBest: 6,
      tied: false,
      goldAt: null,
      silverAt: null,
      held: null
    }),
    'Copper · you 4 · season best 6'
  );
  assert.equal(
    copy.recordLine({
      metric: 'score',
      you: 840,
      seasonBest: 900,
      goldAt: 1000,
      silverAt: 500,
      held: null,
      scope: 'lifetime',
      period: 'season'
    }),
    'Score · you 840 · season best 900 · gold at 1000'
  );
  assert.equal(
    copy.recordLine({
      metric: 'time',
      you: 15,
      seasonBest: 12,
      period: 'season',
      scope: 'period',
      tied: false,
      goldAt: 14,
      silverAt: 16,
      held: null
    }),
    'Time · you 15 · this season 12 · gold at 14'
  );
  assert.equal(
    copy.recordLine({
      metric: 'time',
      you: 15,
      seasonBest: 12,
      period: 'week',
      scope: 'period',
      tied: true,
      goldAt: 14,
      held: 'Silver'
    }),
    'Time · you 15 · this week 12, tied · gold at 14'
  );
  assert.equal(
    copy.recordLine({
      metric: 'time',
      you: 15,
      seasonBest: 12,
      period: 'day',
      scope: 'period',
      goldAt: 14,
      held: null
    }),
    'Time · you 15 · today 12 · gold at 14'
  );
  assert.equal(
    copy.recordLine({
      metric: 'time',
      you: 15,
      seasonBest: 12,
      period: 'week',
      scope: 'lifetime',
      goldAt: 14,
      held: null
    }),
    'Time · you 15 · this week 12 · gold at 14'
  );
});

test('chapter scene weekly line counts down from the remaining milliseconds', () => {
  const copy = loadCopy();
  const week = 2 * DAY + 4 * HOUR;
  assert.equal(
    copy.chapterWeekly({ topPercent: 23, rank: 4, n: 40, tied: false }, week),
    'This week · top 23% · 4th of 40 · resets in 2d 4h'
  );
  assert.equal(
    copy.chapterWeekly({ topPercent: 23, rank: 4, n: 40, tied: true }, week),
    'This week · top 23%, tied · 4th of 40 · resets in 2d 4h'
  );
  assert.equal(
    copy.chapterWeekly(null, 5 * HOUR + 12 * MINUTE),
    'This week · no score yet · resets in 5h 12m'
  );
});

test('victory screen keeps two ladder lines and leaves coins out', () => {
  const copy = loadCopy();
  const full = {
    coins: { gold: 2, silver: 5 },
    medal: true,
    mastery: [
      { metric: 'score', madeOf: 'Silver', threshold: 500 },
      { metric: 'time', madeOf: 'Gold', threshold: 14 },
      { metric: 'score', madeOf: 'Gold', threshold: 1000 }
    ],
    records: [
      { metric: 'time', value: 14, held: 'Gold' },
      { metric: 'score', value: 840, gap: 160, madeOf: 'Gold' }
    ],
    weekly: { before: 31, after: 18 }
  };
  assert.deepEqual(list(copy.victoryLines(full)), [
    'Gold mastery · 14 turns',
    'New personal best: 840 points, 160 points from gold'
  ]);
  assert.equal(copy.victoryLines(full).some(line => line.includes('added')), false);
  assert.equal(copy.victoryLines(full).some(line => line.includes('medal')), false);

  assert.deepEqual(list(copy.victoryLines({
    mastery: [{ metric: 'time', madeOf: 'Gold', threshold: 14 }],
    records: [{ metric: 'time', value: 14, held: 'Gold' }],
    weekly: { before: 31, after: 18 }
  })), [
    'Gold mastery · 14 turns',
    'Weekly score: top 31% → top 18%'
  ]);

  assert.deepEqual(list(copy.victoryLines({
    records: [{ metric: 'time', value: 15, gap: 1, madeOf: 'Gold' }],
    weekly: { before: 31, after: 18 }
  })), [
    'New personal best: 15 turns, 1 turn from gold',
    'Weekly score: top 31% → top 18%'
  ]);

  assert.deepEqual(list(copy.victoryLines({
    records: [{ metric: 'score', value: 840, gap: 160, madeOf: 'Gold' }]
  })), [
    'New personal best: 840 points, 160 points from gold'
  ]);
  assert.deepEqual(list(copy.victoryLines({
    records: [{ metric: 'silver', value: 3, gap: 2, madeOf: 'Gold' }]
  })), [
    'New personal best: 3 silver, 2 silver from gold'
  ]);
  assert.deepEqual(list(copy.victoryLines({
    records: [{ metric: 'time', value: 12, gap: 1, held: 'Gold' }]
  })), [
    'New personal best: 12 turns, gold held'
  ]);
  assert.deepEqual(list(copy.victoryLines({
    mastery: [{ metric: 'score', madeOf: 'Gold', threshold: 1000 }]
  })), [
    'Gold mastery · score 1000'
  ]);
  assert.deepEqual(list(copy.victoryLines({
    mastery: [{ metric: 'silver', madeOf: 'Gold', threshold: 5 }]
  })), [
    'Gold mastery · 5 silver'
  ]);
  assert.deepEqual(list(copy.victoryLines({
    mastery: [
      { metric: 'time', madeOf: 'Silver', threshold: 16 },
      { metric: 'score', madeOf: 'Gold', threshold: 1000 }
    ]
  })), [
    'Gold mastery · score 1000'
  ]);
  assert.deepEqual(list(copy.victoryLines({ weekly: { after: 18 } })), [
    'Weekly score: top 18%'
  ]);
  assert.deepEqual(list(copy.victoryLines({ weekly: { before: 18, after: 18 } })), []);
  assert.deepEqual(list(copy.victoryLines({
    mastery: [{ metric: 'copper', madeOf: 'Gold', threshold: 4 }]
  })), [
    'Gold mastery · 4 copper'
  ]);
  assert.deepEqual(list(copy.victoryLines({
    records: [{ metric: 'time', value: 15 }]
  })), [
    'New personal best: 15 turns'
  ]);
  assert.deepEqual(list(copy.victoryLines({
    records: [
      { metric: 'score', value: 840, gap: 160, madeOf: 'Gold' },
      { metric: 'time', value: 15, gap: 1, madeOf: 'Gold' }
    ],
    weekly: { before: 31, after: 18 }
  })), [
    'New personal best: 15 turns, 1 turn from gold',
    'Weekly score: top 31% → top 18%'
  ]);
  assert.deepEqual(list(copy.victoryLines({
    medal: true,
    coins: { silver: 5, gold: 0 },
    mastery: [],
    records: []
  })), []);
  assert.deepEqual(list(copy.coinLines({ silver: 5, gold: 0 })), ['5 silver added']);
  assert.deepEqual(list(copy.coinLines({ gold: 2, silver: 0 })), ['2 gold added']);
  assert.deepEqual(list(copy.coinLines({ silver: 5, gold: 2 })), ['5 silver added', '2 gold added']);
  assert.deepEqual(list(copy.coinLines({ silver: 0, gold: 0, copper: 4 })), []);
});

test('leave sheet keeps the no-score line and adds coins that moved', () => {
  const copy = loadCopy();
  assert.deepEqual(list(copy.leaveSheet(null)), ['Left. No score.']);
  assert.deepEqual(list(copy.leaveSheet({ silver: 0, gold: 0 })), ['Left. No score.']);
  assert.deepEqual(list(copy.leaveSheet({ silver: 5, gold: 0 })), ['Left. No score.', '5 silver added']);
  assert.deepEqual(list(copy.leaveSheet({ gold: 2, silver: 0 })), ['Left. No score.', '2 gold added']);
  assert.deepEqual(
    list(copy.leaveSheet({ silver: 5, gold: 2 })),
    ['Left. No score.', '5 silver added', '2 gold added']
  );
});

test('inventory sentences and short names, including a copper match this release does not grant', () => {
  const copy = loadCopy();
  const globalScore = {
    type: 'ladder',
    madeOf: 'Gold',
    periodKey: '2026-W50',
    boardId: 'score/global',
    ladderId: 'score/global/week',
    bracket: 'top10',
    definitionId: null
  };
  assert.equal(copy.medalSentence(globalScore), 'Gold: Top 10% Weekly Score, Week 50 2026');
  assert.equal(copy.medalShort(globalScore), 'Gold · Week 50 · Score');

  const chapterScore = {
    type: 'ladder',
    madeOf: 'Gold',
    periodKey: '2026-W50',
    ladderId: 'score/chapter/chapter-i/week',
    definitionId: 'chapter-i',
    bracket: 'top10'
  };
  assert.equal(
    copy.medalSentence(chapterScore),
    'Gold: Top 10% Weekly Score, Chapter I, Week 50 2026'
  );
  assert.equal(copy.medalShort(chapterScore), 'Gold · Week 50 · Chapter I');

  const campaigns = {
    type: 'ladder',
    madeOf: 'Silver',
    periodKey: '2026-12-13',
    ladderId: 'campaigns/global/day',
    bracket: 'top50'
  };
  assert.equal(copy.medalSentence(campaigns), 'Silver: Top 50% Daily Campaigns, 13 Dec 2026');
  assert.equal(copy.medalShort(campaigns), 'Silver · 13 Dec · Campaigns');
  assert.equal(
    copy.medalSentence({
      type: 'ladder',
      madeOf: 'Gold',
      periodKey: '2026-Q4',
      ladderId: 'score/global/season',
      bracket: 'top10'
    }),
    'Gold: Top 10% Seasonal Score, Season 4 2026'
  );
  assert.equal(
    copy.medalShort({
      type: 'ladder',
      madeOf: 'Gold',
      periodKey: '2026-Q4',
      ladderId: 'score/global/season'
    }),
    'Gold · Season 4 · Score'
  );

  const time = {
    madeOf: 'Gold',
    source: { type: 'mastery', definitionId: 'chapter-i', metric: 'time', threshold: 14 }
  };
  assert.equal(copy.medalSentence(time), 'Gold: Chapter I in 14 turns or fewer');
  assert.equal(copy.medalShort(time), 'Gold · Chapter I · 14 turns');
  assert.equal(
    copy.medalSentence({
      type: 'mastery',
      madeOf: 'Silver',
      definitionId: 'chapter-i',
      metric: 'time',
      threshold: 16
    }),
    'Silver: Chapter I in 16 turns or fewer'
  );
  assert.equal(
    copy.medalSentence({
      type: 'mastery',
      madeOf: 'Gold',
      definitionId: 'chapter-i',
      metric: 'score',
      threshold: 1000
    }),
    'Gold: Chapter I score 1000 or more'
  );
  assert.equal(
    copy.medalShort({
      type: 'mastery',
      madeOf: 'Gold',
      definitionId: 'chapter-i',
      metric: 'score',
      threshold: 1000
    }),
    'Gold · Chapter I · score 1000'
  );
  assert.equal(
    copy.medalSentence({
      type: 'mastery',
      madeOf: 'Gold',
      title: 'The Gate',
      definitionId: 'chapter-i',
      metric: 'time',
      threshold: 14
    }),
    'Gold: The Gate in 14 turns or fewer'
  );
  assert.equal(
    copy.medalSentence({
      type: 'mastery',
      madeOf: 'Gold',
      definitionId: 'chapter-ii',
      metric: 'silver',
      threshold: 5
    }),
    'Gold: chapter-ii silver 5 or more'
  );

  const finish = { type: 'campaign', madeOf: 'Silver', definitionId: 'chapter-i', count: 12 };
  assert.equal(copy.medalSentence(finish), 'Silver: finished Chapter I');
  assert.equal(copy.medalShort(finish), 'Silver · Chapter I × 12');

  const match = {
    madeOf: 'Copper',
    count: 248,
    source: { type: 'match', issuerId: 1001, enemyId: 0, gameLength: 'BO5' }
  };
  assert.equal(copy.medalSentence(match), 'Copper: played a battle');
  assert.equal(copy.medalShort(match), 'Copper · played × 248');
});

test('history rows, an empty board, and a tied place', () => {
  const copy = loadCopy();
  assert.equal(
    copy.historyLine({
      ladderId: 'score/global/week',
      periodKey: '2026-W50',
      rank: 4,
      n: 40,
      topPercent: 10,
      bracket: 'top10'
    }),
    'Week 50 · score · 4th of 40 · top 10% · Gold medal'
  );
  assert.equal(
    copy.historyLine({
      ladderId: 'score/chapter/chapter-i/week',
      periodKey: '2026-W50',
      rank: 4,
      n: 40,
      topPercent: 10,
      bracket: null
    }),
    'Week 50 · score · 4th of 40 · top 10%'
  );
  assert.equal(JSON.stringify(copy.historyView({
    ladderId: 'score/global/week',
    periodKey: '2026-W50',
    rank: 4,
    n: 40,
    topPercent: 10,
    bracket: 'top10'
  })), JSON.stringify({
    date: 'Week 50',
    scoreText: '4th of 40 · top 10%',
    parts: [
      { word: 'score' },
      { word: 'global' },
      { resource: 'gold', role: 'medal', word: 'Gold' }
    ],
    detail: 'Weekly global score closed. 4th of 40, top 10%. Gold medal for the top 10%.'
  }));
  assert.equal(JSON.stringify(copy.historyView({
    ladderId: 'silver/chapter/chapter-i/week',
    periodKey: '2026-W50',
    rank: 12,
    n: 20,
    topPercent: 60,
    bracket: 'top50'
  })), JSON.stringify({
    date: 'Week 50',
    scoreText: '12th of 20 · top 60%',
    parts: [
      { resource: 'silver', word: 'silver' },
      { word: 'Chapter I' },
      { resource: 'silver', role: 'medal', word: 'Silver' }
    ],
    detail: 'Weekly Chapter I silver closed. 12th of 20, top 60%. Silver medal for the top 50%.'
  }));
  assert.equal(
    copy.historyView({
      ladderId: 'campaigns/global/day',
      periodKey: '2026-12-13',
      rank: 4,
      n: 8,
      topPercent: 50,
      bracket: null
    }).detail,
    'Daily global campaigns closed. 4th of 8, top 50%. No medal. Fewer than 10 players.'
  );
  assert.equal(
    copy.historyBlurb(),
    'Closed ladders, newest first. The small line is the period. Your place is beside it. A gold picture is the top 10% medal. A silver picture is the top 50% medal. No picture means that close paid no medal.'
  );
  assert.equal(
    copy.historyLine({
      ladderId: 'campaigns/global/day',
      periodKey: '2026-12-13',
      rank: 4,
      n: 40,
      topPercent: 50,
      bracket: 'top50'
    }),
    '13 Dec 2026 · campaigns · 4th of 40 · top 50% · Silver medal'
  );
  assert.equal(copy.emptyBoard(), 'No finishes yet');
  assert.equal(copy.boardPlace({ rank: 4, n: 40, topPercent: 10, tied: false }), '4th of 40 · top 10%');
  assert.equal(copy.boardPlace({ rank: 4, n: 40, topPercent: 10, tied: true }), '4th of 40, tied · top 10%');
  assert.equal(copy.boardPlace({ rank: 1, n: 40, topPercent: 3 }), '1st of 40 · top 3%');
  assert.equal(copy.boardPlace({ rank: 2, n: 40, topPercent: 5 }), '2nd of 40 · top 5%');
  assert.equal(copy.boardPlace({ rank: 3, n: 40, topPercent: 8 }), '3rd of 40 · top 8%');
  assert.equal(copy.boardPlace({ rank: 11, n: 40, topPercent: 28 }), '11th of 40 · top 28%');
  assert.equal(copy.boardPlace({ rank: 12, n: 40, topPercent: 30 }), '12th of 40 · top 30%');
  assert.equal(copy.boardPlace({ rank: 13, n: 40, topPercent: 33 }), '13th of 40 · top 33%');
  assert.equal(copy.boardPlace({ rank: 21, n: 40, topPercent: 53 }), '21st of 40 · top 53%');
});
