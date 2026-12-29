/**
 * UiBack
 * The campaign back pictogram. The Go triangle, turned −90° so the apex
 * points left. The glisten band still travels vertically.
 * The picture is a black round the same size as Cancel. The triangle
 * is inset so its corners stay inside that round.
 * The stroke glyph remains the fallback when this picture cannot be built.
 */
let UI_BACK_SEQ = 0;
const UI_BACK_INNER_MARGIN = 4;

function uiBackTriangleFit(pose, radius) {
    if (!pose) return 1;
    const width = pose.width || 0;
    const height = pose.height || 0;
    const reach = Math.max(height * 2 / 3, Math.hypot(height / 3, width / 2));
    const room = radius - UI_BACK_INNER_MARGIN;
    if (!(reach > 0) || !(room > 0)) return 1;
    return Math.min(1, room / reach);
}

class UiBack {
    constructor(scene, size) {
        this.scene = scene;
        this.size = size;
        UI_BACK_SEQ += 1;
        this.key = `ui-back-${UI_BACK_SEQ}`;
        const source = typeof HM_SKINNED_HEAT_SIZE === 'number' ? HM_SKINNED_HEAT_SIZE : 60;
        this.map = new UiHeatMap(scene, {
            x: 0,
            y: 0,
            width: source,
            height: source
        }, {
            interactive: false,
            cellPx: 1,
            present: false,
            minCols: 1,
            minRows: 1
        });
        if (typeof applyCompositeHeatMapDefault === 'function') {
            applyCompositeHeatMapDefault({
                heatMap: this.map,
                cache: scene.cache
            });
        }
        const field = this.map.field;
        if (field.view) field.view.setVisible(false);
        const center = {
            col: (field.cols - 1) / 2,
            row: (field.rows - 1) / 2
        };
        const file = typeof hmPointerButtonFile === 'function' ? hmPointerButtonFile(scene) : null;
        if (file && file.heatMap && typeof this.map.applySerialized === 'function') {
            this.map.applySerialized(file.heatMap);
        }
        this.pointer = new UiPointer(this.map, {
            name: 'Back',
            back: true,
            center: center,
            target: center
        });
        const preset = file && file.pointers && file.pointers[0];
        if (preset && typeof hmScaledPointerPreset === 'function') {
            const scaled = hmScaledPointerPreset(preset);
            const radius = (field.cols - 1) / 2;
            const fit = uiBackTriangleFit(scaled.from, radius);
            if (typeof hmScalePointerPose === 'function') {
                hmScalePointerPose(scaled.from, fit);
                hmScalePointerPose(scaled.to, fit);
            }
            this.pointer.applySerialized(scaled);
        } else {
            console.warn('[UiBack] pointer.json is not loaded');
        }
        this.pointer.emitter.setCenter(center);
        this.pointer.emitter.center.col = center.col;
        this.pointer.emitter.center.row = center.row;
        this.canvas = uiStageButtonFaceCanvas(scene, this.key, size, size);
        this.image = scene.add.image(0, 0, this.key).setOrigin(0, 0);
        this.image.setDisplaySize(size, size);
        this.paint(0, 16);
    }

    place(x, y) {
        const image = this.image;
        if (!image || !image.scene) return;
        image.setPosition(x, y);
        image.setDisplaySize(this.size, this.size);
        image.setAlpha(1);
        image.scene.children.bringToTop(image);
    }

    update(time, delta) {
        this.paint(time, delta);
    }

    paint(time, delta) {
        const map = this.map;
        if (!map) return;
        map.update(time, delta);
        const field = map.field;
        const src = field && field.painted !== false && field.ctx ? field.ctx.canvas : null;
        const canvas = this.canvas;
        if (!src || !canvas) return;
        const size = this.size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(src, 0, 0, size, size);
        ctx.restore();
        const texture = this.scene.textures.get(this.key);
        if (texture && typeof texture.refresh === 'function') texture.refresh();
    }

    destroy() {
        const image = this.image;
        this.image = null;
        if (image && image.scene && image.destroy) image.destroy();
        const map = this.map;
        const scene = this.scene;
        const key = this.key;
        this.map = null;
        this.pointer = null;
        this.canvas = null;
        if (map && map.field && !map.field.destroyed && typeof map.field.destroy === 'function') {
            map.field.destroy();
        }
        if (scene && scene.textures && key && scene.textures.exists(key)) {
            scene.textures.remove(key);
        }
    }
}
