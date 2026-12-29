/**
 * ChapterScene
 * One chapter: title, goal, this chapter's weekly and season score in
 * LadderComponent panels, then start or continue. Records opens the four
 * season lines. History opens a heat card of played runs, the same kind of
 * window as the campaign log. Help opens the Chapter I help scene.
 * Phone layout 390×844. When the menu skin is on, this scene uses the chapter
 * heat field, white type, and knockout buttons.
 */
class ChapterScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ChapterScene' });
    SkinHolder.attach(this, { name: 'ChapterScene', version: 1, skinned: false });
    this.windowSkins.history = new SkinHolder(this, {
      name: 'ChapterSceneHistory',
      version: 1,
      kind: 'window',
      fitRods: true
    });
    this.windowSkins.records = new SkinHolder(this, {
      name: 'ChapterSceneRecords',
      version: 1,
      kind: 'window',
      fitRods: true
    });
  }

  init(data) {
    if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
    this.definitionId = (data && data.definitionId) || 'chapter-i';
    this.isSkinned = isUiSkinOn();
  }

  preload() {
    this.skinHolder.preload(this);
    ['history', 'records'].forEach((key) => {
      const holder = this.windowSkins && this.windowSkins[key];
      if (holder) holder.preload(this);
    });
  }

  create() {
    if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
    this.generation = (this.generation || 0) + 1;
    this.alive = true;
    this.left = false;
    this.busy = false;
    this.catalog = null;
    this.etag = null;
    this.chapter = null;
    this.week = null;
    this.season = null;
    this.switcher = null;
    this.weekPanel = null;
    this.seasonPanel = null;
    this.errorText = null;
    this.showReload = false;
    this.chapterHighlights = [];
    this.highlightShift = null;
    this.historyOpen = false;
    this.historyScroll = 0;
    this.historyObjects = [];
    this.historyList = null;
    this.historyLit = false;
    this.recordsOpen = false;
    this.recordsObjects = [];
    this.recordsLit = false;
    this.page = new LadderPage(this);
    const generation = this.generation;
    this.events.once('shutdown', () => {
      if (this.generation === generation) this.alive = false;
      this.releaseChapterHighlights();
      this.releaseHistoryWindow();
      this.releaseRecordsWindow();
      if (this.page) this.page.clear();
      if (this.skinHolder) this.skinHolder.release();
    });
    this.skinHolder.read(this);
    ['history', 'records'].forEach((key) => {
      const holder = this.windowSkins && this.windowSkins[key];
      if (holder) holder.read(this);
    });
    fxEnter(this);
    this.draw();
    this.loadLadder(generation);
  }

  update(time, delta) {
    if (this.page) this.page.tick(delta);
    if (this.weekPanel) this.weekPanel.tick(delta);
    if (this.seasonPanel) this.seasonPanel.tick(delta);
    if (this.isSkinned && this.skinHolder) this.skinHolder.update(time, delta);
    ['history', 'records'].forEach((key) => {
      const holder = this.windowSkins && this.windowSkins[key];
      if (holder && holder.mounted) holder.update(time, delta);
    });
    if (this.historyList) this.historyList.tick(time, delta);
    if (this.recordsTable) this.recordsTable.tick(time, delta);
    const shift = this.page && this.page.content ? this.page.content.y : 0;
    if (this.isSkinned && shift !== this.highlightShift) {
      this.highlightShift = shift;
      this.placeChapterHighlights();
    }
  }

  current(generation) {
    return this.alive && !this.left && this.generation === generation;
  }

  async loadLadder(generation) {
    const ticket = generation || this.generation;
    const id = this.definitionId;
    const settled = await Promise.allSettled([
      this.readWithRetry(() => campaignClient.catalog()),
      this.readWithRetry(() => ladderClient.chapter(id)),
      this.readWithRetry(() => ladderClient.board(`score/chapter/${id}`, 'week')),
      this.readWithRetry(() => ladderClient.board(`score/chapter/${id}`, 'season'))
    ]);
    if (!this.current(ticket)) return;
    const catalog = settled[0];
    const chapter = settled[1];
    const week = settled[2];
    const season = settled[3];
    this.catalog = catalog.status === 'fulfilled' ? catalog.value.body : null;
    this.etag = catalog.status === 'fulfilled' ? catalog.value.etag : null;
    this.chapter = chapter.status === 'fulfilled' ? chapter.value.body : null;
    this.week = week.status === 'fulfilled' ? week.value.body : null;
    this.season = season.status === 'fulfilled' ? season.value.body : null;
    const failed = settled.filter((item) => item.status === 'rejected').map((item) => ladderFailure(item.reason).text);
    this.errorText = failed.length ? failed[0] : null;
    this.showReload = failed.length > 0;
    this.draw();
  }

  async readWithRetry(getter) {
    try {
      return await getter();
    } catch (error) {
      if (error.statusCode === 412 || error.message === 'Could not read the campaign' || error.message === 'Could not read the ladder') {
        return getter();
      }
      throw error;
    }
  }

  row() {
    const definitions = (this.catalog && this.catalog.definitions) || [];
    return definitions.find((row) => row.id === this.definitionId) || null;
  }

  async onStart() {
    if (this.busy || this.left) return;
    const row = this.row();
    if (!row) return;
    if (row.currentStatus === 'started') {
      if (row.instanceId) this.goMap(row.instanceId);
      return;
    }
    if (!this.etag) {
      this.errorText = 'Could not read the campaign';
      this.showReload = true;
      this.draw();
      return;
    }
    const generation = this.generation;
    this.busy = true;
    this.errorText = null;
    this.draw();
    try {
      const result = await campaignClient.start(row.id, this.etag);
      if (!this.current(generation)) return;
      const id = result.body && result.body.campaign && result.body.campaign.id;
      if (!id) {
        this.errorText = 'Could not read the campaign';
        this.draw();
        return;
      }
      this.goMap(id);
    } catch (error) {
      if (!this.current(generation)) return;
      await this.onStartError(row.id, error, generation);
    } finally {
      this.busy = false;
      if (this.current(generation) && !this.left) this.draw();
    }
  }

  async onStartError(definitionId, error, generation) {
    const status = error.statusCode;
    const detail = (error.data && error.data.detail) || error.message;
    if (status === 412 || status === 0 || error.message === 'Could not read the campaign') {
      await this.loadLadder(generation);
      if (!this.current(generation) || this.left) return;
      if (status !== 412) {
        const row = this.row();
        if (row && row.currentStatus === 'started' && row.instanceId) this.goMap(row.instanceId);
      }
      return;
    }
    if (status === 409) {
      await this.loadLadder(generation);
      if (!this.current(generation) || this.left) return;
      const row = this.row();
      if (row && row.instanceId) {
        this.goMap(row.instanceId);
        return;
      }
    }
    this.errorText = detail;
    this.draw();
  }

  goMap(instanceId) {
    if (!instanceId || this.left) return;
    this.left = true;
    fxGoTo(this, 'CampaignMapScene', { instanceId });
  }

  onBack() {
    if (this.left) return;
    this.left = true;
    fxGoTo(this, 'GameSelectScene');
  }

  onHelp() {
    if (this.left || this.busy) return;
    this.left = true;
    fxGoTo(this, 'ChapterHelpScene', { definitionId: this.definitionId });
  }

  historyEntries() {
    const row = this.row();
    if (!row || typeof CampaignLabels === 'undefined') return [];
    return CampaignLabels.visibleHistory(row.history).map((entry) => {
      const view = CampaignLabels.historyView(entry);
      return {
        date: view.date,
        scoreText: view.scoreText,
        parts: view.parts,
        instanceId: entry.instanceId
      };
    }).filter((entry) => entry.date || entry.scoreText || (entry.parts && entry.parts.length));
  }

  openRecords() {
    if (this.left || this.busy || this.recordsOpen) return;
    if (!this.recordRows().length) return;
    this.recordsOpen = true;
    this.historyOpen = false;
    this.historyScroll = 0;
    this.draw();
  }

  closeRecords() {
    if (!this.recordsOpen || this.left) return;
    this.recordsOpen = false;
    this.draw();
  }

  openHistory() {
    if (this.left || this.busy || this.historyOpen) return;
    if (!this.historyEntries().length) return;
    this.historyOpen = true;
    this.recordsOpen = false;
    this.historyScroll = 0;
    this.draw();
  }

  closeHistory() {
    if (!this.historyOpen || this.left) return;
    this.historyOpen = false;
    this.historyScroll = 0;
    this.draw();
  }

  draw() {
    this.clearHistoryObjects();
    this.clearRecordsObjects();
    const page = this.page;
    const kept = this.switcher ? this.switcher.modes() : ['table', 'short'];
    page.begin();
    this.switcher = null;
    this.weekPanel = null;
    this.seasonPanel = null;
    const row = this.row();
    if (!this.catalog && !this.chapter && !this.errorText) {
      page.text('Loading...');
      page.finish('BACK', () => this.onBack());
      this.applySkin();
      return;
    }
    if (row) {
      page.heading(row.title || '');
      if (row.goal) page.text(row.goal);
    } else if (!this.chapter && !this.errorText) {
      page.text('Could not read the campaign');
    }
    if (this.errorText) page.text(this.errorText);
    if (row || this.week || this.season || this.errorText) page.y += 20;
    if (this.week || this.season || this.errorText) {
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
    }
    if (row) {
      const started = row.currentStatus === 'started';
      page.button(started ? 'CONTINUE' : 'START', () => this.onStart(), {
        height: typeof UI !== 'undefined' ? UI.menuPrimaryH : 64,
        enabled: !this.busy
      });
      page.y += 20;
    }
    const records = this.recordRows();
    if (!records.length) this.recordsOpen = false;
    if (!this.recordsOpen) this.releaseRecordsSkin();
    if (records.length) page.button('Records', () => this.openRecords());
    const history = this.historyEntries();
    if (!history.length) this.historyOpen = false;
    if (!this.historyOpen) this.releaseHistorySkin();
    if (history.length) page.button('History', () => this.openHistory());
    page.button('Help', () => this.onHelp(), { enabled: !this.busy });
    if (this.showReload) page.button('Reload', () => this.loadLadder(this.generation), { enabled: !this.busy });
    page.finish('BACK', () => this.onBack());
    this.applySkin();
    if (this.recordsOpen) this.drawRecordsWindow(records);
    if (this.historyOpen) this.drawHistoryWindow(history);
  }

  recordRows() {
    const chapter = this.chapter;
    if (!chapter) return [];
    return (chapter.records || []).filter((record) => {
      if (!record) return false;
      if (typeof LadderCopy === 'undefined') return true;
      return !!LadderCopy.recordLine(record);
    });
  }

  drawRecordsWindow(rows) {
    const pad = 16;
    const btnH = 44;
    const gap = 12;
    const width = this.cameras.main.width;
    const inner = Math.max(40, width - 20 - pad * 2);
    const table = typeof RecordsComponent === 'function'
      ? new RecordsComponent(this, { width: inner })
      : null;
    if (table) table.setRecords(rows || []);
    const blockH = table ? table.height : 80;
    const copyGap = 28;
    const copy = 'Your best, then the season best. Yellow is the gold line: that many turns or fewer, or that much score and silver or more. Held means you already have it.';
    const font = `${typeof UI !== 'undefined' ? UI.body : 14}px monospace`;
    const probe = this.add.text(0, 0, copy, { font: font, wordWrap: { width: inner } });
    probe.setVisible(false);
    const copyH = probe.height;
    probe.destroy();
    const rect = this.historyCardRect(pad + copyH + copyGap + blockH + gap + btnH + pad);
    this.drawRecordsDim();
    const host = this.mountWindowSkin('records', rect);
    this.recordsLit = !!host;
    if (!host) this.drawRecordsCard(rect);
    this.drawRecordsFrame(rect);
    const caption = this.add.text(rect.x + pad, rect.y + pad, copy, {
      font: font,
      fill: '#ffffff',
      wordWrap: { width: inner }
    }).setOrigin(0, 0);
    if (!this.recordsLit) caption.setColor('#000000');
    else if (typeof caption.setStroke === 'function') caption.setStroke('#000000', 4);
    this.trackRecords(caption);
    if (table) {
      table.setPosition(rect.x + pad + inner / 2, rect.y + pad + copyH + copyGap + table.height / 2);
      this.recordsTable = table;
      this.trackRecords({
        destroy: () => {
          if (this.recordsTable === table) this.recordsTable = null;
          table.destroy();
        }
      });
      if (this.recordsLit) this.placeWindowHighlight('records', table.root, 'table');
      if (table.root && this.children && typeof this.children.bringToTop === 'function') {
        this.children.bringToTop(table.root);
      }
      if (this.children && typeof this.children.bringToTop === 'function') {
        this.children.bringToTop(caption);
      }
    }
    this.drawRecordsOk(rect.x + pad, rect.y + rect.h - pad - btnH, inner, btnH);
  }

  drawRecordsDim() {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;
    const dim = this.add.rectangle(0, 0, width, height, 0x000000, 0.45);
    dim.setOrigin(0, 0);
    dim.setInteractive();
    dim.on('pointerup', () => this.closeRecords());
    this.trackRecords(dim);
  }

  drawRecordsCard(rect) {
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 1);
    bg.fillRect(rect.x, rect.y, rect.w, rect.h);
    this.trackRecords(bg);
  }

  drawRecordsFrame(rect) {
    const shield = this.add.zone(rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w, rect.h).setInteractive();
    this.trackRecords(shield);
    const frame = this.add.graphics();
    frame.lineStyle(2, this.recordsLit ? 0xffffff : 0x000000, 1);
    frame.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
    this.trackRecords(frame);
  }

  drawRecordsOk(x, y, w, h) {
    const text = this.add.text(0, 0, 'OK', {
      font: `${typeof UI !== 'undefined' ? UI.heading : 16}px monospace`,
      fill: this.recordsLit ? '#ffffff' : '#000000',
      align: 'center'
    }).setOrigin(0.5);
    if (this.recordsLit && typeof text.setStroke === 'function') text.setStroke('#000000', 3);
    const bg = this.add.graphics();
    bg.lineStyle(2, this.recordsLit ? 0xffffff : 0x000000, 1);
    bg.strokeRect(-w / 2, -h / 2, w, h);
    const btn = this.add.container(x + w / 2, y + h / 2, [bg, text]);
    btn.buttonBg = bg;
    btn.buttonText = text;
    btn.buttonWidth = w;
    btn.buttonHeight = h;
    btn.menuLabel = 'OK';
    btn.setInteractive(
      new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
      Phaser.Geom.Rectangle.Contains
    );
    btn.on('pointerup', () => this.closeRecords());
    this.trackRecords(btn);
    if (this.recordsLit && typeof styleUiSkinMenuButton === 'function') {
      styleUiSkinMenuButton(this, btn, true);
      this.placeWindowHighlight('records', btn);
    }
  }

  drawHistoryWindow(entries) {
    const rowH = 44;
    const pad = 16;
    const btnH = 44;
    const gap = 12;
    const contentH = Math.max(rowH, (entries || []).length * rowH);
    const chrome = pad + gap + btnH + pad;
    const rect = this.historyCardRect(Math.min(520, chrome + contentH));
    const listH = Math.max(1, rect.h - chrome);
    this.drawHistoryDim();
    const host = this.mountWindowSkin('history', rect);
    this.historyLit = !!host;
    if (!host) this.drawHistoryCard(rect);
    this.drawHistoryFrame(rect);
    const listX = rect.x + pad;
    const listY = rect.y + pad;
    const listW = rect.w - pad * 2;
    this.drawHistoryList(entries || [], listX, listY, listW, listH);
    this.drawHistoryOk(listX, rect.y + rect.h - pad - btnH, listW, btnH);
  }

  historyCardRect(wanted) {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;
    const margin = 10;
    const top = 46;
    const maxH = Math.max(80, height - top - 10);
    const h = Math.min(maxH, Math.max(96, wanted));
    return { x: margin, y: top, w: Math.max(40, width - margin * 2), h: h };
  }

  drawHistoryDim() {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;
    const dim = this.add.rectangle(0, 0, width, height, 0x000000, 0.45);
    dim.setOrigin(0, 0);
    dim.setInteractive();
    dim.on('pointerup', () => this.closeHistory());
    this.trackHistory(dim);
  }

  drawHistoryCard(rect) {
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 1);
    bg.fillRect(rect.x, rect.y, rect.w, rect.h);
    this.trackHistory(bg);
  }

  drawHistoryFrame(rect) {
    const shield = this.add.zone(rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w, rect.h).setInteractive();
    this.trackHistory(shield);
    const frame = this.add.graphics();
    frame.lineStyle(2, this.historyLit ? 0xffffff : 0x000000, 1);
    frame.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
    this.trackHistory(frame);
  }

  drawHistoryList(entries, x, y, w, h) {
    const list = new HistoryComponent(this, {
      lit: this.historyLit,
      scroll: this.historyScroll || 0,
      onScroll: (next) => { this.historyScroll = next; },
      onSelect: (entry) => {
        if (entry && entry.instanceId) this.goMap(entry.instanceId);
      }
    });
    list.setFrame(entries || [], x, y, w, h);
    this.historyList = list;
    this.trackHistory(list);
  }

  historyText(value, size, wrap) {
    const made = this.add.text(0, 0, value == null ? '' : String(value), {
      font: `${size}px monospace`,
      fill: this.historyLit ? '#ffffff' : '#000000',
      wordWrap: wrap ? { width: wrap } : undefined
    });
    if (this.historyLit && typeof made.setStroke === 'function') made.setStroke('#000000', 3);
    return made;
  }

  drawHistoryOk(x, y, w, h) {
    const text = this.add.text(0, 0, 'OK', {
      font: `${typeof UI !== 'undefined' ? UI.heading : 16}px monospace`,
      fill: this.historyLit ? '#ffffff' : '#000000',
      align: 'center'
    }).setOrigin(0.5);
    if (this.historyLit && typeof text.setStroke === 'function') text.setStroke('#000000', 3);
    const bg = this.add.graphics();
    bg.lineStyle(2, this.historyLit ? 0xffffff : 0x000000, 1);
    bg.strokeRect(-w / 2, -h / 2, w, h);
    const btn = this.add.container(x + w / 2, y + h / 2, [bg, text]);
    btn.buttonBg = bg;
    btn.buttonText = text;
    btn.buttonWidth = w;
    btn.buttonHeight = h;
    btn.menuLabel = 'OK';
    btn.setInteractive(
      new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
      Phaser.Geom.Rectangle.Contains
    );
    btn.on('pointerup', () => this.closeHistory());
    this.trackHistory(btn);
    if (this.historyLit && typeof styleUiSkinMenuButton === 'function') {
      styleUiSkinMenuButton(this, btn, true);
      this.placeWindowHighlight('history', btn);
    }
  }

  placeWindowHighlight(key, btn, markName) {
    const holder = this.windowSkins && this.windowSkins[key];
    const host = holder && holder.mounted;
    const heatMap = host && host.heatMap;
    const field = heatMap && heatMap.field;
    if (!heatMap || !field || field.destroyed || typeof UiBackHighlighter !== 'function') return;
    const cell = chapterHeatCell(heatMap, btn);
    const spanW = chapterHeatSpan(heatMap, btn.buttonWidth, 'col');
    const spanH = chapterHeatSpan(heatMap, btn.buttonHeight, 'row');
    const fromW = Math.max(4, Math.round(spanW) - (Math.round(spanW) % 2));
    const fromH = Math.max(4, Math.round(spanH) - (Math.round(spanH) % 2));
    const markKey = markName || 'ok';
    const highlight = new UiBackHighlighter(heatMap, {
      name: (btn && btn.menuLabel) || 'OK',
      cycling: false,
      center: cell,
      target: { col: cell.col, row: cell.row },
      params: { speed: 6, delay: 0.5, gap: 0.4 },
      from: { width: fromW, height: fromH, angle: 0, heat: 0.1 },
      to: { width: Math.min(240, fromW + 2), height: Math.min(240, fromH + 4), angle: 0, heat: 0.9 }
    });
    highlight.armHover();
    if (!host.marks) host.marks = {};
    const previous = host.marks[markKey];
    if (previous && previous !== highlight && typeof previous.detach === 'function') previous.detach();
    host.marks[markKey] = highlight;
    if (Array.isArray(host.nodes)) host.nodes.push(highlight);
    btn.on('pointerover', () => highlight.setHovered(true));
    btn.on('pointerout', () => highlight.setHovered(false));
  }

  mountWindowSkin(key, rect) {
    const holder = this.windowSkins && this.windowSkins[key];
    if (!holder) return null;
    const next = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
    const host = holder.mounted;
    const field = host && host.heatMap && host.heatMap.field;
    const same = host && host.rect
      && host.rect.x === next.x
      && host.rect.y === next.y
      && host.rect.w === next.w
      && host.rect.h === next.h;
    if (same && field && !field.destroyed && host.heatMap.scene === this) {
      this.raiseHistorySkin(host);
      return host;
    }
    holder.release();
    const mounted = holder.mount(this, {
      x: rect.x,
      y: rect.y,
      width: rect.w,
      height: rect.h
    });
    if (!mounted) return null;
    mounted.rect = next;
    const view = mounted.heatMap && mounted.heatMap.field && mounted.heatMap.field.view;
    if (view && typeof view.setDepth === 'function') view.setDepth(0);
    this.raiseHistorySkin(mounted);
    return mounted;
  }

  raiseHistorySkin(host) {
    const view = host && host.heatMap && host.heatMap.field && host.heatMap.field.view;
    if (view && this.children && typeof this.children.bringToTop === 'function') {
      this.children.bringToTop(view);
    }
  }

  trackHistory(obj) {
    if (!this.historyObjects) this.historyObjects = [];
    this.historyObjects.push(obj);
    return obj;
  }

  clearHistoryObjects() {
    (this.historyObjects || []).forEach((obj) => {
      if (obj && obj.destroy) obj.destroy();
    });
    this.historyObjects = [];
    this.historyList = null;
    const holder = this.windowSkins && this.windowSkins.history;
    const host = holder && holder.mounted;
    const mark = host && host.marks && host.marks.ok;
    if (mark && typeof mark.detach === 'function') mark.detach();
    if (host && host.marks) host.marks.ok = null;
  }

  releaseHistorySkin() {
    const holder = this.windowSkins && this.windowSkins.history;
    if (holder) holder.release();
    this.historyLit = false;
  }

  releaseHistoryWindow() {
    this.clearHistoryObjects();
    this.releaseHistorySkin();
    this.historyOpen = false;
    this.historyScroll = 0;
  }

  trackRecords(obj) {
    if (!this.recordsObjects) this.recordsObjects = [];
    this.recordsObjects.push(obj);
    return obj;
  }

  clearRecordsObjects() {
    (this.recordsObjects || []).forEach((obj) => {
      if (obj && obj.destroy) obj.destroy();
    });
    this.recordsObjects = [];
    const holder = this.windowSkins && this.windowSkins.records;
    const host = holder && holder.mounted;
    const marks = host && host.marks;
    if (marks) {
      Object.keys(marks).forEach((name) => {
        const mark = marks[name];
        if (mark && typeof mark.detach === 'function') mark.detach();
        marks[name] = null;
      });
    }
  }

  releaseRecordsSkin() {
    const holder = this.windowSkins && this.windowSkins.records;
    if (holder) holder.release();
    this.recordsLit = false;
  }

  releaseRecordsWindow() {
    this.clearRecordsObjects();
    this.releaseRecordsSkin();
    this.recordsOpen = false;
  }

  applySkin() {
    if (!this.isSkinned) return;
    const holder = this.skinHolder;
    if (!holder) return;
    if (!this.chapterSkinLive()) {
      if (holder.mounted) holder.release();
      holder.mount(this, {
        x: 0,
        y: 0,
        width: this.cameras.main.width,
        height: this.cameras.main.height
      });
    }
    if (!this.chapterSkinLive()) return;
    this.releaseChapterHighlights();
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
      this.armChapterHighlight(btn);
    });
    this.highlightShift = this.page && this.page.content ? this.page.content.y : 0;
  }

  chapterSkinLive() {
    const mounted = this.skinHolder && this.skinHolder.mounted;
    const heatMap = mounted && mounted.heatMap;
    const field = heatMap && heatMap.field;
    return !!(heatMap && field && !field.destroyed && heatMap.scene === this);
  }

  armChapterHighlight(btn) {
    const heatMap = this.skinHolder.mounted.heatMap;
    if (!heatMap || typeof UiBackHighlighter !== 'function') return;
    const cell = chapterHeatCell(heatMap, btn);
    const w = chapterHeatSpan(heatMap, btn.ladderWidth || btn.buttonWidth, 'col');
    const h = chapterHeatSpan(heatMap, btn.ladderHeight || btn.buttonHeight, 'row');
    const highlight = new UiBackHighlighter(heatMap, {
      name: btn.menuLabel || 'Chapter',
      cycling: false,
      center: cell,
      target: { col: cell.col, row: cell.row },
      params: { speed: 6, delay: 0.5, gap: 0.4 },
      from: { width: w, height: h, angle: 0, heat: 0.1 },
      to: { width: w + 4, height: h + 4, angle: 0, heat: 0.9 }
    });
    highlight.armHover();
    highlight.chapterButton = btn;
    btn.menuHighlight = highlight;
    btn.on('pointerover', () => highlight.setHovered(true));
    btn.on('pointerout', () => highlight.setHovered(false));
    this.chapterHighlights.push(highlight);
    const host = this.skinHolder.mounted;
    if (Array.isArray(host.nodes)) host.nodes.push(highlight);
  }

  placeChapterHighlights() {
    if (!this.chapterSkinLive()) return;
    const heatMap = this.skinHolder.mounted.heatMap;
    (this.chapterHighlights || []).forEach((item) => {
      const btn = item && item.chapterButton;
      const emitter = item && item.emitter;
      if (!btn || !emitter || typeof emitter.setCenter !== 'function') return;
      const next = emitter.setCenter(chapterHeatCell(heatMap, btn));
      emitter.center.col = next.col;
      emitter.center.row = next.row;
    });
  }

  releaseChapterHighlights() {
    const heatMap = this.chapterSkinLive() ? this.skinHolder.mounted.heatMap : null;
    (this.chapterHighlights || []).forEach((item) => {
      if (item && typeof item.detach === 'function') item.detach();
      else if (heatMap && item && item.emitter) heatMap.removeHighlighter(item.emitter);
    });
    this.chapterHighlights = [];
  }
}

function chapterHeatCell(heatMap, btn) {
  const bounds = btn.getBounds();
  return skinHeatCell(heatMap, bounds.centerX, bounds.centerY);
}

function chapterHeatSpan(heatMap, pixels, axis) {
  return Math.max(4, skinHeatSpan(heatMap, pixels, axis));
}
