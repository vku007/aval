/**
 * SkinHolder
 * One scene skin, or one window skin on scene.windowSkins.
 * Classic global. No Phaser.
 *
 * File: resources/skins/${name}${version}skin.json
 * Cache key: ${name}${version}skin
 */
class SkinHolder {
    constructor(scene, config) {
        const cfg = config || {};
        this.name = cfg.name == null ? '' : cfg.name;
        this.version = cfg.version == null ? 1 : cfg.version;
        this.kind = cfg.kind === 'window' ? 'window' : 'scene';
        this.fitRods = cfg.fitRods === true;
        this.doc = null;
        this.mounted = null;
        this.visible = true;
        this.path = `resources/skins/${this.name}${this.version}skin.json`;
    }

    cacheKey() {
        return `${this.name}${this.version}skin`;
    }

    preload(scene) {
        if (!scene || !scene.load || typeof scene.load.json !== 'function') {
            return;
        }
        if (!scene.cache || !scene.cache.json || typeof scene.cache.json.exists !== 'function') {
            return;
        }
        const key = this.cacheKey();
        if (scene.cache.json.exists(key)) {
            return;
        }
        scene.load.json(key, this.path + '?v=6');
    }

    read(scene) {
        const key = this.cacheKey();
        let data = null;
        const json = scene && scene.cache && scene.cache.json;
        if (json && typeof json.exists === 'function' && json.exists(key)) {
            data = typeof json.get === 'function' ? json.get(key) : null;
        }
        const parsed = skinParseDocument(data);
        if (parsed && parsed.ok) {
            this.doc = parsed.doc;
            return;
        }
        this.doc = null;
        const status = parsed && parsed.status ? parsed.status : 'Not a skin file';
        console.warn('[SkinHolder] ' + this.path + ': ' + status);
    }

    mount(scene, bounds) {
        if (!this.doc) {
            return null;
        }
        const mounted = mountSkin(scene, bounds, this.doc);
        this.mounted = mounted;
        this.visible = true;
        const field = mounted && mounted.heatMap && mounted.heatMap.field;
        if (field && field.view) {
            field.view.setDepth(-1000);
        }
        const framed = mounted && mounted.heatMap && mounted.heatMap.field && mounted.heatMap.field.viewFrame;
        if (!framed && this.fitRods && typeof fitUiSkinRodPath === 'function' && mounted && Array.isArray(mounted.nodes)) {
            mounted.nodes.forEach((node) => {
                if (!node || node.kind !== 'hot-rod') {
                    return;
                }
                if (typeof node.serialize !== 'function' || typeof node.applySerialized !== 'function') {
                    return;
                }
                const data = node.serialize() || {};
                const startAngle = data.startAngle != null ? data.startAngle : 0;
                node.applySerialized(Object.assign({}, data, skinFitRodTravel(
                    data,
                    fitUiSkinRodPath(mounted.heatMap.field, startAngle)
                )));
            });
        }
        return mounted;
    }

    setVisible(on) {
        if (!this.mounted) {
            return;
        }
        this.visible = !!on;
        if (typeof this.mounted.setVisible === 'function') {
            this.mounted.setVisible(this.visible);
        }
    }

    update(time, delta) {
        if (!this.mounted || !this.visible) {
            return;
        }
        if (typeof this.mounted.update === 'function') {
            this.mounted.update(time, delta);
        }
    }

    release() {
        const field = this.mounted && this.mounted.heatMap && this.mounted.heatMap.field;
        if (field && typeof field.destroy === 'function') {
            field.destroy();
        }
        this.mounted = null;
    }

    nodesOf(type) {
        if (!this.mounted || !Array.isArray(this.mounted.nodes)) {
            return [];
        }
        return this.mounted.nodes.filter((node) => node && node.kind === type);
    }

    static attach(scene, config) {
        const cfg = config || {};
        const holder = new SkinHolder(scene, cfg);
        scene.skinHolder = holder;
        scene.isSkinned = !!cfg.skinned;
        if (scene.windowSkins == null) {
            scene.windowSkins = {};
        }
        return holder;
    }
}

function skinRodTravel(start, end) {
    if (!start || !end || typeof start.col !== 'number' || typeof end.col !== 'number') {
        return null;
    }
    return {
        col: end.col - start.col,
        row: end.row - start.row
    };
}

function skinFitRodTravel(data, fitted) {
    const authored = skinRodTravel(data && data.start, data && data.end);
    const built = skinRodTravel(fitted && fitted.start, fitted && fitted.end);
    if (!authored || !built || !fitted) {
        return fitted;
    }
    if (authored.col * built.col + authored.row * built.row >= 0) {
        return fitted;
    }
    return {
        start: fitted.end,
        end: fitted.start,
        center: fitted.target,
        target: fitted.center
    };
}
