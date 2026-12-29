/**
 * InventoryScene
 * Currency squares, a paged medal table, and the detail dock.
 * Medal tiles are buttons. The scene skin is always on.
 * Back returns to the opener.
 * Phone layout 390×844.
 */
class InventoryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'InventoryScene' });
    SkinHolder.attach(this, { name: 'InventoryScene', version: 1, skinned: true });
  }

  init(data) {
    if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
    this.returnTo = (data && data.returnTo) || 'MenuScene';
    this.medalColumns = inventoryMedalAxis(data && data.medalColumns, INVENTORY_MEDAL_COLUMNS);
    this.medalRows = inventoryMedalAxis(data && data.medalRows, INVENTORY_MEDAL_ROWS);
  }

  preload() {
    if (this.skinHolder) this.skinHolder.preload(this);
  }

  create() {
    if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
    this.generation = (this.generation || 0) + 1;
    this.alive = true;
    this.left = false;
    this.busy = false;
    this.inventory = null;
    this.etag = null;
    this.errorText = null;
    this.showReload = false;
    this.melting = false;
    this.meltCount = 1;
    this.medalPage = 0;
    this.selectedKey = '';
    this.board = null;
    this.highlights = [];
    this.highlightShift = null;
    this.page = new LadderPage(this);
    const generation = this.generation;
    this.events.once('shutdown', () => {
      if (this.generation === generation) this.alive = false;
      this.releaseHighlights();
      if (this.board) this.board.destroy();
      this.board = null;
      if (this.page) this.page.clear();
      if (this.skinHolder) this.skinHolder.release();
    });
    if (this.skinHolder) this.skinHolder.read(this);
    fxEnter(this);
    this.draw();
    this.loadLadder(generation);
  }

  update(time, delta) {
    if (this.page) this.page.tick(delta);
    if (this.board) this.board.tick(time, delta);
    if (this.isSkinned && this.skinHolder) this.skinHolder.update(time, delta);
    const shift = this.page && this.page.content ? this.page.content.y : 0;
    if (this.isSkinned && shift !== this.highlightShift) {
      this.highlightShift = shift;
      this.placeHighlights();
    }
  }

  current(generation) {
    return this.alive && !this.left && this.generation === generation;
  }

  async loadLadder(generation) {
    const ticket = generation || this.generation;
    try {
      const result = await ladderClient.inventory();
      if (!this.current(ticket)) return;
      this.inventory = asPlayerInventory(result.body);
      this.etag = result.etag;
      this.errorText = null;
      this.showReload = false;
    } catch (error) {
      if (!this.current(ticket)) return;
      const failure = ladderFailure(error);
      this.inventory = null;
      this.errorText = failure.text;
      this.showReload = true;
    }
    if (this.current(ticket)) this.draw();
  }

  rows() {
    const inventory = this.inventory;
    if (!inventory) return [];
    return (typeof ladderMedalRows === 'function') ? ladderMedalRows(inventory.medals) : [];
  }

  selectedIndex(rows) {
    const found = rows.findIndex((row, index) => inventoryMedalKey(row, index) === this.selectedKey);
    if (found >= 0) return found;
    if (!rows.length) {
      this.selectedKey = '';
      return -1;
    }
    this.selectedKey = inventoryMedalKey(rows[0], 0);
    return 0;
  }

  selectMedal(index) {
    const rows = this.rows();
    const row = rows[index];
    if (!row || this.busy) return;
    const key = inventoryMedalKey(row, index);
    if (key === this.selectedKey && !this.melting) return;
    this.selectedKey = key;
    this.melting = false;
    this.draw();
  }

  turnPage(page) {
    if (this.busy) return;
    const table = inventoryMedalPage(this.rows().length, this.medalColumns, this.medalRows, page);
    if (table.page === this.medalPage) return;
    this.medalPage = table.page;
    this.draw();
  }

  selectedRow() {
    const rows = this.rows();
    const index = this.selectedIndex(rows);
    return index >= 0 ? rows[index] : null;
  }

  openMelt(row) {
    if (!row || !row.melt || this.busy || this.left) return;
    this.melting = true;
    this.meltCount = row.melt.count || 1;
    this.draw();
  }

  closeMelt() {
    if (this.busy) return;
    this.melting = false;
    this.draw();
  }

  nudgeMelt(delta) {
    const row = this.selectedRow();
    if (!this.melting || !row || !row.melt || !row.melt.stack || this.busy) return;
    const max = row.melt.count || 1;
    const next = this.meltCount + delta;
    if (next < 1 || next > max) return;
    this.meltCount = next;
    this.draw();
  }

  async confirmMelt() {
    const row = this.selectedRow();
    if (!this.melting || !row || !row.melt || this.busy || this.left) return;
    if (!this.etag) {
      this.errorText = 'Could not read the ladder';
      this.showReload = true;
      this.draw();
      return;
    }
    const body = row.melt.medalId
      ? { medalId: row.melt.medalId }
      : { stack: row.melt.stack, count: this.meltCount };
    const generation = this.generation;
    this.busy = true;
    this.errorText = null;
    try {
      const result = await ladderClient.melt(body, this.etag);
      if (!this.current(generation)) return;
      const inventory = asPlayerInventory(result.body);
      if (inventory) this.inventory = inventory;
      this.etag = result.etag;
      this.melting = false;
      this.selectedKey = '';
      if (!inventory) await this.loadLadder(generation);
    } catch (error) {
      if (!this.current(generation)) return;
      const failure = ladderFailure(error);
      this.errorText = failure.text;
      this.showReload = failure.reload;
      if (error.statusCode === 412) {
        this.melting = false;
        await this.loadLadder(generation);
      }
    } finally {
      this.busy = false;
      if (this.current(generation) && !this.left) this.draw();
    }
  }

  blocked() {
    return !!this.melting;
  }

  onMelt() {
    const row = this.selectedRow();
    if (!row || !row.melt || this.busy || this.melting) return;
    this.openMelt(row);
  }

  onBack() {
    if (this.left) return;
    this.left = true;
    fxGoTo(this, this.returnTo || 'MenuScene');
  }

  draw() {
    const page = this.page;
    page.begin();
    if (this.board) this.board.destroy();
    this.board = null;
    page.heading('Inventory');
    const inventory = this.inventory;
    if (!inventory && !this.errorText) {
      page.text('Loading...');
    } else if (!inventory) {
      page.text(this.errorText || 'Could not read the ladder');
    } else {
      if (this.errorText) page.text(this.errorText);
      const rows = this.rows();
      const table = inventoryMedalPage(rows.length, this.medalColumns, this.medalRows, this.medalPage);
      this.medalPage = table.page;
      const selectedIndex = this.selectedIndex(rows);
      const selected = selectedIndex >= 0 ? rows[selectedIndex] : null;
      if (this.melting && (!selected || !selected.melt)) this.melting = false;
      const board = new InventoryBoard(this, page.inner);
      board.show({
        columns: this.medalColumns,
        rows: this.medalRows,
        page: this.medalPage,
        coins: ['gold', 'silver', 'copper'].map((key) => ({
          kind: key,
          count: typeof inventory[key] === 'number' ? inventory[key] : 0
        })),
        items: itemLines(inventory.items),
        medals: rows,
        selectedIndex: selectedIndex,
        selected: selected,
        busy: this.busy,
        melting: this.melting,
        onSelect: (index) => this.selectMedal(index),
        onPage: (next) => this.turnPage(next),
        onMelt: () => this.onMelt(),
        onCancel: () => this.closeMelt(),
        onNudge: (delta) => this.nudgeMelt(delta)
      });
      board.setPosition(page.left, page.y);
      page.content.add(board.root);
      page.y += board.height + 12;
      page.track({
        destroy: () => {
          if (this.board === board) this.board = null;
          board.destroy();
        }
      });
      this.board = board;
    }
    if (this.showReload) page.button('Reload', () => this.loadLadder(this.generation), { enabled: !this.busy });
    page.finish('BACK', () => this.onBack());
    if (this.melting) this.drawConfirm();
    this.applySkin();
  }

  drawConfirm() {
    const row = this.selectedRow();
    if (!row || !row.melt) return;
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;
    const dim = this.add.rectangle(0, 0, width, height, 0x000000, 0.45).setOrigin(0, 0).setDepth(20);
    dim.setInteractive();
    this.page.track(dim);
    const ask = ladderMeltAsk(row, this.meltCount);
    const cardW = Math.min(340, width - 32);
    const stack = !!(row.melt.stack);
    const cardH = stack ? 220 : 168;
    const rect = {
      x: (width - cardW) / 2,
      y: Math.max(16, (height - cardH) / 2),
      w: cardW,
      h: cardH
    };
    const card = this.add.graphics().setDepth(21);
    card.fillStyle(0x000000, 1);
    card.fillRect(rect.x, rect.y, rect.w, rect.h);
    card.lineStyle(2, 0xffffff, 1);
    card.strokeRect(rect.x, rect.y, rect.w, rect.h);
    this.page.track(card);
    const text = this.add.text(rect.x + 16, rect.y + 16, ask, {
      font: `${UI.body}px monospace`,
      fill: '#ffffff',
      wordWrap: { width: cardW - 32 }
    }).setOrigin(0, 0).setDepth(22);
    this.page.track(text);
    let buttonY = rect.y + 16 + text.height + 16;
    if (stack) {
      this.confirmButton(rect.x + 16, buttonY, 64, '−', () => this.nudgeMelt(-1), this.meltCount > 1);
      const count = this.add.text(rect.x + rect.w / 2, buttonY + 18, String(this.meltCount), {
        font: `${UI.heading}px monospace`,
        fill: '#ffffff'
      }).setOrigin(0.5).setDepth(22);
      this.page.track(count);
      this.confirmButton(rect.x + rect.w - 16 - 64, buttonY, 64, '+', () => this.nudgeMelt(1), this.meltCount < (row.melt.count || 1));
      buttonY += 52;
    }
    const half = (cardW - 48) / 2;
    this.confirmButton(rect.x + 16, buttonY, half, 'MELT', () => this.confirmMelt(), !this.busy);
    this.confirmButton(rect.x + 32 + half, buttonY, half, 'CANCEL', () => this.closeMelt(), !this.busy);
  }

  confirmButton(x, y, w, label, onClick, enabled) {
    const h = 40;
    const bg = this.add.graphics().setDepth(22);
    bg.lineStyle(2, enabled ? 0xffffff : 0x999999, 1);
    bg.strokeRect(x, y, w, h);
    const text = this.add.text(x + w / 2, y + h / 2, label, {
      font: `${UI.heading}px monospace`,
      fill: enabled ? '#ffffff' : '#999999'
    }).setOrigin(0.5).setDepth(22);
    const zone = this.add.zone(x + w / 2, y + h / 2, w, h).setDepth(23).setInteractive({ useHandCursor: !!enabled });
    zone.on('pointerup', () => {
      if (!enabled || this.busy) return;
      onClick();
    });
    this.page.track(bg);
    this.page.track(text);
    this.page.track(zone);
  }

  applySkin() {
    if (!this.isSkinned) return;
    const holder = this.skinHolder;
    if (!holder) return;
    if (!this.skinLive()) {
      if (holder.mounted) holder.release();
      holder.mount(this, {
        x: 0,
        y: 0,
        width: this.cameras.main.width,
        height: this.cameras.main.height
      });
    }
    if (!this.skinLive()) return;
    this.releaseHighlights();
    const buttons = [];
    const walk = (obj) => {
      if (!obj) return;
      if (obj.inventoryBoard) {
        collectInventoryButtons(obj, buttons);
        return;
      }
      if (obj.buttonText && obj.buttonBg) {
        buttons.push(obj);
        return;
      }
      if (obj.type === 'Text' && typeof styleUiSkinText === 'function') styleUiSkinText(obj, true);
      if (obj.list) obj.list.forEach(walk);
    };
    (this.page && this.page.objects || []).forEach(walk);
    buttons.forEach((btn) => {
      if (btn.detailPlate) {
        this.armSteadyHighlight(btn);
        return;
      }
      if (!btn.medalTile && !btn.keepLabel && typeof styleUiSkinMenuButton === 'function') styleUiSkinMenuButton(this, btn, true);
      this.armHighlight(btn);
    });
    this.highlightShift = this.page && this.page.content ? this.page.content.y : 0;
  }

  skinLive() {
    const mounted = this.skinHolder && this.skinHolder.mounted;
    const heatMap = mounted && mounted.heatMap;
    const field = heatMap && heatMap.field;
    return !!(heatMap && field && !field.destroyed && heatMap.scene === this);
  }

  armHighlight(btn) {
    const heatMap = this.skinHolder.mounted.heatMap;
    if (!heatMap || typeof UiBackHighlighter !== 'function') return;
    const cell = inventoryHeatCell(heatMap, btn);
    const w = inventoryHeatSpan(heatMap, btn.buttonWidth, 'col');
    const h = inventoryHeatSpan(heatMap, btn.buttonHeight, 'row');
    const highlight = new UiBackHighlighter(heatMap, {
      name: btn.menuLabel || 'Inventory',
      cycling: false,
      center: cell,
      target: { col: cell.col, row: cell.row },
      params: { speed: 6, delay: 0.5, gap: 0.4 },
      from: { width: w, height: h, angle: 0, heat: btn.medalSelected ? 0.35 : 0.1 },
      to: { width: w, height: h, angle: 0, heat: 0.9 }
    });
    highlight.armHover();
    this.keepHighlight(highlight, btn, true);
  }

  armSteadyHighlight(btn) {
    const heatMap = this.skinHolder.mounted.heatMap;
    if (!heatMap || typeof UiBackHighlighter !== 'function') return;
    const cell = inventoryHeatCell(heatMap, btn);
    const w = inventoryHeatSpan(heatMap, btn.buttonWidth, 'col');
    const h = inventoryHeatSpan(heatMap, btn.buttonHeight, 'row');
    const pose = { width: w, height: h, angle: 0, heat: 0.1 };
    const highlight = new UiBackHighlighter(heatMap, {
      name: 'Detail',
      cycling: false,
      center: cell,
      target: { col: cell.col, row: cell.row },
      params: { speed: 6, delay: 0, gap: 0 },
      from: pose,
      to: pose
    });
    this.keepHighlight(highlight, btn, false);
  }

  keepHighlight(highlight, btn, hover) {
    highlight.inventoryButton = btn;
    btn.menuHighlight = highlight;
    if (hover) {
      btn.on('pointerover', () => highlight.setHovered(true));
      btn.on('pointerout', () => highlight.setHovered(false));
    }
    this.highlights.push(highlight);
    const host = this.skinHolder.mounted;
    if (Array.isArray(host.nodes)) host.nodes.push(highlight);
  }

  placeHighlights() {
    if (!this.skinLive()) return;
    const heatMap = this.skinHolder.mounted.heatMap;
    (this.highlights || []).forEach((item) => {
      const btn = item && item.inventoryButton;
      const emitter = item && item.emitter;
      if (!btn || !emitter || typeof emitter.setCenter !== 'function') return;
      const next = emitter.setCenter(inventoryHeatCell(heatMap, btn));
      emitter.center.col = next.col;
      emitter.center.row = next.row;
    });
  }

  releaseHighlights() {
    const heatMap = this.skinLive() ? this.skinHolder.mounted.heatMap : null;
    (this.highlights || []).forEach((item) => {
      if (item && typeof item.detach === 'function') item.detach();
      else if (heatMap && item && item.emitter) heatMap.removeHighlighter(item.emitter);
    });
    this.highlights = [];
  }
}

function collectInventoryButtons(obj, buttons) {
  if (!obj) return;
  if (obj.detailPlate || obj.medalTile || (obj.buttonText && obj.buttonBg)) {
    buttons.push(obj);
    return;
  }
  if (obj.list) obj.list.forEach((child) => collectInventoryButtons(child, buttons));
}

function inventoryHeatCell(heatMap, btn) {
  if (btn && btn.medalTile && typeof btn.getWorldTransformMatrix === 'function') {
    const matrix = btn.getWorldTransformMatrix();
    return skinHeatCell(heatMap, matrix.tx, matrix.ty);
  }
  const bounds = btn.getBounds();
  return skinHeatCell(heatMap, bounds.centerX, bounds.centerY);
}

function inventoryHeatSpan(heatMap, pixels, axis) {
  return Math.max(4, skinHeatSpan(heatMap, pixels, axis));
}

function asPlayerInventory(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.inventory && typeof body.inventory === 'object' && !Array.isArray(body.inventory)) return body.inventory;
  if (typeof body.gold === 'number' || Array.isArray(body.medals) || (body.items && typeof body.items === 'object')) {
    return body;
  }
  return null;
}

function coinWord(key) {
  if (typeof CampaignLabels !== 'undefined' && CampaignLabels.word) return CampaignLabels.word(key);
  return key ? key.charAt(0).toUpperCase() + key.slice(1) : '';
}

function itemLines(items) {
  const source = items && typeof items === 'object' ? items : {};
  const order = (typeof CampaignLabels !== 'undefined' && CampaignLabels.ITEM_ORDER) ? CampaignLabels.ITEM_ORDER : [];
  const lines = [];
  const seen = {};
  order.forEach((key) => {
    seen[key] = true;
    const count = source[key];
    if (typeof count === 'number' && count > 0) lines.push(`${coinWord(key)} ${count}`);
  });
  Object.keys(source).forEach((key) => {
    if (seen[key]) return;
    const count = source[key];
    if (typeof count === 'number' && count > 0) lines.push(`${coinWord(key)} ${count}`);
  });
  return lines;
}
