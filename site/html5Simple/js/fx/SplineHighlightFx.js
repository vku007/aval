/**
 * Filled highlighter whose outline is one closed uniform cubic B-spline.
 * Control points live in a box of half-extent 0.5. Pose width and height
 * scale that box into cells, and angle rotates it. Heat fills the interior.
 * The closed curve is rasterized once into a shared local mask. Later stamps
 * sample that mask. The soft rim is baked in local space, so it scales with
 * the pawn and is about 2 cells at the 72-cell pose. The pawn polygon is
 * resources/shapes. Positive y is down the grid, so the base sits below the head.
 */
const SPLINE_SAMPLES_PER_SPAN = 8;
const SPLINE_MASK_SPAN = 192;
const SPLINE_MASK_REF = 72;
const SPLINE_MASK_CACHE = { list: [], builds: 0 };


function defaultSplineHighlightPose(which) {
    if (which === 'to') {
        return { width: 72, height: 72, angle: 0, skew: 0, heat: 0.65 };
    }
    return { width: 48, height: 48, angle: 0, skew: 0, heat: 0.45 };
}

function splineBasis(t) {
    const t2 = t * t;
    const t3 = t2 * t;
    const u = 1 - t;
    return [
        (u * u * u) / 6,
        (3 * t3 - 6 * t2 + 4) / 6,
        (-3 * t3 + 3 * t2 + 3 * t + 1) / 6,
        t3 / 6
    ];
}

function splineReadPoints(raw) {
    const list = [];
    const source = Array.isArray(raw) ? raw : [];
    source.forEach((item) => {
        if (Array.isArray(item) && item.length >= 2) {
            const x = Number(item[0]);
            const y = Number(item[1]);
            if (Number.isFinite(x) && Number.isFinite(y)) {
                list.push({ x: x, y: y });
            }
            return;
        }
        if (item && typeof item.x === 'number' && typeof item.y === 'number') {
            list.push({ x: item.x, y: item.y });
        }
    });
    if (list.length >= 4) {
        return list;
    }
    return PAWN_SPLINE_POINTS.map((pair) => ({ x: pair[0], y: pair[1] }));
}

function splinePoint(points, span, t) {
    const n = points.length;
    const basis = splineBasis(t);
    let x = 0;
    let y = 0;
    for (let k = 0; k < 4; k += 1) {
        const p = points[(span + k) % n];
        x += basis[k] * p.x;
        y += basis[k] * p.y;
    }
    return { x: x, y: y };
}

function splinePointAt(points, u) {
    const n = points.length;
    if (n < 4) {
        return { x: 0, y: 0 };
    }
    let span = Math.floor(u);
    let t = u - span;
    if (span === n && t === 0) {
        span = n - 1;
        t = 1;
    } else if (span >= n || span < 0) {
        span = ((span % n) + n) % n;
    }
    return splinePoint(points, span, t);
}

function sampleClosedCubicSpline(points, perSpan) {
    const source = splineReadPoints(points);
    const steps = perSpan > 0 ? Math.round(perSpan) : SPLINE_SAMPLES_PER_SPAN;
    const poly = [];
    for (let span = 0; span < source.length; span += 1) {
        for (let s = 0; s < steps; s += 1) {
            poly.push(splinePoint(source, span, s / steps));
        }
    }
    return poly;
}

function splineSegmentDist(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby;
    let t = 0;
    if (len2 > 1e-12) {
        t = ((px - ax) * abx + (py - ay) * aby) / len2;
        if (t < 0) {
            t = 0;
        } else if (t > 1) {
            t = 1;
        }
    }
    const dx = px - (ax + abx * t);
    const dy = py - (ay + aby * t);
    return Math.hypot(dx, dy);
}

function splineMaskKey(points) {
    let key = '';
    for (let i = 0; i < points.length; i += 1) {
        key += points[i].x;
        key += ',';
        key += points[i].y;
        key += ';';
    }
    return key;
}

function splineCrossings(poly, y) {
    const hits = [];
    const n = poly.length;
    for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
        const yi = poly[i].y;
        const yj = poly[j].y;
        if ((yi > y) === (yj > y)) {
            continue;
        }
        const xi = poly[i].x;
        const xj = poly[j].x;
        hits.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
    }
    hits.sort((a, b) => a - b);
    return hits;
}

function splineFillMask(data, size, origin, span, step, poly) {
    for (let j = 0; j < size; j += 1) {
        const ly = origin + (j + 0.5) * step;
        const hits = splineCrossings(poly, ly);
        const row = j * size;
        for (let h = 0; h + 1 < hits.length; h += 2) {
            const i0 = Math.ceil((hits[h] - origin) * span - 0.5);
            const i1 = Math.ceil((hits[h + 1] - origin) * span - 0.5);
            const left = i0 < 0 ? 0 : i0;
            const right = i1 > size ? size : i1;
            for (let i = left; i < right; i += 1) {
                data[row + i] = 255;
            }
        }
    }
}

function splineWriteRim(data, size, origin, span, step, poly, edge) {
    const n = poly.length;
    for (let s = 0; s < n; s += 1) {
        const a = poly[s];
        const b = poly[(s + 1) % n];
        let i0 = Math.floor((Math.min(a.x, b.x) - edge - origin) * span - 0.5);
        let i1 = Math.ceil((Math.max(a.x, b.x) + edge - origin) * span - 0.5);
        let j0 = Math.floor((Math.min(a.y, b.y) - edge - origin) * span - 0.5);
        let j1 = Math.ceil((Math.max(a.y, b.y) + edge - origin) * span - 0.5);
        if (i0 < 0) i0 = 0;
        if (j0 < 0) j0 = 0;
        if (i1 >= size) i1 = size - 1;
        if (j1 >= size) j1 = size - 1;
        for (let j = j0; j <= j1; j += 1) {
            const ly = origin + (j + 0.5) * step;
            const row = j * size;
            for (let i = i0; i <= i1; i += 1) {
                if (data[row + i] === 255) {
                    continue;
                }
                const lx = origin + (i + 0.5) * step;
                const dist = splineSegmentDist(lx, ly, a.x, a.y, b.x, b.y);
                if (dist > edge) {
                    continue;
                }
                const fall = dist / edge;
                const byte = Math.round(Math.exp(-fall * fall * 3) * 255);
                if (byte > data[row + i]) {
                    data[row + i] = byte;
                }
            }
        }
    }
}

function buildSplineMask(points) {
    SPLINE_MASK_CACHE.builds += 1;
    const poly = sampleClosedCubicSpline(points, SPLINE_SAMPLES_PER_SPAN);
    const span = SPLINE_MASK_SPAN;
    const edge = BACK_HIGHLIGHT_EDGE / SPLINE_MASK_REF;
    const pad = Math.ceil(edge * span) + 1;
    const size = span + pad * 2;
    const origin = -0.5 - pad / span;
    const step = 1 / span;
    const data = new Uint8Array(size * size);
    splineFillMask(data, size, origin, span, step, poly);
    splineWriteRim(data, size, origin, span, step, poly, edge);
    return {
        data: data,
        size: size,
        span: span,
        origin: origin,
        extent: -origin
    };
}

function splineMaskFor(points) {
    const key = splineMaskKey(points);
    const list = SPLINE_MASK_CACHE.list;
    for (let i = 0; i < list.length; i += 1) {
        if (list[i].key === key) {
            return list[i].mask;
        }
    }
    const mask = buildSplineMask(points);
    list.push({ key: key, mask: mask });
    return mask;
}

function splineMaskSample(mask, localX, localY) {
    const ix = Math.round((localX - mask.origin) * mask.span - 0.5);
    const iy = Math.round((localY - mask.origin) * mask.span - 0.5);
    if (ix < 0 || iy < 0 || ix >= mask.size || iy >= mask.size) {
        return 0;
    }
    return mask.data[iy * mask.size + ix];
}

function splineGlistenHalf(mask, pose, dirCos, dirSin) {
    const extent = mask.extent;
    const width = pose.width || 0;
    const height = pose.height || 0;
    const ang = ((pose.angle || 0) * Math.PI) / 180;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const corners = [
        [-extent, -extent],
        [extent, -extent],
        [extent, extent],
        [-extent, extent]
    ];
    let half = 0;
    for (let c = 0; c < corners.length; c += 1) {
        const u = corners[c][0] * width;
        const v = corners[c][1] * height;
        const wx = u * cos - v * sin;
        const wy = u * sin + v * cos;
        half = Math.max(half, Math.abs(wx * dirCos + wy * dirSin));
    }
    return Math.max(0.5, half);
}

function stampSplineHighlight(grid, cols, rows, center, pose, mask, shine) {
    const energy = Math.max(0, pose.heat || 0);
    const width = pose.width || 0;
    const height = pose.height || 0;
    if (energy <= 0 || !mask || width === 0 || height === 0) {
        return;
    }
    const ang = ((pose.angle || 0) * Math.PI) / 180;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const extent = mask.extent;
    const corners = [
        [-extent, -extent],
        [extent, -extent],
        [extent, extent],
        [-extent, extent]
    ];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let c = 0; c < corners.length; c += 1) {
        const u = corners[c][0] * width;
        const v = corners[c][1] * height;
        const x = center.col + u * cos - v * sin;
        const y = center.row + u * sin + v * cos;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
    }
    const x0 = Math.max(0, Math.floor(minX));
    const x1 = Math.min(cols - 1, Math.ceil(maxX));
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(rows - 1, Math.ceil(maxY));
    const invW = 1 / width;
    const invH = 1 / height;
    const shinePower = shine && shine.glisten != null ? Math.max(0, shine.power || 0) : 0;
    let dirCos = 1;
    let dirSin = 0;
    let phase = 0;
    let half = 1;
    if (shinePower > 0) {
        const rad = ((shine.direction || 0) * Math.PI) / 180;
        dirCos = Math.cos(rad);
        dirSin = Math.sin(rad);
        phase = Math.max(0, Math.min(100, shine.glisten)) / 100;
        half = splineGlistenHalf(mask, pose, dirCos, dirSin);
    }
    for (let y = y0; y <= y1; y += 1) {
        const dy = y - center.row;
        const base = y * cols;
        for (let x = x0; x <= x1; x += 1) {
            const dx = x - center.col;
            const u = dx * cos + dy * sin;
            const v = -dx * sin + dy * cos;
            const cover = splineMaskSample(mask, u * invW, v * invH);
            if (cover <= 0) {
                continue;
            }
            const heat = Math.min(1, energy * (cover / 255));
            const i = base + x;
            if (heat > grid[i]) {
                grid[i] = heat;
            }
            if (shinePower > 0) {
                const along = dx * dirCos + dy * dirSin;
                const band = backHighlightGlistenBand(along, half, phase);
                const amount = band * (cover / 255) * shinePower;
                if (amount > 0) {
                    grid[i] = Math.min(1, grid[i] + amount * (1 - grid[i]));
                }
            }
        }
    }
}

function createSplineHighlightEmitterState(field, options) {
    const opts = options || {};
    const raw = opts.params || {};
    const params = {
        speed: clampBackHighlightSpec(BACK_HIGHLIGHT_FIELD_SPECS, 'speed', raw.speed != null ? raw.speed : 1.2),
        delay: clampBackHighlightSpec(BACK_HIGHLIGHT_FIELD_SPECS, 'delay', raw.delay != null ? raw.delay : 0.5),
        gap: clampBackHighlightSpec(BACK_HIGHLIGHT_FIELD_SPECS, 'gap', raw.gap != null ? raw.gap : 0.4),
        glistenSpeed: clampBackHighlightSpec(GLISTEN_ROUND_FIELD_SPECS, 'glistenSpeed', raw.glistenSpeed != null ? raw.glistenSpeed : 0.8),
        glistenDelay: clampBackHighlightSpec(GLISTEN_ROUND_FIELD_SPECS, 'glistenDelay', raw.glistenDelay != null ? raw.glistenDelay : 0.4),
        glistenPower: clampBackHighlightSpec(GLISTEN_ROUND_FIELD_SPECS, 'glistenPower', raw.glistenPower != null ? raw.glistenPower : 1)
    };
    const from = mergeBackHighlightPose(defaultSplineHighlightPose('from'), opts.from);
    const to = mergeBackHighlightPose(defaultSplineHighlightPose('to'), opts.to);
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
    const points = splineReadPoints(opts.points);
    const emitter = {
        kind: 'spline-highlight',
        field,
        cols: field.cols,
        rows: field.rows,
        isVisible: opts.isVisible !== false,
        cycling: opts.cycling !== false,
        glistenOn: opts.glistenOn !== false,
        glisten: typeof opts.glisten === 'number' ? opts.glisten : 0,
        glistenPhase: opts.glistenPhase === 'gap' ? 'gap' : 'run',
        glistenWait: typeof opts.glistenWait === 'number' ? opts.glistenWait : 0,
        direction: wrapGlistenDirection(opts.direction != null ? opts.direction : 0),
        from,
        to,
        current: copyBackHighlightPose(from),
        phase: 'toEnd',
        waitLeft: 0,
        center,
        target,
        params,
        points,
        mask: splineMaskFor(points),
        setPoints: (next) => {
            emitter.points = splineReadPoints(next);
            emitter.mask = splineMaskFor(emitter.points);
            return emitter.points;
        },
        setParam: (name, value) => {
            if (name === 'cycling') {
                return setBackHighlightCycling(emitter, value);
            }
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
            const poseKey = BACK_HIGHLIGHT_POSE_KEYS[name];
            if (poseKey) {
                const next = clampBackHighlightSpec(BACK_HIGHLIGHT_POSE_SPECS, poseKey.prop, value);
                emitter[poseKey.group][poseKey.prop] = next;
                return next;
            }
            if (!BACK_HIGHLIGHT_FIELD_SPECS[name]) {
                return params[name];
            }
            params[name] = clampBackHighlightSpec(BACK_HIGHLIGHT_FIELD_SPECS, name, value);
            return params[name];
        },
        nudgeParam: (name, dir) => {
            if (name === 'cycling') {
                return emitter.setParam(name, !emitter.cycling);
            }
            if (name === 'glistenOn') {
                return emitter.setParam(name, !emitter.glistenOn);
            }
            if (name === 'direction') {
                return emitter.setParam(name, emitter.direction + dir * GLISTEN_ROUND_FIELD_SPECS.direction.step);
            }
            const glistenSpec = GLISTEN_ROUND_FIELD_SPECS[name];
            if (glistenSpec) {
                return emitter.setParam(name, stepEditorValue(name, glistenSpec, emitter.params[name], dir));
            }
            const poseKey = BACK_HIGHLIGHT_POSE_KEYS[name];
            if (poseKey) {
                const spec = BACK_HIGHLIGHT_POSE_SPECS[poseKey.prop];
                return emitter.setParam(name, stepEditorValue(poseKey.prop, spec, emitter[poseKey.group][poseKey.prop], dir));
            }
            const spec = BACK_HIGHLIGHT_FIELD_SPECS[name];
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
            const pose = stepBackHighlightPose(emitter, delta);
            if (emitter.glistenOn !== false && emitter.glistenLoop) {
                emitter.glistenLoop.advance(delta);
            }
            return pose;
        },
        stamp: (grid) => {
            const frame = heatFrame(heatNodeOf(emitter));
            const resting = heatRest(frame);
            const pose = resting
                ? emitter.current
                : heatPresentPose(frame, emitter.current, emitter.from, emitter.to);
            const at = resting
                ? emitter.center
                : heatPlace(frame, emitter.center.col, emitter.center.row);
            const sweeping = emitter.glistenOn !== false && emitter.glistenPhase !== 'gap';
            const gain = !frame || frame.own['glisten.gain'] == null ? 1 : frame.own['glisten.gain'];
            const power = heatMul(heatHeat(frame, emitter.params.glistenPower || 0), gain);
            const turn = (emitter.direction || 0) + (resting ? 0 : (frame.own.rotate || 0) + (frame.group ? frame.group.rotate || 0 : 0));
            stampSplineHighlight(grid, emitter.cols, emitter.rows, at, pose, emitter.mask, {
                glisten: sweeping ? emitter.glisten : null,
                power: power,
                direction: turn
            });
        },
        retarget: (cell) => emitter.setCenter(cell)
    };
    emitter.pose = new PoseCycle(emitter);
    emitter.glistenLoop = new Glisten(emitter);
    emitter.loops = [emitter.pose, emitter.glistenLoop];
    return emitter;
}
