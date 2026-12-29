/**
 * HistoryComponent
 * The chapter history list: a smaller date, the result, then resource pictures.
 * A drag scrolls. A short tap reports the row.
 * Classic global.
 */
class HistoryComponent {
  constructor(scene, options) {
    const opts = options || {};
    this.scene = scene;
    this.lit = !!opts.lit;
    this.onSelect = opts.onSelect;
    this.onScroll = opts.onScroll;
    this.scroll = opts.scroll || 0;
    this.pictures = [];
    this.objects = [];
    this.dead = false;
    this.unbind = null;
  }

  setFrame(entries, x, y, w, h) {
    this.clearFrame();
    const rows = entries || [];
    const rowH = 44;
    const scene = this.scene;
    let textW = w;
    let heights = rows.map((entry) => this.rowHeight(entry, textW));
    let contentH = heights.reduce((sum, height) => sum + height, 0) || rowH;
    if (contentH > h) {
      textW = Math.max(20, w - 10);
      heights = rows.map((entry) => this.rowHeight(entry, textW));
      contentH = heights.reduce((sum, height) => sum + height, 0) || rowH;
    }
    const maxScroll = Math.max(0, contentH - h);
    const scroll = Math.min(maxScroll, Math.max(0, this.scroll || 0));
    this.scroll = scroll;
    if (typeof this.onScroll === 'function') this.onScroll(scroll);
    const holder = scene.add.container(x, y - scroll);
    let cursor = 0;
    rows.forEach((entry, index) => {
      const row = scene.add.container(0, cursor);
      this.fillRow(row, entry, textW, heights[index]);
      holder.add(row);
      cursor += heights[index];
    });
    this.track(holder);
    const mask = scene.make.graphics({ add: false });
    mask.fillStyle(0xffffff, 1);
    mask.fillRect(x, y, w, h);
    const geom = mask.createGeometryMask();
    holder.setMask(geom);
    this.track({
      destroy: () => {
        if (holder && !holder.destroyed && holder.clearMask) holder.clearMask(false);
        if (geom && geom.destroy) geom.destroy();
        if (mask && !mask.destroyed) mask.destroy();
      }
    });
    const bar = scene.add.graphics();
    this.track(bar);
    const paintBar = (offset) => {
      bar.clear();
      if (maxScroll <= 0) return;
      const thumbH = Math.max(18, Math.min(h, (h * h) / contentH));
      const travel = Math.max(1, h - thumbH);
      const thumbY = y + travel * (offset / maxScroll);
      const trackX = x + w - 4;
      bar.fillStyle(0x000000, 0.55);
      bar.fillRect(trackX - 1, thumbY, 4, thumbH);
      bar.fillStyle(0xffffff, 0.95);
      bar.fillRect(trackX, thumbY + 1, 2, Math.max(1, thumbH - 2));
    };
    paintBar(scroll);
    const zone = scene.add.zone(x + w / 2, y + h / 2, w, h).setInteractive();
    const apply = (next) => {
      const clamped = Math.min(maxScroll, Math.max(0, next));
      this.scroll = clamped;
      if (typeof this.onScroll === 'function') this.onScroll(clamped);
      holder.y = y - clamped;
      paintBar(clamped);
    };
    let originY = null;
    let drag = null;
    const onMove = (pointer) => {
      if (!drag || !pointer.isDown) return;
      apply(drag.scroll - (pointer.y - drag.y));
    };
    const onUp = (pointer) => {
      const start = originY;
      originY = null;
      drag = null;
      scene.input.off('pointermove', onMove);
      scene.input.off('pointerup', onUp);
      scene.input.off('pointerupoutside', onUp);
      if (start == null || !pointer || Math.abs(pointer.y - start) > 12) return;
      if (pointer.worldY < y || pointer.worldY > y + h) return;
      const local = pointer.worldY - holder.y;
      let index = -1;
      let top = 0;
      for (let i = 0; i < heights.length; i += 1) {
        if (local >= top && local < top + heights[i]) {
          index = i;
          break;
        }
        top += heights[i];
      }
      const entry = rows[index];
      if (entry && typeof this.onSelect === 'function') this.onSelect(entry);
    };
    zone.on('pointerdown', (pointer) => {
      originY = pointer.y;
      drag = { y: pointer.y, scroll: this.scroll || 0 };
      scene.input.on('pointermove', onMove);
      scene.input.on('pointerup', onUp);
      scene.input.on('pointerupoutside', onUp);
    });
    zone.on('wheel', (pointer, _dx, dy) => {
      if (pointer && pointer.event && typeof pointer.event.preventDefault === 'function') {
        pointer.event.preventDefault();
      }
      apply((this.scroll || 0) + dy);
    });
    this.track(zone);
    this.unbind = () => {
      scene.input.off('pointermove', onMove);
      scene.input.off('pointerup', onUp);
      scene.input.off('pointerupoutside', onUp);
    };
  }

  tick(time, delta) {
    if (this.dead) return;
    (this.pictures || []).forEach((mark) => {
      if (mark && mark.update) mark.update(time, delta);
    });
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    this.clearFrame();
  }

  track(obj) {
    this.objects.push(obj);
    return obj;
  }

  clearFrame() {
    this.releasePictures();
    if (this.unbind) this.unbind();
    this.unbind = null;
    (this.objects || []).forEach((obj) => {
      if (obj && obj.destroy) obj.destroy();
    });
    this.objects = [];
  }

  rowHeight(entry, w) {
    if (!entry || !entry.detail) return 44;
    const probe = this.text(entry.detail, 12);
    probe.setWordWrapWidth(w);
    const top = entry.parts && entry.parts.length ? 44 : 28;
    const height = Math.max(44, top + probe.height + 8);
    probe.destroy();
    return height;
  }

  fillRow(row, entry, w, h) {
    const scene = this.scene;
    const rule = scene.add.graphics();
    rule.lineStyle(1, this.lit ? 0xffffff : 0xcccccc, this.lit ? 0.45 : 1);
    rule.lineBetween(0, h - 1, w, h - 1);
    row.add(rule);
    const parts = entry.parts || [];
    const headY = parts.length ? 10 : h / 2;
    let headX = 0;
    if (entry.date) {
      const date = this.text(entry.date, 10);
      date.setOrigin(0, 0.5);
      date.setPosition(0, headY);
      row.add(date);
      headX = date.width + 8;
    }
    if (entry.scoreText) {
      const score = this.text(entry.scoreText, 12);
      score.setOrigin(0, 0.5);
      score.setPosition(headX, headY);
      row.add(score);
    }
    if (entry.detail) {
      const detail = this.text(entry.detail, 12);
      detail.setOrigin(0, 0);
      detail.setWordWrapWidth(w);
      detail.setPosition(0, parts.length ? 44 : 28);
      row.add(detail);
    }
    if (!parts.length) return;
    const icon = 18;
    const iconY = 22;
    let x = 0;
    let cut = false;
    const ellipsis = () => {
      if (cut || x >= w) return;
      const mark = this.text('…', 12);
      mark.setOrigin(0, 0.5);
      mark.setPosition(x, iconY + icon / 2);
      row.add(mark);
      cut = true;
    };
    parts.forEach((part) => {
      if (cut) return;
      const count = part.count ? String(part.count) : '';
      const role = part.role || '';
      const countText = count ? this.text(count, 12) : null;
      const roleText = role ? this.text(role, 12) : null;
      const countW = countText ? countText.width + 2 : 0;
      const roleW = roleText ? roleText.width + 2 : 0;
      const picture = typeof ResultResourcePicture === 'function' && ResultResourcePicture.supports(part.resource);
      const iconW = picture ? icon + 2 : 0;
      const fallback = !picture && part.word ? this.text(part.word, 12) : null;
      const fallbackW = fallback ? fallback.width + 2 : 0;
      const need = countW + iconW + fallbackW + roleW + 8;
      if (x + need > w) {
        if (countText) countText.destroy();
        if (roleText) roleText.destroy();
        if (fallback) fallback.destroy();
        ellipsis();
        return;
      }
      if (countText) {
        countText.setOrigin(0, 0.5);
        countText.setPosition(x, iconY + icon / 2);
        row.add(countText);
        x += countText.width + 2;
      }
      if (picture) {
        this.placePicture(part.resource, row, x, iconY, icon);
        x += icon + 2;
      } else if (fallback) {
        fallback.setOrigin(0, 0.5);
        fallback.setPosition(x, iconY + icon / 2);
        row.add(fallback);
        x += fallback.width + 2;
      }
      if (roleText) {
        roleText.setOrigin(0, 0.5);
        roleText.setPosition(x, iconY + icon / 2);
        row.add(roleText);
        x += roleText.width + 8;
      } else {
        x += 6;
      }
    });
  }

  placePicture(kind, row, x, y, size) {
    if (typeof ResultResourcePicture !== 'function' || !ResultResourcePicture.supports(kind)) return false;
    const pic = new ResultResourcePicture(this.scene, kind, x, y, size);
    this.pictures.push(pic);
    const image = pic.image;
    if (image && row) {
      row.add(image);
      image.setPosition(x, y);
      image.setDisplaySize(size, size);
    }
    return true;
  }

  releasePictures() {
    const marks = this.pictures || [];
    this.pictures = [];
    marks.forEach((mark) => {
      if (!mark) return;
      if (mark.image && !mark.image.scene) mark.image = null;
      if (mark.destroy) mark.destroy();
    });
  }

  text(value, size) {
    const made = this.scene.add.text(0, 0, value == null ? '' : String(value), {
      font: `${size}px monospace`,
      fill: this.lit ? '#ffffff' : '#000000'
    });
    if (this.lit && typeof made.setStroke === 'function') made.setStroke('#000000', 3);
    return made;
  }
}
