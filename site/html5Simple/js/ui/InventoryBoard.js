/**
 * InventoryBoard
 * List layout: currency squares, a paged medal table, and the detail dock.
 * Each medal tile is a button. The scene puts a back highlight behind it
 * when the skin is on. Columns and rows come from the caller.
 * Classic global.
 */
const INVENTORY_GLASS = 0x000000;
const INVENTORY_GLASS_ALPHA = 0.5;
const INVENTORY_DETAIL_H = 118;
const INVENTORY_FIELD = 0xfff6ec;
const INVENTORY_FIELD_ALPHA = 0.5;
const INVENTORY_SELECT = 0xffd24a;
const INVENTORY_INK = '#1a120c';
const INVENTORY_LIGHT = '#ffffff';
const INVENTORY_STROKE = 0x1a120c;
const INVENTORY_GOLD = 0xffd24a;
const INVENTORY_SILVER = 0xd5d8de;
const INVENTORY_COPPER = 0xc46a3a;

class InventoryBoard {
    constructor(scene, width) {
        this.scene = scene;
        this.width = width;
        this.height = 0;
        this.pictures = [];
        this.root = scene.add.container(0, 0);
        this.root.inventoryBoard = true;
        this.dead = false;
    }

    setPosition(x, y) {
        this.root.setPosition(x, y);
    }

    tick(time, delta) {
        if (this.dead) return;
        this.pictures.forEach((pic) => {
            if (pic && pic.update) pic.update(time, delta);
        });
    }

    destroy() {
        if (this.dead) return;
        this.dead = true;
        this.releasePictures();
        if (this.root && this.root.scene && this.root.destroy) this.root.destroy();
        this.root = null;
    }

    show(model) {
        if (this.dead || !this.root) return;
        this.releasePictures();
        this.root.removeAll(true);
        const spec = model || {};
        const gap = 12;
        let y = 0;
        y = this.currencies(y, spec);
        y += gap;
        y = this.medals(y, spec);
        y += gap;
        y = this.detail(y, spec);
        this.height = y;
        this.root.ladderWidth = this.width;
        this.root.ladderHeight = y;
    }

    releasePictures() {
        const marks = this.pictures || [];
        this.pictures = [];
        marks.forEach((mark) => {
            if (mark && mark.destroy) mark.destroy();
        });
    }

    currencies(top, spec) {
        const pad = 8;
        const icon = 26;
        const items = spec.items || [];
        const lineH = 18;
        const h = pad + icon + (items.length ? 8 + items.length * lineH : 0) + pad;
        this.glass(0, top, this.width, h);
        let x = pad;
        const y = top + pad;
        (spec.coins || []).forEach((coin) => {
            this.coinMark(x, y, icon, coin);
            const count = coin && typeof coin.count === 'number' ? coin.count : 0;
            const text = this.scene.add.text(x + icon + 4, y + icon / 2, String(count), {
                font: '19.5px monospace',
                fill: INVENTORY_LIGHT
            }).setOrigin(0, 0.5);
            this.root.add(text);
            x += icon + 4 + text.width + 10;
        });
        items.forEach((line, index) => {
            const text = this.scene.add.text(pad, y + icon + 8 + index * lineH, line, {
                font: `${UI.body}px monospace`,
                fill: INVENTORY_LIGHT
            }).setOrigin(0, 0);
            this.root.add(text);
        });
        return top + h;
    }

    coinMark(x, y, size, coin) {
        const kind = coin && coin.kind;
        let pictured = false;
        if (kind && typeof ResultResourcePicture === 'function' && ResultResourcePicture.supports(kind)) {
            try {
                const pic = new ResultResourcePicture(this.scene, kind, x, y, size);
                if (pic.image) {
                    this.root.add(pic.image);
                    this.pictures.push(pic);
                    pictured = true;
                }
            } catch (error) {
                pictured = false;
            }
        }
        if (!pictured) this.coinRing(x, y, size, inventoryMetalFill(kind));
    }

    coinRing(x, y, size, color) {
        const g = this.scene.add.graphics();
        const r = size / 2 - 3;
        g.lineStyle(Math.max(3, size * 0.12), color, 1);
        g.strokeCircle(x + size / 2, y + size / 2, r);
        g.lineStyle(2, INVENTORY_STROKE, 1);
        g.strokeCircle(x + size / 2, y + size / 2, r);
        this.root.add(g);
    }

    medals(top, spec) {
        const pad = 8;
        const gap = 4;
        const medals = spec.medals || [];
        const table = inventoryMedalPage(medals.length, spec.columns, spec.rows, spec.page);
        const inner = this.width - pad * 2;
        const tileW = (inner - gap * (table.columns - 1)) / table.columns;
        const tileH = Math.max(48, tileW + 16);
        const gridH = medals.length
            ? table.rows * tileH + (table.rows - 1) * gap
            : 36;
        const h = pad + 36 + 8 + gridH + pad;
        this.label('Medals', pad, top + pad, INVENTORY_LIGHT);
        this.pager(top + pad, table, spec);
        const gridY = top + pad + 36 + 8;
        if (!medals.length) {
            const empty = this.scene.add.text(pad, gridY, 'No medals', {
                font: `${UI.body}px monospace`,
                fill: INVENTORY_LIGHT
            }).setOrigin(0, 0);
            this.root.add(empty);
            return top + h;
        }
        for (let slot = 0; slot < table.columns * table.rows; slot += 1) {
            const col = slot % table.columns;
            const row = Math.floor(slot / table.columns);
            const x = pad + col * (tileW + gap);
            const y = gridY + row * (tileH + gap);
            const index = table.start + slot;
            if (index >= table.end) continue;
            this.medalTile(x, y, tileW, tileH, medals[index], index, index === spec.selectedIndex, spec);
        }
        return top + h;
    }

    pager(y, table, spec) {
        const chip = `${table.page + 1} / ${table.pages}`;
        const font = `${UI.body}px monospace`;
        const sample = this.scene.add.text(0, 0, chip, { font: font, fill: INVENTORY_INK }).setOrigin(0, 0);
        const chipW = sample.width + 16;
        const chipH = Math.max(28, sample.height + 8);
        sample.destroy();
        const right = this.width - 8;
        const chipX = right - chipW;
        const plate = this.scene.add.graphics();
        plate.fillStyle(INVENTORY_SELECT, 1);
        plate.fillRect(chipX, y, chipW, chipH);
        plate.lineStyle(2, INVENTORY_STROKE, 1);
        plate.strokeRect(chipX, y, chipW, chipH);
        this.root.add(plate);
        const text = this.scene.add.text(chipX + chipW / 2, y + chipH / 2, chip, {
            font: font,
            fill: INVENTORY_INK
        }).setOrigin(0.5);
        this.root.add(text);
        const btn = 28;
        const step = btn + 6;
        this.wordButton(chipX - 6 - btn, y + (chipH - btn) / 2, btn, btn, '>', () => {
            if (spec.onPage) spec.onPage(table.page + 1);
        }, table.page < table.pages - 1 && !spec.busy);
        this.wordButton(chipX - 6 - step - btn, y + (chipH - btn) / 2, btn, btn, '<', () => {
            if (spec.onPage) spec.onPage(table.page - 1);
        }, table.page > 0 && !spec.busy);
    }

    medalTile(x, y, w, h, row, index, selected, spec) {
        const btn = this.scene.add.container(x + w / 2, y + h / 2);
        const bg = this.scene.add.graphics();
        paintInventoryTile(bg, w, h, selected);
        const glyph = this.scene.add.graphics();
        paintInventoryMedal(glyph, inventoryMedalGlyph(row && row.madeOf), inventoryMetalFill(row && row.madeOf), w, h);
        const caption = metalName(row && row.madeOf) || '';
        const text = this.scene.add.text(0, h / 2 - 4, caption, {
            font: `${Math.max(8, Math.min(UI.small, Math.floor(w / 5)))}px monospace`,
            fill: INVENTORY_INK
        }).setOrigin(0.5, 1);
        btn.add([bg, glyph, text]);
        btn.buttonWidth = w;
        btn.buttonHeight = h;
        btn.buttonBg = bg;
        btn.medalTile = true;
        btn.medalSelected = !!selected;
        btn.menuLabel = caption || 'Medal';
        btn.setInteractive(
            new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
            Phaser.Geom.Rectangle.Contains,
            { useHandCursor: true }
        );
        let originY = 0;
        btn.on('pointerdown', (pointer) => {
            originY = pointer.y;
        });
        btn.on('pointerup', (pointer) => {
            if (spec.busy) return;
            if (Math.abs(pointer.y - originY) > 12) return;
            if (spec.onSelect) spec.onSelect(index);
        });
        this.root.add(btn);
    }

    detail(top, spec) {
        const h = INVENTORY_DETAIL_H;
        const row = spec.selected;
        const sentence = row && typeof LadderCopy !== 'undefined'
            ? LadderCopy.medalSentence(row.view)
            : '';
        const shown = sentence || (spec.medals && spec.medals.length ? 'Select a medal' : 'No medals');
        this.knockoutPlate(0, top, this.width, h, 'Detail', shown);
        const canMelt = !!(row && row.melt) && !spec.busy && !spec.melting;
        const melt = this.wordButton(this.width - 8 - 80, top + (h - 36) / 2, 80, 36, 'MELT', () => {
            if (spec.onMelt) spec.onMelt();
        }, canMelt);
        melt.keepLabel = true;
        return top + h;
    }

    knockoutPlate(x, y, w, h, title, sentence) {
        const plate = this.scene.add.container(x, y);
        const rt = this.scene.add.renderTexture(0, 0, w, h).setOrigin(0, 0);
        rt.fill(0x000000, 1, 0, 0, w, h);
        const titleMade = this.scene.make.text({
            add: false,
            text: title,
            style: {
                font: `${UI.heading}px monospace`,
                fill: '#ffffff',
                stroke: '#ffffff',
                strokeThickness: 2
            }
        });
        rt.erase(titleMade, 8, 8);
        const body = this.scene.make.text({
            add: false,
            text: sentence,
            style: {
                font: `${UI.body}px monospace`,
                fill: '#ffffff',
                stroke: '#ffffff',
                strokeThickness: 2,
                wordWrap: { width: Math.max(40, w - 16 - 96) }
            }
        });
        rt.erase(body, 8, 8 + titleMade.height + 8);
        titleMade.destroy();
        body.destroy();
        plate.add(rt);
        const box = this.scene.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0);
        plate.add(box);
        plate.detailPlate = true;
        plate.buttonWidth = w;
        plate.buttonHeight = h;
        plate.menuLabel = 'Detail';
        this.root.add(plate);
    }

    glass(x, y, w, h, steady) {
        const plate = this.scene.add.container(x, y);
        const g = this.scene.add.graphics();
        g.fillStyle(INVENTORY_GLASS, INVENTORY_GLASS_ALPHA);
        g.fillRect(0, 0, w, h);
        g.lineStyle(1, 0xffffff, 0.45);
        g.strokeRect(0, 0, w, h);
        plate.add(g);
        if (steady) {
            const box = this.scene.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0);
            plate.add(box);
            plate.detailPlate = true;
            plate.buttonWidth = w;
            plate.buttonHeight = h;
            plate.menuLabel = 'Detail';
        }
        this.root.add(plate);
    }

    label(value, x, y, fill) {
        const text = this.scene.add.text(x, y, value, {
            font: `${UI.heading}px monospace`,
            fill: fill || INVENTORY_INK
        }).setOrigin(0, 0);
        this.root.add(text);
    }

    wordButton(x, y, w, h, label, onClick, enabled) {
        const font = `${UI.heading}px monospace`;
        const text = this.scene.add.text(0, 0, label, {
            font: font,
            fill: enabled ? INVENTORY_LIGHT : '#999999'
        }).setOrigin(0.5);
        const bg = this.scene.add.graphics();
        bg.lineStyle(2, enabled ? 0xffffff : 0x999999, 1);
        bg.strokeRect(-w / 2, -h / 2, w, h);
        const btn = this.scene.add.container(x + w / 2, y + h / 2, [bg, text]);
        btn.buttonWidth = w;
        btn.buttonHeight = h;
        btn.buttonBg = bg;
        btn.buttonText = text;
        btn.menuLabel = label;
        btn.setInteractive(
            new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
            Phaser.Geom.Rectangle.Contains,
            { useHandCursor: !!enabled }
        );
        btn.on('pointerup', () => {
            if (!enabled) return;
            if (onClick) onClick();
        });
        this.root.add(btn);
        return btn;
    }
}

function paintInventoryTile(bg, w, h, selected) {
    bg.clear();
    bg.fillStyle(selected ? INVENTORY_SELECT : INVENTORY_FIELD, selected ? 1 : INVENTORY_FIELD_ALPHA);
    bg.fillRect(-w / 2, -h / 2, w, h);
    bg.lineStyle(2, INVENTORY_STROKE, 1);
    bg.strokeRect(-w / 2, -h / 2, w, h);
}

function paintInventoryMedal(g, kind, color, w, h) {
    g.clear();
    const caption = 14;
    const box = Math.max(8, Math.min(w - 8, h - caption - 6));
    const r = box * 0.28;
    const cy = -h / 2 + 6 + box * 0.36;
    g.fillStyle(color, 1);
    g.lineStyle(Math.max(1, box * 0.06), INVENTORY_STROKE, 1);
    g.fillCircle(0, cy, r);
    g.strokeCircle(0, cy, r);
    if (kind === 'bar') {
        const bw = r * 2.2;
        const bh = Math.max(2, r * 0.45);
        g.fillRect(-bw / 2, cy - bh / 2, bw, bh);
        g.strokeRect(-bw / 2, cy - bh / 2, bw, bh);
        return;
    }
    const y0 = cy + r * 0.15;
    const y1 = cy + r * 1.65;
    const spread = r * 0.95;
    g.fillTriangle(-spread, y1, 0, y0, -spread * 0.2, y0);
    g.fillTriangle(spread, y1, 0, y0, spread * 0.2, y0);
    g.strokeTriangle(-spread, y1, 0, y0, -spread * 0.2, y0);
    g.strokeTriangle(spread, y1, 0, y0, spread * 0.2, y0);
}

function inventoryMetalFill(madeOf) {
    const metal = String(madeOf || '').toLowerCase();
    if (metal === 'silver') return INVENTORY_SILVER;
    if (metal === 'copper') return INVENTORY_COPPER;
    return INVENTORY_GOLD;
}

this.InventoryBoard = InventoryBoard;
