/**
 * HmCoin1
 * The same circle and one GlistenRound as HmCoin.
 * Defaults come from the first coin in resources/coin1.json.
 */
let HM_COIN1_SEQ = 0;

class HmCoin1 extends HmCoin {
    constructor(heatMap, options) {
        const opts = Object.assign({}, options, { kind: 'hm-coin1' });
        HM_COIN1_SEQ += 1;
        if (!opts.name) {
            opts.name = `Coin 1 ${HM_COIN1_SEQ}`;
        }
        super(heatMap, opts);
    }

    coinPreset() {
        return coin1Defaults(this.scene);
    }
}

const HM_COIN1_PRESET_JSON_KEY = 'coin1Preset';
const HM_COIN1_PRESET_JSON_PATH = 'resources/coin1.json?v=1';

function preloadCoin1Preset(scene) {
    if (!scene || !scene.load || !scene.cache || !scene.cache.json) {
        return;
    }
    if (scene.cache.json.exists(HM_COIN1_PRESET_JSON_KEY)) {
        return;
    }
    scene.load.json(HM_COIN1_PRESET_JSON_KEY, HM_COIN1_PRESET_JSON_PATH);
}

function coin1PresetFile(scene) {
    if (!scene || !scene.cache || !scene.cache.json || !scene.cache.json.exists(HM_COIN1_PRESET_JSON_KEY)) {
        return null;
    }
    return scene.cache.json.get(HM_COIN1_PRESET_JSON_KEY);
}

let coin1PresetWarned = false;

function coin1Defaults(scene) {
    const file = coin1PresetFile(scene);
    const entry = file && Array.isArray(file.coins) ? file.coins[0] : null;
    if (!entry) {
        if (!coin1PresetWarned) {
            coin1PresetWarned = true;
            console.warn('[HmCoin1] coin1.json is not loaded');
        }
        return null;
    }
    return {
        circle: primePartPreset(entry.circle),
        item: primePartPreset(entry.item || entry.itemSpec)
    };
}

heatRegisterComposite('coin1', {
    label: 'Coin 1',
    tabs: () => HmCoin1.PROP_TABS,
    create(heatMap, overrides) {
        return new HmCoin1(heatMap, overrides);
    }
});
