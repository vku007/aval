/**
 * HmCoin3
 * The same circle and one GlistenRound as HmCoin.
 * Defaults come from the first coin in resources/coin3.json.
 */
let HM_COIN3_SEQ = 0;

class HmCoin3 extends HmCoin {
    constructor(heatMap, options) {
        const opts = Object.assign({}, options, { kind: 'hm-coin3' });
        HM_COIN3_SEQ += 1;
        if (!opts.name) {
            opts.name = `Coin 3 ${HM_COIN3_SEQ}`;
        }
        super(heatMap, opts);
    }

    coinPreset() {
        return coin3Defaults(this.scene);
    }
}

const HM_COIN3_PRESET_JSON_KEY = 'coin3Preset';
const HM_COIN3_PRESET_JSON_PATH = 'resources/coin3.json?v=1';

function preloadCoin3Preset(scene) {
    if (!scene || !scene.load || !scene.cache || !scene.cache.json) {
        return;
    }
    if (scene.cache.json.exists(HM_COIN3_PRESET_JSON_KEY)) {
        return;
    }
    scene.load.json(HM_COIN3_PRESET_JSON_KEY, HM_COIN3_PRESET_JSON_PATH);
}

function coin3PresetFile(scene) {
    if (!scene || !scene.cache || !scene.cache.json || !scene.cache.json.exists(HM_COIN3_PRESET_JSON_KEY)) {
        return null;
    }
    return scene.cache.json.get(HM_COIN3_PRESET_JSON_KEY);
}

let coin3PresetWarned = false;

function coin3Defaults(scene) {
    const file = coin3PresetFile(scene);
    const entry = file && Array.isArray(file.coins) ? file.coins[0] : null;
    if (!entry) {
        if (!coin3PresetWarned) {
            coin3PresetWarned = true;
            console.warn('[HmCoin3] coin3.json is not loaded');
        }
        return null;
    }
    return {
        circle: primePartPreset(entry.circle),
        item: primePartPreset(entry.item || entry.itemSpec)
    };
}

heatRegisterComposite('coin3', {
    label: 'Coin 3',
    tabs: () => HmCoin3.PROP_TABS,
    create(heatMap, overrides) {
        return new HmCoin3(heatMap, overrides);
    }
});
