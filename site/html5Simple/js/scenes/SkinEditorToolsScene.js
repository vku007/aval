/**
 * SkinEditorToolsScene
 * Second canvas for the skin editor. Frame, view, palette, placed rows,
 * field steppers, the name line, and one node prop editor.
 * SAVE and LOAD call the host. The host owns the nodes and the last file name.
 */

const SKIN_FIELD_TABS = [
    {
        id: 'field',
        label: 'FIELD',
        rows: [
            { key: 'diffusion', label: 'DIFFUSE', decimals: 1 },
            { key: 'cooling', label: 'COOL', decimals: 2 }
        ]
    },
    {
        id: 'view',
        label: 'VIEW',
        rows: [
            { key: 'viewX', label: 'VIEW X', decimals: 0 },
            { key: 'viewY', label: 'VIEW Y', decimals: 0 },
            { key: 'viewZ', label: 'VIEW Z', decimals: 0 }
        ]
    }
];
class SkinEditorToolsScene extends Phaser.Scene {
    constructor() {
        super({ key: 'SkinEditorToolsScene' });
        SkinHolder.attach(this, { name: 'SkinEditorToolsScene', version: 1, skinned: false });
    }

    create() {
        this.host = this.game.registry.get('editorHost');
        this.palette = null;
        this.fileStatus = null;
        this._presetPick = null;
        this._onPresetChange = null;
        this.nameFocus = false;
        this.nameDraft = '';
        this.fieldEditor = null;
        this.fieldEditorTopY = null;
        this.nodeEditor = null;
        this.nodeEditorKey = null;
        this.nodeEditorY = null;
        this.propScroll = null;
        if (this.host) {
            this.host.commitFocusedName = () => this.commitName();
        }
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        const gap = 10;
        const colW = Math.floor((width - gap) / 2);
        this.colW = colW;
        this.colX = 12;

        const title = this.add.text(this.colX, 18, 'SKIN EDITOR', {
            font: `${UI.title}px monospace`,
            fill: '#000000'
        }).setOrigin(0, 0);
        const maxTitleW = colW - 24;
        if (title.width > maxTitleW) {
            const size = Math.max(16, Math.floor(UI.title * maxTitleW / title.width));
            title.setStyle({
                font: `${size}px monospace`,
                fill: '#000000'
            });
        }

        this.statusText = this.add.text(this.colX, 50, 'Select an element', {
            font: `${UI.body}px monospace`,
            fill: '#666666',
            wordWrap: { width: colW - 24 }
        }).setOrigin(0, 0);

        const btnH = 36;
        const btnGap = 8;
        const innerW = colW - 24;
        const pairW = Math.floor((innerW - btnGap) / 2);
        const modeY = 114;
        this.sceneBtn = this.createChoiceButton(
            this.colX + pairW / 2,
            modeY,
            pairW,
            btnH,
            'SCENE',
            () => this.onFrameMode('scene')
        );
        this.windowBtn = this.createChoiceButton(
            this.colX + pairW + btnGap + pairW / 2,
            modeY,
            pairW,
            btnH,
            'WINDOW',
            () => this.onFrameMode('window')
        );

        this.colsRow = this.createSizeRow(modeY + btnH + 14, 'COLS', (dir) => this.onWindowNudge('cols', dir));
        this.rowsRow = this.createSizeRow(modeY + btnH + 14 + 36, 'ROWS', (dir) => this.onWindowNudge('rows', dir));
        this.viewYShut = modeY + btnH + 16;
        const windows = typeof skinProjectWindows === 'function' ? skinProjectWindows() : [];
        const listCols = 2;
        const listBtnH = 28;
        const listGap = 6;
        const listBtnW = Math.floor((innerW - listGap) / listCols);
        const listTop = modeY + btnH + 14 + 72 + 8;
        this.windowChoices = windows.map((entry, index) => {
            const col = index % listCols;
            const row = Math.floor(index / listCols);
            const btn = this.createChoiceButton(
                this.colX + listBtnW / 2 + col * (listBtnW + listGap),
                listTop + listBtnH / 2 + row * (listBtnH + listGap),
                listBtnW,
                listBtnH,
                entry.name,
                () => this.onProjectWindow(entry)
            );
            btn.windowCols = entry.cols;
            btn.windowRows = entry.rows;
            btn.setVisible(false);
            return btn;
        });
        const listRows = Math.max(1, Math.ceil(windows.length / listCols));
        const listBottom = listTop + listRows * listBtnH + (listRows - 1) * listGap;
        this.viewYOpen = listBottom + 8 + btnH / 2;

        const viewW = Math.floor((innerW - btnGap * 2) / 3);
        const viewScales = [1, 2, 4];
        this.viewBtns = viewScales.map((scale, index) => {
            const btn = this.createChoiceButton(
                this.colX + viewW / 2 + index * (viewW + btnGap),
                this.viewYShut,
                viewW,
                btnH,
                scale + '×',
                () => this.onView(scale)
            );
            btn.viewScale = scale;
            return btn;
        });

        const backH = UI.menuBtnH;
        this.backBtn = this.createChoiceButton(
            this.colX + (colW - 24) / 2,
            height - 12 - backH / 2,
            colW - 24,
            backH,
            'BACK',
            () => this.onBackClick()
        );
        this.backBtn.setDepth(40);

        this.createNameLine();
        this.createShiftBlock();
        this.noPropsText = this.add.text(this.colX, 0, 'No props', {
            font: `${UI.body}px monospace`,
            fill: '#666666'
        }).setOrigin(0, 0).setVisible(false);
        this.createCatalog(width, height);
        this.bindToolsInput();
        this.sync();
    }

    onFrameMode(mode) {
        const host = this.host;
        if (!host || host._left || typeof host.setFrameMode !== 'function') {
            return;
        }
        this.commitName();
        host.setFrameMode(mode);
        this.sync();
    }

    onView(scale) {
        const host = this.host;
        if (!host || host._left || typeof host.setView !== 'function') {
            return;
        }
        host.setView(scale);
        this.sync();
    }

    onWindowNudge(axis, dir) {
        const host = this.host;
        if (!host || host._left || host.doc.frame.mode !== 'window') {
            return;
        }
        const cols = axis === 'cols' ? host.windowCols + dir : host.windowCols;
        const rows = axis === 'rows' ? host.windowRows + dir : host.windowRows;
        this.commitName();
        host.setWindowSize(cols, rows);
        this.sync();
    }

    onProjectWindow(entry) {
        const host = this.host;
        if (!host || host._left || !entry || host.doc.frame.mode !== 'window') {
            return;
        }
        this.commitName();
        host.setWindowSize(entry.cols, entry.rows);
        this.sync();
    }

    onBackClick() {
        const host = this.host;
        window.setTimeout(() => {
            if (host && typeof host.leave === 'function') {
                host.leave();
            }
        }, 0);
    }

    sync() {
        const host = this.host;
        if (!host || !host.doc) {
            return;
        }
        const windowOn = host.doc.frame.mode === 'window';
        this.redrawChoice(this.sceneBtn, !windowOn);
        this.redrawChoice(this.windowBtn, windowOn);
        this.colsRow.setVisible(windowOn);
        this.rowsRow.setVisible(windowOn);
        this.colsRow.valueText.setText(String(host.windowCols));
        this.rowsRow.valueText.setText(String(host.windowRows));
        (this.windowChoices || []).forEach((btn) => {
            btn.setVisible(windowOn);
            this.redrawChoice(
                btn,
                windowOn && host.windowCols === btn.windowCols && host.windowRows === btn.windowRows
            );
        });
        const viewY = windowOn ? this.viewYOpen : this.viewYShut;
        this.viewBtns.forEach((btn) => {
            btn.setY(viewY);
            this.redrawChoice(btn, host.viewScale === btn.viewScale);
        });
        const selected = this.selectedEntry();
        if (this.fileStatus) {
            this.statusText.setText(this.fileStatus);
        } else {
            this.statusText.setText(selected
                ? 'Tap the stage to move the selected element'
                : 'Select an element');
        }
        this.syncFieldEditor();
        this.syncNameAndProps();
        this.syncLists();
        this.redrawAdd();
    }

    createSizeRow(centerY, label, onDelta) {
        const row = this.add.container(0, 0);
        const btnW = 28;
        const btnH = 28;
        const right = this.colX + this.colW - 24;
        const plusX = right - btnW / 2;
        const minusX = plusX - btnW - 6;
        const valueX = minusX - btnW / 2 - 8;
        const name = this.add.text(this.colX, centerY, label, {
            font: `${UI.small}px monospace`,
            fill: '#000000'
        }).setOrigin(0, 0.5);
        const value = this.add.text(valueX, centerY, '0', {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(1, 0.5);
        const minus = this.createStepButton(minusX, centerY, btnW, btnH, '−', () => onDelta(-1));
        const plus = this.createStepButton(plusX, centerY, btnW, btnH, '+', () => onDelta(1));
        row.add([name, value, minus, plus]);
        row.valueText = value;
        return row;
    }

    createStepButton(x, y, btnWidth, btnHeight, label, callback) {
        const btn = this.add.container(x, y);
        const bg = this.add.graphics();
        bg.lineStyle(2, 0x000000, 1);
        bg.strokeRect(-btnWidth / 2, -btnHeight / 2, btnWidth, btnHeight);
        const text = this.add.text(0, 0, label, {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);
        btn.add([bg, text]);
        const hit = new Phaser.Geom.Rectangle(-btnWidth / 2, -btnHeight / 2, btnWidth, btnHeight);
        btn.setInteractive(hit, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
        btn.on('pointerdown', () => callback());
        return btn;
    }

    createChoiceButton(x, y, btnWidth, btnHeight, label, callback) {
        const btn = this.add.container(x, y);
        const bg = this.add.graphics();
        const text = this.add.text(0, 0, label, {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);
        btn.add([bg, text]);
        btn.buttonBg = bg;
        btn.buttonText = text;
        btn.buttonWidth = btnWidth;
        btn.buttonHeight = btnHeight;
        this.redrawChoice(btn, false);
        const hit = new Phaser.Geom.Rectangle(-btnWidth / 2, -btnHeight / 2, btnWidth, btnHeight);
        btn.setInteractive(hit, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
        btn.on('pointerdown', () => callback());
        return btn;
    }

    redrawChoice(btn, active) {
        if (!btn || !btn.buttonBg) {
            return;
        }
        const w = btn.buttonWidth;
        const h = btn.buttonHeight;
        const bg = btn.buttonBg;
        bg.clear();
        if (active) {
            bg.fillStyle(0x000000, 1);
            bg.fillRect(-w / 2, -h / 2, w, h);
            btn.buttonText.setColor('#ffffff');
            return;
        }
        bg.lineStyle(2, 0x000000, 1);
        bg.strokeRect(-w / 2, -h / 2, w, h);
        btn.buttonText.setColor('#000000');
    }

    selectedEntry() {
        const host = this.host;
        if (!host || !host.nodes || host.selectedIndex < 0) {
            return null;
        }
        return host.nodes[host.selectedIndex] || null;
    }

    fieldEditorTop() {
        const host = this.host;
        const windowOn = host && host.doc && host.doc.frame.mode === 'window';
        const viewY = windowOn ? this.viewYOpen : this.viewYShut;
        return viewY + 18 + 14;
    }

    nameCenterY() {
        return this.fieldEditorTop() + 38 + 3 * 32 + 10 + 18;
    }

    nodeEditorTop() {
        return this.nameCenterY() + 18 + 10 + this.shiftBlockH + 6;
    }

    createShiftBlock() {
        this.shiftBlockH = 166;
        const block = this.add.container(this.colX, 0);
        const label = this.add.text(0, 0, 'SHIFT', {
            font: `${UI.small}px monospace`,
            fill: '#000000'
        }).setOrigin(0, 0);
        block.add(label);
        this.shiftRows = {};
        [
            ['startX', 'START X'],
            ['startY', 'START Y'],
            ['endX', 'END X'],
            ['endY', 'END Y'],
            ['time', 'TIME']
        ].forEach((pair, index) => {
            const row = this.createShiftRow(22 + index * 26, pair[1], pair[0]);
            block.add(row);
            this.shiftRows[pair[0]] = row;
        });
        const loop = this.createShiftFlag(22 + 5 * 26, 'LOOP', 'loop');
        block.add(loop);
        this.shiftRows.loop = loop;
        block.setVisible(false);
        this.shiftBlock = block;
    }

    createShiftRow(centerY, label, key) {
        const row = this.add.container(0, 0);
        const btnW = 28;
        const btnH = 28;
        const innerW = this.colW - 24;
        const plusX = innerW - btnW / 2;
        const minusX = plusX - btnW - 6;
        const valueX = minusX - btnW / 2 - 8;
        const name = this.add.text(0, centerY, label, {
            font: `${UI.small}px monospace`,
            fill: '#000000'
        }).setOrigin(0, 0.5);
        const value = this.add.text(valueX, centerY, '0', {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(1, 0.5);
        const minus = this.createStepButton(minusX, centerY, btnW, btnH, '−', () => {
            this.onShiftNudge(key, -1);
        });
        const plus = this.createStepButton(plusX, centerY, btnW, btnH, '+', () => {
            this.onShiftNudge(key, 1);
        });
        row.add([name, value, minus, plus]);
        row.valueText = value;
        return row;
    }

    createShiftFlag(centerY, label, key) {
        const row = this.add.container(0, 0);
        const btnW = 64;
        const btnH = 28;
        const innerW = this.colW - 24;
        const btnX = innerW - btnW / 2;
        const name = this.add.text(0, centerY, label, {
            font: `${UI.small}px monospace`,
            fill: '#000000'
        }).setOrigin(0, 0.5);
        const btn = this.add.container(btnX, centerY);
        const bg = this.add.graphics();
        bg.lineStyle(2, 0x000000, 1);
        bg.strokeRect(-btnW / 2, -btnH / 2, btnW, btnH);
        const value = this.add.text(0, 0, 'ON', {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);
        btn.add([bg, value]);
        const hit = new Phaser.Geom.Rectangle(-btnW / 2, -btnH / 2, btnW, btnH);
        btn.setInteractive(hit, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
        btn.on('pointerdown', () => this.onShiftNudge(key, 1));
        row.add([name, btn]);
        row.valueText = value;
        return row;
    }

    onShiftNudge(key, dir) {
        const host = this.host;
        if (!host || host._left || typeof host.nudgeSkinShift !== 'function') {
            return;
        }
        host.nudgeSkinShift(key, dir);
        this.refreshShift();
    }

    refreshShift() {
        const rows = this.shiftRows;
        if (!rows) {
            return;
        }
        const entry = this.selectedEntry();
        const motion = entry && entry.object && entry.object.skinShift;
        const read = (side, axis) => {
            const point = motion && motion[side];
            const value = point ? point[axis] : 0;
            return typeof value === 'number' && Number.isFinite(value) ? value : 0;
        };
        const text = (value) => String(Math.round(value * 1000) / 1000);
        rows.startX.valueText.setText(text(read('start', 'x')));
        rows.startY.valueText.setText(text(read('start', 'y')));
        rows.endX.valueText.setText(text(read('end', 'x')));
        rows.endY.valueText.setText(text(read('end', 'y')));
        const time = motion && Number.isFinite(motion.time) ? motion.time : 1;
        rows.time.valueText.setText(time.toFixed(1));
        const loop = !motion || motion.loop !== false;
        rows.loop.valueText.setText(loop ? 'ON' : 'OFF');
    }

    createNameLine() {
        const w = this.colW - 24;
        const h = 36;
        const line = this.add.container(this.colX + w / 2, 0);
        const bg = this.add.graphics();
        const text = this.add.text(-w / 2 + 8, 0, '', {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(0, 0.5);
        line.add([bg, text]);
        line.buttonBg = bg;
        line.buttonText = text;
        line.buttonWidth = w;
        line.buttonHeight = h;
        const hit = new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h);
        line.setInteractive(hit, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
        line.on('pointerdown', () => this.onNameDown());
        line.setVisible(false);
        this.nameLine = line;
    }

    onNameDown() {
        const entry = this.selectedEntry();
        if (!entry || !entry.object) {
            return;
        }
        if (!this.nameFocus) {
            this.nameFocus = true;
            this.nameDraft = entry.object.name || '';
        }
        this.redrawName();
    }

    pointerInName(pointer) {
        const line = this.nameLine;
        if (!line || !line.visible || !pointer) {
            return false;
        }
        const left = line.x - line.buttonWidth / 2;
        const top = line.y - line.buttonHeight / 2;
        return pointer.worldX >= left && pointer.worldX <= left + line.buttonWidth
            && pointer.worldY >= top && pointer.worldY <= top + line.buttonHeight;
    }

    redrawName() {
        const line = this.nameLine;
        if (!line) {
            return;
        }
        const w = line.buttonWidth;
        const h = line.buttonHeight;
        const bg = line.buttonBg;
        bg.clear();
        if (this.nameFocus) {
            bg.fillStyle(0x000000, 1);
            bg.fillRect(-w / 2, -h / 2, w, h);
            line.buttonText.setColor('#ffffff');
        } else {
            bg.lineStyle(2, 0x000000, 1);
            bg.strokeRect(-w / 2, -h / 2, w, h);
            line.buttonText.setColor('#000000');
        }
        const entry = this.selectedEntry();
        const shown = this.nameFocus
            ? this.nameDraft
            : (entry && entry.object ? (entry.object.name || '') : '');
        line.buttonText.setText(shown);
    }

    commitName() {
        if (!this.nameFocus) {
            return;
        }
        const draft = this.nameDraft;
        this.nameFocus = false;
        if (this.host && typeof this.host.setNodeName === 'function') {
            this.host.setNodeName(draft);
        }
        this.redrawName();
        if (this.placedList && this.host) {
            this.placedList.setName(this.host.selectedIndex, draft);
        }
    }

    onNameKey(event) {
        if (!this.nameFocus || !event) {
            return;
        }
        if (event.key === 'Backspace') {
            event.preventDefault();
            event.stopPropagation();
            if (typeof event.stopImmediatePropagation === 'function') {
                event.stopImmediatePropagation();
            }
            this.nameDraft = this.nameDraft.slice(0, -1);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            event.stopPropagation();
            if (typeof event.stopImmediatePropagation === 'function') {
                event.stopImmediatePropagation();
            }
            this.commitName();
            return;
        } else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
            event.preventDefault();
            event.stopPropagation();
            if (typeof event.stopImmediatePropagation === 'function') {
                event.stopImmediatePropagation();
            }
            if (this.nameDraft.length < 48) {
                this.nameDraft += event.key;
            }
        } else {
            return;
        }
        this.redrawName();
    }

    createCatalog(width, height) {
        const rightX = this.colW + 10;
        const rightW = width - rightX - 12;
        const top = 16;
        const header = 22;
        const gap = 8;
        const addH = 36;
        const fileH = 36;
        const bottom = 12;
        const listsH = height - top - bottom - fileH - header * 3 - addH - gap * 4;
        const placedH = Math.max(80, Math.floor(listsH * 0.28));
        const rest = Math.max(80, listsH - placedH);
        const elemH = Math.floor(rest * 0.45);
        const compH = rest - elemH;
        let y = top;
        this.add.text(rightX, y, 'PLACED', {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(0, 0);
        y += header;
        this.placedList = new SkinEditorList(this, { x: rightX, y: y, width: rightW, height: placedH });
        y += placedH + gap;
        this.addBtn = this.createChoiceButton(
            rightX + rightW / 2,
            y + addH / 2,
            rightW,
            addH,
            'ADD',
            () => this.onAdd()
        );
        y += addH + gap;
        this.add.text(rightX, y, 'ELEMENTS', {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(0, 0);
        y += header;
        this.elementList = new SkinEditorList(this, { x: rightX, y: y, width: rightW, height: elemH });
        y += elemH + gap;
        this.add.text(rightX, y, 'COMPOSITES', {
            font: `${UI.body}px monospace`,
            fill: '#000000'
        }).setOrigin(0, 0);
        y += header;
        this.compositeList = new SkinEditorList(this, { x: rightX, y: y, width: rightW, height: compH });
        this.catalogLists = [this.placedList, this.elementList, this.compositeList];

        const btnGap = 8;
        const btnW = Math.floor((rightW - btnGap) / 2);
        const fileY = height - bottom - fileH / 2;
        this.saveBtn = this.createChoiceButton(
            rightX + btnW / 2,
            fileY,
            btnW,
            fileH,
            'SAVE',
            () => this.onSaveClick()
        );
        this.loadBtn = this.createChoiceButton(
            rightX + btnW + btnGap + btnW / 2,
            fileY,
            btnW,
            fileH,
            'LOAD',
            () => this.onLoadClick()
        );
        this.saveBtn.setDepth(40);
        this.loadBtn.setDepth(40);
    }

    bindToolsInput() {
        this._onNameKey = (event) => this.onNameKey(event);
        window.addEventListener('keydown', this._onNameKey, true);
        this.events.once('shutdown', () => {
            window.removeEventListener('keydown', this._onNameKey, true);
            this.dropPresetChange();
            if (this.host && this.host.commitFocusedName) {
                this.host.commitFocusedName = null;
            }
        });
        this.input.on('wheel', (pointer, _over, _dx, dy) => {
            if (this.propScroll && this.propScroll.contains(pointer)) {
                this.propScroll.onWheel(pointer, dy);
                return;
            }
            const list = this.listAt(pointer);
            if (list) {
                list.onWheel(pointer, dy);
            }
        });
        this.input.on('pointerdown', (pointer) => {
            if (this.nameFocus && !this.pointerInName(pointer)) {
                this.commitName();
            }
            if (this.propScroll && this.propScroll.contains(pointer)) {
                this.propScroll.onPointerDown(pointer);
            }
            const list = this.listAt(pointer);
            if (list) {
                list.onPointerDown(pointer);
            }
        });
        this.input.on('pointermove', (pointer) => {
            if (this.propScroll) {
                this.propScroll.onPointerMove(pointer);
            }
            this.catalogLists.forEach((list) => list.onPointerMove(pointer));
        });
        this.input.on('pointerup', () => {
            if (this.propScroll) {
                this.propScroll.onPointerUp();
            }
            this.catalogLists.forEach((list) => list.onPointerUp());
        });
    }

    listAt(pointer) {
        if (!this.catalogLists) {
            return null;
        }
        for (let i = 0; i < this.catalogLists.length; i += 1) {
            if (this.catalogLists[i].contains(pointer)) {
                return this.catalogLists[i];
            }
        }
        return null;
    }

    onAdd() {
        const host = this.host;
        const palette = this.palette;
        if (!host || host._left || !palette || typeof host.addNode !== 'function') {
            return;
        }
        this.fileStatus = null;
        this.commitName();
        host.addNode(palette.factory, palette.type);
        this.sync();
    }

    syncFieldEditor() {
        const y = this.fieldEditorTop();
        if (this.fieldEditor && this.fieldEditorTopY === y) {
            this.fieldEditor.refreshValues();
            return;
        }
        if (this.fieldEditor && typeof this.fieldEditor.destroy === 'function') {
            this.fieldEditor.destroy();
        }
        this.fieldEditor = new UiPropEditor(this, {
            x: this.colX,
            y: y,
            width: this.colW - 24
        }, {
            getTarget: () => this.host && this.host.heatMap,
            tabs: SKIN_FIELD_TABS
        });
        this.fieldEditorTopY = y;
    }

    syncNameAndProps() {
        const entry = this.selectedEntry();
        const line = this.nameLine;
        if (!entry || !entry.object) {
            if (this.nameFocus) {
                this.nameFocus = false;
            }
            if (line) {
                line.setVisible(false);
            }
            this.noPropsText.setVisible(false);
            this.destroyNodeEditor();
            if (this.shiftBlock) {
                this.shiftBlock.setVisible(false);
            }
            return;
        }
        line.setVisible(true);
        line.setY(this.nameCenterY());
        this.redrawName();
        if (this.shiftBlock) {
            this.shiftBlock.setVisible(true);
            this.shiftBlock.setY(this.nameCenterY() + 18 + 10);
        }
        this.refreshShift();
        const y = this.nodeEditorTop();
        const backTop = this.backBtn.y - this.backBtn.buttonHeight / 2;
        if (y + 32 > backTop) {
            this.destroyNodeEditor();
            this.noPropsText.setVisible(false);
            return;
        }
        this.noPropsText.setPosition(this.colX, y);
        const tabs = skinEditorTabs(entry.factory, entry.type, entry.object);
        const key = entry.factory + '\n' + entry.type;
        if (!tabs.length) {
            this.destroyNodeEditor();
            this.noPropsText.setVisible(true);
            return;
        }
        this.noPropsText.setVisible(false);
        if (this.nodeEditor && this.nodeEditorKey === key && this.nodeEditorY === y) {
            this.nodeEditor.refreshValues();
            return;
        }
        this.destroyNodeEditor();
        this.nodeEditorKey = key;
        this.nodeEditorY = y;
        this.nodeEditor = new UiPropEditor(this, {
            x: this.colX,
            y: y,
            width: this.colW - 24
        }, {
            getTarget: () => {
                const current = this.selectedEntry();
                return current ? current.object : null;
            },
            tabs: tabs
        });
        this.mountPropScroll(this.nodeEditor);
    }

    mountPropScroll(editor) {
        if (this.propScroll) {
            this.propScroll.destroy();
            this.propScroll = null;
        }
        if (!editor || !this.backBtn) {
            return;
        }
        const showTabs = editor.tabs.length > 1 || (editor.tabs[0] && editor.tabs[0].label);
        const rowTop = editor.panel.y + (showTabs ? 38 : 32);
        const backTop = this.backBtn.y - this.backBtn.buttonHeight / 2;
        const height = backTop - rowTop;
        if (height < 32) {
            return;
        }
        this.propScroll = new SkinEditorScroll(this, {
            x: this.colX,
            y: rowTop,
            width: this.colW - 12,
            height: height
        });
        this.propScroll.attach(editor);
    }

    destroyNodeEditor() {
        if (this.propScroll) {
            this.propScroll.destroy();
            this.propScroll = null;
        }
        if (this.nodeEditor && typeof this.nodeEditor.destroy === 'function') {
            this.nodeEditor.destroy();
        }
        this.nodeEditor = null;
        this.nodeEditorKey = null;
        this.nodeEditorY = null;
    }

    syncLists() {
        const host = this.host;
        if (!this.placedList || !host) {
            return;
        }
        const nodes = host.nodes || [];
        this.placedList.setEntries(nodes.map((entry, index) => {
            const palette = skinPaletteEntry(entry.factory, entry.type);
            return {
                placed: true,
                label: palette ? palette.label : entry.type,
                name: entry.object && entry.object.name ? entry.object.name : '',
                selected: index === host.selectedIndex,
                onSelect: () => this.onSelectPlaced(index),
                onCopy: () => this.onCopyPlaced(index),
                onDelete: () => this.onDeletePlaced(index)
            };
        }));
        const picked = this.palette;
        const elements = typeof skinElementTypes === 'function' ? skinElementTypes() : [];
        this.elementList.setEntries(elements.map((entry) => ({
            label: entry.label,
            selected: !!(picked && picked.factory === entry.factory && picked.type === entry.type),
            onSelect: () => this.onSelectPalette(entry)
        })));
        const composites = typeof skinCompositeTypes === 'function' ? skinCompositeTypes() : [];
        this.compositeList.setEntries(composites.map((entry) => ({
            label: entry.label,
            selected: !!(picked && picked.factory === entry.factory && picked.type === entry.type),
            onSelect: () => this.onSelectPalette(entry)
        })));
    }

    onSelectPlaced(index) {
        const host = this.host;
        if (!host || typeof host.selectPlaced !== 'function') {
            return;
        }
        this.fileStatus = null;
        this.commitName();
        host.selectPlaced(index);
        this.sync();
    }

    onCopyPlaced(index) {
        const host = this.host;
        if (!host || typeof host.copyNode !== 'function') {
            return;
        }
        this.fileStatus = null;
        this.commitName();
        host.copyNode(index);
        this.sync();
    }

    onDeletePlaced(index) {
        const host = this.host;
        if (!host || typeof host.deleteNode !== 'function') {
            return;
        }
        this.fileStatus = null;
        this.commitName();
        host.deleteNode(index);
        this.sync();
    }

    onSelectPalette(entry) {
        this.palette = { factory: entry.factory, type: entry.type };
        this.syncLists();
        this.redrawAdd();
    }

    redrawAdd() {
        const btn = this.addBtn;
        if (!btn) {
            return;
        }
        const on = !!this.palette;
        const w = btn.buttonWidth;
        const h = btn.buttonHeight;
        const bg = btn.buttonBg;
        bg.clear();
        if (on) {
            bg.lineStyle(2, 0x000000, 1);
            bg.strokeRect(-w / 2, -h / 2, w, h);
            btn.buttonText.setColor('#000000');
        } else {
            bg.lineStyle(2, 0xbbbbbb, 1);
            bg.strokeRect(-w / 2, -h / 2, w, h);
            btn.buttonText.setColor('#bbbbbb');
        }
        if (btn.input) {
            btn.input.enabled = on;
        }
    }

    setFileStatus(message) {
        this.fileStatus = message || '';
        if (this.statusText) {
            this.statusText.setText(this.fileStatus);
        }
    }

    dropPresetChange() {
        if (this._onPresetChange) {
            document.removeEventListener('change', this._onPresetChange, true);
            this._onPresetChange = null;
        }
    }

    onSaveClick() {
        const host = this.host;
        if (!host || host._left || typeof host.serializeDocument !== 'function') {
            return;
        }
        this.commitName();
        let doc = null;
        try {
            doc = host.serializeDocument();
        } catch (error) {
            console.warn('[SkinEditorScene] Save failed', error);
            this.setFileStatus('Save failed');
            return;
        }
        const suggested = host.presetFileName || 'skin.json';
        saveNamedPresetFile(doc, suggested).then((result) => {
            if (!this.host || this.host._left) {
                return;
            }
            this.host.presetFileName = result.name;
            this.setFileStatus('Saved ' + result.name);
        }).catch((error) => {
            if (error && (error.name === 'AbortError' || error.name === 'NotAllowedError')) {
                return;
            }
            console.warn('[SkinEditorScene] Save failed', error);
            this.setFileStatus(error && error.message ? error.message : 'Save failed');
        });
    }

    onLoadClick() {
        const host = this.host;
        if (!host || host._left || typeof host.applyDocument !== 'function') {
            return;
        }
        this.commitName();
        this.dropPresetChange();
        let loadedName = '';
        const capture = (event) => {
            const input = event.target;
            const file = input && input.files && input.files[0];
            if (file && file.name) {
                loadedName = file.name;
            }
        };
        this._onPresetChange = capture;
        document.addEventListener('change', capture, true);
        const pick = loadUiEditorPresetFile();
        this._presetPick = pick;
        pick.then((data) => {
            this.dropPresetChange();
            if (this._presetPick !== pick || !this.host || this.host._left) {
                return;
            }
            const parsed = typeof skinParseDocument === 'function'
                ? skinParseDocument(data)
                : { ok: false, status: 'Not a skin file' };
            if (!parsed.ok) {
                this.setFileStatus(parsed.status);
                return;
            }
            const name = loadedName || this.host.presetFileName || 'skin.json';
            this.host.presetFileName = name;
            this.host.applyDocument(parsed.doc);
            const skipped = parsed.doc && parsed.doc.skipped > 0 ? parsed.doc.skipped : 0;
            this.setFileStatus(skipped > 0
                ? 'Loaded ' + name + ', skipped ' + skipped
                : 'Loaded ' + name);
            this.sync();
        }).catch((error) => {
            this.dropPresetChange();
            if (this._presetPick !== pick || (error && error.name === 'AbortError')) {
                return;
            }
            console.warn('[SkinEditorScene] Load failed', error);
            this.setFileStatus(error && error.message ? error.message : 'Load failed');
        });
    }
}
