/**
 * Filled hot disk for UiRound.
 * RADIUS and HEAT ease FROM → TO the same way a back highlight eases
 * its rectangle. The disk is round: radius is the only size.
 */
const ROUND_FIELD_SPECS = {
    speed: { min: 0.1, max: 16, step: 0.2 },
    delay: { min: 0, max: 20, step: 0.1 },
    gap: { min: 0, max: 20, step: 0.1 }
};

const ROUND_POSE_SPECS = {
    radius: { min: 4, max: 320, step: 2 },
    heat: { min: 0.02, max: 6, step: 0.02 }
};

const ROUND_POSE_KEYS = {
    fromRadius: { group: 'from', prop: 'radius' },
    fromHeat: { group: 'from', prop: 'heat' },
    toRadius: { group: 'to', prop: 'radius' },
    toHeat: { group: 'to', prop: 'heat' }
};

function defaultRoundPose(which) {
    if (which === 'to') {
        return { width: 0, height: 0, angle: 0, skew: 0, radius: 56, heat: 1.8 };
    }
    return { width: 0, height: 0, angle: 0, skew: 0, radius: 18, heat: 0.45 };
}

function mergeRoundPose(base, extra) {
    const pose = copyBackHighlightPose(base);
    const raw = extra || {};
    Object.keys(ROUND_POSE_SPECS).forEach((key) => {
        if (raw[key] != null) {
            pose[key] = clampBackHighlightSpec(ROUND_POSE_SPECS, key, raw[key]);
        }
    });
    return pose;
}

function stampRoundDisk(grid, cols, rows, center, pose) {
    const energy = Math.max(0, pose.heat || 0);
    if (energy <= 0) {
        return;
    }
    const radius = Math.max(0.5, pose.radius || 0);
    const edge = BACK_HIGHLIGHT_EDGE;
    const reach = radius + edge + 1;
    const x0 = Math.max(0, Math.floor(center.col - reach));
    const x1 = Math.min(cols - 1, Math.ceil(center.col + reach));
    const y0 = Math.max(0, Math.floor(center.row - reach));
    const y1 = Math.min(rows - 1, Math.ceil(center.row + reach));
    for (let y = y0; y <= y1; y++) {
        const dy = y - center.row;
        const base = y * cols;
        for (let x = x0; x <= x1; x++) {
            const dx = x - center.col;
            const d2 = dx * dx + dy * dy;
            const reach = radius + edge + 1;
            if (d2 > reach * reach) {
                continue;
            }
            let w = 1;
            const inner = radius > 1 ? radius - 1 : 0;
            if (!(inner > 0) || d2 >= inner * inner) {
                const outside = Math.max(0, Math.hypot(dx, dy) - radius);
                if (outside > edge) {
                    continue;
                }
                if (outside > 0) {
                    const fall = outside / edge;
                    w = Math.exp(-fall * fall * 3);
                }
            }
            const heat = energy * w;
            if (heat <= 0) {
                continue;
            }
            const i = base + x;
            if (heat > grid[i]) {
                grid[i] = Math.min(1, heat);
            }
        }
    }
}

function createRoundEmitterState(field, options) {
    const opts = options || {};
    const raw = opts.params || {};
    const params = {
        speed: clampBackHighlightSpec(ROUND_FIELD_SPECS, 'speed', raw.speed != null ? raw.speed : 1.2),
        delay: clampBackHighlightSpec(ROUND_FIELD_SPECS, 'delay', raw.delay != null ? raw.delay : 0.5),
        gap: clampBackHighlightSpec(ROUND_FIELD_SPECS, 'gap', raw.gap != null ? raw.gap : 0.4)
    };
    const from = mergeRoundPose(defaultRoundPose('from'), opts.from);
    const to = mergeRoundPose(defaultRoundPose('to'), opts.to);
    const mid = {
        col: (field.cols - 1) * 0.5,
        row: (field.rows - 1) * 0.5
    };
    const stub = { cols: field.cols, rows: field.rows };
    if (opts.centerX != null) {
        mid.col = hotRodPctToCoord(stub, 'col', opts.centerX);
    }
    if (opts.centerY != null) {
        mid.row = hotRodPctToCoord(stub, 'row', opts.centerY);
    }
    const center = backHighlightPoint(field, opts.center, mid);
    const target = backHighlightPoint(field, opts.target, center);
    const emitter = {
        kind: 'round',
        field,
        cols: field.cols,
        rows: field.rows,
        isVisible: opts.isVisible !== false,
        cycling: opts.cycling !== false,
        from,
        to,
        current: copyBackHighlightPose(from),
        phase: 'toEnd',
        waitLeft: 0,
        center,
        target,
        params,
        setParam: (name, value) => {
            if (name === 'cycling') {
                return setBackHighlightCycling(emitter, value);
            }
            const poseKey = ROUND_POSE_KEYS[name];
            if (poseKey) {
                const next = clampBackHighlightSpec(ROUND_POSE_SPECS, poseKey.prop, value);
                emitter[poseKey.group][poseKey.prop] = next;
                return next;
            }
            if (!ROUND_FIELD_SPECS[name]) {
                return params[name];
            }
            params[name] = clampBackHighlightSpec(ROUND_FIELD_SPECS, name, value);
            return params[name];
        },
        nudgeParam: (name, dir) => {
            if (name === 'cycling') {
                return emitter.setParam(name, !emitter.cycling);
            }
            const poseKey = ROUND_POSE_KEYS[name];
            if (poseKey) {
                const spec = ROUND_POSE_SPECS[poseKey.prop];
                return emitter.setParam(name, stepEditorValue(poseKey.prop, spec, emitter[poseKey.group][poseKey.prop], dir));
            }
            const spec = ROUND_FIELD_SPECS[name];
            if (!spec) {
                return params[name];
            }
            return emitter.setParam(name, stepEditorValue(name, spec, params[name], dir));
        },
        setCenter: (point) => {
            const next = clampHotRodPoint(emitter, point);
            emitter.target.col = next.col;
            emitter.target.row = next.row;
            return next;
        },
        advance: (delta) => {
            const dt = Math.min(delta / 1000, 0.05);
            const k = 1 - Math.exp(-emitter.params.speed * dt);
            emitter.center.col += (emitter.target.col - emitter.center.col) * k;
            emitter.center.row += (emitter.target.row - emitter.center.row) * k;
            return stepBackHighlightPose(emitter, delta);
        },
        stamp: (grid) => {
            const frame = heatFrame(heatNodeOf(emitter));
            if (heatRest(frame)) {
                stampRoundDisk(grid, emitter.cols, emitter.rows, emitter.center, emitter.current);
                return;
            }
            stampRoundDisk(
                grid,
                emitter.cols,
                emitter.rows,
                heatPlace(frame, emitter.center.col, emitter.center.row),
                heatPresentPose(frame, emitter.current, emitter.from, emitter.to)
            );
        },
        retarget: (cell) => emitter.setCenter(cell)
    };
    emitter.pose = new PoseCycle(emitter);
    emitter.loops = [emitter.pose];
    return emitter;
}

const GLISTEN_ROUND_FIELD_SPECS = {
    glistenSpeed: { min: 0.1, max: 16, step: 0.2 },
    glistenDelay: { min: 0, max: 20, step: 0.1 },
    glistenPower: { min: 0, max: 6, step: 0.1 },
    direction: { min: 0, max: 690, step: 15 }
};

function wrapGlistenDirection(value) {
    const turns = Number(value);
    if (!Number.isFinite(turns)) {
        return 0;
    }
    const stepped = Math.round(turns / GLISTEN_ROUND_FIELD_SPECS.direction.step) * GLISTEN_ROUND_FIELD_SPECS.direction.step;
    return ((stepped % 360) + 360) % 360;
}

function glistenRoundWeight(dx, dy, radius) {
    const edge = BACK_HIGHLIGHT_EDGE;
    const d2 = dx * dx + dy * dy;
    const reach = radius + edge + 1;
    if (d2 > reach * reach) {
        return 0;
    }
    const inner = radius > 1 ? radius - 1 : 0;
    if (!(inner > 0) || d2 >= inner * inner) {
        const outside = Math.max(0, Math.hypot(dx, dy) - radius);
        if (outside > edge) {
            return 0;
        }
        if (outside > 0) {
            const fall = outside / edge;
            return Math.exp(-fall * fall * 3);
        }
    }
    return 1;
}

/**
 * Bright band across a filled round. direction is degrees: 0 sweeps left to
 * right, and larger values turn that heading clockwise on the screen.
 */
function stampGlistenRoundBand(grid, cols, rows, center, pose, shine) {
    const power = shine && shine.glisten != null ? Math.max(0, shine.power || 0) : 0;
    if (power <= 0) {
        return;
    }
    const radius = Math.max(0.5, pose.radius || 0);
    const edge = BACK_HIGHLIGHT_EDGE;
    const reach = radius + edge + 1;
    const x0 = Math.max(0, Math.floor(center.col - reach));
    const x1 = Math.min(cols - 1, Math.ceil(center.col + reach));
    const y0 = Math.max(0, Math.floor(center.row - reach));
    const y1 = Math.min(rows - 1, Math.ceil(center.row + reach));
    const phase = Math.max(0, Math.min(100, shine.glisten)) / 100;
    const rad = ((shine.direction || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    for (let y = y0; y <= y1; y++) {
        const dy = y - center.row;
        const base = y * cols;
        for (let x = x0; x <= x1; x++) {
            const dx = x - center.col;
            const w = glistenRoundWeight(dx, dy, radius);
            if (w <= 0) {
                continue;
            }
            const along = dx * cos + dy * sin;
            const amount = backHighlightGlistenBand(along, radius, phase) * w * power;
            if (amount <= 0) {
                continue;
            }
            const i = base + x;
            grid[i] = Math.min(1, grid[i] + amount * (1 - grid[i]));
        }
    }
}

function createGlistenRoundEmitterState(field, options) {
    const opts = options || {};
    const raw = opts.params || {};
    const emitter = createRoundEmitterState(field, opts);
    emitter.kind = 'glisten-round';
    emitter.glistenOn = opts.glistenOn !== false;
    emitter.glisten = typeof opts.glisten === 'number' ? opts.glisten : 0;
    emitter.glistenPhase = opts.glistenPhase === 'gap' ? 'gap' : 'run';
    emitter.glistenWait = typeof opts.glistenWait === 'number' ? opts.glistenWait : 0;
    emitter.direction = wrapGlistenDirection(opts.direction != null ? opts.direction : 0);
    emitter.params.glistenSpeed = clampBackHighlightSpec(
        GLISTEN_ROUND_FIELD_SPECS,
        'glistenSpeed',
        raw.glistenSpeed != null ? raw.glistenSpeed : 0.8
    );
    emitter.params.glistenDelay = clampBackHighlightSpec(
        GLISTEN_ROUND_FIELD_SPECS,
        'glistenDelay',
        raw.glistenDelay != null ? raw.glistenDelay : 0.4
    );
    emitter.params.glistenPower = clampBackHighlightSpec(
        GLISTEN_ROUND_FIELD_SPECS,
        'glistenPower',
        raw.glistenPower != null ? raw.glistenPower : 1
    );
    const setRoundParam = emitter.setParam;
    const nudgeRoundParam = emitter.nudgeParam;
    emitter.setParam = (name, value) => {
        if (name === 'glistenOn') {
            emitter.glistenOn = !!value;
            return emitter.glistenOn;
        }
        if (name === 'direction') {
            emitter.direction = wrapGlistenDirection(value);
            return emitter.direction;
        }
        if (GLISTEN_ROUND_FIELD_SPECS[name] && name !== 'direction') {
            emitter.params[name] = clampBackHighlightSpec(GLISTEN_ROUND_FIELD_SPECS, name, value);
            return emitter.params[name];
        }
        return setRoundParam(name, value);
    };
    emitter.nudgeParam = (name, dir) => {
        if (name === 'glistenOn') {
            return emitter.setParam(name, !emitter.glistenOn);
        }
        if (name === 'direction') {
            return emitter.setParam(name, emitter.direction + dir * GLISTEN_ROUND_FIELD_SPECS.direction.step);
        }
        const spec = GLISTEN_ROUND_FIELD_SPECS[name];
        if (spec) {
            return emitter.setParam(name, stepEditorValue(name, spec, emitter.params[name], dir));
        }
        return nudgeRoundParam(name, dir);
    };
    const advanceRound = emitter.advance;
    emitter.advance = (delta) => {
        const pose = advanceRound(delta);
        if (emitter.glistenOn !== false) {
            emitter.glistenLoop.advance(delta);
        }
        return pose;
    };
    const stampRound = emitter.stamp;
    emitter.stamp = (grid) => {
        stampRound(grid);
        const frame = heatFrame(heatNodeOf(emitter));
        const resting = heatRest(frame);
        const pose = resting
            ? emitter.current
            : heatPresentPose(frame, emitter.current, emitter.from, emitter.to);
        const at = resting
            ? emitter.center
            : heatPlace(frame, emitter.center.col, emitter.center.row);
        const gain = frame.own['glisten.gain'] == null ? 1 : frame.own['glisten.gain'];
        const power = heatMul(heatHeat(frame, emitter.params.glistenPower), gain);
        const turn = (emitter.direction || 0) + (resting ? 0 : (frame.own.rotate || 0) + (frame.group ? frame.group.rotate || 0 : 0));
        const sweeping = emitter.glistenOn !== false && emitter.glistenPhase !== 'gap';
        stampGlistenRoundBand(grid, emitter.cols, emitter.rows, at, pose, {
            glisten: sweeping ? emitter.glisten : null,
            power: power,
            direction: turn
        });
    };
    emitter.glistenLoop = new Glisten(emitter);
    emitter.loops = [emitter.pose, emitter.glistenLoop];
    return emitter;
}
