import { describe, expect, it } from 'vitest';
import { createHeatMap, loadHeat } from './harness.js';

function backPointer(ctx, heatMap, extra) {
    const pose = { width: 70, height: 100, angle: 0, skew: 0, heat: 1.5, shapeHeat: 0 };
    return new ctx.UiPointer(heatMap, Object.assign({
        back: true,
        from: pose,
        to: Object.assign({}, pose),
        apexOn: false,
        leftOn: false,
        rightOn: false
    }, extra || {}));
}

function hottest(grid, cols) {
    let best = -1;
    let index = 0;
    for (let i = 0; i < grid.length; i += 1) {
        if (grid[i] > best) {
            best = grid[i];
            index = i;
        }
    }
    return {
        heat: best,
        col: index % cols,
        row: Math.floor(index / cols)
    };
}

function stamped(pointer) {
    const field = pointer.emitter.field;
    field.src.fill(0);
    pointer.emitter.stamp(field.src);
    return field.src;
}

describe('UiBack', () => {
    it('turns the triangle left', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const pointer = backPointer(ctx, heatMap, {
            from: { width: 70, height: 100, angle: 0, skew: 0, heat: 0, shapeHeat: 1 },
            to: { width: 70, height: 100, angle: 0, skew: 0, heat: 0, shapeHeat: 1 }
        });
        const grid = stamped(pointer);
        const center = pointer.emitter.center;
        const cols = pointer.emitter.cols;
        const at = (col, row) => grid[row * cols + col];
        const midCol = Math.round(center.col);
        const midRow = Math.round(center.row);
        const apex = Math.round(center.col - pointer.emitter.current.height * 2 / 3);
        const above = Math.round(center.row - pointer.emitter.current.height * 0.5);
        expect(at(Math.round(center.col - pointer.emitter.current.height * 0.4), midRow)).toBeGreaterThan(0.5);
        expect(at(Math.round(center.col + pointer.emitter.current.height * 0.2), midRow)).toBeGreaterThan(0.5);
        expect(at(midCol, above)).toBeLessThan(0.05);
        expect(apex).toBeLessThan(midCol);
    });

    it('keeps the apex glisten moving vertically', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const pointer = backPointer(ctx, heatMap, { apexOn: true });
        const center = pointer.emitter.center;
        const cols = pointer.emitter.cols;
        const apex = pointer.emitter.glistenById('apex');
        apex.glisten = 0;
        apex.glistenPhase = 'run';
        const atBase = hottest(stamped(pointer), cols);
        apex.glisten = 96;
        const atTop = hottest(stamped(pointer), cols);
        expect(atBase.heat).toBeGreaterThan(0.4);
        expect(atTop.heat).toBeGreaterThan(0.4);
        expect(atBase.row).toBeGreaterThan(center.row + 4);
        expect(atTop.row).toBeLessThan(center.row - 4);
        expect(Math.abs(atBase.col - atTop.col)).toBeLessThan(Math.abs(atBase.row - atTop.row));
    });
});
