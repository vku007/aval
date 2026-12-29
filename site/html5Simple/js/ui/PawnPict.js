/**
 * Chess pictograms.
 * Every piece uses resources/skins/sets/pownSkin.json for diffusion,
 * cooling, heat, and glisten. Only the closed spline changes.
 * Each one is drawn on its own heat field and fitted to the tile.
 */
const PAWN_PICT_JSON_KEY = 'pownSkin';
const PAWN_PICT_JSON_PATH = 'resources/skins/sets/pownSkin.json?v=1';
let PAWN_PICT_SEQ = 0;

function preloadPawnPict(scene) {
    if (!scene || !scene.load || typeof scene.load.json !== 'function') {
        return;
    }
    if (!scene.cache || !scene.cache.json || typeof scene.cache.json.exists !== 'function') {
        return;
    }
    if (scene.cache.json.exists(PAWN_PICT_JSON_KEY)) {
        return;
    }
    scene.load.json(PAWN_PICT_JSON_KEY, PAWN_PICT_JSON_PATH);
}

function pawnPictFile(scene) {
    const json = scene && scene.cache && scene.cache.json;
    if (!json || typeof json.exists !== 'function' || !json.exists(PAWN_PICT_JSON_KEY)) {
        return null;
    }
    return typeof json.get === 'function' ? json.get(PAWN_PICT_JSON_KEY) : null;
}

const CHESS_PICT_SHAPES = ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king', 'search', 'done', 'lack', 'history', 'mine'];

class ChessPict {
    constructor(scene, pixelSize, shape) {
        this.scene = scene;
        this.size = Math.max(8, Math.round(pixelSize || 0));
        this.shape = CHESS_PICT_SHAPES.indexOf(shape) >= 0 ? shape : 'pawn';
        this.map = null;
        this.piece = null;
        this.image = null;
        this.canvas = null;
        this.key = '';
        this.ready = false;
        const file = pawnPictFile(scene);
        const node = file && Array.isArray(file.nodes) ? file.nodes[0] : null;
        const data = node && node.data;
        if (!scene || !this.size || typeof UiHeatMap !== 'function' || typeof createItem !== 'function' || !data) {
            return;
        }
        PAWN_PICT_SEQ += 1;
        this.key = `pawn-pict-${PAWN_PICT_SEQ}`;
        this.faceKey = `${this.key}-face`;
        this.map = new UiHeatMap(scene, {
            x: 0,
            y: 0,
            width: this.size,
            height: this.size
        }, {
            interactive: false,
            cellPx: 1,
            present: false,
            minCols: 1,
            minRows: 1,
            texKey: this.key
        });
        const field = this.map.field;
        const heat = file.heatMap || {};
        field.setParam('diffusion', heat.diffusion != null ? heat.diffusion : 1.5);
        field.setParam('cooling', heat.cooling != null ? heat.cooling : 3.04);
        if (field.view && field.view.setVisible) field.view.setVisible(false);
        const label = (CHESS_SPLINE_NAMES[this.shape] || 'Pawn') + 'Pict';
        this.piece = createItem(this.shape, this.map, { name: label, shape: this.shape });
        if (!this.piece || typeof this.piece.applySerialized !== 'function') {
            this.destroy();
            return;
        }
        this.piece.applySerialized(data);
        if (this.piece.emitter && typeof this.piece.emitter.setPoints === 'function' && CHESS_SPLINE_SHAPES[this.shape]) {
            this.piece.emitter.setPoints(CHESS_SPLINE_SHAPES[this.shape]);
        }
        this.piece.shape = this.shape;
        this.piece.name = label;
        const span = Math.max(4, Math.round(Math.min(field.cols, field.rows) * 0.72));
        const center = {
            col: (field.cols - 1) / 2,
            row: (field.rows - 1) / 2
        };
        const emitter = this.piece.emitter;
        emitter.setParam('fromWidth', span);
        emitter.setParam('fromHeight', span);
        emitter.setParam('toWidth', span);
        emitter.setParam('toHeight', span);
        emitter.current.width = emitter.from.width;
        emitter.current.height = emitter.from.height;
        emitter.setCenter(center);
        emitter.center.col = center.col;
        emitter.center.row = center.row;
        if (typeof uiStageButtonFaceCanvas === 'function' && scene.textures && typeof scene.textures.addCanvas === 'function') {
            this.canvas = uiStageButtonFaceCanvas(scene, this.faceKey, this.size, this.size);
        }
        if (this.canvas && scene.add && typeof scene.add.image === 'function') {
            this.image = scene.add.image(0, 0, this.faceKey);
            if (this.image.setOrigin) this.image.setOrigin(0, 0);
            if (this.image.setDepth) this.image.setDepth(20);
            this.image.setDisplaySize(this.size, this.size);
            if (this.image.setVisible) this.image.setVisible(false);
        }
        this.ready = true;
    }

    place(x, y) {
        const field = this.map && this.map.field;
        if (!this.ready || !field || field.destroyed) {
            return false;
        }
        const image = this.image;
        if (image && image.scene) {
            image.setPosition(Math.round(x - this.size / 2), Math.round(y - this.size / 2));
            image.setDisplaySize(this.size, this.size);
            if (image.setVisible) image.setVisible(true);
            if (image.scene.children && image.scene.children.bringToTop) {
                image.scene.children.bringToTop(image);
            }
        }
        this.piece.isVisible = true;
        this.paint(0, 16);
        return true;
    }

    hide() {
        if (this.piece) this.piece.isVisible = false;
        if (this.image && this.image.setVisible) this.image.setVisible(false);
    }

    update(time, delta) {
        if (this.image && this.image.visible === false) return;
        this.paint(time, delta);
    }

    paint(time, delta) {
        const map = this.map;
        const canvas = this.canvas;
        if (!map || !canvas || typeof canvas.getContext !== 'function') return;
        map.update(time, delta);
        const field = map.field;
        const src = field && field.painted !== false && field.ctx ? field.ctx.canvas : null;
        if (!src) return;
        const size = this.size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(src, 0, 0, size, size);
        const pixels = ctx.getImageData(0, 0, size, size);
        const data = pixels.data;
        for (let i = 0; i < data.length; i += 4) {
            if (data[i] < 12 && data[i + 1] < 8 && data[i + 2] < 8) {
                data[i + 3] = 0;
            }
        }
        if (this.rim) this.paintRim(data, size);
        ctx.putImageData(pixels, 0, 0);
        const texture = this.scene.textures.get(this.faceKey);
        if (texture && typeof texture.refresh === 'function') texture.refresh();
    }

    fitToSlot() {
        const emitter = this.piece && this.piece.emitter;
        if (!this.ready || !emitter || !Array.isArray(emitter.points)) {
            return;
        }
        let extent = 0;
        emitter.points.forEach((point) => {
            const x = point && point.x != null ? point.x : point && point[0];
            const y = point && point.y != null ? point.y : point && point[1];
            if (typeof x === 'number') extent = Math.max(extent, Math.abs(x));
            if (typeof y === 'number') extent = Math.max(extent, Math.abs(y));
        });
        if (!(extent > 0)) {
            return;
        }
        const room = Math.max(4, this.size / 2 - 2);
        const span = Math.max(4, Math.round(room / extent));
        emitter.setParam('fromWidth', span);
        emitter.setParam('fromHeight', span);
        emitter.setParam('toWidth', span);
        emitter.setParam('toHeight', span);
        emitter.current.width = emitter.from.width;
        emitter.current.height = emitter.from.height;
    }

    paintRim(data, size) {
        const copy = new Uint8ClampedArray(data);
        const at = (x, y) => ((y * size) + x) * 4;
        for (let y = 1; y < size - 1; y += 1) {
            for (let x = 1; x < size - 1; x += 1) {
                const i = at(x, y);
                if (copy[i + 3] > 0) continue;
                let edge = false;
                for (let oy = -1; oy <= 1 && !edge; oy += 1) {
                    for (let ox = -1; ox <= 1; ox += 1) {
                        if (!ox && !oy) continue;
                        if (copy[at(x + ox, y + oy) + 3] > 0) {
                            edge = true;
                            break;
                        }
                    }
                }
                if (!edge) continue;
                data[i] = 244;
                data[i + 1] = 241;
                data[i + 2] = 234;
                data[i + 3] = 220;
            }
        }
    }

    destroy() {
        const image = this.image;
        this.image = null;
        if (image && image.destroy) image.destroy();
        if (this.piece && typeof this.piece.detach === 'function') this.piece.detach();
        this.piece = null;
        const map = this.map;
        const scene = this.scene;
        const key = this.faceKey;
        this.map = null;
        this.canvas = null;
        this.ready = false;
        if (map && map.field && !map.field.destroyed && typeof map.field.destroy === 'function') {
            map.field.destroy();
        }
        if (scene && scene.textures && key && scene.textures.exists(key)) {
            scene.textures.remove(key);
        }
    }
}

class PawnPict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'pawn');
    }
}

class RookPict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'rook');
    }
}

class KnightPict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'knight');
    }
}

class BishopPict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'bishop');
    }
}

class QueenPict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'queen');
    }
}

class KingPict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'king');
    }
}

class SearchPict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'search');
    }

    paint(time, delta) {
        if (!this.blackRound) {
            super.paint(time, delta);
            return;
        }
        const map = this.map;
        const canvas = this.canvas;
        if (!map || !canvas || typeof canvas.getContext !== 'function') return;
        map.update(time, delta);
        const field = map.field;
        const src = field && field.painted !== false && field.ctx ? field.ctx.canvas : null;
        if (!src) return;
        const size = this.size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(src, 0, 0, size, size);
        ctx.restore();
        const texture = this.scene.textures.get(this.faceKey);
        if (texture && typeof texture.refresh === 'function') texture.refresh();
    }
}

class DonePict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'done');
    }
}

class LackPict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'lack');
    }
}

class HistoryPict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'history');
    }
}

class MinePict extends ChessPict {
    constructor(scene, pixelSize) {
        super(scene, pixelSize, 'mine');
    }
}
