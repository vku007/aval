const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

const NAMES = [
  'coin', 'stone', 'scissors', 'paper', 'core',
  'na',
  'turnRing', 'actionPip',
  'nextTurn', 'market', 'history', 'leave', 'back', 'close',
  'mine', 'attack', 'dig', 'search', 'fog', 'objective', 'plus',
  'play', 'autobattle', 'cancelAttack',
  'minus', 'lack', 'done', 'cap', 'lock', 'break', 'return'
];

const DISTINCT = [
  ['nextTurn', 'back'],
  ['nextTurn', 'close'],
  ['cancelAttack', 'leave'],
  ['cancelAttack', 'back'],
  ['cancelAttack', 'close'],
  ['minus', 'plus'],
  ['turnRing', 'actionPip'],
  ['core', 'objective']
];

function loadGlyphs() {
  const context = {};
  const source = readFileSync(path.join(__dirname, 'glyphs.js'), 'utf8');
  runInNewContext(source, context, { filename: 'glyphs.js' });
  return context.CampaignGlyphs;
}

function extent(strokes) {
  const box = {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity
  };
  strokes.forEach((stroke) => {
    stroke.points.forEach((point) => {
      box.minX = Math.min(box.minX, point[0]);
      box.minY = Math.min(box.minY, point[1]);
      box.maxX = Math.max(box.maxX, point[0]);
      box.maxY = Math.max(box.maxY, point[1]);
    });
  });
  return box;
}

test('NAMES is the finished 31-picture registry', () => {
  const glyphs = loadGlyphs();
  assert.equal(glyphs.NAMES.length, 31);
  // The name array is created in the vm realm, so compare its JSON copy.
  assert.deepEqual(JSON.parse(JSON.stringify(glyphs.NAMES)), NAMES);
  assert.equal(new Set(glyphs.NAMES).size, 31);
});

test('every picture has strokes inside the 24 box', () => {
  const glyphs = loadGlyphs();
  for (const name of NAMES) {
    assert.equal(glyphs.has(name), true, name);
    const strokes = glyphs.paths(name);
    assert.ok(Array.isArray(strokes) && strokes.length >= 1, name);
    for (const stroke of strokes) {
      assert.equal(typeof stroke.closed, 'boolean', name);
      assert.ok(Array.isArray(stroke.points) && stroke.points.length >= 2, name);
      for (const point of stroke.points) {
        assert.ok(Array.isArray(point) && point.length === 2, name);
        for (const value of point) {
          assert.equal(typeof value, 'number', name);
          assert.equal(Number.isNaN(value), false, name);
          assert.equal(Number.isFinite(value), true, name);
          assert.ok(value >= 0 && value <= 24, `${name} ${value}`);
        }
      }
    }
  }
});

test('an unknown name has no picture', () => {
  const glyphs = loadGlyphs();
  assert.equal(glyphs.paths('nope'), null);
  assert.equal(glyphs.has('nope'), false);
  assert.equal(glyphs.paths('constructor'), null);
  assert.equal(glyphs.has('toString'), false);
});

test('paired pictures are not the same path', () => {
  const glyphs = loadGlyphs();
  for (const [leftName, rightName] of DISTINCT) {
    const left = glyphs.paths(leftName);
    const right = glyphs.paths(rightName);
    assert.notStrictEqual(left, right);
    assert.notEqual(
      JSON.stringify(left),
      JSON.stringify(right),
      `${leftName} vs ${rightName}`
    );
  }
});

test('no path point is NaN', () => {
  const glyphs = loadGlyphs();
  for (const name of NAMES) {
    for (const stroke of glyphs.paths(name)) {
      for (const point of stroke.points) {
        assert.equal(Number.isNaN(point[0]), false, name);
        assert.equal(Number.isNaN(point[1]), false, name);
      }
    }
  }
});

test('paths returns fresh arrays', () => {
  const glyphs = loadGlyphs();
  for (const name of NAMES) {
    const left = glyphs.paths(name);
    const right = glyphs.paths(name);
    assert.notStrictEqual(left, right, name);
    assert.equal(JSON.stringify(left), JSON.stringify(right), name);
    left.forEach((stroke, index) => {
      assert.notStrictEqual(stroke, right[index], name);
      assert.notStrictEqual(stroke.points, right[index].points, name);
      stroke.points.forEach((point, pointIndex) => {
        assert.notStrictEqual(point, right[index].points[pointIndex], name);
      });
    });
  }
  const coin = glyphs.paths('coin');
  coin[0].points[0][0] = -5;
  assert.notEqual(glyphs.paths('coin')[0].points[0][0], -5);
});

test('silhouettes that must read apart keep their shapes', () => {
  const glyphs = loadGlyphs();
  const stone = extent(glyphs.paths('stone'));
  assert.ok(stone.maxX - stone.minX > stone.maxY - stone.minY);

  const na = glyphs.paths('na');
  assert.ok(na.length >= 2);
  na.forEach((stroke) => {
    stroke.points.forEach((point) => {
      assert.ok(point[0] >= 16 && point[0] <= 24, point[0]);
      assert.ok(point[1] >= 0 && point[1] <= 8, point[1]);
    });
  });

  const coin = glyphs.paths('coin');
  assert.equal(coin.length, 1);
  assert.equal(coin[0].closed, true);
  coin[0].points.forEach((point) => {
    const radius = Math.hypot(point[0] - 12, point[1] - 12);
    assert.ok(Math.abs(radius - 8) < 0.05, radius);
  });

  const ring = glyphs.paths('turnRing');
  assert.equal(ring.length, 1);
  assert.ok(ring[0].points.length >= 8);
  ring[0].points.forEach((point) => {
    const radius = Math.hypot(point[0] - 12, point[1] - 12);
    assert.ok(Math.abs(radius - 9) < 0.05, radius);
  });

  const pip = glyphs.paths('actionPip');
  assert.equal(pip.length, 1);
  assert.equal(pip[0].closed, true);
  assert.equal(pip[0].points.length, 3);
  assert.ok(pip[0].points[0][1] < pip[0].points[1][1]);

  assert.equal(glyphs.paths('core')[0].points.length, 6);
  assert.equal(glyphs.paths('core')[0].closed, true);
  const objective = glyphs.paths('objective')[0];
  assert.equal(objective.closed, true);
  assert.equal(objective.points.length, 10);
  objective.points.forEach((point, index) => {
    const radius = Math.hypot(point[0] - 12, point[1] - 12);
    if (index % 2 === 0) assert.ok(radius > 8, radius);
    else assert.ok(radius < 5, radius);
  });

  const play = glyphs.paths('play');
  assert.equal(play.length, 1);
  assert.equal(play[0].closed, true);
  assert.equal(play[0].points.length, 3);
  const playTip = Math.max(...play[0].points.map((point) => point[0]));
  assert.equal(play[0].points.filter((point) => point[0] === playTip).length, 1);

  const autos = glyphs.paths('autobattle');
  assert.equal(autos.length, 2);
  const playBox = extent(play);
  const playW = playBox.maxX - playBox.minX;
  const playH = playBox.maxY - playBox.minY;
  autos.forEach((stroke) => {
    assert.equal(stroke.closed, true);
    assert.equal(stroke.points.length, 3);
    const box = extent([stroke]);
    assert.ok(Math.abs((box.maxX - box.minX) / playW - 0.75) < 0.02);
    assert.ok(Math.abs((box.maxY - box.minY) / playH - 0.75) < 0.02);
  });
  const upper = extent([autos[0]]);
  const lower = extent([autos[1]]);
  assert.equal(upper.minX, lower.minX);
  assert.equal(upper.maxX, lower.maxX);
  assert.ok(lower.minY > upper.minY);
  assert.ok(lower.minY < upper.maxY);

  assert.equal(glyphs.paths('plus').length, 2);
  assert.equal(glyphs.paths('minus').length, 1);
  const minus = glyphs.paths('minus')[0];
  assert.equal(minus.points[0][1], minus.points[1][1]);
  assert.notEqual(minus.points[0][0], minus.points[1][0]);

  assert.equal(glyphs.paths('search').length, 2);
  assert.equal(glyphs.paths('search')[0].closed, true);
  assert.equal(glyphs.paths('search')[1].points.length, 2);
  assert.equal(glyphs.paths('mine').length, 1);
  assert.equal(glyphs.paths('mine')[0].closed, true);
  assert.ok(glyphs.paths('mine')[0].points.length >= 8);
  assert.equal(glyphs.paths('dig').length, 2);
  assert.equal(glyphs.paths('close').length, 2);
  assert.equal(glyphs.paths('scissors').length, 4);

  const back = glyphs.paths('back');
  const returned = glyphs.paths('return');
  assert.notEqual(JSON.stringify(back), JSON.stringify(returned));
  assert.equal(hasVertical(returned), true);
  assert.equal(hasVertical(back), false);
});

function hasVertical(strokes) {
  return strokes.some((stroke) => {
    return stroke.points.some((point, index) => {
      const next = stroke.points[index + 1];
      return next && point[0] === next[0] && point[1] !== next[1];
    });
  });
}
