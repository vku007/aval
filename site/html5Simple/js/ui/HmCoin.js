/**
 * HmCoin
 * A circle and one GlistenRound on the same center.
 * The circle and the round take their defaults from the first coin in
 * resources/coin2.json. The circle stays. A second round is refused.
 * Removing the round leaves the circle.
 */
let HM_COIN_SEQ = 0;
const HM_COIN_ITEM_FADE = 0.6;
const HM_COIN_ITEM_PRESET = {
    isVisible: true,
    cycling: true,
    glistenOn: true,
    direction: 0,
    params: {
        speed: 1.2,
        delay: 0.5,
        gap: 0.4,
        glistenSpeed: 0.8,
        glistenDelay: 0.4,
        glistenPower: 1
    },
    from: { radius: 4, heat: 0.8 },
    to: { radius: 20, heat: 0.8 }
};

class HmCoin extends HotMapUiComposite {
    static PROP_TABS = [
        coreItemTab('circle_', 'CIRCLE', UiCircle.PROP_TABS, ['centerX', 'centerY']),
        coreItemTab('item_', 'ITEM', GlistenRound.PROP_TABS, ['centerX', 'centerY']),
        {
            id: 'place',
            label: 'PLACE',
            rows: [
                { key: 'centerX', label: 'CENTER X%', decimals: 0 },
                { key: 'centerY', label: 'CENTER Y%', decimals: 0 }
            ]
        }
    ];

    constructor(heatMap, options) {
        const opts = options || {};
        HM_COIN_SEQ += 1;
        const name = opts.name || `Coin ${HM_COIN_SEQ}`;
        const cell = coreCell(heatMap.field, opts);
        super(heatMap, {
            kind: opts.kind || 'hm-coin',
            name: name,
            center: { col: cell.col, row: cell.row }
        });
        this.scene = heatMap.scene;
        this._visible = opts.isVisible !== false;
        this.circle = null;
        this.item = null;
        this.itemSpec = null;
        this.specCount = 1;
        this.ensureShell();
        this.addItem({ animate: opts.animate !== false });
    }

    get isVisible() {
        return this._visible !== false;
    }

    set isVisible(value) {
        this._visible = !!value;
        if (this.circle) {
            this.circle.isVisible = this._visible;
        }
        if (this.item) {
            this.item.isVisible = this._visible;
        }
    }

    afterRemove(object) {
        if (this.circle === object) {
            this.circle = null;
        }
        if (this.item === object) {
            this.item = null;
        }
    }

    get params() {
        const stub = coreFieldStub(this.heatMap.field);
        const values = {
            centerX: hotRodCoordToPct(stub, 'col', this.center.col),
            centerY: hotRodCoordToPct(stub, 'row', this.center.row)
        };
        copyPrefixedParams(values, 'circle_', this.circle);
        if (this.item) {
            copyPrefixedParams(values, 'item_', this.item);
        } else {
            glistenRoundFillParams(values, this.itemSpec, values.centerX, values.centerY);
        }
        return values;
    }

    nudgeParam(key, dir) {
        if (key === 'centerX' || key === 'centerY') {
            return this.nudgeCenter(key === 'centerX' ? 'col' : 'row', dir);
        }
        const routed = hmCoinRoute(key);
        if (!routed) {
            return this.params[key];
        }
        const item = this.routedItem(routed.prefix);
        if (!item) {
            if (routed.prefix === 'item_' && this.itemSpec) {
                return glistenRoundNudgeSpec(this.itemSpec, routed.key, dir);
            }
            return 0;
        }
        const value = item.nudgeParam(routed.key, dir);
        if (routed.prefix === 'item_') {
            this.rememberItem();
        }
        return value;
    }

    setParam(key, value) {
        if (key === 'centerX' || key === 'centerY') {
            const axis = key === 'centerX' ? 'col' : 'row';
            const stub = coreFieldStub(this.heatMap.field);
            const next = { col: this.center.col, row: this.center.row };
            next[axis] = hotRodPctToCoord(stub, axis, value);
            this.setCenter(next);
            return this.params[key];
        }
        const routed = hmCoinRoute(key);
        if (!routed) {
            return this.params[key];
        }
        const item = this.routedItem(routed.prefix);
        if (!item && routed.prefix === 'item_' && this.itemSpec) {
            glistenRoundWriteSpec(this.itemSpec, routed.key, value);
            return this.params[key];
        }
        coreWriteItem(item, routed.key, value);
        if (routed.prefix === 'item_') {
            this.rememberItem();
        }
        return this.params[key];
    }

    nudgeCenter(axis, dir) {
        const stub = coreFieldStub(this.heatMap.field);
        const pct = hotRodCoordToPct(stub, axis, this.center[axis]);
        const nextPct = Math.max(
            HOT_ROD_PATH_PCT_MIN,
            Math.min(HOT_ROD_PATH_PCT_MAX, pct + dir * HOT_ROD_PATH_PCT_STEP)
        );
        const next = { col: this.center.col, row: this.center.row };
        next[axis] = hotRodPctToCoord(stub, axis, nextPct);
        this.setCenter(next);
        return nextPct;
    }

    setCenter(cell) {
        const center = HotMapUiComposite.prototype.setCenter.call(this, cell);
        this.placeContents();
        return center;
    }

    layoutItems() {
        this.placeContents();
    }

    captureLocal(object) {
        if (object && (object.kind === 'circle' || object.kind === 'glisten-round')) {
            return {
                center: { col: 0, row: 0 },
                target: { col: 0, row: 0 }
            };
        }
        return HotMapUiComposite.prototype.captureLocal.call(this, object);
    }

    applyLocal(part) {
        const object = part && part.object;
        if (object && (object.kind === 'circle' || object.kind === 'glisten-round')) {
            corePlaceEmitter(object.emitter, this.center);
            return;
        }
        HotMapUiComposite.prototype.applyLocal.call(this, part);
    }

    ensureShell() {
        if (this.circle) {
            this.placeContents();
            return;
        }
        this.circle = new UiCircle(this.heatMap, {
            name: `${this.name} Circle`,
            isVisible: this._visible
        });
        this.add(this.circle);
        this.paintCircle();
        this.placeContents();
    }

    paintCircle() {
        if (!this.circle) {
            return;
        }
        const defaults = this.coinPreset();
        const circle = coreCopyPreset((defaults && defaults.circle) || CORE_PRESET.circle);
        circle.name = this.circle.name;
        this.circle.applySerialized(circle);
        this.circle.isVisible = this._visible && circle.isVisible !== false;
    }

    addItem(opts) {
        const animate = !opts || opts.animate !== false;
        this.ensureShell();
        if (this.item) {
            return null;
        }
        const item = new GlistenRound(this.heatMap, {
            name: `${this.name} Round`,
            isVisible: this._visible
        });
        this.paintItem(item);
        this.add(item);
        this.item = item;
        item.define('exit', hmCoinItemExit());
        if (animate) {
            item.define('enter', fade({
                from: 0,
                to: 1,
                duration: HM_COIN_ITEM_FADE,
                ease: 'sine',
                slot: 'life',
                fill: 'none'
            }));
            item.play('enter');
        }
        this.placeContents();
        return item;
    }

    paintItem(item) {
        const defaults = this.coinPreset();
        const preset = glistenRoundSpecCopy(
            this.itemSpec || (defaults && defaults.item) || HM_COIN_ITEM_PRESET
        );
        preset.name = item.name;
        item.applySerialized(preset);
        item.isVisible = this._visible && preset.isVisible !== false;
        corePlaceEmitter(item.emitter, this.center);
    }

    rememberItem() {
        if (!this.item) {
            return;
        }
        this.itemSpec = glistenRoundSpecCopy(this.item.serialize());
    }

    removeItem() {
        const item = this.item;
        if (!item || item._coinLeaving) {
            return null;
        }
        this.rememberItem();
        item._coinLeaving = true;
        if (!item.definitions || !item.definitions.exit) {
            item.define('exit', hmCoinItemExit());
        }
        this.remove(item);
        return item;
    }

    placeContents() {
        [this.circle, this.item].forEach((item) => {
            if (!item) {
                return;
            }
            corePlaceEmitter(item.emitter, this.center);
            const part = this.parts.find((entry) => entry.object === item);
            if (part) {
                part.local = this.captureLocal(item);
            }
        });
    }

    coinPreset() {
        return coinDefaults(this.scene);
    }

    routedItem(prefix) {
        if (prefix === 'circle_') {
            return this.circle;
        }
        if (prefix === 'item_') {
            return this.item;
        }
        return null;
    }

    releaseContents() {
        const parts = this.parts.map((part) => part.object);
        parts.forEach((object) => this.dropItem(object));
    }

    reset(opts) {
        if (opts && opts.items === 'spec') {
            heatCancelAll(this);
            if (this.item) {
                this.dropItem(this.item);
            }
            this.ensureShell();
            this.addItem({ animate: false });
            return this;
        }
        HotMapUiComposite.prototype.reset.call(this, opts);
        this.ensureShell();
        this.placeContents();
        return this;
    }

    serialize() {
        return {
            name: this.name,
            isVisible: this.isVisible,
            center: copyOrbitPoint(this.center),
            target: copyOrbitPoint(this.center),
            circle: this.circle ? this.circle.serialize() : null,
            item: this.item ? this.item.serialize() : null,
            itemSpec: this.itemSpec ? glistenRoundSpecCopy(this.itemSpec) : null
        };
    }

    applySerialized(data) {
        if (!data) {
            return;
        }
        if (data.name) {
            this.name = data.name;
        }
        if (data.isVisible != null) {
            this._visible = data.isVisible !== false;
        }
        if (this.item && typeof this.item.cancelAll === 'function') {
            this.item.cancelAll();
        }
        this.ensureShell();
        this.isVisible = this._visible;
        if (this.circle && data.circle) {
            this.circle.applySerialized(data.circle);
        }
        if (data.item) {
            if (!this.item) {
                this.addItem({ animate: false });
            }
            if (this.item) {
                this.item.applySerialized(data.item);
                this.rememberItem();
            }
        } else if (data.item === null && this.item) {
            this.dropItem(this.item);
        }
        if (data.itemSpec) {
            this.itemSpec = glistenRoundSpecCopy(data.itemSpec);
        }
        const center = copyOrbitPoint(data.target) || copyOrbitPoint(data.center);
        if (center) {
            this.setCenter(center);
        } else {
            this.placeContents();
        }
    }
}

HmCoin.ADD_TABS = [
    {
        id: 'add',
        rows: [
            { key: 'addItem', label: 'ROUND', button: 'ADD', type: 'action' }
        ]
    }
];

HmCoin.REMOVE_TABS = [
    {
        id: 'remove',
        rows: [
            { key: 'removeItem', label: 'ROUND', button: 'RMV', type: 'action' }
        ]
    }
];

function hmCoinRoute(key) {
    if (key.indexOf('item_') === 0) {
        return { prefix: 'item_', key: key.slice('item_'.length) };
    }
    return coreRoute(key);
}

function hmCoinItemExit() {
    return sequence([
        fade({
            from: 'current',
            to: 0,
            duration: HM_COIN_ITEM_FADE,
            ease: 'sine'
        }),
        call('detach')
    ], { slot: 'life', policy: 'replace', fill: 'hold' });
}

const HM_COIN_PRESET_JSON_KEY = 'coinPreset';
const HM_COIN_PRESET_JSON_PATH = 'resources/coin2.json?v=1';

function preloadCoinPreset(scene) {
    if (!scene || !scene.load || !scene.cache || !scene.cache.json) {
        return;
    }
    if (scene.cache.json.exists(HM_COIN_PRESET_JSON_KEY)) {
        return;
    }
    scene.load.json(HM_COIN_PRESET_JSON_KEY, HM_COIN_PRESET_JSON_PATH);
}

function coinPresetFile(scene) {
    if (!scene || !scene.cache || !scene.cache.json || !scene.cache.json.exists(HM_COIN_PRESET_JSON_KEY)) {
        return null;
    }
    return scene.cache.json.get(HM_COIN_PRESET_JSON_KEY);
}

let coinPresetWarned = false;

function coinDefaults(scene) {
    const file = coinPresetFile(scene);
    const entry = file && Array.isArray(file.coins) ? file.coins[0] : null;
    if (!entry) {
        if (!coinPresetWarned) {
            coinPresetWarned = true;
            console.warn('[HmCoin] coin2.json is not loaded');
        }
        return null;
    }
    return {
        circle: primePartPreset(entry.circle),
        item: primePartPreset(entry.item || entry.itemSpec)
    };
}

heatRegisterComposite('coin', {
    label: 'Coin',
    tabs: () => HmCoin.PROP_TABS,
    create(heatMap, overrides) {
        return new HmCoin(heatMap, overrides);
    }
});
