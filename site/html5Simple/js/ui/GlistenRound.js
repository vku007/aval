/**
 * GlistenRound
 * A filled round with a glisten band. DIRECTION is degrees: 0 sweeps the
 * band left to right, and larger values turn that heading clockwise.
 */
let GLISTEN_ROUND_SEQ = 0;
const GLISTEN_ROUND_PARAM_KEYS = [
    'speed', 'delay', 'gap',
    'glistenSpeed', 'glistenDelay', 'glistenPower',
    'direction'
];
const GLISTEN_ROUND_POSE_KEYS = ['radius', 'heat'];

class GlistenRound extends HeatItem {
    static PROP_TABS = [
        {
            id: 'field',
            label: 'FIELD',
            rows: [
                { key: 'isVisible', label: 'VISIBLE', type: 'bool' },
                { key: 'cycling', label: 'CYCLING', type: 'bool' },
                { key: 'speed', label: 'SPEED', decimals: 1 },
                { key: 'delay', label: 'DELAY', decimals: 1 },
                { key: 'gap', label: 'GAP', decimals: 1 },
                { key: 'glistenOn', label: 'GLISTEN', type: 'bool' },
                { key: 'glistenSpeed', label: 'GL SPEED', decimals: 1 },
                { key: 'glistenDelay', label: 'GL DELAY', decimals: 1 },
                { key: 'glistenPower', label: 'GL POWER', decimals: 1 },
                { key: 'direction', label: 'DIRECTION', decimals: 0 },
                { key: 'centerX', label: 'CENTER X%', decimals: 0 },
                { key: 'centerY', label: 'CENTER Y%', decimals: 0 }
            ]
        },
        {
            id: 'from',
            label: 'FROM',
            rows: [
                { key: 'fromRadius', label: 'RADIUS', decimals: 0 },
                { key: 'fromHeat', label: 'HEAT', decimals: 2 }
            ]
        },
        {
            id: 'to',
            label: 'TO',
            rows: [
                { key: 'toRadius', label: 'RADIUS', decimals: 0 },
                { key: 'toHeat', label: 'HEAT', decimals: 2 }
            ]
        }
    ];

    constructor(heatMap, options) {
        const opts = options || {};
        GLISTEN_ROUND_SEQ += 1;
        super({
            kind: 'glisten-round',
            name: opts.name || `Glisten Round ${GLISTEN_ROUND_SEQ}`,
            field: heatMap.field
        });
        this.heatMap = heatMap;
        this.scene = heatMap.scene;
        this.emitter = createGlistenRoundEmitterState(heatMap.field, opts);
        this.bindBehaviour('highlighters', this.emitter);
        this.loops = this.emitter.loops;
        heatMap.addHighlighter(this.emitter);
    }

    get isVisible() {
        return this.emitter.isVisible !== false;
    }

    set isVisible(value) {
        this.emitter.isVisible = !!value;
    }

    get params() {
        const emitter = this.emitter;
        const target = emitter.target;
        return Object.assign({}, emitter.params, {
            isVisible: this.isVisible,
            cycling: emitter.cycling !== false,
            glistenOn: emitter.glistenOn !== false,
            direction: emitter.direction || 0,
            centerX: hotRodCoordToPct(emitter, 'col', target.col),
            centerY: hotRodCoordToPct(emitter, 'row', target.row),
            fromRadius: emitter.from.radius,
            fromHeat: emitter.from.heat,
            toRadius: emitter.to.radius,
            toHeat: emitter.to.heat
        });
    }

    nudgeParam(key, dir) {
        if (key === 'isVisible') {
            this.isVisible = !this.isVisible;
            return this.isVisible;
        }
        if (key === 'centerX' || key === 'centerY') {
            return this.nudgeCenter(key === 'centerX' ? 'col' : 'row', dir);
        }
        return this.emitter.nudgeParam(key, dir);
    }

    setParam(key, value) {
        if (key === 'isVisible') {
            this.isVisible = !!value;
            return this.isVisible;
        }
        return this.emitter.setParam(key, value);
    }

    nudgeCenter(axis, dir) {
        const point = this.emitter.target;
        const pct = hotRodCoordToPct(this.emitter, axis, point[axis]);
        const nextPct = Math.max(
            HOT_ROD_PATH_PCT_MIN,
            Math.min(HOT_ROD_PATH_PCT_MAX, pct + dir * HOT_ROD_PATH_PCT_STEP)
        );
        const next = { col: point.col, row: point.row };
        next[axis] = hotRodPctToCoord(this.emitter, axis, nextPct);
        this.emitter.setCenter(next);
        return nextPct;
    }

    serialize() {
        const emitter = this.emitter;
        return {
            name: this.name,
            isVisible: this.isVisible,
            cycling: emitter.cycling !== false,
            glistenOn: emitter.glistenOn !== false,
            direction: emitter.direction || 0,
            params: {
                speed: emitter.params.speed,
                delay: emitter.params.delay,
                gap: emitter.params.gap,
                glistenSpeed: emitter.params.glistenSpeed,
                glistenDelay: emitter.params.glistenDelay,
                glistenPower: emitter.params.glistenPower
            },
            from: {
                radius: emitter.from.radius,
                heat: emitter.from.heat
            },
            to: {
                radius: emitter.to.radius,
                heat: emitter.to.heat
            },
            center: copyOrbitPoint(emitter.center),
            target: copyOrbitPoint(emitter.target),
            glisten: emitter.glisten,
            glistenPhase: emitter.glistenPhase,
            glistenWait: emitter.glistenWait
        };
    }

    applySerialized(data) {
        if (!data) {
            return;
        }
        if (data.name) {
            this.name = data.name;
        }
        this.isVisible = data.isVisible !== false;
        const emitter = this.emitter;
        emitter.cycling = data.cycling !== false;
        emitter.glistenOn = data.glistenOn !== false;
        if (data.direction != null) {
            emitter.setParam('direction', data.direction);
        }
        const params = data.params || {};
        GLISTEN_ROUND_PARAM_KEYS.forEach((key) => {
            if (key === 'direction') {
                return;
            }
            if (params[key] != null) {
                emitter.setParam(key, params[key]);
            }
        });
        GLISTEN_ROUND_POSE_KEYS.forEach((key) => {
            const label = key.charAt(0).toUpperCase() + key.slice(1);
            if (data.from && data.from[key] != null) {
                emitter.setParam('from' + label, data.from[key]);
            }
            if (data.to && data.to[key] != null) {
                emitter.setParam('to' + label, data.to[key]);
            }
        });
        const target = copyOrbitPoint(data.target) || copyOrbitPoint(data.center);
        if (target) {
            emitter.setCenter(target);
            emitter.center.col = target.col;
            emitter.center.row = target.row;
        }
        emitter.current = copyBackHighlightPose(emitter.from);
        emitter.phase = 'toEnd';
        emitter.waitLeft = 0;
        emitter.glisten = typeof data.glisten === 'number' ? data.glisten : 0;
        emitter.glistenPhase = data.glistenPhase === 'gap' ? 'gap' : 'run';
        emitter.glistenWait = typeof data.glistenWait === 'number' ? data.glistenWait : 0;
    }

    retarget(cell) {
        this.emitter.retarget(cell);
    }
}

function glistenRoundSpecCopy(spec) {
    if (!spec) {
        return null;
    }
    const copy = coreCopyPreset(spec);
    delete copy.name;
    delete copy.center;
    delete copy.target;
    return copy;
}

function glistenRoundFillParams(values, spec, centerX, centerY) {
    if (!spec) {
        return;
    }
    const params = spec.params || {};
    const from = spec.from || {};
    const to = spec.to || {};
    values.item_isVisible = spec.isVisible !== false;
    values.item_cycling = spec.cycling !== false;
    values.item_glistenOn = spec.glistenOn !== false;
    values.item_direction = spec.direction || 0;
    values.item_speed = params.speed;
    values.item_delay = params.delay;
    values.item_gap = params.gap;
    values.item_glistenSpeed = params.glistenSpeed;
    values.item_glistenDelay = params.glistenDelay;
    values.item_glistenPower = params.glistenPower;
    values.item_centerX = centerX;
    values.item_centerY = centerY;
    values.item_fromRadius = from.radius;
    values.item_fromHeat = from.heat;
    values.item_toRadius = to.radius;
    values.item_toHeat = to.heat;
}

function glistenRoundWriteSpec(spec, key, value) {
    if (!spec) {
        return;
    }
    if (key === 'isVisible' || key === 'cycling' || key === 'glistenOn') {
        spec[key] = !!value;
        return;
    }
    if (key === 'direction') {
        spec.direction = wrapGlistenDirection(value);
        return;
    }
    const poseKey = ROUND_POSE_KEYS[key];
    if (poseKey) {
        if (!spec[poseKey.group]) {
            spec[poseKey.group] = {};
        }
        spec[poseKey.group][poseKey.prop] = clampBackHighlightSpec(
            ROUND_POSE_SPECS,
            poseKey.prop,
            value
        );
        return;
    }
    const table = ROUND_FIELD_SPECS[key] ? ROUND_FIELD_SPECS : GLISTEN_ROUND_FIELD_SPECS;
    if (!table[key]) {
        return;
    }
    if (!spec.params) {
        spec.params = {};
    }
    spec.params[key] = clampBackHighlightSpec(table, key, value);
}

function glistenRoundNudgeSpec(spec, key, dir) {
    if (!spec) {
        return 0;
    }
    if (key === 'isVisible' || key === 'cycling' || key === 'glistenOn') {
        spec[key] = spec[key] === false;
        return spec[key] !== false;
    }
    if (key === 'direction') {
        glistenRoundWriteSpec(spec, key, (spec.direction || 0) + dir * GLISTEN_ROUND_FIELD_SPECS.direction.step);
        return spec.direction;
    }
    const poseKey = ROUND_POSE_KEYS[key];
    if (poseKey) {
        const group = spec[poseKey.group] || {};
        const poseSpec = ROUND_POSE_SPECS[poseKey.prop];
        glistenRoundWriteSpec(spec, key, stepEditorValue(poseKey.prop, poseSpec, group[poseKey.prop] || 0, dir));
        return spec[poseKey.group][poseKey.prop];
    }
    const field = ROUND_FIELD_SPECS[key] || GLISTEN_ROUND_FIELD_SPECS[key];
    if (!field) {
        return 0;
    }
    const params = spec.params || {};
    glistenRoundWriteSpec(spec, key, (params[key] || 0) + dir * field.step);
    return spec.params[key];
}
