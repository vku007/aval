import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createHeatMap, hashGrid, loadHeat, SITE_ROOT } from './harness.js';

function fixedPose() {
    return { width: 72, height: 72, angle: 0, heat: 1 };
}

function fixedPawn(ctx, heatMap, extra) {
    const pose = fixedPose();
    return ctx.createItem('pawn', heatMap, Object.assign({
        from: pose,
        to: Object.assign({}, pose),
        cycling: false,
        glistenOn: false
    }, extra || {}));
}

function cell(pawn, localX, localY) {
    const pose = pawn.emitter.current;
    const center = pawn.emitter.center;
    return {
        col: Math.round(center.col + localX * pose.width),
        row: Math.round(center.row + localY * pose.height)
    };
}

function readAt(pawn, localX, localY) {
    const field = pawn.emitter.field;
    const at = cell(pawn, localX, localY);
    return field.src[at.row * pawn.emitter.cols + at.col];
}

function stamp(pawn) {
    const field = pawn.emitter.field;
    field.src.fill(0);
    pawn.emitter.stamp(field.src);
    return field;
}

function hotExtent(pawn) {
    const field = pawn.emitter.field;
    const cols = pawn.emitter.cols;
    const center = pawn.emitter.center;
    let maxDx = 0;
    let maxDy = 0;
    for (let i = 0; i < field.src.length; i += 1) {
        if (field.src[i] <= 0.5) {
            continue;
        }
        const x = i % cols;
        const y = Math.floor(i / cols);
        maxDx = Math.max(maxDx, Math.abs(x - center.col));
        maxDy = Math.max(maxDy, Math.abs(y - center.row));
    }
    return { maxDx: maxDx, maxDy: maxDy };
}

describe('spline highlight pawn', () => {
    it('ships the pawn polygon and samples a closed symmetric curve', () => {
        const ctx = loadHeat();
        const file = JSON.parse(fs.readFileSync(
            path.join(SITE_ROOT, 'resources/shapes/pawn.json'),
            'utf8'
        ));
        expect(file.points).toEqual(ctx.PAWN_SPLINE_POINTS);
        const points = ctx.PAWN_SPLINE_POINTS.map((pair) => ({ x: pair[0], y: pair[1] }));
        const start = ctx.splinePointAt(points, 0);
        const end = ctx.splinePointAt(points, points.length);
        expect(end.x).toBeCloseTo(start.x, 8);
        expect(end.y).toBeCloseTo(start.y, 8);
        const poly = ctx.sampleClosedCubicSpline(ctx.PAWN_SPLINE_POINTS, 8);
        expect(poly[0].x).toBeCloseTo(start.x, 8);
        expect(poly[0].y).toBeCloseTo(start.y, 8);
        expect(poly.length).toBe(points.length * 8);
        poly.forEach((point) => {
            const mirror = poly.some((other) => (
                Math.abs(other.x + point.x) < 1e-6 && Math.abs(other.y - point.y) < 1e-6
            ));
            expect(mirror).toBe(true);
        });
        const made = ctx.createItem('pawn', createHeatMap(ctx), { name: 'Cap' });
        expect(made).toBeInstanceOf(ctx.UiSplineHighlight);
        expect(made.kind).toBe('spline-highlight');
        expect(made.name).toBe('Cap');
        expect(made.emitter.kind).toBe('spline-highlight');
        expect(made.serialize().points).toEqual(ctx.PAWN_SPLINE_POINTS);
        expect(new ctx.HeatChannels('spline-highlight').names).toContain('pose');
    });

    it('fills the head and the base and leaves the stem flank cold', () => {
        const ctx = loadHeat();
        const pawn = fixedPawn(ctx, createHeatMap(ctx));
        stamp(pawn);
        const head = readAt(pawn, 0, -0.36);
        const base = readAt(pawn, 0, 0.42);
        const flank = readAt(pawn, 0.26, 0.06);
        const brim = readAt(pawn, 0, 0.52);
        expect(head).toBeGreaterThan(0.5);
        expect(base).toBeGreaterThan(0.5);
        expect(flank).toBeLessThan(0.05);
        expect(brim).toBeGreaterThan(0);
        expect(brim).toBeLessThan(head);
        const extent = hotExtent(pawn);
        expect(extent.maxDy).toBeGreaterThan(extent.maxDx);
    });

    it('scale and rotate move the hot region, and fade finish matches seek', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const grown = fixedPawn(ctx, heatMap);
        stamp(grown);
        const before = hotExtent(grown);
        grown.define('big', ctx.grow({
            from: 1,
            to: 2,
            duration: 1,
            ease: 'linear',
            fill: 'hold'
        }));
        grown.play('big').seek(1);
        stamp(grown);
        const after = hotExtent(grown);
        expect(after.maxDx).toBeGreaterThan(before.maxDx * 1.7);
        expect(after.maxDy).toBeGreaterThan(before.maxDy * 1.7);

        const turned = fixedPawn(ctx, createHeatMap(ctx));
        stamp(turned);
        const upright = hotExtent(turned);
        turned.define('turn', ctx.spin({
            from: 0,
            to: 90,
            duration: 1,
            ease: 'linear',
            fill: 'hold'
        }));
        turned.play('turn').seek(1);
        stamp(turned);
        const sideways = hotExtent(turned);
        expect(sideways.maxDx).toBeGreaterThan(sideways.maxDy);
        expect(Math.abs(sideways.maxDx - upright.maxDy)).toBeLessThanOrEqual(1);
        expect(Math.abs(sideways.maxDy - upright.maxDx)).toBeLessThanOrEqual(1);

        function fadedGrid(finish) {
            const pawn = fixedPawn(ctx, createHeatMap(ctx));
            pawn.define('dim', ctx.fade({
                from: 1,
                to: 0,
                duration: 1,
                ease: 'linear',
                fill: 'hold'
            }));
            const run = pawn.play('dim');
            stamp(pawn);
            expect(readAt(pawn, 0, -0.36)).toBeGreaterThan(0.5);
            if (finish) {
                run.finish();
            } else {
                run.seek(1);
            }
            const field = stamp(pawn);
            expect(readAt(pawn, 0, -0.36)).toBe(0);
            return hashGrid(field.src);
        }
        expect(fadedGrid(true)).toBe(fadedGrid(false));
    });

    it('shares one pawn mask and builds again only when the polygon changes', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const first = fixedPawn(ctx, heatMap);
        const second = fixedPawn(ctx, heatMap);
        expect(first.emitter.mask).toBe(second.emitter.mask);
        expect(first.emitter.mask.data.constructor.name).toBe('Uint8Array');
        expect(first.emitter.mask.data.length).toBeGreaterThan(40000);
        const built = ctx.SPLINE_MASK_CACHE.builds;
        stamp(first);
        stamp(second);
        expect(ctx.SPLINE_MASK_CACHE.builds).toBe(built);
        expect(first.emitter.mask).toBe(second.emitter.mask);
        const square = [
            [-0.4, -0.4],
            [0.4, -0.4],
            [0.4, 0.4],
            [-0.4, 0.4]
        ];
        first.emitter.setPoints(square);
        expect(first.emitter.mask).not.toBe(second.emitter.mask);
        expect(ctx.SPLINE_MASK_CACHE.builds).toBe(built + 1);
        const copy = ctx.createItem('spline-highlight', heatMap, { points: square });
        expect(copy.emitter.mask).toBe(first.emitter.mask);
        expect(ctx.SPLINE_MASK_CACHE.builds).toBe(built + 1);
        stamp(first);
        expect(ctx.SPLINE_MASK_CACHE.builds).toBe(built + 1);
    });

    it('sweeps glisten along the angle, left to right at 0 and top to bottom at 90', () => {
        const ctx = loadHeat();
        const pose = { width: 72, height: 72, angle: 0, heat: 0.15 };
        const pawn = ctx.createItem('pawn', createHeatMap(ctx), {
            from: pose,
            to: Object.assign({}, pose),
            cycling: false,
            glistenOn: true,
            direction: 0,
            params: { glistenPower: 1 }
        });
        pawn.emitter.glisten = 0;
        pawn.emitter.glistenPhase = 'run';
        stamp(pawn);
        const left = readAt(pawn, -0.14, 0.4);
        const right = readAt(pawn, 0.14, 0.4);
        expect(left).toBeGreaterThan(right);
        pawn.emitter.glisten = 100;
        stamp(pawn);
        expect(readAt(pawn, 0.14, 0.4)).toBeGreaterThan(readAt(pawn, -0.14, 0.4));

        pawn.emitter.setParam('direction', 90);
        pawn.emitter.glisten = 0;
        stamp(pawn);
        const crown = readAt(pawn, 0, -0.36);
        const foot = readAt(pawn, 0, 0.42);
        expect(crown).toBeGreaterThan(foot);
        pawn.emitter.glisten = 100;
        stamp(pawn);
        expect(readAt(pawn, 0, 0.42)).toBeGreaterThan(readAt(pawn, 0, -0.36));

        const saved = pawn.serialize();
        const loaded = new ctx.UiSplineHighlight(pawn.heatMap);
        loaded.applySerialized(saved);
        expect(loaded.params.direction).toBe(90);
        expect(loaded.params.glistenOn).toBe(true);
        expect(loaded.emitter.glisten).toBe(100);
        expect(new ctx.HeatChannels('spline-highlight').names).toContain('glisten.gain');
    });

    it('keeps a custom polygon on the spline highlighter', () => {
        const ctx = loadHeat();
        const points = [
            [-0.4, -0.4],
            [0.4, -0.4],
            [0.4, 0.4],
            [-0.4, 0.4]
        ];
        const heatMap = createHeatMap(ctx);
        const mark = ctx.createItem('spline-highlight', heatMap, {
            name: 'Box',
            points: points,
            from: fixedPose(),
            to: fixedPose()
        });
        expect(mark.kind).toBe('spline-highlight');
        expect(mark.name).toBe('Box');
        const loaded = new ctx.UiSplineHighlight(heatMap);
        loaded.applySerialized(mark.serialize());
        expect(loaded.serialize().points).toEqual(points);
        expect(loaded.params.fromWidth).toBe(72);
        stamp(loaded);
        expect(readAt(loaded, 0, 0)).toBeGreaterThan(0.5);
        expect(readAt(loaded, 0.48, 0)).toBeLessThan(0.05);
    });
});
