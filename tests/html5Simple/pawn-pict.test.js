import { describe, expect, it } from 'vitest';
import { createHeatMap, loadHeat } from './harness.js';

describe('PawnPict', () => {
    it('takes the pawn skin and fits that pawn onto a cell', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const pict = new ctx.PawnPict(heatMap.scene, 48);
        expect(pict.ready).toBe(true);
        expect(pict.map.field.params.diffusion).toBe(1.5);
        expect(pict.map.field.params.cooling).toBe(3.04);
        expect(pict.piece.kind).toBe('spline-highlight');
        expect(pict.piece.name).toBe('PawnPict');
        expect(pict.piece.shape).toBe('pawn');
        expect(pict.piece.emitter.direction).toBe(90);
        expect(pict.piece.emitter.glistenOn).toBe(true);
        expect(pict.piece.emitter.from.heat).toBeCloseTo(0.11, 1);
        expect(pict.piece.emitter.params.glistenPower).toBeCloseTo(0.1, 2);

        expect(pict.place(195, 422)).toBe(true);
        const center = pict.piece.emitter.center;
        expect(center.col).toBeGreaterThan(0);
        expect(center.row).toBeGreaterThan(0);
        expect(pict.piece.emitter.current.width).toBeGreaterThan(8);
        expect(pict.piece.isVisible).toBe(true);

        pict.hide();
        expect(pict.piece.isVisible).toBe(false);
        pict.destroy();
        expect(pict.ready).toBe(false);
    });

    it('builds every other piece with the pawn diffusion, cooling, and size', () => {
        const ctx = loadHeat();
        const scene = createHeatMap(ctx).scene;
        const made = [
            ['rook', ctx.RookPict],
            ['knight', ctx.KnightPict],
            ['bishop', ctx.BishopPict],
            ['queen', ctx.QueenPict],
            ['king', ctx.KingPict],
            ['search', ctx.SearchPict],
            ['done', ctx.DonePict],
            ['lack', ctx.LackPict],
            ['history', ctx.HistoryPict],
            ['mine', ctx.MinePict]
        ];
        const widths = [];
        made.forEach((pair) => {
            const pict = new pair[1](scene, 48);
            expect(pict.ready).toBe(true);
            expect(pict.shape).toBe(pair[0]);
            expect(pict.size).toBe(48);
            expect(pict.map.field.params.diffusion).toBe(1.5);
            expect(pict.map.field.params.cooling).toBe(3.04);
            expect(pict.piece.emitter.direction).toBe(90);
            expect(pict.piece.emitter.from.heat).toBeCloseTo(0.11, 1);
            expect(pict.piece.serialize().points).toEqual(ctx.CHESS_SPLINE_SHAPES[pair[0]]);
            widths.push(pict.piece.emitter.current.width);
            pict.destroy();
        });
        expect(new Set(widths).size).toBe(1);
    });

    it('fits SearchPict to a dock slot larger than the chess inset', () => {
        const ctx = loadHeat();
        const scene = createHeatMap(ctx).scene;
        const pict = new ctx.SearchPict(scene, 44);
        const before = pict.piece.emitter.current.width;
        pict.fitToSlot();
        expect(pict.piece.emitter.current.width).toBeGreaterThan(before);
        expect(pict.piece.emitter.current.width).toBe(pict.piece.emitter.current.height);
        pict.destroy();
    });

    it('fits DonePict to a dock slot larger than the chess inset', () => {
        const ctx = loadHeat();
        const scene = createHeatMap(ctx).scene;
        const pict = new ctx.DonePict(scene, 44);
        const before = pict.piece.emitter.current.width;
        pict.fitToSlot();
        expect(pict.piece.emitter.current.width).toBeGreaterThan(before);
        expect(pict.piece.emitter.current.width).toBe(pict.piece.emitter.current.height);
        pict.destroy();
    });

    it('fits LackPict to a dock slot larger than the chess inset', () => {
        const ctx = loadHeat();
        const scene = createHeatMap(ctx).scene;
        const pict = new ctx.LackPict(scene, 44);
        const before = pict.piece.emitter.current.width;
        pict.fitToSlot();
        expect(pict.piece.emitter.current.width).toBeGreaterThan(before);
        expect(pict.piece.emitter.current.width).toBe(pict.piece.emitter.current.height);
        pict.destroy();
    });

    it('fits HistoryPict to a dock slot larger than the chess inset', () => {
        const ctx = loadHeat();
        const scene = createHeatMap(ctx).scene;
        const pict = new ctx.HistoryPict(scene, 44);
        const before = pict.piece.emitter.current.width;
        pict.fitToSlot();
        expect(pict.piece.emitter.current.width).toBeGreaterThan(before);
        expect(pict.piece.emitter.current.width).toBe(pict.piece.emitter.current.height);
        pict.destroy();
    });

    it('fits MinePict to a dock slot larger than the chess inset', () => {
        const ctx = loadHeat();
        const scene = createHeatMap(ctx).scene;
        const pict = new ctx.MinePict(scene, 44);
        const before = pict.piece.emitter.current.width;
        pict.fitToSlot();
        expect(pict.piece.emitter.current.width).toBeGreaterThan(before);
        expect(pict.piece.emitter.current.width).toBe(pict.piece.emitter.current.height);
        pict.destroy();
    });
});
