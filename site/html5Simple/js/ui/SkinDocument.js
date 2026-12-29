/**
 * SkinDocument
 * Skin file format and frame-cell math for the skin editor.
 * Classic global. No Phaser.
 *
 * Scene frame is 390×844. Cells are round(390/3) by round(844/3) = 130×281.
 * The scene row cell is framePxH / frameRows (844/281), not 3.
 * Window pixels are cols*3 by rows*3. Cols clamp to 8..130, rows to 8..281.
 *
 * Shift only center, target, spawn, orbitCenter, orbitTarget, start, and end,
 * and only outside parts. Nested circle, round, and item are absolute.
 * parts, params, and itemSpec are left unchanged.
 *
 * A node's decorative shift is shift.start/end with x and y. That is a cell
 * delta, not a col/row point, so the walker above leaves it alone.
 *
 * applySkinNodes builds items and composites in heat-map cells.
 * mountSkin is the host applier. The editor does not call it.
 *
 * A window file with cols and rows is the editor's frame. The host field is
 * the same 4× world, nodes are shifted into it, and the image shows that
 * frame scaled into the host rectangle. Heat outside the frame still reaches
 * the picture. A scene file, or a window file with no size, stays on the
 * host rectangle in frame cells.
 */
const SKIN_SCENE_PX_W = 390;
const SKIN_SCENE_PX_H = 844;
const SKIN_WINDOW_MIN_COLS = 8;
const SKIN_WINDOW_MAX_COLS = 130;
const SKIN_WINDOW_MIN_ROWS = 8;
const SKIN_WINDOW_MAX_ROWS = 281;

const SKIN_SHIFT_KEYS = {
    center: true,
    target: true,
    spawn: true,
    orbitCenter: true,
    orbitTarget: true,
    start: true,
    end: true
};

const SKIN_SKIP_KEYS = {
    parts: true,
    params: true,
    itemSpec: true
};

const SKIN_ELEMENTS = [
    ['hot-ball', 'Ball'],
    ['hot-rod', 'Rod'],
    ['back-highlight', 'Highlight'],
    ['shard', 'Shard'],
    ['pointer', 'Pointer'],
    ['round', 'Round'],
    ['round-highlight', 'RoundHighlight'],
    ['hex', 'Hex'],
    ['hex-highlight', 'HexHighlight'],
    ['circle', 'Circle'],
    ['core', 'Core'],
    ['sheet', 'Sheet'],
    ['disk', 'Disk'],
    ['pawn', 'Pawn'],
    ['rook', 'Rook'],
    ['knight', 'Knight'],
    ['bishop', 'Bishop'],
    ['queen', 'Queen'],
    ['king', 'King'],
    ['search', 'Search'],
    ['done', 'Done'],
    ['lack', 'Lack'],
    ['history', 'History'],
    ['mine', 'Mine']
];

function skinClampCount(value, min, max) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) {
        return min;
    }
    if (n < min) {
        return min;
    }
    if (n > max) {
        return max;
    }
    return n;
}

function skinFrameGeometry(frame) {
    const spec = frame || {};
    if (spec.mode === 'window') {
        const frameCols = skinClampCount(spec.cols, SKIN_WINDOW_MIN_COLS, SKIN_WINDOW_MAX_COLS);
        const frameRows = skinClampCount(spec.rows, SKIN_WINDOW_MIN_ROWS, SKIN_WINDOW_MAX_ROWS);
        return {
            mode: 'window',
            framePxW: frameCols * 3,
            framePxH: frameRows * 3,
            frameCols: frameCols,
            frameRows: frameRows
        };
    }
    return {
        mode: 'scene',
        framePxW: SKIN_SCENE_PX_W,
        framePxH: SKIN_SCENE_PX_H,
        frameCols: Math.round(SKIN_SCENE_PX_W / 3),
        frameRows: Math.round(SKIN_SCENE_PX_H / 3)
    };
}

function skinFieldGeometry(frame) {
    const frameGeom = skinFrameGeometry(frame);
    const fieldPxW = 4 * frameGeom.framePxW;
    const fieldPxH = 4 * frameGeom.framePxH;
    return {
        mode: frameGeom.mode,
        framePxW: frameGeom.framePxW,
        framePxH: frameGeom.framePxH,
        frameCols: frameGeom.frameCols,
        frameRows: frameGeom.frameRows,
        fieldPxW: fieldPxW,
        fieldPxH: fieldPxH,
        fieldCols: Math.round(fieldPxW / 3),
        fieldRows: Math.round(fieldPxH / 3),
        originPxX: 1.5 * frameGeom.framePxW,
        originPxY: 1.5 * frameGeom.framePxH
    };
}

function skinWindowCells(px) {
    return Math.round(px / 3);
}

/**
 * Named campaign-map windows on the 390×844 phone, in heat cells.
 * Shop is chapter I (four goods and the chosen row) under the stock band.
 * Log is the empty sheet. Score is the five pace lines.
 * Leave and Dig use the wrapped confirm copy at 16px. Attack is 340×220.
 */
function skinProjectWindows() {
    const phoneW = 390;
    const phoneH = 844;
    const cardW = phoneW - 20;
    const narrowW = Math.min(340, phoneW - 32);
    const cardMaxH = Math.max(80, phoneH - 46 - 10);
    const shopClearance = 36 + 48 + 96;
    const shopChrome = 8 + 22 + 44 + 8;
    const shopSlots = 4 + 1;
    const shopAvailable = Math.max(48, phoneH - shopClearance - 8 - 10 - shopChrome);
    const shopRowH = Math.min(48, Math.max(36, Math.floor(shopAvailable / shopSlots)));
    const shopWanted = shopChrome + shopSlots * shopRowH;
    const shopCardH = Math.min(cardMaxH, Math.max(96, shopWanted));
    const shopMaxH = Math.max(96, phoneH - (shopClearance + 8) - 10);
    const shopH = Math.min(shopCardH, shopMaxH);
    const logWanted = Math.min(520, 16 + 12 + 44 + 16 + 36);
    const logH = Math.min(cardMaxH, Math.max(96, logWanted));
    const leaveH = 16 + 37.015625 + 16 + 44 + 16;
    const digH = 16 + 74.03125 + 16 + 44 + 16;
    const scoreTextH = 5 * (18.5078125 + 4);
    const scoreH = Math.min(cardMaxH, Math.max(96, 16 + scoreTextH + 12 + 44 + 16));
    return [
        { name: 'Shop', cols: skinWindowCells(cardW), rows: skinWindowCells(shopH) },
        { name: 'Log', cols: skinWindowCells(cardW), rows: skinWindowCells(logH) },
        { name: 'Leave', cols: skinWindowCells(narrowW), rows: skinWindowCells(leaveH) },
        { name: 'Score', cols: skinWindowCells(cardW), rows: skinWindowCells(scoreH) },
        { name: 'Dig', cols: skinWindowCells(narrowW), rows: skinWindowCells(digH) },
        { name: 'Attack', cols: skinWindowCells(narrowW), rows: skinWindowCells(220) }
    ];
}

function skinFrameToField(frameGeom, fieldGeom, col, row) {
    const px = fieldGeom.originPxX + col * (frameGeom.framePxW / frameGeom.frameCols);
    const py = fieldGeom.originPxY + row * (frameGeom.framePxH / frameGeom.frameRows);
    return {
        col: px * fieldGeom.fieldCols / fieldGeom.fieldPxW,
        row: py * fieldGeom.fieldRows / fieldGeom.fieldPxH
    };
}

function skinFieldToFrame(frameGeom, fieldGeom, col, row) {
    const px = col * fieldGeom.fieldPxW / fieldGeom.fieldCols;
    const py = row * fieldGeom.fieldPxH / fieldGeom.fieldRows;
    const cellW = frameGeom.framePxW / frameGeom.frameCols;
    const cellH = frameGeom.framePxH / frameGeom.frameRows;
    return {
        col: (px - fieldGeom.originPxX) / cellW,
        row: (py - fieldGeom.originPxY) / cellH
    };
}

function skinDeepCopy(value) {
    if (Array.isArray(value)) {
        const copy = [];
        for (let i = 0; i < value.length; i += 1) {
            copy[i] = skinDeepCopy(value[i]);
        }
        return copy;
    }
    if (!value || typeof value !== 'object') {
        return value;
    }
    const copy = {};
    Object.keys(value).forEach((key) => {
        copy[key] = skinDeepCopy(value[key]);
    });
    return copy;
}

function skinIsCell(value) {
    return !!value
        && typeof value === 'object'
        && !Array.isArray(value)
        && Number.isFinite(value.col)
        && Number.isFinite(value.row);
}

function skinShiftValue(value, shiftPoint) {
    if (Array.isArray(value)) {
        const copy = [];
        for (let i = 0; i < value.length; i += 1) {
            copy[i] = skinShiftValue(value[i], shiftPoint);
        }
        return copy;
    }
    if (!value || typeof value !== 'object') {
        return value;
    }
    const copy = {};
    Object.keys(value).forEach((key) => {
        const child = value[key];
        if (SKIN_SKIP_KEYS[key]) {
            copy[key] = skinDeepCopy(child);
            return;
        }
        if (SKIN_SHIFT_KEYS[key] && skinIsCell(child)) {
            const shifted = shiftPoint(child.col, child.row);
            const point = skinDeepCopy(child);
            point.col = shifted.col;
            point.row = shifted.row;
            copy[key] = point;
            return;
        }
        copy[key] = skinShiftValue(child, shiftPoint);
    });
    return copy;
}

function skinShiftDocument(data, shiftPoint) {
    return skinShiftValue(data, shiftPoint);
}

function skinHeatDefaults() {
    return {
        diffusion: 9,
        cooling: 0.08,
        viewX: 30,
        viewY: 35,
        viewZ: 0
    };
}

function skinFiniteNumber(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function skinCopyHeatMap(heat) {
    const defaults = skinHeatDefaults();
    const src = heat && typeof heat === 'object' ? heat : {};
    return {
        diffusion: skinFiniteNumber(src.diffusion, defaults.diffusion),
        cooling: skinFiniteNumber(src.cooling, defaults.cooling),
        viewX: skinFiniteNumber(src.viewX, defaults.viewX),
        viewY: skinFiniteNumber(src.viewY, defaults.viewY),
        viewZ: skinFiniteNumber(src.viewZ, defaults.viewZ)
    };
}

function skinCopyFrame(frame) {
    if (frame && frame.mode === 'window') {
        const copy = { mode: 'window' };
        if (typeof frame.cols === 'number') {
            copy.cols = frame.cols;
        }
        if (typeof frame.rows === 'number') {
            copy.rows = frame.rows;
        }
        return copy;
    }
    return { mode: 'scene' };
}

function skinEmptyDocument() {
    return {
        kind: 'skin',
        version: 1,
        frame: { mode: 'scene' },
        heatMap: skinHeatDefaults(),
        nodes: []
    };
}

function skinElementTypes() {
    return SKIN_ELEMENTS.map((pair) => ({
        factory: 'item',
        type: pair[0],
        label: pair[1]
    }));
}

function skinCompositeTypes() {
    return Object.keys(HEAT_COMPOSITE_SPECS).map((type) => {
        const spec = HEAT_COMPOSITE_SPECS[type] || {};
        const tabs = typeof spec.tabs === 'function' ? spec.tabs() : spec.tabs;
        return {
            factory: 'composite',
            type: type,
            label: typeof spec.label === 'string' ? spec.label : '',
            tabs: Array.isArray(tabs) ? tabs : []
        };
    });
}

function skinPaletteEntry(factory, type) {
    const list = factory === 'composite'
        ? skinCompositeTypes()
        : (factory === 'item' ? skinElementTypes() : []);
    for (let i = 0; i < list.length; i += 1) {
        if (list[i].type === type) {
            return list[i];
        }
    }
    return null;
}

function skinNodeKnown(node) {
    if (!node || typeof node !== 'object' || Array.isArray(node)) {
        return false;
    }
    if (typeof node.factory !== 'string' || node.factory === '') {
        return false;
    }
    if (typeof node.type !== 'string' || node.type === '') {
        return false;
    }
    return !!skinPaletteEntry(node.factory, node.type);
}

function skinParseDocument(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data) || data.kind !== 'skin') {
        return { ok: false, status: 'Not a skin file' };
    }
    if (data.version !== 1) {
        return { ok: false, status: 'Unsupported skin version' };
    }
    const incoming = Array.isArray(data.nodes) ? data.nodes : [];
    const nodes = [];
    let skipped = 0;
    incoming.forEach((node) => {
        if (skinNodeKnown(node)) {
            nodes.push(skinDeepCopy(node));
        } else {
            skipped += 1;
        }
    });
    return {
        ok: true,
        doc: {
            kind: 'skin',
            version: 1,
            frame: skinCopyFrame(data.frame),
            heatMap: skinCopyHeatMap(data.heatMap),
            nodes: nodes,
            skipped: skipped
        }
    };
}

function skinNodeName(node) {
    if (!node || typeof node !== 'object') {
        return '';
    }
    if (typeof node.name === 'string') {
        return node.name;
    }
    if (node.data && typeof node.data.name === 'string') {
        return node.data.name;
    }
    return '';
}

function skinUniqueName(nodes, label) {
    const used = {};
    (nodes || []).forEach((node) => {
        const name = skinNodeName(node);
        if (name) {
            used[name] = true;
        }
    });
    if (!used[label]) {
        return label;
    }
    let n = 2;
    let candidate = label + ' ' + n;
    while (used[candidate]) {
        n += 1;
        candidate = label + ' ' + n;
    }
    return candidate;
}

const SKIN_HEAT_KEYS = ['diffusion', 'cooling', 'viewX', 'viewY', 'viewZ'];
const SKIN_SHIFT_TIME_MAX = 30;
const SKIN_SHIFT_TIME_STEP = 0.1;
const SKIN_SHIFT_TIME_DEFAULT = 1;
const SKIN_SHIFT_ARRIVE = 0.05;

function skinShiftTime(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) {
        return SKIN_SHIFT_TIME_DEFAULT;
    }
    const stepped = Math.round(n / SKIN_SHIFT_TIME_STEP) * SKIN_SHIFT_TIME_STEP;
    const clamped = Math.max(SKIN_SHIFT_TIME_STEP, Math.min(SKIN_SHIFT_TIME_MAX, stepped));
    return Number(clamped.toFixed(1));
}

function skinShiftLoop(value) {
    return value !== false;
}

function skinShiftComponent(point, key) {
    if (!point || typeof point !== 'object') {
        return 0;
    }
    const value = point[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function skinCopyNodeShift(shift) {
    const copied = skinCopyShift(shift);
    copied.start.x += 5;
    copied.start.y += 5;
    copied.end.x += 5;
    copied.end.y += 5;
    return copied;
}

function skinCopyShift(value) {
    const src = value && typeof value === 'object' ? value : {};
    return {
        start: {
            x: skinShiftComponent(src.start, 'x'),
            y: skinShiftComponent(src.start, 'y')
        },
        end: {
            x: skinShiftComponent(src.end, 'x'),
            y: skinShiftComponent(src.end, 'y')
        },
        time: skinShiftTime(src.time),
        loop: skinShiftLoop(src.loop)
    };
}

function skinShiftBlock(shift) {
    const copied = skinCopyShift(shift);
    if (copied.start.x === 0 && copied.start.y === 0
        && copied.end.x === 0 && copied.end.y === 0) {
        return null;
    }
    return copied;
}

function skinShiftStill(motion) {
    return Math.abs(motion.start.x - motion.end.x) <= SKIN_SHIFT_ARRIVE
        && Math.abs(motion.start.y - motion.end.y) <= SKIN_SHIFT_ARRIVE;
}

function skinWriteShift(object) {
    if (!object || !object.channels || !object.skinShift) {
        return;
    }
    const x = object.skinShift.x;
    const y = object.skinShift.y;
    if (x === 0 && y === 0) {
        object.channels.clear('skin-shift');
        return;
    }
    object.channels.set('skin-shift', {
        offset: { col: x, row: y }
    });
}

function skinHoldShift(motion) {
    motion.x = motion.start.x;
    motion.y = motion.start.y;
    motion.phase = 'toEnd';
}

function skinAttachShift(object, shift) {
    if (!object || !object.channels) {
        return;
    }
    const copied = skinCopyShift(shift);
    object.skinShift = {
        start: copied.start,
        end: copied.end,
        time: copied.time,
        loop: copied.loop,
        phase: 'toEnd',
        elapsed: 0,
        x: copied.start.x,
        y: copied.start.y
    };
    skinWriteShift(object);
}

function skinNudgeShift(object, key, dir) {
    if (!object || !object.skinShift || !Number.isFinite(dir) || dir === 0) {
        return;
    }
    const motion = object.skinShift;
    if (key === 'startX') {
        motion.start.x += dir;
    } else if (key === 'startY') {
        motion.start.y += dir;
    } else if (key === 'endX') {
        motion.end.x += dir;
    } else if (key === 'endY') {
        motion.end.y += dir;
    } else if (key === 'time') {
        motion.time = skinShiftTime(motion.time + dir * SKIN_SHIFT_TIME_STEP);
        skinWriteShift(object);
        return;
    } else if (key === 'loop') {
        motion.loop = !motion.loop;
        if (motion.loop && motion.phase === 'done') {
            motion.phase = 'toStart';
            motion.elapsed = 0;
        }
        skinWriteShift(object);
        return;
    } else {
        return;
    }
    if (skinShiftStill(motion)) {
        skinHoldShift(motion);
    }
    skinWriteShift(object);
}

function skinAdvanceOne(motion, delta) {
    if (skinShiftStill(motion) || motion.phase === 'done') {
        if (motion.phase !== 'done') {
            skinHoldShift(motion);
        }
        return;
    }
    const dt = Math.min(Math.max(0, delta) / 1000, 0.05);
    if (dt <= 0) {
        return;
    }
    const duration = skinShiftTime(motion.time);
    motion.time = duration;
    motion.elapsed = (motion.elapsed || 0) + dt;
    const u = Math.min(1, motion.elapsed / duration);
    const towardEnd = motion.phase !== 'toStart';
    const from = towardEnd ? motion.start : motion.end;
    const target = towardEnd ? motion.end : motion.start;
    motion.x = from.x + (target.x - from.x) * u;
    motion.y = from.y + (target.y - from.y) * u;
    if (u < 1) {
        return;
    }
    motion.x = target.x;
    motion.y = target.y;
    motion.elapsed = 0;
    if (!towardEnd) {
        motion.phase = 'toEnd';
        return;
    }
    motion.phase = motion.loop ? 'toStart' : 'done';
}

function skinAdvanceShifts(objects, delta) {
    if (!Array.isArray(objects)) {
        return;
    }
    objects.forEach((object) => {
        if (!object || !object.skinShift) {
            return;
        }
        skinAdvanceOne(object.skinShift, delta);
        skinWriteShift(object);
    });
}

function applySkinNodes(heatMap, nodes) {
    const created = [];
    if (!heatMap || !Array.isArray(nodes)) {
        return created;
    }
    nodes.forEach((node) => {
        if (!node || typeof node !== 'object') {
            return;
        }
        let object = null;
        if (node.factory === 'item') {
            object = createItem(node.type, heatMap);
        } else if (node.factory === 'composite') {
            object = createComposite(node.type, heatMap, { animate: false });
        }
        if (!object) {
            return;
        }
        if (node.data != null && typeof object.applySerialized === 'function') {
            object.applySerialized(node.data);
        }
        skinAttachShift(object, node.shift);
        created.push(object);
    });
    return created;
}

function skinAuthoredWindow(frame) {
    return !!frame
        && frame.mode === 'window'
        && typeof frame.cols === 'number'
        && Number.isFinite(frame.cols)
        && typeof frame.rows === 'number'
        && Number.isFinite(frame.rows);
}

function presentSkinFrame(view, geom, bounds) {
    if (!view || !geom || !bounds) {
        return null;
    }
    const scaleX = bounds.width / geom.framePxW;
    const scaleY = bounds.height / geom.framePxH;
    const cropX = geom.originPxX * geom.fieldCols / geom.fieldPxW;
    const cropY = geom.originPxY * geom.fieldRows / geom.fieldPxH;
    view.setDisplaySize(geom.fieldPxW * scaleX, geom.fieldPxH * scaleY);
    view.setPosition(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    if (typeof view.setCrop === 'function') {
        view.setCrop(cropX, cropY, geom.frameCols, geom.frameRows);
    }
    return {
        col: cropX,
        row: cropY,
        cols: geom.frameCols,
        rows: geom.frameRows
    };
}

function skinHeatCell(heatMap, x, y) {
    const field = heatMap && heatMap.field;
    const bounds = heatMap && heatMap.bounds;
    if (!field || !bounds) {
        return { col: 0, row: 0 };
    }
    const u = (x - bounds.x) / Math.max(bounds.width, 1);
    const v = (y - bounds.y) / Math.max(bounds.height, 1);
    const frame = field.viewFrame;
    if (!frame) {
        return {
            col: u * (field.cols - 1),
            row: v * (field.rows - 1)
        };
    }
    return {
        col: frame.col + u * (frame.cols - 1),
        row: frame.row + v * (frame.rows - 1)
    };
}

function skinHeatSpan(heatMap, pixels, axis) {
    const field = heatMap && heatMap.field;
    const bounds = heatMap && heatMap.bounds;
    if (!field || !bounds) {
        return 0;
    }
    const frame = field.viewFrame;
    const vertical = axis === 'row';
    const cells = frame
        ? (vertical ? frame.rows : frame.cols)
        : (vertical ? field.rows : field.cols);
    const span = Math.max(1, cells - 1);
    const size = vertical ? bounds.height : bounds.width;
    return (Math.max(0, pixels || 0) / Math.max(size, 1)) * span;
}

function mountSkin(scene, bounds, doc) {
    const host = bounds || { x: 0, y: 0, width: 0, height: 0 };
    const authored = skinAuthoredWindow(doc && doc.frame);
    const geom = authored ? skinFieldGeometry(doc.frame) : null;
    const heatMap = new UiHeatMap(scene, {
        x: authored ? 0 : host.x,
        y: authored ? 0 : host.y,
        width: authored ? geom.fieldPxW : host.width,
        height: authored ? geom.fieldPxH : host.height
    }, {
        interactive: false,
        minCols: 1,
        minRows: 1
    });
    if (authored) {
        heatMap.bounds = {
            x: host.x,
            y: host.y,
            width: host.width,
            height: host.height
        };
    }
    const src = doc && doc.heatMap && typeof doc.heatMap === 'object' ? doc.heatMap : {};
    const heat = {};
    SKIN_HEAT_KEYS.forEach((key) => {
        if (src[key] != null) {
            heat[key] = src[key];
        }
    });
    heatMap.applySerialized(heat);
    const sourceNodes = doc && Array.isArray(doc.nodes) ? doc.nodes : [];
    const shifted = authored
        ? skinShiftDocument({ nodes: sourceNodes }, (col, row) => (
            skinFrameToField(geom, geom, col, row)
        ))
        : null;
    const nodes = applySkinNodes(heatMap, shifted ? shifted.nodes : sourceNodes);
    if (authored && heatMap.field) {
        heatMap.field.viewFrame = presentSkinFrame(heatMap.field.view, geom, host);
    }
    return {
        heatMap,
        nodes,
        setVisible(on) {
            heatMap.playing = !!on;
            if (heatMap.field.view) {
                heatMap.field.view.setVisible(!!on);
            }
        },
        update(time, delta) {
            if (heatMap.playing) {
                skinAdvanceShifts(nodes, delta);
                heatMap.update(time, delta);
            }
        }
    };
}
