/**
 * LadderRecordsScene
 * Four Chapter I records on the same plate as the chapter records window.
 * Period switch, default season. The server sends the numbers.
 * Phone layout 390×844. When the menu skin is on, this scene uses the menu
 * heat field, white type, and knockout buttons.
 */
class LadderRecordsScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LadderRecordsScene' });
    SkinHolder.attach(this, { name: 'LadderRecordsScene', version: 1, skinned: false });
  }

  init(data) {
    if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
    this.isSkinned = isUiSkinOn();
    this.definitionId = (data && data.definitionId) || 'chapter-i';
    const period = data && data.period;
    this.period = period === 'day' || period === 'week' || period === 'season' ? period : 'season';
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
    this.payload = null;
    this.errorText = null;
    this.showReload = false;
    this.recordsTable = null;
    this.recordsHighlights = [];
    this.highlightShift = null;
    this.page = new LadderPage(this);
    const generation = this.generation;
    this.events.once('shutdown', () => {
      if (this.generation === generation) this.alive = false;
      this.releaseRecordsHighlights();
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
    if (this.recordsTable) this.recordsTable.tick(time, delta);
    if (this.isSkinned && this.skinHolder) this.skinHolder.update(time, delta);
    const shift = this.page && this.page.content ? this.page.content.y : 0;
    if (this.isSkinned && shift !== this.highlightShift) {
      this.highlightShift = shift;
      this.placeRecordsHighlights();
    }
  }

  current(generation) {
    return this.alive && !this.left && this.generation === generation;
  }

  async loadLadder(generation) {
    const ticket = generation || this.generation;
    try {
      const result = await ladderClient.records(this.definitionId, this.period);
      if (!this.current(ticket)) return;
      this.payload = result.body;
      this.errorText = null;
      this.showReload = false;
    } catch (error) {
      if (!this.current(ticket)) return;
      const failure = ladderFailure(error);
      this.payload = null;
      this.errorText = failure.text;
      this.showReload = true;
    }
    if (this.current(ticket)) this.draw();
  }

  setPeriod(period) {
    if (this.left || period === this.period) return;
    this.period = period;
    this.payload = null;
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
    page.begin();
    this.recordsTable = null;
    page.heading(this.definitionId === 'chapter-i' ? 'Chapter I' : this.definitionId);
    const blurb = (typeof LadderCopy !== 'undefined' && LadderCopy.recordsBlurb)
      ? page.text(LadderCopy.recordsBlurb(this.period))
      : null;
    if (this.isSkinned && blurb && typeof styleUiSkinText === 'function') styleUiSkinText(blurb, true);
    if (blurb) page.y = blurb.y + blurb.height + 16;
    page.choices([
      { id: 'day', label: 'Day' },
      { id: 'week', label: 'Week' },
      { id: 'season', label: 'Season' }
    ], this.period, (id) => this.setPeriod(id));
    const payload = this.payload;
    if (!payload && !this.errorText) {
      page.text('Loading...');
    } else if (!payload) {
      page.text(this.errorText || 'Could not read the ladder');
    } else {
      const records = Array.isArray(payload.records) ? payload.records.filter((record) => record) : [];
      if (!records.length) {
        page.text(typeof LadderCopy !== 'undefined' ? LadderCopy.emptyBoard() : 'No finishes yet');
      } else if (typeof RecordsComponent === 'function') {
        const table = new RecordsComponent(this, { width: page.inner });
        table.setRecords(records);
        page.panel(table, 24);
        page.track(table);
        this.recordsTable = table;
      }
    }
    if (this.showReload) page.button('Reload', () => this.loadLadder(this.generation));
    page.finish('BACK', () => this.onBack());
    this.applySkin();
  }

  applySkin() {
    if (!this.isSkinned) return;
    const holder = this.skinHolder;
    if (!holder) return;
    if (!this.recordsSkinLive()) {
      if (holder.mounted) holder.release();
      holder.mount(this, {
        x: 0,
        y: 0,
        width: this.cameras.main.width,
        height: this.cameras.main.height
      });
    }
    if (!this.recordsSkinLive()) return;
    this.releaseRecordsHighlights();
    const buttons = [];
    const walk = (obj) => {
      if (!obj) return;
      if (obj.recordsPanel || (obj.buttonText && obj.buttonBg)) {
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
      if (!btn.recordsPanel && typeof styleUiSkinMenuButton === 'function') styleUiSkinMenuButton(this, btn, true);
      this.markRecordsChoice(btn);
      this.armRecordsHighlight(btn);
    });
    this.highlightShift = this.page && this.page.content ? this.page.content.y : 0;
  }

  markRecordsChoice(btn) {
    if (!btn || !btn.menuSelected || !btn.buttonBg) return;
    const w = btn.buttonWidth;
    const h = btn.buttonHeight;
    if (!w || !h) return;
    btn.buttonBg.lineStyle(3, 0xffffff, 1);
    btn.buttonBg.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
  }

  recordsSkinLive() {
    const mounted = this.skinHolder && this.skinHolder.mounted;
    const heatMap = mounted && mounted.heatMap;
    const field = heatMap && heatMap.field;
    return !!(heatMap && field && !field.destroyed && heatMap.scene === this);
  }

  armRecordsHighlight(btn) {
    const heatMap = this.skinHolder.mounted.heatMap;
    if (!heatMap || typeof UiBackHighlighter !== 'function' || typeof ladderHeatCell !== 'function') return;
    const cell = ladderHeatCell(heatMap, btn);
    const w = ladderHeatSpan(heatMap, btn.ladderWidth || btn.buttonWidth, 'col');
    const h = ladderHeatSpan(heatMap, btn.ladderHeight || btn.buttonHeight, 'row');
    const highlight = new UiBackHighlighter(heatMap, {
      name: btn.menuLabel || 'Records',
      cycling: false,
      center: cell,
      target: { col: cell.col, row: cell.row },
      params: { speed: 6, delay: 0.5, gap: 0.4 },
      from: { width: w, height: h, angle: 0, heat: 0.1 },
      to: { width: w + 4, height: h + 4, angle: 0, heat: 0.9 }
    });
    highlight.armHover();
    highlight.recordsButton = btn;
    btn.menuHighlight = highlight;
    btn.on('pointerover', () => highlight.setHovered(true));
    btn.on('pointerout', () => highlight.setHovered(false));
    this.recordsHighlights.push(highlight);
    const host = this.skinHolder.mounted;
    if (Array.isArray(host.nodes)) host.nodes.push(highlight);
  }

  placeRecordsHighlights() {
    if (!this.recordsSkinLive() || typeof ladderHeatCell !== 'function') return;
    const heatMap = this.skinHolder.mounted.heatMap;
    (this.recordsHighlights || []).forEach((item) => {
      const btn = item && item.recordsButton;
      const emitter = item && item.emitter;
      if (!btn || !emitter || typeof emitter.setCenter !== 'function') return;
      const next = emitter.setCenter(ladderHeatCell(heatMap, btn));
      emitter.center.col = next.col;
      emitter.center.row = next.row;
    });
  }

  releaseRecordsHighlights() {
    const heatMap = this.recordsSkinLive() ? this.skinHolder.mounted.heatMap : null;
    (this.recordsHighlights || []).forEach((item) => {
      if (item && typeof item.detach === 'function') item.detach();
      else if (heatMap && item && item.emitter) heatMap.removeHighlighter(item.emitter);
    });
    this.recordsHighlights = [];
  }
}
