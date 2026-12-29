/**
 * RecordsComponent
 * One record per row. No column titles.
 * The name is Turns or Score, or the coin picture for a currency.
 * You is a cream column. Season sits on the plate. Gold is a yellow column.
 * The plate is one quarter transparent and the you column is half transparent,
 * so a back highlight shows through. The gold column is opaque.
 * Classic global.
 */
const RECORDS_BODY = 0xe36b12;
const RECORDS_BODY_ALPHA = 0.75;
const RECORDS_YOU = 0xfff6ec;
const RECORDS_YOU_ALPHA = 0.5;
const RECORDS_GOLD = 0xffd24a;
const RECORDS_INK = '#1a120c';
const RECORDS_STROKE = 0x1a120c;

class RecordsComponent {
    constructor(scene, options) {
        const opts = options || {};
        this.scene = scene;
        this.width = opts.width || 366;
        this.height = 0;
        this.records = [];
        this.pictures = [];
        this.rows = [];
        const bodyFont = `${typeof UI !== 'undefined' ? UI.body : 14}px monospace`;
        const smallFont = `${typeof UI !== 'undefined' ? UI.small : 12}px monospace`;
        this.bodyFont = bodyFont;
        this.smallFont = smallFont;
        this.root = scene.add.container(0, 0);
        this.root.recordsPanel = true;
        this.root.menuLabel = 'Records';
        this.body = scene.add.graphics();
        this.youFill = scene.add.graphics();
        this.goldFill = scene.add.graphics();
        this.root.add([this.body, this.youFill, this.goldFill]);
        this.hitArea = new Phaser.Geom.Rectangle(-this.width / 2, -2, this.width, 4);
        this.root.setInteractive(this.hitArea, Phaser.Geom.Rectangle.Contains);
        this.layout();
    }

    setPosition(x, y) {
        this.root.setPosition(x, y);
    }

    setRecords(records) {
        this.records = (records || []).filter((record) => record);
        this.layout();
    }

    tick(time, delta) {
        (this.pictures || []).forEach((pic) => {
            if (pic && pic.update) pic.update(time, delta);
        });
    }

    layout() {
        this.releasePictures();
        const records = this.records || [];
        const pad = 8;
        const gap = 6;
        const rowH = 40;
        const w = this.width;
        const h = pad * 2 + Math.max(records.length, 1) * rowH;
        this.height = h;
        this.root.buttonWidth = w;
        this.root.buttonHeight = h;
        this.root.ladderWidth = w;
        this.root.ladderHeight = h;
        const top = -h / 2;
        const left = -w / 2 + pad;
        const nameW = 76;
        const colW = (w - pad * 2 - nameW - gap * 3) / 3;
        const youX = left + nameW + gap;
        const seasonX = youX + colW + gap;
        const goldX = seasonX + colW + gap;
        const stripesTop = top + pad;
        const stripesH = Math.max(records.length, 1) * rowH;

        this.body.clear();
        this.body.fillStyle(RECORDS_BODY, RECORDS_BODY_ALPHA);
        this.body.fillRect(-w / 2, top, w, h);
        this.body.lineStyle(2, RECORDS_STROKE, 1);
        this.body.strokeRect(-w / 2 + 1, top + 1, w - 2, h - 2);

        this.youFill.clear();
        this.youFill.fillStyle(RECORDS_YOU, RECORDS_YOU_ALPHA);
        this.youFill.fillRect(youX, stripesTop, colW, stripesH);

        this.goldFill.clear();
        this.goldFill.fillStyle(RECORDS_GOLD, 1);
        this.goldFill.fillRect(goldX, stripesTop, colW, stripesH);

        this.hitArea.setTo(-w / 2, top, w, h);

        records.forEach((record, index) => {
            const row = this.ensureRow(index);
            const mid = stripesTop + index * rowH + rowH / 2;
            const kind = recordsCurrency(record.metric);
            if (kind && this.placePicture(kind, left, mid - 11, 22)) {
                row.label.setVisible(false);
            } else {
                row.label.setVisible(true);
                row.label.setText(recordsLabel(record.metric));
                row.label.setPosition(left, mid);
            }
            row.you.setText(record.you == null ? '' : String(record.you));
            row.you.setPosition(youX + colW - 8, mid);
            const hasSeason = record.seasonBest != null;
            row.season.setOrigin(0, 0.5);
            row.season.setText(hasSeason ? String(record.seasonBest) : '');
            row.season.setPosition(seasonX + 8, mid);
            row.tied.setVisible(!!(record.tied && hasSeason));
            row.tied.setPosition(seasonX + 8 + row.season.width + 4, mid);
            const held = String(record.held || '').toLowerCase() === 'gold';
            if (held) {
                row.gold.setOrigin(0.5, 0.5);
                row.gold.setText('held');
                row.gold.setPosition(goldX + colW / 2, mid);
            } else {
                row.gold.setOrigin(1, 0.5);
                row.gold.setText(record.goldAt == null ? '' : String(record.goldAt));
                row.gold.setPosition(goldX + colW - 8, mid);
            }
            row.you.setVisible(true);
            row.season.setVisible(true);
            row.gold.setVisible(true);
        });

        this.rows.forEach((row, index) => {
            if (index < records.length) return;
            row.label.setVisible(false);
            row.you.setVisible(false);
            row.season.setVisible(false);
            row.tied.setVisible(false);
            row.gold.setVisible(false);
        });
    }

    ensureRow(index) {
        if (this.rows[index]) return this.rows[index];
        const label = this.scene.add.text(0, 0, '', {
            font: this.bodyFont,
            fill: RECORDS_INK
        }).setOrigin(0, 0.5);
        const you = this.scene.add.text(0, 0, '', {
            font: this.bodyFont,
            fill: RECORDS_INK
        }).setOrigin(1, 0.5);
        const season = this.scene.add.text(0, 0, '', {
            font: this.bodyFont,
            fill: RECORDS_INK
        }).setOrigin(1, 0.5);
        const tied = this.scene.add.text(0, 0, 'tied', {
            font: this.smallFont,
            fill: RECORDS_INK
        }).setOrigin(0, 0.5);
        const gold = this.scene.add.text(0, 0, '', {
            font: this.bodyFont,
            fill: RECORDS_INK
        }).setOrigin(1, 0.5);
        this.root.add([label, you, season, tied, gold]);
        const row = { label: label, you: you, season: season, tied: tied, gold: gold };
        this.rows[index] = row;
        return row;
    }

    placePicture(kind, x, y, size) {
        if (typeof ResultResourcePicture !== 'function' || !ResultResourcePicture.supports(kind)) return false;
        const pic = new ResultResourcePicture(this.scene, kind, x, y, size);
        this.pictures.push(pic);
        if (pic.image) {
            this.root.add(pic.image);
            pic.image.setPosition(x, y);
            pic.image.setDisplaySize(size, size);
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

    destroy() {
        this.releasePictures();
        if (this.root && this.root.scene && this.root.destroy) this.root.destroy();
        this.root = null;
        this.rows = [];
    }
}

function recordsLabel(metric) {
    if (metric === 'time') return 'Turns';
    if (metric === 'score') return 'Score';
    if (metric === 'silver') return 'Silver';
    if (metric === 'copper') return 'Copper';
    if (metric === 'gold') return 'Gold';
    return metric ? String(metric) : '';
}

function recordsCurrency(metric) {
    if (metric === 'silver' || metric === 'copper' || metric === 'gold') return metric;
    return '';
}
