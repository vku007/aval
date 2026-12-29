/**
 * ChapterHelpScene
 * Chapter I help. BACK returns to the chapter.
 * Five fight lessons use the play-scene ratio. Play runs the current lesson.
 * Next moves on. After the fifth lesson, Next returns to the first.
 * Phone layout 390×844. The scene stays unskinned. The fight stage mounts
 * its own heat field so the play-scene composites can draw.
 */
class ChapterHelpScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ChapterHelpScene' });
  }

  init(data) {
    if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
    this.definitionId = (data && data.definitionId) || 'chapter-i';
  }

  create() {
    if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
    this.generation = (this.generation || 0) + 1;
    this.alive = true;
    this.left = false;
    this.busy = false;
    this.fight = null;
    this.heatMap = null;
    this.fightHeatMap = null;
    this.lessonIndex = 0;
    this.lessonDone = false;
    this.fightObjects = [];
    this.layout = chapterHelpFightLayout(this.cameras.main.width, this.cameras.main.height);
    this.page = new LadderPage(this);
    const generation = this.generation;
    this.events.once('shutdown', () => {
      if (this.generation === generation) this.alive = false;
      this.releaseFight();
      if (this.page) this.page.clear();
    });
    fxEnter(this);
    this.draw();
  }

  update(time, delta) {
    if (this.page) this.page.tick(delta);
    if (this.fightHeatMap) this.fightHeatMap.update(time, delta);
  }

  onBack() {
    if (this.left) return;
    this.left = true;
    fxGoTo(this, 'ChapterScene', { definitionId: this.definitionId });
  }

  lessons() {
    return typeof chapterHelpLessons === 'function' ? chapterHelpLessons() : [];
  }

  currentLesson() {
    const lessons = this.lessons();
    return lessons[this.lessonIndex] || lessons[0] || null;
  }

  draw() {
    const page = this.page;
    page.begin();
    page.heading('Help');
    page.finish('BACK', () => this.onBack());
    const back = (page.objects || []).find((obj) => obj && obj.menuLabel === 'BACK');
    if (back && typeof back.setDepth === 'function') back.setDepth(2);
    this.drawFightChrome();
    this.mountFightStage();
    this.refreshFightChrome();
  }

  drawFightChrome() {
    this.clearFightChrome();
    const layout = this.layout;
    const stage = layout.stage;
    const plate = this.add.rectangle(stage.x, stage.y, stage.w, stage.h, 0x000000, 0.92);
    plate.setOrigin(0, 0);
    plate.setDepth(-1001);
    this.trackFight(plate);
    const frame = this.add.graphics();
    frame.lineStyle(2, 0x000000, 1);
    frame.strokeRect(stage.x + 1, stage.y + 1, stage.w - 2, stage.h - 2);
    frame.setDepth(2);
    this.trackFight(frame);
    const body = typeof UI !== 'undefined' ? UI.body : 14;
    const heading = typeof UI !== 'undefined' ? UI.heading : 16;
    this.lessonLabel = this.add.text(12, layout.descY, '', {
      font: `${heading}px monospace`,
      fill: '#000000'
    }).setOrigin(0, 0);
    this.throwLabel = this.add.text(12, layout.descY + 22, '', {
      font: `${body}px monospace`,
      fill: '#000000',
      wordWrap: { width: this.cameras.main.width - 24 }
    }).setOrigin(0, 0);
    this.ruleLabel = this.add.text(12, layout.descY + 40, '', {
      font: `${body}px monospace`,
      fill: '#000000',
      wordWrap: { width: this.cameras.main.width - 24 }
    }).setOrigin(0, 0);
    [this.lessonLabel, this.throwLabel, this.ruleLabel].forEach((label) => {
      label.setDepth(2);
      this.trackFight(label);
    });
    const gap = 8;
    const btnW = (this.cameras.main.width - 24 - gap) / 2;
    this.playButton = this.page.makeButton(12, layout.btnY, btnW, layout.btnH, 'Play', () => this.onPlay(), !this.busy, { pinned: true });
    this.nextButton = this.page.makeButton(12 + btnW + gap, layout.btnY, btnW, layout.btnH, 'Next', () => this.onNext(), !this.busy, { pinned: true });
    this.playButton.setDepth(2);
    this.nextButton.setDepth(2);
  }

  refreshFightChrome() {
    const lessons = this.lessons();
    const lesson = this.currentLesson();
    const total = lessons.length || 5;
    if (this.lessonLabel) this.lessonLabel.setText(`${this.lessonIndex + 1} / ${total}`);
    if (this.throwLabel && lesson) {
      this.throwLabel.setText(`You ${lesson.playerSize} ${lesson.playerType}   Enemy ${lesson.enemySize} ${lesson.enemyType}`);
    }
    if (this.ruleLabel) {
      this.ruleLabel.setText(lesson ? lesson.rule : '');
    }
    this.setFightButtonsEnabled(!this.busy);
  }

  setFightButtonsEnabled(enabled) {
    [this.playButton, this.nextButton].forEach((btn) => {
      if (!btn) return;
      if (btn.buttonText) btn.buttonText.setColor(enabled ? '#000000' : '#999999');
    });
  }

  async onPlay() {
    if (this.busy || this.left) return;
    const lesson = this.currentLesson();
    if (!lesson) return;
    this.busy = true;
    this.lessonDone = false;
    this.refreshFightChrome();
    const field = this.heatMap && this.heatMap.field;
    const ok = await playChapterHelpLesson(this, lesson);
    if (!this.alive || this.left || !field || field.destroyed || !this.heatMap || this.heatMap.field !== field) {
      return;
    }
    this.busy = false;
    this.lessonDone = !!ok;
    this.refreshFightChrome();
  }

  onNext() {
    if (this.busy || this.left) return;
    const lessons = this.lessons();
    if (!lessons.length) return;
    this.lessonIndex = (this.lessonIndex + 1) % lessons.length;
    this.lessonDone = false;
    if (this.fight) resetChapterHelpFight(this.fight);
    this.refreshFightChrome();
  }

  mountFightStage() {
    this.releaseFightHeat();
    if (typeof UiHeatMap !== 'function') return;
    const stage = this.layout.stage;
    this.fightHeatMap = new UiHeatMap(this, {
      x: stage.x,
      y: stage.y,
      width: stage.w,
      height: stage.h
    }, { interactive: false });
    if (typeof this.fightHeatMap.setShowFrames === 'function') {
      this.fightHeatMap.setShowFrames(false);
    }
    const field = this.fightHeatMap.field;
    if (field && typeof field.setParam === 'function') {
      field.setParam('diffusion', 9);
      field.setParam('cooling', 2.56);
    }
    const view = field && field.view;
    if (view && typeof view.setDepth === 'function') view.setDepth(-1000);
    this.heatMap = this.fightHeatMap;
    this.fight = mountChapterHelpFight(this, this.heatMap, this.layout.stage);
  }

  trackFight(obj) {
    this.fightObjects.push(obj);
    return obj;
  }

  clearFightChrome() {
    (this.fightObjects || []).forEach((obj) => {
      if (obj && obj.destroy) obj.destroy();
    });
    this.fightObjects = [];
    this.lessonLabel = null;
    this.throwLabel = null;
    this.ruleLabel = null;
  }

  releaseFightHeat() {
    this.fight = null;
    if (this.fightHeatMap && this.fightHeatMap.field && typeof this.fightHeatMap.field.destroy === 'function') {
      this.fightHeatMap.field.destroy();
    }
    this.fightHeatMap = null;
    this.heatMap = null;
  }

  releaseFight() {
    this.clearFightChrome();
    this.releaseFightHeat();
  }
}
