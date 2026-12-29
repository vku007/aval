import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createHeatMap, loadHeat, SITE_ROOT } from './harness.js';

const PIECES = ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king'];

function placed(ctx, heatMap, name) {
    const pose = { width: 72, height: 72, angle: 0, heat: 1 };
    const piece = ctx.createItem(name, heatMap, {
        from: pose,
        to: Object.assign({}, pose),
        cycling: false,
        glistenOn: false
    });
    const field = piece.emitter.field;
    field.src.fill(0);
    piece.emitter.stamp(field.src);
    return piece;
}

function readAt(piece, localX, localY) {
    const field = piece.emitter.field;
    const center = piece.emitter.center;
    const col = Math.round(center.col + localX * 72);
    const row = Math.round(center.row + localY * 72);
    return field.src[row * piece.emitter.cols + col];
}

describe('chess spline pieces', () => {
    it('uses one highlighter and a different closed spline for each piece', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const masks = [];
        PIECES.forEach((name) => {
            const file = JSON.parse(fs.readFileSync(
                path.join(SITE_ROOT, 'resources/shapes', name + '.json'),
                'utf8'
            ));
            expect(file.points).toEqual(ctx.CHESS_SPLINE_SHAPES[name]);
            const piece = placed(ctx, heatMap, name);
            expect(piece.kind).toBe('spline-highlight');
            expect(piece.shape).toBe(name);
            expect(piece.name.startsWith(ctx.CHESS_SPLINE_NAMES[name])).toBe(true);
            expect(piece.serialize().points).toEqual(ctx.CHESS_SPLINE_SHAPES[name]);
            expect(readAt(piece, 0, 0.4)).toBeGreaterThan(0.5);
            masks.push(piece.emitter.mask);
        });
        expect(new Set(masks).size).toBe(PIECES.length);
    });

    it('keeps the feature that distinguishes each piece', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const rook = placed(ctx, heatMap, 'rook');
        expect(readAt(rook, 0, -0.46)).toBeGreaterThan(0.5);
        expect(readAt(rook, 0.11, -0.4)).toBeLessThan(0.05);

        const knight = placed(ctx, heatMap, 'knight');
        expect(readAt(knight, 0.32, -0.1)).toBeGreaterThan(0.5);
        expect(readAt(knight, -0.32, -0.1)).toBeLessThan(0.05);

        const bishop = placed(ctx, heatMap, 'bishop');
        expect(readAt(bishop, 0.06, -0.42)).toBeGreaterThan(0.5);
        expect(readAt(bishop, 0, -0.44)).toBeLessThan(0.05);

        const queen = placed(ctx, heatMap, 'queen');
        expect(readAt(queen, 0, -0.46)).toBeGreaterThan(0.5);
        expect(readAt(queen, 0.08, -0.42)).toBeLessThan(0.05);

        const king = placed(ctx, heatMap, 'king');
        expect(readAt(king, 0, -0.46)).toBeGreaterThan(0.5);
        expect(readAt(king, 0.16, -0.33)).toBeGreaterThan(0.5);
        expect(readAt(king, 0.16, -0.48)).toBeLessThan(0.05);
    });
});

describe('search spline', () => {
    it('is a ring with a hole and a handle, from resources/shapes/search.json', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const file = JSON.parse(fs.readFileSync(
            path.join(SITE_ROOT, 'resources/shapes/search.json'),
            'utf8'
        ));
        expect(file.points).toEqual(ctx.CHESS_SPLINE_SHAPES.search);
        const piece = placed(ctx, heatMap, 'search');
        expect(piece.kind).toBe('spline-highlight');
        expect(piece.shape).toBe('search');
        expect(piece.name.startsWith('Search')).toBe(true);
        expect(piece.serialize().points).toEqual(ctx.CHESS_SPLINE_SHAPES.search);
        expect(readAt(piece, -0.08, -0.10)).toBeLessThan(0.05);
        expect(readAt(piece, -0.08, -0.34)).toBeGreaterThan(0.5);
        expect(readAt(piece, -0.32, -0.10)).toBeGreaterThan(0.5);
        expect(readAt(piece, 0.22, 0.20)).toBeGreaterThan(0.5);
        expect(readAt(piece, 0.40, -0.30)).toBeLessThan(0.05);
    });
});

describe('done spline', () => {
    it('is a checkmark, from resources/shapes/done.json', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const file = JSON.parse(fs.readFileSync(
            path.join(SITE_ROOT, 'resources/shapes/done.json'),
            'utf8'
        ));
        expect(file.points).toEqual(ctx.CHESS_SPLINE_SHAPES.done);
        const piece = placed(ctx, heatMap, 'done');
        expect(piece.kind).toBe('spline-highlight');
        expect(piece.shape).toBe('done');
        expect(piece.name.startsWith('Done')).toBe(true);
        expect(piece.serialize().points).toEqual(ctx.CHESS_SPLINE_SHAPES.done);
        expect(readAt(piece, -0.22, 0.16)).toBeGreaterThan(0.5);
        expect(readAt(piece, -0.08, 0.26)).toBeGreaterThan(0.5);
        expect(readAt(piece, 0.16, -0.04)).toBeGreaterThan(0.5);
        expect(readAt(piece, 0.32, -0.24)).toBeGreaterThan(0.5);
        expect(readAt(piece, 0.35, 0.30)).toBeLessThan(0.05);
    });
});

describe('lack spline', () => {
    it('is a diagonal slash, from resources/shapes/lack.json', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const file = JSON.parse(fs.readFileSync(
            path.join(SITE_ROOT, 'resources/shapes/lack.json'),
            'utf8'
        ));
        expect(file.points).toEqual(ctx.CHESS_SPLINE_SHAPES.lack);
        const piece = placed(ctx, heatMap, 'lack');
        expect(piece.kind).toBe('spline-highlight');
        expect(piece.shape).toBe('lack');
        expect(piece.name.startsWith('Lack')).toBe(true);
        expect(piece.serialize().points).toEqual(ctx.CHESS_SPLINE_SHAPES.lack);
        expect(readAt(piece, 0, 0)).toBeGreaterThan(0.5);
        expect(readAt(piece, -0.22, 0.22)).toBeGreaterThan(0.5);
        expect(readAt(piece, 0.22, -0.22)).toBeGreaterThan(0.5);
        expect(readAt(piece, 0.30, 0.30)).toBeLessThan(0.05);
    });
});

describe('history spline', () => {
    it('is three bars, from resources/shapes/history.json', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const file = JSON.parse(fs.readFileSync(
            path.join(SITE_ROOT, 'resources/shapes/history.json'),
            'utf8'
        ));
        expect(file.points).toEqual(ctx.CHESS_SPLINE_SHAPES.history);
        const piece = placed(ctx, heatMap, 'history');
        expect(piece.kind).toBe('spline-highlight');
        expect(piece.shape).toBe('history');
        expect(piece.name.startsWith('History')).toBe(true);
        expect(piece.serialize().points).toEqual(ctx.CHESS_SPLINE_SHAPES.history);
        expect(readAt(piece, 0, -0.25)).toBeGreaterThan(0.5);
        expect(readAt(piece, -0.1, 0)).toBeGreaterThan(0.5);
        expect(readAt(piece, 0, 0.25)).toBeGreaterThan(0.5);
        expect(readAt(piece, 0.28, 0)).toBeLessThan(0.05);
        expect(readAt(piece, 0, -0.125)).toBeLessThan(0.05);
    });
});

describe('mine spline', () => {
    it('is a rounded square, from resources/shapes/mine.json', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const file = JSON.parse(fs.readFileSync(
            path.join(SITE_ROOT, 'resources/shapes/mine.json'),
            'utf8'
        ));
        expect(file.points).toEqual(ctx.CHESS_SPLINE_SHAPES.mine);
        const piece = placed(ctx, heatMap, 'mine');
        expect(piece.kind).toBe('spline-highlight');
        expect(piece.shape).toBe('mine');
        expect(piece.name.startsWith('Mine')).toBe(true);
        expect(piece.serialize().points).toEqual(ctx.CHESS_SPLINE_SHAPES.mine);
        expect(readAt(piece, 0, 0)).toBeGreaterThan(0.5);
        expect(readAt(piece, 0.28, 0.28)).toBeLessThan(0.05);
        expect(readAt(piece, 0.40, 0.40)).toBeLessThan(0.05);
    });
});
