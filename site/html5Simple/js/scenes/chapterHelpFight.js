/**
 * Chapter I help fight lessons.
 * Same throw pictures as Blitz, with shorter waits for a lesson.
 * Classic globals: chapterHelpLessons, chapterHelpFightLayout,
 * mountChapterHelpFight, playChapterHelpLesson, resetChapterHelpFight.
 */

const CHAPTER_HELP_PLAYER_WAIT = 0.8;
const CHAPTER_HELP_REVEAL_WAIT = 1.2;
const CHAPTER_HELP_CLASH_WAIT = 0.6;
const CHAPTER_HELP_ENEMY_STONE_ORBIT = 32;

function chapterHelpLessons() {
  return [
    {
      playerType: 'Stone',
      playerSize: 2,
      enemyType: 'Stone',
      enemySize: 1,
      winner: 'player',
      rule: 'Same gesture: higher size wins.'
    },
    {
      playerType: 'Stone',
      playerSize: 1,
      enemyType: 'Paper',
      enemySize: 1,
      winner: 'enemy',
      rule: 'Paper beats Stone.'
    },
    {
      playerType: 'Stone',
      playerSize: 3,
      enemyType: 'Stone',
      enemySize: 3,
      winner: 'draw',
      rule: 'Same size is a draw.'
    },
    {
      playerType: 'Scissors',
      playerSize: 2,
      enemyType: 'Stone',
      enemySize: 1,
      winner: 'enemy',
      rule: 'Stone beats Scissors.'
    },
    {
      playerType: 'Scissors',
      playerSize: 1,
      enemyType: 'Paper',
      enemySize: 3,
      winner: 'player',
      rule: 'Scissors beats Paper.'
    }
  ];
}

function chapterHelpFightLayout(width, height) {
  const playW = 390;
  const playH = 844;
  const backH = 44;
  const backY = height - 16 - backH;
  const btnH = 44;
  const btnY = backY - 8 - btnH;
  const descH = 64;
  const descY = btnY - 8 - descH;
  const titleBottom = 56;
  const maxH = Math.max(120, descY - 8 - titleBottom);
  const maxW = width - 24;
  let stageH = maxH;
  let stageW = Math.round(stageH * playW / playH);
  if (stageW > maxW) {
    stageW = maxW;
    stageH = Math.round(stageW * playH / playW);
  }
  const stageX = Math.round((width - stageW) / 2);
  const stageY = titleBottom + Math.max(0, Math.round((maxH - stageH) / 2));
  return {
    stage: { x: stageX, y: stageY, w: stageW, h: stageH },
    descY: descY,
    descH: descH,
    btnY: btnY,
    btnH: btnH
  };
}

function chapterHelpFightBoxes(stage) {
  const boxes = typeof localAdvancedPanelBoxes === 'function'
    ? localAdvancedPanelBoxes(stage.w, stage.h)
    : [];
  return boxes.map((box) => ({
    label: box.label,
    x: stage.x + box.x,
    y: stage.y + box.y,
    width: box.width,
    height: box.height
  }));
}

function chapterHelpFightLive(scene, field) {
  return !!(
    scene
    && scene.alive
    && !scene.left
    && field
    && field.destroyed !== true
    && scene.heatMap
    && scene.heatMap.field === field
  );
}

function chapterHelpFightWait(scene, field, seconds) {
  return chapterHelpFightFinish(scene, heatFieldWait(field, seconds), field);
}

async function chapterHelpFightFinish(scene, run, field) {
  if (!chapterHelpFightLive(scene, field)) {
    return false;
  }
  if (!run || !run.finished) {
    return chapterHelpFightLive(scene, field);
  }
  const result = await run.finished;
  if (!chapterHelpFightLive(scene, field)) {
    return false;
  }
  return !!(result && result.status === 'finished');
}

function chapterHelpCompositeKey(side, type) {
  const gesture = type === 'Scissors' ? 'scissor' : String(type || '').toLowerCase();
  return side === 'enemy' ? 'enemy' + gesture.charAt(0).toUpperCase() + gesture.slice(1) : gesture;
}

function mountChapterHelpFight(scene, heatMap, stage) {
  if (!scene || !heatMap || typeof createLocalAdvancedComposite !== 'function') {
    return null;
  }
  const boxes = chapterHelpFightBoxes(stage);
  const player = boxes.find((box) => box.label === 'current turn');
  const enemy = boxes.find((box) => box.label === 'enemy_data');
  const inventory = boxes.find((box) => box.label === 'inventory');
  const enemyStock = boxes.find((box) => box.label === 'enemy_inventory');
  const playerSpawn = inventory
    ? { x: inventory.x + inventory.width / 2, y: inventory.y + inventory.height }
    : { x: player.x + player.width / 2, y: player.y + player.height };
  const enemySpawn = enemyStock
    ? { x: enemy.x + enemy.width / 2, y: enemyStock.y + enemyStock.height }
    : { x: enemy.x + enemy.width / 2, y: enemy.y + enemy.height };
  const specs = [
    { key: 'stone', Ctor: HotMapUiStone, spawn: inventory ? { x: inventory.x + inventory.width, y: inventory.y + inventory.height } : playerSpawn },
    { key: 'scissor', Ctor: HotMapUiScissor, spawn: playerSpawn },
    { key: 'paper', Ctor: HotMapUiNewPaper, spawn: inventory ? { x: inventory.x + inventory.width, y: inventory.y + inventory.height } : playerSpawn },
    { key: 'enemyStone', Ctor: HotMapUiStone, spawn: enemySpawn, centerBox: enemy },
    { key: 'enemyScissor', Ctor: HotMapUiScissor, spawn: enemySpawn, centerBox: enemy },
    { key: 'enemyPaper', Ctor: HotMapUiNewPaper, spawn: enemySpawn, centerBox: enemy }
  ];
  const fight = { boxes: boxes, heatMap: heatMap };
  specs.forEach((spec) => {
    fight[spec.key] = createLocalAdvancedComposite(
      spec.Ctor,
      heatMap,
      boxes,
      spec.spawn,
      spec.centerBox
    );
    if (!spec.centerBox && typeof scalePlayerComposite === 'function') {
      scalePlayerComposite(fight[spec.key]);
    }
  });
  if (fight.enemyStone && fight.enemyStone.ballInit) {
    fight.enemyStone.ballInit.orbitRadius = CHAPTER_HELP_ENEMY_STONE_ORBIT;
  }
  fight.playerByType = {
    Stone: fight.stone,
    Scissors: fight.scissor,
    Paper: fight.paper
  };
  fight.enemyByType = {
    Stone: fight.enemyStone,
    Scissors: fight.enemyScissor,
    Paper: fight.enemyPaper
  };
  resetChapterHelpFight(fight);
  return fight;
}

function resetChapterHelpFight(fight) {
  if (!fight) return;
  ['stone', 'scissor', 'paper', 'enemyStone', 'enemyScissor', 'enemyPaper'].forEach((key) => {
    const composite = fight[key];
    if (composite && typeof composite.reset === 'function') {
      composite.reset({ items: 'spec' });
    }
  });
}

function chapterHelpDramaticClear(composite, count) {
  if (!composite || typeof composite.removeWithDrama !== 'function') {
    const run = heatDoneRun();
    run.removed = 0;
    return run;
  }
  return composite.removeWithDrama(count);
}

function chapterHelpFightPulse(heatMap, panel, name, fromTop) {
  if (!heatMap || !panel) return heatDoneRun();
  const opts = { panel: panel, name: name };
  if (fromTop) {
    opts.from = 'top';
    opts.exit = 1.3;
  }
  return new HorisontalPulse(heatMap, opts).play();
}

function chapterHelpPostMortem(heatMap, panel, name, fromLeft) {
  if (!heatMap || !panel) return heatDoneRun();
  const opts = { panel: panel, name: name };
  if (fromLeft) {
    opts.from = 'left';
    opts.exit = 1.3;
  }
  return new VerticalPulse(heatMap, opts).play();
}

function chapterHelpVictoryPulse(heatMap, fromPanel, toPanel, name) {
  if (!heatMap || !fromPanel || !toPanel) return heatDoneRun();
  return new VictoryPulse(heatMap, {
    name: name,
    start: {
      x: fromPanel.x + fromPanel.width / 2,
      y: fromPanel.y + fromPanel.height
    },
    end: {
      x: toPanel.x + toPanel.width / 2,
      y: toPanel.y + toPanel.height / 2
    },
    startWidth: fromPanel.width,
    endWidth: Math.max(24, toPanel.width * 0.35)
  }).play();
}

async function playChapterHelpLesson(scene, lesson) {
  const fight = scene && scene.fight;
  const heatMap = scene && scene.heatMap;
  const field = heatMap && heatMap.field;
  if (!fight || !lesson || !chapterHelpFightLive(scene, field)) {
    return false;
  }
  resetChapterHelpFight(fight);
  const playerComposite = fight.playerByType[lesson.playerType];
  const enemyComposite = fight.enemyByType[lesson.enemyType];
  const playerPanel = fight.boxes.find((box) => box.label === 'current turn');
  const enemyPanel = fight.boxes.find((box) => box.label === 'enemy_data');
  const playerSize = Math.max(0, lesson.playerSize | 0);
  for (let index = 0; index < playerSize; index += 1) {
    if (!chapterHelpFightLive(scene, field) || !playerComposite) {
      return false;
    }
    playerComposite.addItem();
    if (index < playerSize - 1) {
      if (!(await chapterHelpFightWait(scene, field, HEAT_COMPOSITE_CLEAR_GAP))) {
        return false;
      }
    }
  }
  if (!(await chapterHelpFightWait(scene, field, CHAPTER_HELP_PLAYER_WAIT))) {
    return false;
  }
  if (enemyComposite && !(await chapterHelpFightFinish(scene, enemyComposite.reveal(lesson.enemySize), field))) {
    return false;
  }
  if (!(await chapterHelpFightWait(scene, field, CHAPTER_HELP_REVEAL_WAIT))) {
    return false;
  }
  const clash = await Promise.all([
    chapterHelpFightFinish(scene, chapterHelpFightPulse(heatMap, enemyPanel, 'helpEnemyFightPulse'), field),
    chapterHelpFightFinish(scene, chapterHelpFightPulse(heatMap, playerPanel, 'helpUserFightPulse', true), field)
  ]);
  if (clash.some((ok) => !ok)) {
    return false;
  }
  if (!(await chapterHelpFightWait(scene, field, CHAPTER_HELP_CLASH_WAIT))) {
    return false;
  }
  if (lesson.winner === 'draw') {
    const cleared = await Promise.all([
      chapterHelpFightFinish(scene, chapterHelpDramaticClear(playerComposite), field),
      chapterHelpFightFinish(scene, chapterHelpDramaticClear(enemyComposite), field)
    ]);
    return cleared.every((ok) => ok);
  }
  const playerWon = lesson.winner === 'player';
  const loser = playerWon ? enemyComposite : playerComposite;
  const winner = playerWon ? playerComposite : enemyComposite;
  const sameType = lesson.playerType === lesson.enemyType;
  const loserExit = chapterHelpDramaticClear(loser);
  const winnerExit = sameType
    ? chapterHelpDramaticClear(winner, loserExit.removed)
    : heatDoneRun();
  const cleared = await Promise.all([
    chapterHelpFightFinish(scene, loserExit, field),
    chapterHelpFightFinish(scene, winnerExit, field)
  ]);
  if (cleared.some((ok) => !ok)) {
    return false;
  }
  if (playerWon) {
    if (!(await chapterHelpFightFinish(scene, chapterHelpPostMortem(heatMap, enemyPanel, 'helpEnemyPostMortemPulse'), field))) {
      return false;
    }
    if (chapterHelpFightLive(scene, field) && playerComposite) {
      playerComposite.reset({ items: 'spec' });
    }
    return chapterHelpFightFinish(
      scene,
      chapterHelpVictoryPulse(heatMap, playerPanel, enemyPanel, 'helpPlayerVictoryPulse'),
      field
    );
  }
  if (!(await chapterHelpFightFinish(scene, chapterHelpPostMortem(heatMap, playerPanel, 'helpUserPostMortemPulse', true), field))) {
    return false;
  }
  if (chapterHelpFightLive(scene, field) && enemyComposite) {
    enemyComposite.reset({ items: 'spec' });
  }
  return chapterHelpFightFinish(
    scene,
    chapterHelpVictoryPulse(heatMap, enemyPanel, playerPanel, 'helpEnemyVictoryPulse'),
    field
  );
}
