/**
 * Campaign pictograms. Strokes in a 24×24 box, origin top-left, y downward.
 * Classic global: CampaignGlyphs. No Phaser. Empty and full share one outline;
 * the scene passes filled when it paints. Coin is one shape. No digits.
 */
const CampaignGlyphs = (function () {
  function round(value) {
    const n = Math.round(value * 100) / 100;
    return n === 0 ? 0 : n;
  }

  function circle(cx, cy, radius, count) {
    const points = [];
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count;
      points.push([
        round(cx + radius * Math.cos(angle)),
        round(cy + radius * Math.sin(angle))
      ]);
    }
    return points;
  }

  function arc(cx, cy, radius, a0, a1, count) {
    const points = [];
    const last = count - 1;
    for (let i = 0; i < count; i += 1) {
      const angle = a0 + ((a1 - a0) * i) / last;
      points.push([
        round(cx + radius * Math.cos(angle)),
        round(cy + radius * Math.sin(angle))
      ]);
    }
    return points;
  }

  function star(cx, cy, outer, inner) {
    const points = [];
    for (let i = 0; i < 10; i += 1) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 10;
      points.push([
        round(cx + radius * Math.cos(angle)),
        round(cy + radius * Math.sin(angle))
      ]);
    }
    return points;
  }

  function wave(y, amplitude, phase) {
    const points = [];
    const count = 9;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      points.push([
        round(3 + 18 * t),
        round(y + Math.sin((t * Math.PI * 2) + phase) * amplitude)
      ]);
    }
    return points;
  }

  function roundedRect(left, top, right, bottom, radius) {
    const steps = 3;
    const corners = [
      [right - radius, top + radius, -Math.PI / 2, 0],
      [right - radius, bottom - radius, 0, Math.PI / 2],
      [left + radius, bottom - radius, Math.PI / 2, Math.PI],
      [left + radius, top + radius, Math.PI, Math.PI * 1.5]
    ];
    const points = [];
    corners.forEach((corner) => {
      const cx = corner[0];
      const cy = corner[1];
      const a0 = corner[2];
      const a1 = corner[3];
      for (let i = 0; i < steps; i += 1) {
        const angle = a0 + ((a1 - a0) * i) / steps;
        points.push([
          round(cx + radius * Math.cos(angle)),
          round(cy + radius * Math.sin(angle))
        ]);
      }
    });
    return points;
  }

  function stroke(points, closed) {
    return { points: points, closed: closed };
  }

  const leftHandle = { cx: 6.5, cy: 18.5, r: 3 };
  const rightHandle = { cx: 17.5, cy: 18.5, r: 3 };

  const catalog = {
    coin: [
      stroke(circle(12, 12, 8, 12), true)
    ],
    stone: [
      stroke([
        [3, 14], [5, 9], [9, 5], [14, 4], [19, 6], [22, 10],
        [21, 15], [17, 18], [12, 20], [7, 18], [4, 16]
      ], true)
    ],
    scissors: [
      stroke([[4, 3], [rightHandle.cx, rightHandle.cy - rightHandle.r]], false),
      stroke([[20, 3], [leftHandle.cx, leftHandle.cy - leftHandle.r]], false),
      stroke(circle(leftHandle.cx, leftHandle.cy, leftHandle.r, 8), true),
      stroke(circle(rightHandle.cx, rightHandle.cy, rightHandle.r, 8), true)
    ],
    paper: [
      stroke([[5, 3], [14, 3], [19, 8], [19, 21], [5, 21]], true),
      stroke([[14, 3], [14, 8], [19, 8]], true)
    ],
    core: [
      stroke([[12, 3], [19, 8], [17, 16], [12, 21], [7, 16], [5, 8]], true)
    ],
    na: [
      stroke([[16.5, 7], [22.5, 2.5]], false),
      stroke([[17.2, 1.6], [19.4, 1.6], [18.3, 3.3]], true)
    ],
    turnRing: [
      stroke(circle(12, 12, 9, 12), true)
    ],
    actionPip: [
      stroke([[12, 8], [16, 16], [8, 16]], true)
    ],
    nextTurn: [
      stroke([[9, 4], [9, 20]], false),
      stroke([[3, 12], [16, 12]], false),
      stroke([[14, 7], [21, 12], [14, 17]], false)
    ],
    market: [
      stroke([[3, 12], [12, 3], [21, 12]], true),
      stroke([[7, 12], [7, 21]], false),
      stroke([[17, 12], [17, 21]], false)
    ],
    history: [
      stroke([[4, 6], [20, 6]], false),
      stroke([[4, 12], [13, 12]], false),
      stroke([[4, 18], [17, 18]], false)
    ],
    leave: [
      stroke([[7, 3], [16, 3], [16, 21], [7, 21]], true),
      stroke(circle(13.6, 12, 1.25, 8), true)
    ],
    back: [
      stroke([[12, 6], [4, 12], [12, 18]], false),
      stroke([[4, 12], [20, 12]], false)
    ],
    close: [
      stroke([[5, 5], [19, 19]], false),
      stroke([[19, 5], [5, 19]], false)
    ],
    mine: [
      stroke(roundedRect(5, 5, 19, 19, 3.5), true)
    ],
    attack: [
      stroke([[19, 3], [10, 11], [15, 13], [4, 21]], false),
      stroke([[15, 13], [20, 18]], false)
    ],
    dig: [
      stroke([[3, 9], [12, 4], [21, 9]], false),
      stroke([[12, 4], [8, 21]], false)
    ],
    search: [
      stroke(circle(9, 9, 6, 12), true),
      stroke([
        [
          round(9 + (6 * Math.cos(Math.PI / 4))),
          round(9 + (6 * Math.sin(Math.PI / 4)))
        ],
        [19, 19]
      ], false)
    ],
    fog: [
      stroke(wave(6.5, 1.5, 0), false),
      stroke(wave(12, 1.5, Math.PI), false),
      stroke(wave(17.5, 1.5, 0), false)
    ],
    objective: [
      stroke(star(12, 12, 9, 3.6), true)
    ],
    plus: [
      stroke([[12, 4], [12, 20]], false),
      stroke([[4, 12], [20, 12]], false)
    ],
    play: [
      stroke([[6, 4], [20, 12], [6, 20]], true)
    ],
    autobattle: [
      stroke([[7.75, 3], [18.25, 9], [7.75, 15]], true),
      stroke([[7.75, 9], [18.25, 15], [7.75, 21]], true)
    ],
    cancelAttack: [
      stroke([[18, 4], [9, 12], [14, 14], [6, 20]], false),
      stroke([[6, 20], [2, 15], [8, 14]], false)
    ],
    minus: [
      stroke([[4, 12], [20, 12]], false)
    ],
    lack: [
      stroke([[4, 20], [20, 4]], false)
    ],
    done: [
      stroke([[4, 13], [10, 19], [20, 6]], false)
    ],
    cap: [
      stroke([[2, 2], [22, 2]], false)
    ],
    lock: [
      stroke(arc(12, 11.5, 4.2, Math.PI, Math.PI * 2, 9), false),
      stroke([[6.5, 11.5], [17.5, 11.5], [17.5, 21], [6.5, 21]], true)
    ],
    break: [
      stroke([[5, 3], [9, 8], [6, 12], [12, 15], [8, 19], [13, 22]], false),
      stroke([[12, 15], [17, 12]], false)
    ],
    return: [
      stroke([[10, 7], [4, 12], [10, 17]], false),
      stroke([[4, 12], [16, 12], [16, 5]], false)
    ]
  };

  const NAMES = [
    'coin', 'stone', 'scissors', 'paper', 'core',
    'na',
    'turnRing', 'actionPip',
    'nextTurn', 'market', 'history', 'leave', 'back', 'close',
    'mine', 'attack', 'dig', 'search', 'fog', 'objective', 'plus',
    'play', 'autobattle', 'cancelAttack',
    'minus', 'lack', 'done', 'cap', 'lock', 'break', 'return'
  ];

  return {
    NAMES: NAMES,

    has(name) {
      const strokes = this.paths(name);
      return Array.isArray(strokes) && strokes.length > 0;
    },

    paths(name) {
      if (!Object.prototype.hasOwnProperty.call(catalog, name)) return null;
      const strokes = catalog[name];
      if (!strokes || !strokes.length) return null;
      return strokes.map((entry) => ({
        points: entry.points.map((point) => [point[0], point[1]]),
        closed: entry.closed
      }));
    }
  };
})();

this.CampaignGlyphs = CampaignGlyphs;
