import { describe, expect, it } from 'vitest';
import { createHeatMap, loadHeat } from './harness.js';

function fixedHighlight(ctx, heatMap, extra) {
    const pose = { radius: 24, heat: 1 };
    return new ctx.HexHighlight(heatMap, Object.assign({
        from: pose,
        to: Object.assign({}, pose)
    }, extra || {}));
}

describe('HexHighlight', () => {
    it('is a flat-top hex named through createItem', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const made = ctx.createItem('HexHighlight', heatMap, { name: 'Tile' });
        const aliased = ctx.createItem('hex-highlight', heatMap);
        expect(made).toBeInstanceOf(ctx.HexHighlight);
        expect(made.kind).toBe('hex-highlight');
        expect(made.name).toBe('Tile');
        expect(aliased.kind).toBe('hex-highlight');
        expect(made.emitter.kind).toBe('hex-highlight');
        expect(new ctx.HeatChannels('hex-highlight').names).toContain('pose');
    });

    it('fills a hex, leaves the corner of the disk outside, and stamps nothing at heat 0', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const mark = fixedHighlight(ctx, heatMap, {
            from: { radius: 20, heat: 1 },
            to: { radius: 20, heat: 1 }
        });
        const field = mark.emitter.field;
        field.src.fill(0);
        mark.emitter.stamp(field.src);
        const center = mark.emitter.center;
        const cols = mark.emitter.cols;
        const at = (col, row) => field.src[row * cols + col];
        const midCol = Math.round(center.col);
        const midRow = Math.round(center.row);
        expect(at(midCol, midRow)).toBeGreaterThan(0.5);
        expect(at(midCol + 18, midRow)).toBeGreaterThan(0.5);
        expect(at(midCol + 18, midRow + 16)).toBeLessThan(0.05);
        expect(at(midCol + 30, midRow)).toBeLessThan(0.05);
        field.src.fill(0);
        mark.emitter.current.heat = 0;
        mark.emitter.stamp(field.src);
        expect(at(midCol, midRow)).toBe(0);
    });

    it('round-trips radius and heat, and hover eases toward the hot pose', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const mark = new ctx.HexHighlight(heatMap, { name: 'Full' });
        mark.emitter.setParam('fromRadius', 18);
        mark.emitter.setParam('toRadius', 40);
        mark.emitter.setParam('fromHeat', 0.02);
        mark.emitter.setParam('toHeat', 1);
        const loaded = new ctx.HexHighlight(heatMap);
        loaded.applySerialized(mark.serialize());
        expect(loaded.name).toBe('Full');
        expect(loaded.kind).toBe('hex-highlight');
        expect(loaded.params.fromRadius).toBe(18);
        expect(loaded.params.toRadius).toBe(40);
        expect(loaded.params.toHeat).toBe(1);
        loaded.emitter.setParam('speed', 8);
        loaded.armHover();
        loaded.emitter.from.heat = 0;
        loaded.emitter.current.heat = 0;
        loaded.setHovered(true);
        for (let frame = 0; frame < 30; frame += 1) {
            heatMap.field.update(frame, 1000 / 60);
        }
        expect(loaded.emitter.current.heat).toBeGreaterThan(0.5);
        expect(loaded.emitter.current.radius).toBeGreaterThan(18);
    });
});
