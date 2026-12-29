/**
 * Plain phone column for the ladder scenes. No tweens and no delayedCall.
 * Classic global: LadderPage, ladderRemaining.
 */

function ladderFailure(error) {
  if (!error) return { text: 'Could not read the ladder', reload: true };
  if (error.message === 'Could not read the campaign') {
    return { text: error.message, reload: true };
  }
  if (error.statusCode === 412 || error.statusCode === 0 || error.message === 'Could not read the ladder') {
    return { text: 'Could not read the ladder', reload: true };
  }
  return {
    text: (error.data && error.data.detail) || error.message || 'Could not read the ladder',
    reload: false
  };
}

function ladderRemaining(resetAt, serverNow) {
  const reset = Number(resetAt);
  const now = Number(serverNow);
  if (!Number.isFinite(reset) || !Number.isFinite(now)) return 0;
  return Math.max(0, reset - now);
}

class LadderPage {
  constructor(scene) {
    this.scene = scene;
    this.objects = [];
    this.bags = [];
    this.labels = [];
    this.content = null;
    this.scroll = 0;
    this.maxScroll = 0;
    this.dragY = null;
    this.lists = [];
    this.masks = [];
  }

  begin() {
    this.clear();
    const camera = this.scene.cameras.main;
    this.width = camera.width;
    this.height = camera.height;
    this.left = 12;
    this.inner = this.width - 24;
    this.y = 16;
    this.content = this.scene.add.container(0, 0);
    this.track(this.content);
  }

  clear() {
    const graphics = this.maskGraphics;
    this.maskGraphics = null;
    if (this.content && this.content.clearMask) this.content.clearMask(true);
    if (graphics && !graphics.destroyed && graphics.destroy) graphics.destroy();
    (this.objects || []).forEach((obj) => {
      if (obj && obj.destroy) obj.destroy();
    });
    this.objects = [];
    this.bags = [];
    this.labels = [];
    this.content = null;
    this.scroll = 0;
    this.maxScroll = 0;
    this.dragY = null;
    this.lists = [];
    this.masks = [];
  }

  track(obj) {
    this.objects.push(obj);
    return obj;
  }

  text(value, size) {
    if (value == null || value === '') return null;
    const font = size || (typeof UI !== 'undefined' ? UI.body : 14);
    const made = this.scene.add.text(this.left, this.y, String(value), {
      font: `${font}px monospace`,
      fill: '#000000',
      wordWrap: { width: this.inner }
    }).setOrigin(0, 0);
    this.content.add(made);
    this.y += made.height + 8;
    return made;
  }

  heading(value) {
    const font = typeof UI !== 'undefined' ? UI.title : 28;
    return this.text(value, font);
  }

  panel(component, gap) {
    if (!component || !component.root || !this.content) return null;
    const space = gap == null ? 12 : gap;
    component.setPosition(this.left + component.width / 2, this.y + component.height / 2);
    this.content.add(component.root);
    this.y += component.height + space;
    return component;
  }

  live(value, bag, render) {
    this.useBag(bag);
    const made = this.text(value);
    if (made) this.labels.push({ text: made, bag, render });
    return made;
  }

  useBag(bag) {
    if (!bag) return;
    if (this.bags.indexOf(bag) < 0) this.bags.push(bag);
  }

  tick(delta) {
    const step = Number(delta) || 0;
    this.bags.forEach((bag) => {
      bag.remaining = Math.max(0, bag.remaining - step);
    });
    this.labels.forEach((label) => {
      if (!label.text || !label.bag || !label.render) return;
      const next = label.render(label.bag.remaining);
      if (next != null && label.text.text !== next) label.text.setText(next);
    });
    const shift = this.content ? this.content.y : 0;
    (this.masks || []).forEach((mask) => {
      if (mask.graphics && !mask.graphics.destroyed) mask.graphics.setPosition(mask.x, mask.y + shift);
    });
  }

  /**
   * A short scrolling log, the same shape as the map history list.
   * Each entry is `{ title, detail, onClick }`.
   */
  list(entries) {
    const rows = (entries || []).filter((entry) => entry && (entry.title || entry.detail));
    if (!rows.length || !this.content) return;
    const rowH = 44;
    const shown = Math.min(rows.length, 4);
    const h = shown * rowH;
    const x = this.left;
    const y = this.y;
    const w = this.inner;
    this.y += h + 8;
    const maxScroll = Math.max(0, rows.length * rowH - h);
    const textW = maxScroll > 0 ? w - 12 : w;
    const holder = this.scene.add.container(x, y);
    rows.forEach((entry, index) => {
      const row = this.scene.add.container(0, index * rowH);
      paintHistoryRow(this.scene, row, entry, textW, rowH);
      holder.add(row);
    });
    this.content.add(holder);
    const maskGraphics = this.scene.make.graphics({ add: false });
    maskGraphics.setPosition(x, y);
    maskGraphics.fillStyle(0xffffff, 1);
    maskGraphics.fillRect(0, 0, w, h);
    const geom = maskGraphics.createGeometryMask();
    holder.setMask(geom);
    this.masks.push({ graphics: maskGraphics, x, y });
    this.track({
      destroy: () => {
        if (holder && !holder.destroyed && holder.clearMask) holder.clearMask(false);
        if (geom && geom.destroy) geom.destroy();
        if (maskGraphics && !maskGraphics.destroyed) maskGraphics.destroy();
      }
    });
    const bar = this.scene.add.graphics();
    this.content.add(bar);
    let scroll = 0;
    const paintBar = () => {
      bar.clear();
      if (maxScroll <= 0) return;
      const thumbH = Math.max(18, Math.min(h, (h * h) / (rows.length * rowH)));
      const travel = Math.max(1, h - thumbH);
      const thumbY = y + travel * (scroll / maxScroll);
      bar.fillStyle(0x000000, 0.55);
      bar.fillRect(x + w - 5, thumbY, 4, thumbH);
      bar.fillStyle(0xffffff, 0.95);
      bar.fillRect(x + w - 4, thumbY + 1, 2, Math.max(1, thumbH - 2));
    };
    paintBar();
    this.lists.push({ x, y, w, h });
    const zone = this.scene.add.zone(x + w / 2, y + h / 2, w, h).setInteractive();
    this.content.add(zone);
    let originY = null;
    zone.on('pointerdown', (pointer) => {
      originY = pointer.y;
      this.dragY = null;
    });
    zone.on('pointermove', (pointer) => {
      if (!pointer.isDown || originY == null || maxScroll <= 0) return;
      const dy = pointer.y - originY;
      originY = pointer.y;
      scroll = Math.max(0, Math.min(maxScroll, scroll - dy));
      holder.y = y - scroll;
      paintBar();
    });
    zone.on('pointerup', (pointer) => {
      const start = originY;
      originY = null;
      if (start == null || Math.abs(pointer.y - start) > 12) return;
      if (this.scene.busy) return;
      const contentY = this.content ? this.content.y : 0;
      const local = pointer.worldY - contentY - y;
      if (local < 0 || local > h) return;
      const index = Math.floor((local + scroll) / rowH);
      const entry = rows[index];
      if (entry && entry.onClick) entry.onClick();
    });
  }

  button(label, onClick, options) {
    const height = (options && options.height) || (typeof UI !== 'undefined' ? UI.menuBtnH : 44);
    const made = this.makeButton(this.left, this.y, this.inner, height, label, onClick, !options || options.enabled !== false, options || {});
    this.y += made.buttonHeight + 8;
    return made;
  }

  choices(options, selected, onPick) {
    const list = options || [];
    if (!list.length) return;
    const gap = 8;
    const w = (this.inner - gap * (list.length - 1)) / list.length;
    const font = typeof UI !== 'undefined' ? UI.body : 14;
    let rowH = 40;
    list.forEach((option, index) => {
      const made = this.makeButton(
        this.left + index * (w + gap),
        this.y,
        w,
        40,
        option.label,
        () => onPick(option.id),
        true,
        { selected: option.id === selected, font }
      );
      rowH = Math.max(rowH, made.buttonHeight);
    });
    this.y += rowH + 8;
  }

  finish(label, onClick, options) {
    const backH = 44;
    const backY = this.height - 16 - backH;
    const limit = options && options.limit != null ? options.limit : backY - 8;
    if (this.y > limit && this.content) {
      this.maxScroll = this.y - limit;
      const maskGraphics = this.scene.make.graphics({ add: false });
      maskGraphics.fillStyle(0xffffff);
      maskGraphics.fillRect(0, 0, this.width, limit);
      this.maskGraphics = maskGraphics;
      this.content.setMask(maskGraphics.createGeometryMask());
      this.bindScroll();
    }
    this.makeButton(this.left, backY, this.inner, backH, label, onClick, true, { pinned: true, allowBusy: true });
  }

  pointerInList(pointer) {
    const shift = this.content ? this.content.y : 0;
    return (this.lists || []).some((rect) => {
      const top = rect.y + shift;
      return pointer.worldX >= rect.x && pointer.worldX <= rect.x + rect.w
        && pointer.worldY >= top && pointer.worldY <= top + rect.h;
    });
  }

  bindScroll() {
    const onDown = (pointer) => {
      if (this.pointerInList(pointer)) return;
      this.dragY = pointer.y;
    };
    const onMove = (pointer) => {
      if (!pointer.isDown || this.dragY == null || !(this.maxScroll > 0) || !this.content) return;
      const dy = pointer.y - this.dragY;
      this.dragY = pointer.y;
      const next = Math.max(0, Math.min(this.maxScroll, this.scroll - dy));
      this.scroll = next;
      this.content.y = -next;
    };
    this.scene.input.on('pointerdown', onDown);
    this.scene.input.on('pointermove', onMove);
    this.track({
      destroy: () => {
        this.scene.input.off('pointerdown', onDown);
        this.scene.input.off('pointermove', onMove);
      }
    });
  }

  makeButton(x, y, w, h, label, onClick, enabled, options) {
    const font = (options && options.font) || (typeof UI !== 'undefined' ? UI.heading : 16);
    const text = this.scene.add.text(0, 0, label, {
      font: `${font}px monospace`,
      fill: enabled ? '#000000' : '#999999',
      align: 'center',
      wordWrap: { width: Math.max(20, w - 12) }
    }).setOrigin(0.5);
    const height = Math.max(h, text.height + 12);
    const bg = this.scene.add.graphics();
    paintLadderButton(bg, w, height, enabled, !!(options && options.selected));
    const btn = this.scene.add.container(x + w / 2, y + height / 2, [bg, text]);
    btn.buttonHeight = height;
    btn.buttonWidth = w;
    btn.buttonBg = bg;
    btn.buttonText = text;
    btn.menuLabel = label;
    btn.menuSelected = !!(options && options.selected);
    btn.setInteractive(
      new Phaser.Geom.Rectangle(-w / 2, -height / 2, w, height),
      Phaser.Geom.Rectangle.Contains,
      { useHandCursor: true }
    );
    let originY = 0;
    btn.on('pointerdown', (pointer) => {
      originY = pointer.y;
    });
    btn.on('pointerup', (pointer) => {
      if (!enabled) return;
      if (this.scene.busy && !(options && options.allowBusy)) return;
      if (this.scene.blocked && this.scene.blocked()) return;
      if (Math.abs(pointer.y - originY) > 12) return;
      if (onClick) onClick();
    });
    if (options && options.pinned) this.track(btn);
    else if (this.content) this.content.add(btn);
    return btn;
  }
}

function paintHistoryRow(scene, row, entry, w, h) {
  const rule = scene.add.graphics();
  const skinned = !!(scene && scene.isSkinned);
  rule.lineStyle(1, skinned ? 0xffffff : 0xcccccc, skinned ? 0.45 : 1);
  rule.lineBetween(0, h - 1, w, h - 1);
  row.add(rule);
  const title = scene.add.text(0, entry.detail ? 4 : h / 2, entry.title || '', {
    font: '12px monospace',
    fill: '#000000'
  }).setOrigin(0, entry.detail ? 0 : 0.5);
  row.add(title);
  if (!entry.detail) return;
  const detail = scene.add.text(0, 22, entry.detail, {
    font: '12px monospace',
    fill: '#444444',
    wordWrap: { width: w }
  }).setOrigin(0, 0);
  row.add(detail);
}

function paintLadderButton(bg, w, h, enabled, selected) {
  bg.clear();
  if (selected || !enabled) {
    bg.fillStyle(0xeeeeee, 1);
    bg.fillRect(-w / 2, -h / 2, w, h);
  }
  bg.lineStyle(2, enabled ? 0x000000 : 0x999999, 1);
  bg.strokeRect(-w / 2, -h / 2, w, h);
}

this.ladderFailure = ladderFailure;
this.ladderRemaining = ladderRemaining;
this.LadderPage = LadderPage;
