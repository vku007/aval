/**
 * SkinEditorScene
 * Phone workspace for the skin editor. Heat field is four times the frame,
 * frame centered. The main camera fits that frame. Live nodes live here.
 * Tools call the host. They do not keep a second node list.
 */
class SkinEditorScene extends Phaser.Scene {
    constructor() {
        super({ key: 'SkinEditorScene' });
        SkinHolder.attach(this, { name: 'SkinEditorScene', version: 1, skinned: false });
    }

    init() {
        exitTestsCanvas(this);
    }

    create() {
        exitTestsCanvas(this);
        console.log('[SkinEditorScene] create() started');
        fxEnter(this);
        this._left = false;
        this.doc = skinEmptyDocument();
        this.nodes = [];
        this.selectedIndex = -1;
        this.viewScale = 1;
        this.presetFileName = '';
        this.windowCols = 80;
        this.windowRows = 48;
        this._strokeZoom = 0;

        this.buildField();
        this.frameStroke = this.add.graphics();
        this.frameStroke.setDepth(10);
        this.anchorMark = this.add.graphics();
        this.anchorMark.setDepth(12);
        const labelStyle = {
            font: `bold ${UI.small}px monospace`,
            fill: '#000000',
            stroke: '#ffffff',
            strokeThickness: 4
        };
        this.modeLabel = this.add.text(12, 12, 'SKIN', labelStyle).setOrigin(0, 0);
        this.viewLabel = this.add.text(12, 12, '1×', labelStyle).setOrigin(1, 0);
        this.modeLabel.setScrollFactor(0).setDepth(20);
        this.viewLabel.setScrollFactor(0).setDepth(20);

        this.applyCamera();
        this._onResize = () => {
            if (this._left || !this.fieldGeom) {
                return;
            }
            this.applyCamera();
        };
        this.scale.on('resize', this._onResize);
        this.events.once('shutdown', () => {
            if (this._onResize) {
                this.scale.off('resize', this._onResize);
                this._onResize = null;
            }
            closeEditorTools();
        });
        openEditorTools(this, SkinEditorToolsScene);
    }

    update(time, delta) {
        if (this.heatMap && typeof this.heatMap.update === 'function') {
            if (typeof skinAdvanceShifts === 'function') {
                skinAdvanceShifts((this.nodes || []).map((entry) => entry.object), delta);
            }
            this.heatMap.update(time, delta);
        }
        const zoom = this.cameras.main.zoom;
        if (zoom !== this._strokeZoom) {
            this.drawFrame();
            this.placeLabels();
        }
        this.drawAnchor();
    }

    leave() {
        if (this._left) {
            return;
        }
        this._left = true;
        closeEditorTools();
        fxGoTo(this, 'TestsScene');
    }

    setView(scale) {
        if (this._left) {
            return;
        }
        if (scale !== 1 && scale !== 2 && scale !== 4) {
            return;
        }
        this.viewScale = scale;
        this.applyCamera();
    }

    setFrameMode(mode) {
        if (this._left || !this.doc) {
            return;
        }
        const next = mode === 'window' ? 'window' : 'scene';
        if (this.doc.frame.mode === next) {
            return;
        }
        if (next === 'window') {
            this.doc.frame = {
                mode: 'window',
                cols: this.windowCols,
                rows: this.windowRows
            };
        } else {
            this.doc.frame = { mode: 'scene' };
        }
        this.rebuildField();
    }

    setWindowSize(cols, rows) {
        if (this._left || !this.doc || this.doc.frame.mode !== 'window') {
            return;
        }
        const geom = skinFrameGeometry({ mode: 'window', cols: cols, rows: rows });
        if (geom.frameCols === this.windowCols && geom.frameRows === this.windowRows) {
            return;
        }
        this.windowCols = geom.frameCols;
        this.windowRows = geom.frameRows;
        this.doc.frame = {
            mode: 'window',
            cols: this.windowCols,
            rows: this.windowRows
        };
        this.rebuildField();
    }

    rebuildField() {
        if (typeof this.commitFocusedName === 'function') {
            this.commitFocusedName();
        }
        this.applyDocument(this.serializeDocument());
    }

    buildField() {
        const geom = skinFieldGeometry(this.doc.frame);
        this.fieldGeom = geom;
        this.heatMap = new UiHeatMap(this, {
            x: 0,
            y: 0,
            width: geom.fieldPxW,
            height: geom.fieldPxH
        }, {
            minCols: 1,
            minRows: 1
        });
        if (this.doc.heatMap && typeof this.heatMap.applySerialized === 'function') {
            this.heatMap.applySerialized(this.doc.heatMap);
        }
        if (this.heatMap.field && this.heatMap.field.view) {
            this.heatMap.field.view.setDepth(0);
        }
        this.bindTap();
    }

    destroyField() {
        const map = this.heatMap;
        this.heatMap = null;
        const field = map && map.field;
        if (field && typeof field.destroy === 'function') {
            field.destroy();
        }
    }

    addNode(factory, type) {
        if (this._left || !this.heatMap || !this.fieldGeom) {
            return;
        }
        const palette = skinPaletteEntry(factory, type);
        if (!palette) {
            return;
        }
        const geom = this.fieldGeom;
        const fieldCell = skinFrameToField(geom, geom, geom.frameCols / 2, geom.frameRows / 2);
        const name = skinUniqueName(this.nodes.map((entry) => entry.object), palette.label);
        let object = null;
        if (factory === 'item') {
            object = createItem(type, this.heatMap);
            if (object) {
                object.name = name;
                if (typeof object.retarget === 'function') {
                    object.retarget(fieldCell);
                }
            }
        } else if (factory === 'composite') {
            object = createComposite(type, this.heatMap, {
                name: name,
                center: fieldCell,
                animate: false
            });
        }
        if (!object) {
            return;
        }
        if (typeof skinAttachShift === 'function') {
            skinAttachShift(object, null);
        }
        this.nodes.push({
            factory: factory,
            type: type,
            object: object
        });
        this.selectedIndex = this.nodes.length - 1;
    }

    copyNode(index) {
        const entry = this.nodes[index];
        if (this._left || !this.heatMap || !entry || !entry.object) {
            return;
        }
        let data = { name: typeof entry.object.name === 'string' ? entry.object.name : '' };
        if (typeof entry.object.serialize === 'function') {
            data = entry.object.serialize() || data;
        }
        const base = data.name ? String(data.name) : 'Object';
        data.name = skinUniqueName(this.nodes.map((item) => item.object), base + ' copy');
        const created = applySkinNodes(this.heatMap, [{
            factory: entry.factory,
            type: entry.type,
            data: data,
            shift: skinCopyNodeShift(entry.object.skinShift)
        }]);
        const object = created[0];
        if (!object) {
            return;
        }
        this.nodes.splice(index + 1, 0, {
            factory: entry.factory,
            type: entry.type,
            object: object
        });
        this.selectedIndex = index + 1;
    }

    deleteNode(index) {
        const entry = this.nodes[index];
        if (!entry) {
            return;
        }
        const object = entry.object;
        if (object && typeof object.clear === 'function') {
            object.clear({ instant: true });
        }
        if (object && typeof object.detach === 'function') {
            object.detach();
        }
        const selected = this.selectedIndex;
        this.nodes.splice(index, 1);
        if (selected === index) {
            this.selectedIndex = index > 0 ? index - 1 : -1;
        } else if (selected > index) {
            this.selectedIndex = selected - 1;
        }
        if (this.selectedIndex >= this.nodes.length) {
            this.selectedIndex = this.nodes.length - 1;
        }
    }

    selectPlaced(index) {
        if (index == null || index < 0 || index >= this.nodes.length) {
            this.selectedIndex = -1;
            return;
        }
        this.selectedIndex = index;
    }

    nudgeSkinShift(key, dir) {
        const object = this.selectedObject();
        if (!object || typeof skinNudgeShift !== 'function') {
            return;
        }
        skinNudgeShift(object, key, dir);
    }

    setNodeName(name) {
        const entry = this.nodes[this.selectedIndex];
        if (!entry || !entry.object) {
            return;
        }
        const text = typeof name === 'string' ? name : '';
        entry.object.name = text;
        const stored = this.doc && this.doc.nodes && this.doc.nodes[this.selectedIndex];
        if (stored) {
            if (!stored.data || typeof stored.data !== 'object') {
                stored.data = {};
            }
            stored.data.name = text;
        }
    }

    serializeDocument() {
        const geom = this.fieldGeom;
        const nodes = (this.nodes || []).map((entry) => {
            let data = { name: entry.object && typeof entry.object.name === 'string' ? entry.object.name : '' };
            if (entry.object && typeof entry.object.serialize === 'function') {
                data = entry.object.serialize() || data;
            }
            const node = {
                factory: entry.factory,
                type: entry.type,
                data: data
            };
            const shift = typeof skinShiftBlock === 'function'
                ? skinShiftBlock(entry.object && entry.object.skinShift)
                : null;
            if (shift) {
                node.shift = shift;
            }
            return node;
        });
        const heatSrc = this.heatMap && typeof this.heatMap.serialize === 'function'
            ? this.heatMap.serialize()
            : (this.doc && this.doc.heatMap);
        const raw = {
            kind: 'skin',
            version: 1,
            frame: skinCopyFrame(this.doc && this.doc.frame),
            heatMap: skinCopyHeatMap(heatSrc),
            nodes: nodes
        };
        if (!geom) {
            return raw;
        }
        return skinShiftDocument(raw, (col, row) => skinFieldToFrame(geom, geom, col, row));
    }

    applyDocument(doc) {
        if (this._left || !doc) {
            return;
        }
        const scale = this.viewScale;
        const selected = this.selectedIndex;
        const frame = skinCopyFrame(doc.frame);
        if (frame.mode === 'window') {
            const frameGeom = skinFrameGeometry(frame);
            frame.cols = frameGeom.frameCols;
            frame.rows = frameGeom.frameRows;
            this.windowCols = frameGeom.frameCols;
            this.windowRows = frameGeom.frameRows;
        }
        this.doc = {
            kind: 'skin',
            version: 1,
            frame: frame,
            heatMap: skinCopyHeatMap(doc.heatMap),
            nodes: Array.isArray(doc.nodes) ? doc.nodes : []
        };
        this.destroyField();
        this.buildField();
        const shifted = skinShiftDocument(this.doc, (col, row) => {
            return skinFrameToField(this.fieldGeom, this.fieldGeom, col, row);
        });
        const created = applySkinNodes(this.heatMap, shifted.nodes);
        this.nodes = [];
        const count = Math.min(created.length, shifted.nodes.length);
        for (let i = 0; i < count; i += 1) {
            this.nodes.push({
                factory: shifted.nodes[i].factory,
                type: shifted.nodes[i].type,
                object: created[i]
            });
        }
        if (selected == null || selected < 0 || this.nodes.length === 0) {
            this.selectedIndex = -1;
        } else if (selected >= this.nodes.length) {
            this.selectedIndex = this.nodes.length - 1;
        } else {
            this.selectedIndex = selected;
        }
        this.viewScale = scale;
        this.applyCamera();
        this.drawAnchor();
    }

    bindTap() {
        const scene = this;
        if (!this.heatMap) {
            return;
        }
        this.heatMap.onTap = function () {
            scene.onStageTap();
        };
    }

    onStageTap() {
        const entry = this.selectedIndex >= 0 ? this.nodes[this.selectedIndex] : null;
        const object = entry && entry.object;
        if (!object || typeof object.retarget !== 'function') {
            return;
        }
        const pointer = this.input && this.input.activePointer;
        const cell = this.fieldCellFromPointer(pointer);
        if (!cell) {
            return;
        }
        object.retarget(cell);
    }

    fieldCellFromPointer(pointer) {
        const geom = this.fieldGeom;
        const map = this.heatMap;
        if (!geom || !map || !pointer) {
            return null;
        }
        const originX = map.bounds ? map.bounds.x : 0;
        const originY = map.bounds ? map.bounds.y : 0;
        const col = (pointer.worldX - originX) * geom.fieldCols / geom.fieldPxW;
        const row = (pointer.worldY - originY) * geom.fieldRows / geom.fieldPxH;
        if (!Number.isFinite(col) || !Number.isFinite(row)) {
            return null;
        }
        return { col: col, row: row };
    }

    selectedObject() {
        const entry = this.selectedIndex >= 0 ? this.nodes[this.selectedIndex] : null;
        return entry ? entry.object : null;
    }

    nodeAnchor(object) {
        if (!object) {
            return null;
        }
        const motion = object.motion;
        if (motion && motion.orbitCenter
            && Number.isFinite(motion.orbitCenter.col)
            && Number.isFinite(motion.orbitCenter.row)) {
            return motion.orbitCenter;
        }
        const center = object.center;
        if (center && Number.isFinite(center.col) && Number.isFinite(center.row)) {
            return center;
        }
        return null;
    }

    drawAnchor() {
        const mark = this.anchorMark;
        const geom = this.fieldGeom;
        const cam = this.cameras.main;
        if (!mark) {
            return;
        }
        mark.clear();
        const anchor = this.nodeAnchor(this.selectedObject());
        if (!anchor || !geom || !cam) {
            return;
        }
        const zoom = cam.zoom || 1;
        const arm = 8 / zoom;
        const x = anchor.col * geom.fieldPxW / geom.fieldCols;
        const y = anchor.row * geom.fieldPxH / geom.fieldRows;
        mark.lineStyle(2 / zoom, 0xffffff, 1);
        mark.lineBetween(x - arm, y, x + arm, y);
        mark.lineBetween(x, y - arm, x, y + arm);
    }

    applyCamera() {
        const geom = this.fieldGeom;
        if (!geom) {
            return;
        }
        const canvasW = GAME_WIDTH;
        const canvasH = GAME_HEIGHT;
        const fit = Math.min(canvasW / geom.framePxW, canvasH / geom.framePxH);
        const viewW = geom.framePxW * fit;
        const viewH = geom.framePxH * fit;
        const zoom = fit / this.viewScale;
        const cam = this.cameras.main;
        cam.setViewport((canvasW - viewW) / 2, (canvasH - viewH) / 2, viewW, viewH);
        cam.setZoom(zoom);
        cam.setBackgroundColor('#ffffff');
        // scroll is the world top-left. The visible world is viewport / zoom,
        // so the frame center stays centered at 1×, 2×, and 4×, and for a
        // window whose fit zoom is not 1.
        const worldW = viewW / zoom;
        const worldH = viewH / zoom;
        cam.setScroll(2 * geom.framePxW - worldW / 2, 2 * geom.framePxH - worldH / 2);
        this.drawFrame();
        this.refreshLabels();
    }

    drawFrame() {
        const geom = this.fieldGeom;
        const cam = this.cameras.main;
        if (!geom || !this.frameStroke || !cam) {
            return;
        }
        const zoom = cam.zoom || 1;
        this._strokeZoom = zoom;
        this.frameStroke.clear();
        this.frameStroke.lineStyle(2 / zoom, 0xffffff, 1);
        this.frameStroke.strokeRect(geom.originPxX, geom.originPxY, geom.framePxW, geom.framePxH);
    }

    refreshLabels() {
        if (!this.modeLabel || !this.viewLabel) {
            return;
        }
        const windowMode = this.fieldGeom && this.fieldGeom.mode === 'window';
        this.modeLabel.setText(windowMode ? 'WINDOW' : 'SKIN');
        this.viewLabel.setText(this.viewScale + '×');
        this.placeLabels();
    }

    placeLabels() {
        const cam = this.cameras.main;
        if (!cam || !this.modeLabel || !this.viewLabel) {
            return;
        }
        const zoom = cam.zoom || 1;
        const originX = cam.width * 0.5;
        const originY = cam.height * 0.5;
        const toLocal = (screenX, screenY) => ({
            x: (screenX - cam.x - originX * (1 - zoom)) / zoom,
            y: (screenY - cam.y - originY * (1 - zoom)) / zoom
        });
        const left = toLocal(cam.x + 12, cam.y + 12);
        const right = toLocal(cam.x + cam.width - 12, cam.y + 12);
        this.modeLabel.setPosition(left.x, left.y).setScale(1 / zoom);
        this.viewLabel.setPosition(right.x, right.y).setScale(1 / zoom);
    }
}
