/**
 * LadderHistoryScene
 * Closed results, newest first as the server sent them.
 * A description under the title explains the pictures. Each row is the
 * chapter history list, plus a sentence that names the ladder and the medal.
 * A tap opens nothing.
 * Phone layout 390×844. When the menu skin is on, this scene uses the menu
 * heat field, white type, and knockout buttons.
 */
class LadderHistoryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LadderHistoryScene' });
    SkinHolder.attach(this, { name: 'LadderHistoryScene', version: 1, skinned: false });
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
    this.rows = null;
    this.errorText = null;
    this.showReload = false;
    this.historyList = null;
    this.historyHighlights = [];
    this.highlightShift = null;
    this.page = new LadderPage(this);
    const generation = this.generation;
    this.events.once('shutdown', () => {
      if (this.generation === generation) this.alive = false;
      this.releaseHistoryHighlights();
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
    if (this.historyList) this.historyList.tick(time, delta);
    if (this.isSkinned && this.skinHolder) this.skinHolder.update(time, delta);
    const shift = this.page && this.page.content ? this.page.content.y : 0;
    if (this.isSkinned && shift !== this.highlightShift) {
      this.highlightShift = shift;
      this.placeHistoryHighlights();
    }
  }

  current(generation) {
    return this.alive && !this.left && this.generation === generation;
  }

  async loadLadder(generation) {
    const ticket = generation || this.generation;
    try {
      const result = await ladderClient.history();
      if (!this.current(ticket)) return;
      this.rows = historyRows(result.body);
      this.errorText = null;
      this.showReload = false;
    } catch (error) {
      if (!this.current(ticket)) return;
      const failure = ladderFailure(error);
      this.rows = null;
      this.errorText = failure.text;
      this.showReload = true;
    }
    if (this.current(ticket)) this.draw();
  }

  onBack() {
    if (this.left) return;
    this.left = true;
    fxGoTo(this, 'LadderScene');
  }

  draw() {
    const page = this.page;
    page.begin();
    this.historyList = null;
    page.heading('History');
    const blurb = (typeof LadderCopy !== 'undefined' && LadderCopy.historyBlurb)
      ? page.text(LadderCopy.historyBlurb())
      : null;
    if (this.isSkinned && blurb && typeof styleUiSkinText === 'function') styleUiSkinText(blurb, true);
    if (blurb) page.y = blurb.y + blurb.height + 16;
    if (!this.rows && !this.errorText) {
      page.text('Loading...');
    } else if (!this.rows) {
      page.text(this.errorText || 'Could not read the ladder');
    } else if (!this.rows.length) {
      page.text(typeof LadderCopy !== 'undefined' ? LadderCopy.emptyBoard() : 'No finishes yet');
    } else {
      const entries = this.rows.map((row) => (
        typeof LadderCopy !== 'undefined' && LadderCopy.historyView
          ? LadderCopy.historyView(row)
          : { date: '', scoreText: '', parts: [] }
      )).filter((entry) => entry.date || entry.scoreText || (entry.parts && entry.parts.length));
      const backH = 44;
      const reloadBlock = this.showReload ? 52 : 0;
      const limit = page.height - 16 - backH - 8 - reloadBlock;
      const listH = Math.max(44, limit - page.y);
      const list = new HistoryComponent(this, { lit: !!this.isSkinned });
      list.setFrame(entries, page.left, page.y, page.inner, listH);
      this.historyList = list;
      page.track(list);
      page.y += listH + 8;
    }
    if (this.showReload) page.button('Reload', () => this.loadLadder(this.generation));
    page.finish('BACK', () => this.onBack());
    this.applySkin();
  }

  applySkin() {
    if (!this.isSkinned) return;
    const holder = this.skinHolder;
    if (!holder) return;
    if (!this.historySkinLive()) {
      if (holder.mounted) holder.release();
      holder.mount(this, {
        x: 0,
        y: 0,
        width: this.cameras.main.width,
        height: this.cameras.main.height
      });
    }
    if (!this.historySkinLive()) return;
    this.releaseHistoryHighlights();
    const buttons = [];
    const walk = (obj) => {
      if (!obj) return;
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
      if (typeof styleUiSkinMenuButton === 'function') styleUiSkinMenuButton(this, btn, true);
      this.armHistoryHighlight(btn);
    });
    this.highlightShift = this.page && this.page.content ? this.page.content.y : 0;
  }

  historySkinLive() {
    const mounted = this.skinHolder && this.skinHolder.mounted;
    const heatMap = mounted && mounted.heatMap;
    const field = heatMap && heatMap.field;
    return !!(heatMap && field && !field.destroyed && heatMap.scene === this);
  }

  armHistoryHighlight(btn) {
    const heatMap = this.skinHolder.mounted.heatMap;
    if (!heatMap || typeof UiBackHighlighter !== 'function' || typeof ladderHeatCell !== 'function') return;
    const cell = ladderHeatCell(heatMap, btn);
    const w = ladderHeatSpan(heatMap, btn.buttonWidth, 'col');
    const h = ladderHeatSpan(heatMap, btn.buttonHeight, 'row');
    const highlight = new UiBackHighlighter(heatMap, {
      name: btn.menuLabel || 'History',
      cycling: false,
      center: cell,
      target: { col: cell.col, row: cell.row },
      params: { speed: 6, delay: 0.5, gap: 0.4 },
      from: { width: w, height: h, angle: 0, heat: 0.1 },
      to: { width: w + 4, height: h + 4, angle: 0, heat: 0.9 }
    });
    highlight.armHover();
    highlight.historyButton = btn;
    btn.menuHighlight = highlight;
    btn.on('pointerover', () => highlight.setHovered(true));
    btn.on('pointerout', () => highlight.setHovered(false));
    this.historyHighlights.push(highlight);
    const host = this.skinHolder.mounted;
    if (Array.isArray(host.nodes)) host.nodes.push(highlight);
  }

  placeHistoryHighlights() {
    if (!this.historySkinLive() || typeof ladderHeatCell !== 'function') return;
    const heatMap = this.skinHolder.mounted.heatMap;
    (this.historyHighlights || []).forEach((item) => {
      const btn = item && item.historyButton;
      const emitter = item && item.emitter;
      if (!btn || !emitter || typeof emitter.setCenter !== 'function') return;
      const next = emitter.setCenter(ladderHeatCell(heatMap, btn));
      emitter.center.col = next.col;
      emitter.center.row = next.row;
    });
  }

  releaseHistoryHighlights() {
    const heatMap = this.historySkinLive() ? this.skinHolder.mounted.heatMap : null;
    (this.historyHighlights || []).forEach((item) => {
      if (item && typeof item.detach === 'function') item.detach();
      else if (heatMap && item && item.emitter) heatMap.removeHighlighter(item.emitter);
    });
    this.historyHighlights = [];
  }
}

function historyRows(body) {
  if (Array.isArray(body)) return body;
  if (body && Array.isArray(body.rows)) return body.rows;
  return [];
}
