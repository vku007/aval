/**
 * LadderComponent
 * One ladder on the hub, named by its interval and metric.
 * Table mode lists rank, name, and value. Short mode shows rank and percent.
 * Info lines are the choose-a-game activity and chase, stacked as fields.
 * A press reports the panel. LadderComponentSwitcher decides which one stays the table.
 * The body is one quarter transparent and each info field is half transparent,
 * so a back highlight shows through. The time chip is opaque.
 * Classic global.
 */
const LADDER_PANEL_BODY = 0xe36b12;
const LADDER_PANEL_BODY_ALPHA = 0.75;
const LADDER_PANEL_FIELD = 0xfff6ec;
const LADDER_PANEL_FIELD_ALPHA = 0.5;
const LADDER_PANEL_RESET = 0xffd24a;
const LADDER_PANEL_INK = '#1a120c';
const LADDER_PANEL_STROKE = 0x1a120c;

class LadderComponent {
    constructor(scene, options) {
        const opts = options || {};
        this.scene = scene;
        this.mode = opts.mode === 'short' ? 'short' : 'table';
        this.valueLabel = opts.valueLabel || 'Score';
        this.width = opts.width || 366;
        this.height = 0;
        this.remaining = null;
        this.resetLine = '';
        this.message = '';
        this.rankLine = '';
        this.percentLine = '';
        this.tableRows = [];
        this.rows = [];
        this.infoLines = [];
        this.infoTexts = [];
        const bodyFont = `${UI.body}px monospace`;
        const smallFont = `${UI.small}px monospace`;
        this.root = scene.add.container(0, 0);
        this.root.ladderPanel = true;
        this.plate = scene.add.rectangle(0, 0, this.width, 4, 0x000000, 0);
        this.body = scene.add.graphics();
        this.fields = scene.add.graphics();
        this.resetPlate = scene.add.graphics();
        this.caption = scene.add.text(0, 0, opts.name || '', {
            font: `${UI.heading}px monospace`,
            fill: LADDER_PANEL_INK
        }).setOrigin(0, 0);
        this.resetText = scene.add.text(0, 0, '', {
            font: smallFont,
            fill: LADDER_PANEL_INK
        }).setOrigin(0, 0);
        this.rankHead = scene.add.text(0, 0, 'Rank', {
            font: smallFont,
            fill: LADDER_PANEL_INK
        }).setOrigin(0, 0);
        this.nameHead = scene.add.text(0, 0, 'Name', {
            font: smallFont,
            fill: LADDER_PANEL_INK
        }).setOrigin(0, 0);
        this.valueHead = scene.add.text(0, 0, this.valueLabel, {
            font: smallFont,
            fill: LADDER_PANEL_INK
        }).setOrigin(1, 0);
        this.messageText = scene.add.text(0, 0, '', {
            font: bodyFont,
            fill: LADDER_PANEL_INK,
            wordWrap: { width: this.width }
        }).setOrigin(0, 0);
        this.rankText = scene.add.text(0, 0, '', {
            font: bodyFont,
            fill: LADDER_PANEL_INK
        }).setOrigin(0, 0);
        this.percentText = scene.add.text(0, 0, '', {
            font: bodyFont,
            fill: LADDER_PANEL_INK
        }).setOrigin(0, 0);
        this.root.add([
            this.plate,
            this.body,
            this.fields,
            this.resetPlate,
            this.caption,
            this.resetText,
            this.rankHead,
            this.nameHead,
            this.valueHead,
            this.messageText,
            this.rankText,
            this.percentText
        ]);
        this.hitArea = new Phaser.Geom.Rectangle(-this.width / 2, -2, this.width, 4);
        this.root.setInteractive(this.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
        this.pressY = null;
        this.root.on('pointerdown', (pointer) => {
            this.pressY = pointer.y;
        });
        this.root.on('pointerup', (pointer) => {
            const start = this.pressY;
            this.pressY = null;
            if (start == null || Math.abs(pointer.y - start) > 12) return;
            if (typeof this.onPress === 'function') this.onPress(this);
        });
        this.layout();
    }

    setPosition(x, y) {
        this.root.setPosition(x, y);
    }

    setBoard(board, statusText) {
        this.remaining = null;
        this.resetLine = '';
        this.message = '';
        this.rankLine = '';
        this.percentLine = '';
        this.tableRows = [];
        this.infoLines = [];
        if (board && typeof ladderRemaining === 'function' && typeof LadderCopy !== 'undefined') {
            this.remaining = ladderRemaining(board.resetAt, board.serverNow);
            this.resetLine = LadderCopy.countdown(this.remaining);
        }
        if (!board) {
            this.message = statusText || 'Loading...';
        } else if (board.n === 0) {
            this.message = (typeof LadderCopy !== 'undefined' && LadderCopy.emptyBoard()) || 'No finishes yet';
        } else if (this.mode === 'short') {
            const place = (typeof LadderCopy !== 'undefined' && LadderCopy.boardPlace(board)) || '';
            const bits = String(place).split(' · ');
            this.rankLine = bits[0] || '';
            this.percentLine = bits[1] || '';
        } else {
            this.tableRows = ladderTableRows(this.scene, board);
            if (!this.tableRows.length && typeof LadderCopy !== 'undefined') {
                this.message = LadderCopy.boardPlace(board) || '';
            }
        }
        this.layout();
    }

    setInfo(lines, remainingMs) {
        this.tableRows = [];
        this.message = '';
        this.rankLine = '';
        this.percentLine = '';
        this.infoLines = (lines || []).map((line) => String(line || '')).filter((line) => line.length > 0);
        if (remainingMs == null || typeof LadderCopy === 'undefined') {
            this.remaining = null;
            this.resetLine = '';
        } else {
            this.remaining = remainingMs;
            this.resetLine = LadderCopy.countdown(remainingMs);
        }
        this.layout();
    }

    tick(delta) {
        if (!this.root || !this.root.active || this.remaining == null || typeof LadderCopy === 'undefined') return;
        this.remaining = Math.max(0, this.remaining - (Number(delta) || 0));
        const next = LadderCopy.countdown(this.remaining);
        if (next === this.resetLine) return;
        this.resetLine = next;
        this.resetText.setText(next);
        this.layout();
    }

    layout() {
        const pad = 10;
        const gap = 8;
        const fieldPadX = 8;
        const fieldPadY = 6;
        const w = this.width;
        const showReset = !!this.resetLine;
        const showMessage = !!this.message;
        const showTable = this.mode === 'table' && this.tableRows.length > 0;
        const showRank = !!this.rankLine;
        const showPercent = !!this.percentLine;
        this.resetText.setText(this.resetLine);
        this.messageText.setText(this.message);
        this.rankText.setText(this.rankLine);
        this.percentText.setText(this.percentLine);
        this.caption.setText(this.caption.text || '');

        const capH = this.caption.height;
        const resetW = showReset ? this.resetText.width + 16 : 0;
        const resetH = showReset ? this.resetText.height + 8 : 0;
        const headH = Math.max(capH, resetH);
        let cursor = pad + headH;

        const boxes = [];
        if (showTable) {
            cursor += gap;
            const headTop = cursor;
            cursor += this.rankHead.height;
            this.tableRows.forEach((row, index) => {
                cursor += 4;
                const made = this.ensureRow(index);
                made.rank.setText(row.rank);
                made.name.setText(row.name);
                made.value.setText(row.value);
                const nameW = Math.max(40, w - pad * 2 - fieldPadX * 2 - 52 - 72);
                made.name.setWordWrapWidth(nameW);
                const rowH = Math.max(made.rank.height, made.name.height, made.value.height) + fieldPadY * 2;
                boxes.push({ kind: 'row', index: index, top: cursor, height: rowH });
                cursor += rowH;
            });
            this.headerTop = headTop;
        }
        if (showMessage) {
            cursor += gap;
            const inner = w - pad * 2 - fieldPadX * 2;
            this.messageText.setWordWrapWidth(inner);
            const boxH = this.messageText.height + fieldPadY * 2;
            boxes.push({ kind: 'message', top: cursor, height: boxH });
            cursor += boxH;
        }
        if (showRank || showPercent) {
            cursor += gap;
            const boxH = Math.max(this.rankText.height, this.percentText.height) + fieldPadY * 2;
            boxes.push({ kind: 'stats', top: cursor, height: boxH });
            cursor += boxH;
        }
        if (this.infoLines.length) {
            const inner = w - pad * 2 - fieldPadX * 2;
            this.infoLines.forEach((line, index) => {
                cursor += gap;
                const made = this.ensureInfo(index);
                made.setText(line);
                made.setWordWrapWidth(inner);
                const boxH = made.height + fieldPadY * 2;
                boxes.push({ kind: 'info', index: index, top: cursor, height: boxH });
                cursor += boxH;
            });
        }
        const h = Math.max(cursor + pad, headH + pad * 2);
        this.height = h;
        this.root.ladderWidth = w;
        this.root.ladderHeight = h;
        this.root.menuLabel = this.caption.text;
        if (this.root.input) {
            this.root.input.cursor = this.mode === 'short' ? 'pointer' : 'default';
        }
        const top = -h / 2;

        this.plate.setSize(w, h);
        this.plate.setDisplaySize(w, h);
        this.hitArea.setTo(-w / 2, top, w, h);

        const body = this.body;
        body.clear();
        body.fillStyle(LADDER_PANEL_BODY, LADDER_PANEL_BODY_ALPHA);
        body.fillRect(-w / 2, top, w, h);
        body.lineStyle(2, LADDER_PANEL_STROKE, 1);
        body.strokeRect(-w / 2, top, w, h);

        const fields = this.fields;
        fields.clear();
        fields.fillStyle(LADDER_PANEL_FIELD, LADDER_PANEL_FIELD_ALPHA);
        const left = -w / 2 + pad;
        const innerW = w - pad * 2;
        const rankX = left + fieldPadX;
        const valueX = w / 2 - pad - fieldPadX;
        const nameX = rankX + 52;

        boxes.forEach((box) => {
            const y = top + box.top;
            if (box.kind === 'row') {
                fields.fillRect(left, y, innerW, box.height);
                const made = this.rows[box.index];
                const textY = y + fieldPadY;
                made.rank.setVisible(true).setPosition(rankX, textY);
                made.name.setVisible(true).setPosition(nameX, textY);
                made.value.setVisible(true).setPosition(valueX, textY);
                return;
            }
            if (box.kind === 'message') {
                fields.fillRect(left, y, innerW, box.height);
                this.messageText.setVisible(true).setPosition(left + fieldPadX, y + fieldPadY);
                return;
            }
            if (box.kind === 'info') {
                fields.fillRect(left, y, innerW, box.height);
                this.infoTexts[box.index].setVisible(true).setPosition(left + fieldPadX, y + fieldPadY);
                return;
            }
            const gapX = 6;
            const count = (showRank ? 1 : 0) + (showPercent ? 1 : 0);
            const statW = (innerW - gapX * (count - 1)) / count;
            let x = left;
            if (showRank) {
                fields.fillRect(x, y, statW, box.height);
                this.rankText.setVisible(true).setPosition(x + fieldPadX, y + fieldPadY);
                x += statW + gapX;
            }
            if (showPercent) {
                fields.fillRect(x, y, statW, box.height);
                this.percentText.setVisible(true).setPosition(x + fieldPadX, y + fieldPadY);
            }
        });

        this.rows.forEach((row, index) => {
            if (index >= this.tableRows.length || !showTable) {
                row.rank.setVisible(false);
                row.name.setVisible(false);
                row.value.setVisible(false);
            }
        });
        this.messageText.setVisible(showMessage);
        this.rankText.setVisible(showRank);
        this.percentText.setVisible(showPercent);
        this.infoTexts.forEach((text, index) => {
            if (index >= this.infoLines.length) text.setVisible(false);
        });
        const showHead = showTable;
        this.rankHead.setVisible(showHead);
        this.nameHead.setVisible(showHead);
        this.valueHead.setVisible(showHead);
        if (showHead) {
            const y = top + this.headerTop;
            this.rankHead.setPosition(rankX, y);
            this.nameHead.setPosition(nameX, y);
            this.valueHead.setPosition(valueX, y);
        }

        this.caption.setPosition(left, top + pad + (headH - capH) / 2);
        const resetPlate = this.resetPlate;
        resetPlate.clear();
        if (showReset) {
            const x = w / 2 - pad - resetW;
            const y = top + pad + (headH - resetH) / 2;
            resetPlate.fillStyle(LADDER_PANEL_RESET, 1);
            resetPlate.fillRect(x, y, resetW, resetH);
            this.resetText.setVisible(true);
            this.resetText.setPosition(x + 8, y + 4);
        } else {
            this.resetText.setVisible(false);
        }
    }

    ensureRow(index) {
        if (this.rows[index]) return this.rows[index];
        const font = `${UI.body}px monospace`;
        const rank = this.scene.add.text(0, 0, '', { font: font, fill: LADDER_PANEL_INK }).setOrigin(0, 0);
        const name = this.scene.add.text(0, 0, '', {
            font: font,
            fill: LADDER_PANEL_INK,
            wordWrap: { width: 120 }
        }).setOrigin(0, 0);
        const value = this.scene.add.text(0, 0, '', { font: font, fill: LADDER_PANEL_INK }).setOrigin(1, 0);
        this.root.add([rank, name, value]);
        const row = { rank: rank, name: name, value: value };
        this.rows[index] = row;
        return row;
    }

    ensureInfo(index) {
        if (this.infoTexts[index]) return this.infoTexts[index];
        const text = this.scene.add.text(0, 0, '', {
            font: `${UI.body}px monospace`,
            fill: LADDER_PANEL_INK,
            wordWrap: { width: this.width }
        }).setOrigin(0, 0);
        this.root.add(text);
        this.infoTexts[index] = text;
        return text;
    }
}

function ladderYouId(scene) {
    const registry = scene && scene.registry;
    const user = registry && registry.get ? registry.get('currentUser') : null;
    if (!user) return '';
    return String(user.id || user.userId || user.playerId || '');
}

function ladderTableRows(scene, board) {
    const rows = (board && board.neighbors) || [];
    const youId = ladderYouId(scene);
    const matched = youId && rows.some((row) => row && String(row.playerId) === youId);
    const tied = rows.filter((row) => row && row.rank === board.rank && row.value === board.value);
    return rows.filter(Boolean).map((row) => {
        let you = false;
        if (youId && String(row.playerId) === youId) you = true;
        else if (!matched && tied.length === 1 && tied[0] === row) you = true;
        const name = row.name ? String(row.name) : 'Player';
        return {
            rank: row.rank == null ? '' : String(row.rank),
            name: you ? `${name} · you` : name,
            value: row.value == null ? '' : String(row.value)
        };
    });
}
