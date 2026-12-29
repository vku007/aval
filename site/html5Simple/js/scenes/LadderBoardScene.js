/**
 * LadderBoardScene
 * One period. Score, silver, and campaigns sit in LadderComponentSwitcher.
 * The server sends the numbers.
 * Phone layout 390×844. When the menu skin is on, Global and Chapters use
 * the same heat field, white type, and knockout buttons.
 */
class LadderBoardScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LadderBoardScene' });
    SkinHolder.attach(this, { name: 'LadderBoardScene', version: 1, skinned: false });
  }

  init(data) {
    if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
    this.isSkinned = isUiSkinOn();
    this.scope = data && data.scope === 'chapter' ? 'chapter' : 'global';
    this.definitionId = (data && data.definitionId) || 'chapter-i';
    const period = data && data.period;
    const metric = data && data.metric;
    this.period = period === 'day' || period === 'week' || period === 'season' ? period : 'week';
    this.lead = metric === 'silver' || metric === 'campaigns' ? metric : 'score';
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
    this.boards = { score: null, silver: null, campaigns: null };
    this.switcher = null;
    this.panels = [];
    this.errorText = null;
    this.showReload = false;
    this.boardHighlights = [];
    this.highlightShift = null;
    this.page = new LadderPage(this);
    const generation = this.generation;
    this.events.once('shutdown', () => {
      if (this.generation === generation) this.alive = false;
      this.releaseBoardHighlights();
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
    (this.panels || []).forEach((panel) => panel.tick(delta));
    if (this.isSkinned && this.skinHolder) this.skinHolder.update(time, delta);
    const shift = this.page && this.page.content ? this.page.content.y : 0;
    if (this.isSkinned && shift !== this.highlightShift) {
      this.highlightShift = shift;
      this.placeBoardHighlights();
    }
  }

  current(generation) {
    return this.alive && !this.left && this.generation === generation;
  }

  boardId(metric) {
    if (this.scope === 'chapter') return `${metric}/chapter/${this.definitionId}`;
    return `${metric}/global`;
  }

  async loadLadder(generation) {
    const ticket = generation || this.generation;
    const specs = boardMetrics();
    const settled = await Promise.allSettled(specs.map((spec) => ladderClient.board(this.boardId(spec.id), this.period)));
    if (!this.current(ticket)) return;
    const boards = { score: null, silver: null, campaigns: null };
    const failed = [];
    specs.forEach((spec, index) => {
      const item = settled[index];
      if (item.status === 'fulfilled') boards[spec.id] = item.value.body;
      else failed.push(ladderFailure(item.reason).text);
    });
    this.boards = boards;
    this.errorText = failed.length ? failed[0] : null;
    this.showReload = failed.length > 0;
    this.draw();
  }

  setPeriod(period) {
    if (this.busy || this.left || period === this.period) return;
    this.period = period;
    this.boards = { score: null, silver: null, campaigns: null };
    this.draw();
    this.loadLadder(this.generation);
  }

  onBack() {
    if (this.left) return;
    this.left = true;
    fxGoTo(this, 'LadderScene');
  }

  draw() {
    const page = this.page;
    const specs = boardMetrics();
    const kept = this.switcher
      ? this.switcher.modes()
      : specs.map((spec) => (spec.id === this.lead ? 'table' : 'short'));
    page.begin();
    this.switcher = null;
    this.panels = [];
    page.heading(this.scope === 'chapter' ? 'Chapter I' : 'Global');
    page.choices([
      { id: 'day', label: 'Day' },
      { id: 'week', label: 'Week' },
      { id: 'season', label: 'Season' }
    ], this.period, (id) => this.setPeriod(id));
    const boards = this.boards || {};
    const ready = specs.some((spec) => boards[spec.id]) || this.errorText;
    if (!ready) {
      page.text('Loading...');
      if (this.showReload) page.button('Reload', () => this.loadLadder(this.generation));
      page.finish('BACK', () => this.onBack());
      this.applySkin();
      return;
    }
    if (this.errorText) page.text(this.errorText);
    this.switcher = new LadderComponentSwitcher(this, { onChange: () => this.draw() });
    specs.forEach((spec, index) => {
      const panel = this.switcher.add(new LadderComponent(this, {
        mode: kept[index] || 'short',
        name: spec.name,
        valueLabel: spec.valueLabel,
        width: page.inner
      }));
      panel.setBoard(boards[spec.id], this.errorText);
      this.panels.push(panel);
    });
    this.switcher.layout();
    page.panel(this.switcher, 24);
    if (this.showReload) page.button('Reload', () => this.loadLadder(this.generation));
    page.finish('BACK', () => this.onBack());
    this.applySkin();
  }

  applySkin() {
    if (!this.isSkinned) return;
    const holder = this.skinHolder;
    if (!holder) return;
    if (!this.boardSkinLive()) {
      if (holder.mounted) holder.release();
      holder.mount(this, {
        x: 0,
        y: 0,
        width: this.cameras.main.width,
        height: this.cameras.main.height
      });
    }
    if (!this.boardSkinLive()) return;
    this.releaseBoardHighlights();
    const buttons = [];
    const walk = (obj) => {
      if (!obj) return;
      if (obj.ladderPanel || (obj.buttonText && obj.buttonBg)) {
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
      this.markBoardChoice(btn);
      this.armBoardHighlight(btn);
    });
    this.highlightShift = this.page && this.page.content ? this.page.content.y : 0;
  }

  markBoardChoice(btn) {
    if (!btn || !btn.menuSelected || !btn.buttonBg) return;
    const w = btn.buttonWidth;
    const h = btn.buttonHeight;
    if (!w || !h) return;
    btn.buttonBg.lineStyle(3, 0xffffff, 1);
    btn.buttonBg.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
  }

  boardSkinLive() {
    const mounted = this.skinHolder && this.skinHolder.mounted;
    const heatMap = mounted && mounted.heatMap;
    const field = heatMap && heatMap.field;
    return !!(heatMap && field && !field.destroyed && heatMap.scene === this);
  }

  armBoardHighlight(btn) {
    const heatMap = this.skinHolder.mounted.heatMap;
    if (!heatMap || typeof UiBackHighlighter !== 'function' || typeof ladderHeatCell !== 'function') return;
    const cell = ladderHeatCell(heatMap, btn);
    const w = ladderHeatSpan(heatMap, btn.ladderWidth || btn.buttonWidth, 'col');
    const h = ladderHeatSpan(heatMap, btn.ladderHeight || btn.buttonHeight, 'row');
    const highlight = new UiBackHighlighter(heatMap, {
      name: btn.menuLabel || 'Board',
      cycling: false,
      center: cell,
      target: { col: cell.col, row: cell.row },
      params: { speed: 6, delay: 0.5, gap: 0.4 },
      from: { width: w, height: h, angle: 0, heat: 0.1 },
      to: { width: w + 4, height: h + 4, angle: 0, heat: 0.9 }
    });
    highlight.armHover();
    highlight.boardButton = btn;
    btn.menuHighlight = highlight;
    btn.on('pointerover', () => highlight.setHovered(true));
    btn.on('pointerout', () => highlight.setHovered(false));
    this.boardHighlights.push(highlight);
    const host = this.skinHolder.mounted;
    if (Array.isArray(host.nodes)) host.nodes.push(highlight);
  }

  placeBoardHighlights() {
    if (!this.boardSkinLive() || typeof ladderHeatCell !== 'function') return;
    const heatMap = this.skinHolder.mounted.heatMap;
    (this.boardHighlights || []).forEach((item) => {
      const btn = item && item.boardButton;
      const emitter = item && item.emitter;
      if (!btn || !emitter || typeof emitter.setCenter !== 'function') return;
      const next = emitter.setCenter(ladderHeatCell(heatMap, btn));
      emitter.center.col = next.col;
      emitter.center.row = next.row;
    });
  }

  releaseBoardHighlights() {
    const heatMap = this.boardSkinLive() ? this.skinHolder.mounted.heatMap : null;
    (this.boardHighlights || []).forEach((item) => {
      if (item && typeof item.detach === 'function') item.detach();
      else if (heatMap && item && item.emitter) heatMap.removeHighlighter(item.emitter);
    });
    this.boardHighlights = [];
  }
}

function boardMetrics() {
  return [
    { id: 'score', name: 'Score', valueLabel: 'Score' },
    { id: 'silver', name: 'Silver', valueLabel: 'Silver' },
    { id: 'campaigns', name: 'Campaigns', valueLabel: 'Campaigns' }
  ];
}
