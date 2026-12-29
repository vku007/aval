/**
 * MainLadderComponent
 * Orange ladder panel for the menu, under the caption and above the buttons.
 * The body is one quarter transparent and each info field is half transparent,
 * so a back highlight behind the panel shows through. The reset chip is opaque.
 * Classic global.
 */
const MAIN_LADDER_BODY = 0xe36b12;
const MAIN_LADDER_BODY_ALPHA = 0.75;
const MAIN_LADDER_FIELD = 0xfff6ec;
const MAIN_LADDER_FIELD_ALPHA = 0.5;
const MAIN_LADDER_RESET = 0xffd24a;
const MAIN_LADDER_INK = '#1a120c';
const MAIN_LADDER_STROKE = 0x1a120c;

class MainLadderComponent {
    constructor(scene, onClick) {
        this.scene = scene;
        this.width = (typeof UI !== 'undefined' ? UI.menuBtnW : 320) + 32;
        this.height = 0;
        this.root = scene.add.container(0, 0);
        this.plate = scene.add.rectangle(0, 0, this.width, 4, 0x000000, 0);
        this.body = scene.add.graphics();
        this.fields = scene.add.graphics();
        this.resetPlate = scene.add.graphics();
        const bodyFont = `${UI.body}px monospace`;
        this.caption = scene.add.text(0, 0, 'Ladder', {
            font: `${UI.heading}px monospace`,
            fill: MAIN_LADDER_INK
        }).setOrigin(0, 0);
        this.standing = scene.add.text(0, 0, '', {
            font: bodyFont,
            fill: MAIN_LADDER_INK,
            wordWrap: { width: this.width }
        }).setOrigin(0, 0);
        this.chase = scene.add.text(0, 0, '', {
            font: bodyFont,
            fill: MAIN_LADDER_INK,
            wordWrap: { width: this.width }
        }).setOrigin(0, 0);
        this.resetText = scene.add.text(0, 0, '', {
            font: `${UI.small}px monospace`,
            fill: MAIN_LADDER_INK
        }).setOrigin(0, 0);
        this.root.add([
            this.plate,
            this.body,
            this.fields,
            this.resetPlate,
            this.caption,
            this.standing,
            this.chase,
            this.resetText
        ]);
        this.hitArea = new Phaser.Geom.Rectangle(-this.width / 2, 0, this.width, 4);
        this.root.setInteractive(this.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
        bindPress(scene, this.root, { onClick: onClick });
        this.setContent(null, null, null);
    }

    setPosition(x, y) {
        this.root.setPosition(x, y);
    }

    setContent(standingLine, chaseLine, resetLine) {
        const previousHeight = this.height;
        const previousVisible = this.root.visible;
        this.standing.setText(standingLine || '');
        this.chase.setText(chaseLine || '');
        this.resetText.setText(resetLine || '');
        this.redraw(!!standingLine, !!chaseLine, !!resetLine);
        const visible = !!(standingLine || chaseLine);
        this.root.setVisible(visible);
        if (this.root.input) {
            this.root.input.enabled = visible;
        }
        return visible !== previousVisible || this.height !== previousHeight;
    }

    redraw(showStanding, showChase, showReset) {
        const pad = 10;
        const gap = 8;
        const fieldPadX = 8;
        const fieldPadY = 7;
        const w = this.width;
        const inner = w - pad * 2 - fieldPadX * 2;
        this.standing.setWordWrapWidth(inner);
        this.chase.setWordWrapWidth(inner);

        const capH = this.caption.height;
        const resetW = showReset ? this.resetText.width + 16 : 0;
        const resetH = showReset ? this.resetText.height + 8 : 0;
        const headH = Math.max(capH, resetH);
        let cursor = pad + headH;
        const fieldBoxes = [];
        if (showStanding) {
            cursor += gap;
            const boxH = this.standing.height + fieldPadY * 2;
            fieldBoxes.push({ text: this.standing, top: cursor, height: boxH });
            cursor += boxH;
        }
        if (showChase) {
            cursor += gap;
            const boxH = this.chase.height + fieldPadY * 2;
            fieldBoxes.push({ text: this.chase, top: cursor, height: boxH });
            cursor += boxH;
        }
        const h = Math.max(cursor + pad, headH + pad * 2);
        this.height = h;
        const top = -h / 2;

        this.plate.setSize(w, h);
        this.plate.setDisplaySize(w, h);
        this.hitArea.setTo(-w / 2, top, w, h);

        const body = this.body;
        body.clear();
        body.fillStyle(MAIN_LADDER_BODY, MAIN_LADDER_BODY_ALPHA);
        body.fillRect(-w / 2, top, w, h);
        body.lineStyle(2, MAIN_LADDER_STROKE, 1);
        body.strokeRect(-w / 2, top, w, h);

        const fields = this.fields;
        fields.clear();
        fields.fillStyle(MAIN_LADDER_FIELD, MAIN_LADDER_FIELD_ALPHA);
        fieldBoxes.forEach((box) => {
            const y = top + box.top;
            fields.fillRect(-w / 2 + pad, y, w - pad * 2, box.height);
            box.text.setVisible(true);
            box.text.setPosition(-w / 2 + pad + fieldPadX, y + fieldPadY);
        });
        this.standing.setVisible(showStanding);
        this.chase.setVisible(showChase);

        this.caption.setPosition(-w / 2 + pad, top + pad + (headH - capH) / 2);

        const resetPlate = this.resetPlate;
        resetPlate.clear();
        if (showReset) {
            const x = w / 2 - pad - resetW;
            const y = top + pad + (headH - resetH) / 2;
            resetPlate.fillStyle(MAIN_LADDER_RESET, 1);
            resetPlate.fillRect(x, y, resetW, resetH);
            this.resetText.setVisible(true);
            this.resetText.setPosition(x + 8, y + 4);
        } else {
            this.resetText.setVisible(false);
        }
    }
}

function mainLadderChaseParts(chase, remainingMs) {
    if (!chase || typeof LadderCopy === 'undefined') {
        return { info: null, reset: null };
    }
    const full = LadderCopy.chase(chase, remainingMs);
    const reset = LadderCopy.countdown(remainingMs);
    if (!full) {
        return { info: null, reset: null };
    }
    if (!reset || full.indexOf(reset) === -1) {
        return { info: full, reset: reset || null };
    }
    let info = full.slice(0, full.length - reset.length);
    info = info.replace(/\s+$/, '').replace(/·$/, '').replace(/\s+$/, '');
    return { info: info || null, reset: reset };
}
