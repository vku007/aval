const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

function loadMedals() {
  const context = { console };
  for (const file of ['copy.js', 'medals.js']) {
    const source = readFileSync(path.join(__dirname, file), 'utf8');
    runInNewContext(source, context, { filename: file });
  }
  return context;
}

function medal(id, madeOf, createdTime, source, weight) {
  return { id, madeOf, weight: weight || 1, createdTime, source };
}

test('a flat medal list follows the rulebook and a grouped list keeps its order', () => {
  const { ladderMedalRows, ladderMeltAsk, LadderCopy } = loadMedals();
  const rows = ladderMedalRows([
    medal('medal-copper-old', 'Copper', 1, { type: 'match', issuerId: 1, enemyId: 2, gameLength: 'BO5' }),
    medal('medal-finish-old', 'Silver', 2, { type: 'campaign', definitionId: 'chapter-i', instanceId: 'run-1' }),
    medal('medal-silver-ladder', 'Silver', 9, {
      type: 'ladder',
      ladderId: 'campaigns/global/day',
      periodKey: '2026-12-13',
      rank: 4,
      topPercent: 40,
      bracket: 'top50'
    }),
    medal('medal-gold-ladder-old', 'Gold', 3, {
      type: 'ladder',
      ladderId: 'score/global/week',
      periodKey: '2026-W50',
      rank: 1,
      topPercent: 8,
      bracket: 'top10'
    }),
    medal('medal-silver-mastery', 'Silver', 4, {
      type: 'mastery',
      definitionId: 'chapter-i',
      metric: 'score',
      threshold: 1000
    }),
    medal('medal-finish-new', 'Silver', 11, { type: 'campaign', definitionId: 'chapter-i', instanceId: 'run-2' }),
    medal('medal-chapter-ii', 'Silver', 12, { type: 'campaign', definitionId: 'chapter-ii', instanceId: 'run-3' }),
    medal('medal-gold-mastery', 'Gold', 5, {
      type: 'mastery',
      definitionId: 'chapter-i',
      metric: 'time',
      threshold: 14
    }),
    medal('medal-gold-ladder-new', 'Gold', 8, {
      type: 'ladder',
      ladderId: 'score/chapter/chapter-i/week',
      periodKey: '2026-W50',
      rank: 4,
      topPercent: 10,
      bracket: 'top10'
    }),
    medal('medal-copper-new', 'Copper', 6, { type: 'match', issuerId: 1, enemyId: 2, gameLength: 'BO5' })
  ]);

  const shorts = rows.map((row) => LadderCopy.medalShort(row.view));
  const expectedShorts = [
    'Gold · Chapter I · 14 turns',
    'Gold · Week 50 · Chapter I',
    'Gold · Week 50 · Score',
    'Silver · Chapter I · score 1000',
    'Silver · 13 Dec · Campaigns',
    'Silver · chapter-ii',
    'Silver · Chapter I × 2',
    'Copper · played × 2'
  ];
  shorts.forEach((line, index) => {
    assert.equal(line, expectedShorts[index], `${index} ${JSON.stringify(line)} vs ${JSON.stringify(expectedShorts[index])}`);
  });
  assert.equal(rows[5].melt.medalId, 'medal-chapter-ii');
  assert.equal(rows[6].melt.stack, 'campaign:chapter-i');
  assert.equal(rows[6].melt.count, 2);
  assert.equal(rows[7].melt.stack, 'match:copper');
  assert.equal(rows[7].melt.count, 2);
  assert.equal(rows[0].melt.medalId, 'medal-gold-mastery');
  assert.equal(ladderMeltAsk(rows[0]), 'Melt this medal for 1 gold?');
  assert.equal(ladderMeltAsk(rows[6]), 'Melt 2 for 2 silver?');
  assert.equal(ladderMeltAsk(rows[6], 1), 'Melt 1 for 1 silver?');
  assert.equal(LadderCopy.medalSentence(rows[6].view), 'Silver: finished Chapter I');

  const grouped = [
    { type: 'match', madeOf: 'Copper', count: 4 },
    { type: 'mastery', madeOf: 'Gold', definitionId: 'chapter-i', metric: 'time', threshold: 14, id: 'medal-keep' }
  ];
  const kept = ladderMedalRows(grouped);
  assert.equal(kept[0].view, grouped[0]);
  assert.equal(kept[1].view, grouped[1]);
  assert.equal(kept[0].melt.stack, 'match:copper');
  assert.equal(kept[0].melt.count, 4);
  assert.equal(kept[1].melt.medalId, 'medal-keep');
  assert.equal(ladderMedalRows([]).length, 0);
});
