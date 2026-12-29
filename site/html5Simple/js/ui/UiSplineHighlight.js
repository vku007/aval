/**
 * UiSplineHighlight
 * Filled hot surface bounded by a closed cubic B-spline.
 * WIDTH, HEIGHT, ANGLE, and HEAT ease FROM → TO the same way a
 * rectangle highlight does. GL ANGLE is degrees: 0 sweeps the glisten
 * left to right, and larger values turn that heading clockwise.
 * The pawn preset is the Staunton silhouette.
 */
let UI_SPLINE_HIGHLIGHT_SEQ = 0;
const UI_EDITOR_SPLINE_PARAM_KEYS = [
    'speed', 'delay', 'gap',
    'glistenSpeed', 'glistenDelay', 'glistenPower'
];
const UI_EDITOR_SPLINE_POSE_KEYS = ['width', 'height', 'angle', 'heat'];

class UiSplineHighlight extends HeatItem {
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
                { key: 'direction', label: 'GL ANGLE', decimals: 0 },
                { key: 'centerX', label: 'CENTER X%', decimals: 0 },
                { key: 'centerY', label: 'CENTER Y%', decimals: 0 }
            ]
        },
        {
            id: 'from',
            label: 'FROM',
            rows: [
                { key: 'fromWidth', label: 'WIDTH', decimals: 0 },
                { key: 'fromHeight', label: 'HEIGHT', decimals: 0 },
                { key: 'fromAngle', label: 'ANGLE', decimals: 0 },
                { key: 'fromHeat', label: 'HEAT', decimals: 2 }
            ]
        },
        {
            id: 'to',
            label: 'TO',
            rows: [
                { key: 'toWidth', label: 'WIDTH', decimals: 0 },
                { key: 'toHeight', label: 'HEIGHT', decimals: 0 },
                { key: 'toAngle', label: 'ANGLE', decimals: 0 },
                { key: 'toHeat', label: 'HEAT', decimals: 2 }
            ]
        }
    ];

    constructor(heatMap, options) {
        const opts = options || {};
        UI_SPLINE_HIGHLIGHT_SEQ += 1;
        const shape = opts.shape && CHESS_SPLINE_NAMES[opts.shape]
            ? opts.shape
            : (!opts.points ? 'pawn' : '');
        const label = CHESS_SPLINE_NAMES[shape] || 'Spline Highlight';
        super({
            kind: 'spline-highlight',
            name: opts.name || `${label} ${UI_SPLINE_HIGHLIGHT_SEQ}`,
            field: heatMap.field
        });
        this.shape = shape;
        this.heatMap = heatMap;
        this.scene = heatMap.scene;
        this.emitter = createSplineHighlightEmitterState(heatMap.field, opts);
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
            fromWidth: emitter.from.width,
            fromHeight: emitter.from.height,
            fromAngle: emitter.from.angle,
            fromHeat: emitter.from.heat,
            toWidth: emitter.to.width,
            toHeight: emitter.to.height,
            toAngle: emitter.to.angle,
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
            glisten: emitter.glisten,
            glistenPhase: emitter.glistenPhase,
            glistenWait: emitter.glistenWait,
            params: {
                speed: emitter.params.speed,
                delay: emitter.params.delay,
                gap: emitter.params.gap,
                glistenSpeed: emitter.params.glistenSpeed,
                glistenDelay: emitter.params.glistenDelay,
                glistenPower: emitter.params.glistenPower
            },
            from: copyBackHighlightPose(emitter.from),
            to: copyBackHighlightPose(emitter.to),
            center: copyOrbitPoint(emitter.center),
            target: copyOrbitPoint(emitter.target),
            points: emitter.points.map((point) => [point.x, point.y])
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
        if (typeof data.glisten === 'number') {
            emitter.glisten = data.glisten;
        }
        if (data.glistenPhase === 'gap' || data.glistenPhase === 'run') {
            emitter.glistenPhase = data.glistenPhase;
        }
        if (typeof data.glistenWait === 'number') {
            emitter.glistenWait = data.glistenWait;
        }
        const params = data.params || {};
        UI_EDITOR_SPLINE_PARAM_KEYS.forEach((key) => {
            if (params[key] != null) {
                emitter.setParam(key, params[key]);
            }
        });
        UI_EDITOR_SPLINE_POSE_KEYS.forEach((key) => {
            if (data.from && data.from[key] != null) {
                emitter.setParam('from' + key.charAt(0).toUpperCase() + key.slice(1), data.from[key]);
            }
            if (data.to && data.to[key] != null) {
                emitter.setParam('to' + key.charAt(0).toUpperCase() + key.slice(1), data.to[key]);
            }
        });
        if (Array.isArray(data.points)) {
            emitter.setPoints(data.points);
        }
        const target = copyOrbitPoint(data.target) || copyOrbitPoint(data.center);
        if (target) {
            emitter.setCenter(target);
            emitter.center.col = target.col;
            emitter.center.row = target.row;
        }
        emitter.current = copyBackHighlightPose(emitter.from);
        emitter.phase = 'toEnd';
        emitter.waitLeft = 0;
    }

    retarget(cell) {
        this.emitter.retarget(cell);
    }

    armHover() {
        armBackHighlightHover(this.emitter);
    }

    setHovered(on) {
        setBackHighlightHovered(this.emitter, !!on);
    }
}
