/**
 * LadderScene
 * Weekly and season global score, and the doors to the other ladder screens.
 * Phone layout 390×844. When the menu skin is on, this scene uses the same
 * heat field and knockout buttons.
 */
class LadderScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LadderScene' });
    SkinHolder.attach(this, { name: 'LadderScene', version: 1, skinned: false });
  }

  init() {
    if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
    this.isSkinned = isUiSkinOn();
  }

  preload() {
    this.skinHolder.preload(this);
  }

  create() {
    if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
    this.generation = (this.generation || 0) + 1;
    this.alive = true;
    this.left = false;
    this.busy = false;
    this.summary = null;
    this.week = null;
    this.season = null;
    this.errorText = null;
    this.showReload = false;
    this.ladderHighlights = [];
    this.highlightShift = null;
    this.page = new LadderPage(this);
    const generation = this.generation;
    this.events.once('shutdown', () => {
      if (this.generation === generation) this.alive = false;
      this.releaseLadderHighlights();
      if (this.page) this.page.clear();
      if (this.skinHolder) this.skinHolder.release();
    });
    this.skinHolder.read(this);
    fxEnter(this);
    this.draw();
    this.loadLadder(generation);
  }

  update(time, delta) {
    if (this.page) this.page.tick(delta);
    if (this.weekPanel) this.weekPanel.tick(delta);
    if (this.seasonPanel) this.seasonPanel.tick(delta);
    if (this.isSkinned && this.skinHolder) this.skinHolder.update(time, delta);
    const shift = this.page && this.page.content ? this.page.content.y : 0;
    if (this.isSkinned && shift !== this.highlightShift) {
      this.highlightShift = shift;
      this.placeLadderHighlights();
    }
  }

  current(generation) {
    return this.alive && !this.left && this.generation === generation;
  }

  async loadLadder(generation) {
    const ticket = generation || this.generation;
    const settled = await Promise.allSettled([
      ladderClient.summary(),
      ladderClient.board('score/global', 'week'),
      ladderClient.board('score/global', 'season')
    ]);
    if (!this.current(ticket)) return;
    const summary = settled[0];
    const week = settled[1];
    const season = settled[2];
    this.summary = summary.status === 'fulfilled' ? summary.value.body : null;
    this.week = week.status === 'fulfilled' ? week.value.body : null;
    this.season = season.status === 'fulfilled' ? season.value.body : null;
    const failed = settled.filter((item) => item.status === 'rejected').map((item) => ladderFailure(item.reason).text);
    this.errorText = failed.length ? failed[0] : null;
    this.showReload = failed.length > 0;
    this.draw();
  }

  go(key, data) {
    if (this.left) return;
    this.left = true;
    fxGoTo(this, key, data || {});
  }

  draw() {
    const page = this.page;
    const kept = this.switcher ? this.switcher.modes() : ['table', 'short'];
    page.begin();
    this.switcher = null;
    this.weekPanel = null;
    this.seasonPanel = null;
    if (!this.summary && !this.week && !this.season && !this.errorText) {
      page.text('Loading...');
      page.finish('BACK', () => this.go('MenuScene'));
      this.applySkin();
      return;
    }
    page.heading('Ladders');
    if (this.errorText) page.text(this.errorText);
    this.switcher = new LadderComponentSwitcher(this, { onChange: () => this.draw() });
    this.weekPanel = this.switcher.add(new LadderComponent(this, {
      mode: kept[0] || 'table',
      name: 'Weekly score',
      valueLabel: 'Score',
      width: page.inner
    }));
    this.weekPanel.setBoard(this.week, this.errorText);
    this.seasonPanel = this.switcher.add(new LadderComponent(this, {
      mode: kept[1] || 'short',
      name: 'Season score',
      width: page.inner
    }));
    this.seasonPanel.setBoard(this.season, this.errorText);
    this.switcher.layout();
    page.panel(this.switcher, 24);
    if (this.showReload) page.button('Reload', () => this.loadLadder(this.generation));
    page.button('Global', () => this.go('LadderBoardScene', { scope: 'global' }));
    page.button('Chapters', () => this.go('LadderBoardScene', { scope: 'chapter', definitionId: 'chapter-i' }));
    page.button('Records', () => this.go('LadderRecordsScene', { definitionId: 'chapter-i' }));
    page.button('History', () => this.go('LadderHistoryScene'));
    page.button('Inventory', () => this.go('InventoryScene', { returnTo: 'LadderScene' }));
    page.finish('BACK', () => this.go('MenuScene'));
    this.applySkin();
  }

  applySkin() {
    if (!this.isSkinned) return;
    const holder = this.skinHolder;
    if (!holder) return;
    if (!this.ladderSkinLive()) {
      if (holder.mounted) holder.release();
      holder.mount(this, {
        x: 0,
        y: 0,
        width: this.cameras.main.width,
        height: this.cameras.main.height
      });
    }
    if (!this.ladderSkinLive()) return;
    this.releaseLadderHighlights();
    const buttons = [];
    const walk = (obj) => {
      if (!obj) return;
      if (obj.ladderPanel) {
        buttons.push(obj);
        return;
      }
      if (obj.buttonText && obj.buttonBg) {
        buttons.push(obj);
        return;
      }
      if (obj.type === 'Text' && typeof styleUiSkinText === 'function') {
        styleUiSkinText(obj, true);
      }
      if (obj.list) obj.list.forEach(walk);
    };
    (this.page && this.page.objects || []).forEach(walk);
    buttons.forEach((btn) => {
      if (!btn.ladderPanel && typeof styleUiSkinMenuButton === 'function') styleUiSkinMenuButton(this, btn, true);
      this.armLadderHighlight(btn);
    });
    this.highlightShift = this.page && this.page.content ? this.page.content.y : 0;
  }

  ladderSkinLive() {
    const mounted = this.skinHolder && this.skinHolder.mounted;
    const heatMap = mounted && mounted.heatMap;
    const field = heatMap && heatMap.field;
    return !!(heatMap && field && !field.destroyed && heatMap.scene === this);
  }

  armLadderHighlight(btn) {
    const heatMap = this.skinHolder.mounted.heatMap;
    if (!heatMap || typeof UiBackHighlighter !== 'function') return;
    const cell = ladderHeatCell(heatMap, btn);
    const w = ladderHeatSpan(heatMap, btn.ladderWidth || btn.buttonWidth, 'col');
    const h = ladderHeatSpan(heatMap, btn.ladderHeight || btn.buttonHeight, 'row');
    const highlight = new UiBackHighlighter(heatMap, {
      name: btn.menuLabel || 'Ladder',
      cycling: false,
      center: cell,
      target: { col: cell.col, row: cell.row },
      params: { speed: 6, delay: 0.5, gap: 0.4 },
      from: { width: w, height: h, angle: 0, heat: 0.1 },
      to: { width: w + 4, height: h + 4, angle: 0, heat: 0.9 }
    });
    highlight.armHover();
    highlight.ladderButton = btn;
    btn.menuHighlight = highlight;
    btn.on('pointerover', () => highlight.setHovered(true));
    btn.on('pointerout', () => highlight.setHovered(false));
    this.ladderHighlights.push(highlight);
    const host = this.skinHolder.mounted;
    if (Array.isArray(host.nodes)) host.nodes.push(highlight);
  }

  placeLadderHighlights() {
    if (!this.ladderSkinLive()) return;
    const heatMap = this.skinHolder.mounted.heatMap;
    (this.ladderHighlights || []).forEach((item) => {
      const btn = item && item.ladderButton;
      const emitter = item && item.emitter;
      if (!btn || !emitter || typeof emitter.setCenter !== 'function') return;
      const next = emitter.setCenter(ladderHeatCell(heatMap, btn));
      emitter.center.col = next.col;
      emitter.center.row = next.row;
    });
  }

  releaseLadderHighlights() {
    const heatMap = this.ladderSkinLive() ? this.skinHolder.mounted.heatMap : null;
    (this.ladderHighlights || []).forEach((item) => {
      if (item && typeof item.detach === 'function') item.detach();
      else if (heatMap && item && item.emitter) heatMap.removeHighlighter(item.emitter);
    });
    this.ladderHighlights = [];
  }
}

function ladderHeatCell(heatMap, btn) {
  const bounds = btn.getBounds();
  return skinHeatCell(heatMap, bounds.centerX, bounds.centerY);
}

function ladderHeatSpan(heatMap, pixels, axis) {
  return Math.max(4, skinHeatSpan(heatMap, pixels, axis));
}
