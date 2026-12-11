/**
 * HmSkinnedCrossButton
 * A skinned button whose heat map holds a Cross.
 * Cross params come from resources/cross.json.
 */
const HM_CROSS_BUTTON_JSON_KEY = 'hmCrossButton';
const HM_CROSS_BUTTON_JSON_PATH = 'resources/cross.json?v=1';
const HM_PLUS_COMPOSITE_JSON_KEY = 'hmPlusComposite';
const HM_PLUS_COMPOSITE_JSON_PATH = 'resources/Plus_composite.json?v=1';

function preloadHmCrossButton(scene) {
    if (!scene || !scene.load || scene.cache.json.exists(HM_CROSS_BUTTON_JSON_KEY)) {
        return;
    }
    scene.load.json(HM_CROSS_BUTTON_JSON_KEY, HM_CROSS_BUTTON_JSON_PATH);
}

function hmCrossButtonPreset(scene) {
    if (!scene || !scene.cache || !scene.cache.json.exists(HM_CROSS_BUTTON_JSON_KEY)) {
        return null;
    }
    const raw = scene.cache.json.get(HM_CROSS_BUTTON_JSON_KEY);
    return raw && raw.cross ? raw.cross : null;
}

function preloadHmPlusComposite(scene) {
    if (!scene || !scene.load || scene.cache.json.exists(HM_PLUS_COMPOSITE_JSON_KEY)) {
        return;
    }
    scene.load.json(HM_PLUS_COMPOSITE_JSON_KEY, HM_PLUS_COMPOSITE_JSON_PATH);
}

function hmPlusCompositeFile(scene) {
    if (!scene || !scene.cache || !scene.cache.json.exists(HM_PLUS_COMPOSITE_JSON_KEY)) {
        return null;
    }
    return scene.cache.json.get(HM_PLUS_COMPOSITE_JSON_KEY);
}

function hmPlusCrossPreset(scene) {
    const file = hmPlusCompositeFile(scene);
    return file && file.cross ? file.cross : null;
}

function hmPlusCrossFitScale(preset) {
    let max = 0;
    const poses = [];
    (preset && preset.parts || []).forEach((part) => {
        if (!part || !part.object) {
            return;
        }
        poses.push(part.object.from, part.object.to);
    });
    [preset && preset.highlightInit, preset && preset.shardInit].forEach((init) => {
        if (!init) {
            return;
        }
        poses.push(init.from, init.to);
    });
    poses.forEach((pose) => {
        if (pose && typeof pose.width === 'number') {
            max = Math.max(max, pose.width);
        }
    });
    const room = (typeof HM_SKINNED_HEAT_SIZE === 'number' ? HM_SKINNED_HEAT_SIZE : 60) - 4;
    if (!(max > 0) || !(room > 0)) {
        return HM_SKINNED_LENGTH_SCALE;
    }
    return room / max;
}

function hmScaleCrossPose(pose, scale) {
    if (!pose) {
        return;
    }
    if (typeof pose.width === 'number') {
        pose.width *= scale;
    }
    if (typeof pose.height === 'number') {
        pose.height *= scale;
    }
}

function hmScaledCrossPreset(preset, scale) {
    const copy = JSON.parse(JSON.stringify(preset));
    if (typeof scale !== 'number') {
        scale = HM_SKINNED_LENGTH_SCALE;
    }
    (copy.parts || []).forEach((part) => {
        if (!part || !part.object) {
            return;
        }
        hmScaleCrossPose(part.object.from, scale);
        hmScaleCrossPose(part.object.to, scale);
    });
    [copy.highlightInit, copy.shardInit].forEach((init) => {
        if (!init) {
            return;
        }
        hmScaleCrossPose(init.from, scale);
        hmScaleCrossPose(init.to, scale);
    });
    return copy;
}

class HmSkinnedCrossButton extends HmSkinnedButton {
    installComposite() {
        const field = this.heatMap.field;
        const center = {
            col: (field.cols - 1) / 2,
            row: (field.rows - 1) / 2
        };
        this.cross = createComposite('cross', this.heatMap, {
            name: 'Cross',
            center: center
        });
        const preset = hmCrossButtonPreset(this.scene);
        if (!preset) {
            console.warn('[HmSkinnedCrossButton] cross.json is not loaded');
            return;
        }
        this.cross.applySerialized(Object.assign({}, hmScaledCrossPreset(preset), { center: center }));
        this.cross.layoutItems();
    }
}
