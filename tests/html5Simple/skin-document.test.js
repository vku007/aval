import { describe, expect, it } from 'vitest';
import { createHeatMap, loadHeat } from './harness.js';

const ctx = loadHeat();

function framePixel(frameGeom, fieldGeom, col, row) {
    const field = ctx.skinFrameToField(frameGeom, fieldGeom, col, row);
    return {
        x: field.col * fieldGeom.fieldPxW / fieldGeom.fieldCols,
        y: field.row * fieldGeom.fieldPxH / fieldGeom.fieldRows
    };
}

describe('skin document', () => {
    it('sizes the scene frame at 390×844 and 130×281, and a window at cols×3 by rows×3', () => {
        const scene = ctx.skinFrameGeometry({ mode: 'scene' });
        expect(scene.framePxW).toBe(390);
        expect(scene.framePxH).toBe(844);
        expect(scene.frameCols).toBe(130);
        expect(scene.frameRows).toBe(281);

        const field = ctx.skinFieldGeometry({ mode: 'scene' });
        expect(field.fieldPxW).toBe(390 * 4);
        expect(field.fieldPxH).toBe(844 * 4);
        expect(field.fieldCols).toBe(Math.round(field.fieldPxW / 3));
        expect(field.fieldRows).toBe(Math.round(field.fieldPxH / 3));
        expect(field.originPxX).toBe(1.5 * 390);
        expect(field.originPxY).toBe(1.5 * 844);

        const windowFrame = ctx.skinFrameGeometry({ mode: 'window', cols: 80, rows: 48 });
        expect(windowFrame.framePxW).toBe(240);
        expect(windowFrame.framePxH).toBe(144);
        expect(windowFrame.frameCols).toBe(80);
        expect(windowFrame.frameRows).toBe(48);
    });

    it('names the campaign windows and their phone cell sizes', () => {
        expect(ctx.skinProjectWindows()).toEqual([
            { name: 'Shop', cols: 123, rows: 107 },
            { name: 'Log', cols: 123, rows: 41 },
            { name: 'Leave', cols: 113, rows: 43 },
            { name: 'Score', cols: 123, rows: 67 },
            { name: 'Dig', cols: 113, rows: 55 },
            { name: 'Attack', cols: 113, rows: 73 }
        ]);
    });

    it('maps frame cell (0, 0) and (cols, rows) onto the 1.5 and 2.5 frame corners', () => {
        const frameGeom = ctx.skinFrameGeometry({ mode: 'scene' });
        const fieldGeom = ctx.skinFieldGeometry({ mode: 'scene' });
        const origin = framePixel(frameGeom, fieldGeom, 0, 0);
        const far = framePixel(frameGeom, fieldGeom, frameGeom.frameCols, frameGeom.frameRows);
        expect(origin.x).toBeCloseTo(1.5 * frameGeom.framePxW, 8);
        expect(origin.y).toBeCloseTo(1.5 * frameGeom.framePxH, 8);
        expect(far.x).toBeCloseTo(2.5 * frameGeom.framePxW, 8);
        expect(far.y).toBeCloseTo(2.5 * frameGeom.framePxH, 8);
    });

    it('round-trips a field cell to the same frame cell', () => {
        const frameGeom = ctx.skinFrameGeometry({ mode: 'scene' });
        const fieldGeom = ctx.skinFieldGeometry({ mode: 'scene' });
        const fieldCol = 200.5;
        const fieldRow = 80.25;
        const frameCell = ctx.skinFieldToFrame(frameGeom, fieldGeom, fieldCol, fieldRow);
        const back = ctx.skinFrameToField(frameGeom, fieldGeom, frameCell.col, frameCell.row);
        expect(back.col).toBeCloseTo(fieldCol, 8);
        expect(back.row).toBeCloseTo(fieldRow, 8);
        const again = ctx.skinFieldToFrame(frameGeom, fieldGeom, back.col, back.row);
        expect(again.col).toBeCloseTo(frameCell.col, 8);
        expect(again.row).toBeCloseTo(frameCell.row, 8);
    });

    it('shifts absolute points and leaves parts, params, and itemSpec unchanged', () => {
        const data = {
            center: { col: 10, row: 20 },
            target: { col: 11, row: 21 },
            spawn: { col: 12, row: 22 },
            orbitCenter: { col: 13, row: 23 },
            orbitTarget: { col: 14, row: 24 },
            start: { col: 15, row: 25 },
            end: { col: 16, row: 26 },
            corner: { col: 5, row: 6 },
            params: { speed: 1.5, center: { col: 1, row: 1 } },
            parts: [
                {
                    object: {
                        center: { col: 4, row: -2 },
                        circle: { center: { col: 8, row: 9 } },
                        params: { radius: 3 }
                    }
                }
            ],
            circle: {
                center: { col: 7, row: 8 },
                params: { speed: 9 }
            },
            round: {
                center: { col: 30, row: 40 }
            },
            item: {
                center: { col: 50, row: 60 },
                params: { gap: 0.4 }
            },
            itemSpec: {
                center: { col: 100, row: 200 },
                params: { gap: 0.4 }
            }
        };
        const out = ctx.skinShiftDocument(data, (col, row) => ({
            col: col + 100,
            row: row - 3
        }));

        expect(out.center).toEqual({ col: 110, row: 17 });
        expect(out.target).toEqual({ col: 111, row: 18 });
        expect(out.spawn).toEqual({ col: 112, row: 19 });
        expect(out.orbitCenter).toEqual({ col: 113, row: 20 });
        expect(out.orbitTarget).toEqual({ col: 114, row: 21 });
        expect(out.start).toEqual({ col: 115, row: 22 });
        expect(out.end).toEqual({ col: 116, row: 23 });
        expect(out.corner).toEqual({ col: 5, row: 6 });
        expect(out.params).toEqual(data.params);
        expect(out.parts[0].object.center).toEqual({ col: 4, row: -2 });
        expect(out.parts[0].object.circle.center).toEqual({ col: 8, row: 9 });
        expect(out.parts[0].object.params).toEqual({ radius: 3 });
        expect(out.circle.center).toEqual({ col: 107, row: 5 });
        expect(out.circle.params).toEqual({ speed: 9 });
        expect(out.round.center).toEqual({ col: 130, row: 37 });
        expect(out.item.center).toEqual({ col: 150, row: 57 });
        expect(out.item.params).toEqual({ gap: 0.4 });
        expect(out.itemSpec.center).toEqual({ col: 100, row: 200 });
        expect(out.itemSpec.params).toEqual({ gap: 0.4 });
        expect(data.center).toEqual({ col: 10, row: 20 });
        expect(out.parts[0].object.center).not.toBe(data.parts[0].object.center);
        expect(out.params).not.toBe(data.params);
    });

    it('refuses a foreign kind and a foreign version, and accepts an empty node list', () => {
        expect(ctx.skinParseDocument({
            kind: 'ui-editor-preset',
            version: 1
        })).toEqual({
            ok: false,
            status: 'Not a skin file'
        });
        expect(ctx.skinParseDocument({
            kind: 'skin',
            version: 2,
            nodes: []
        })).toEqual({
            ok: false,
            status: 'Unsupported skin version'
        });
        expect(ctx.skinParseDocument({
            kind: 'skin',
            version: 1,
            frame: { mode: 'scene' },
            nodes: []
        })).toEqual({
            ok: true,
            doc: {
                kind: 'skin',
                version: 1,
                frame: { mode: 'scene' },
                heatMap: {
                    diffusion: 9,
                    cooling: 0.08,
                    viewX: 30,
                    viewY: 35,
                    viewZ: 0
                },
                nodes: [],
                skipped: 0
            }
        });
        expect(ctx.skinEmptyDocument()).toEqual({
            kind: 'skin',
            version: 1,
            frame: { mode: 'scene' },
            heatMap: {
                diffusion: 9,
                cooling: 0.08,
                viewX: 30,
                viewY: 35,
                viewZ: 0
            },
            nodes: []
        });
    });

    it('omits a node that is missing a factory or names an unknown type', () => {
        const parsed = ctx.skinParseDocument({
            kind: 'skin',
            version: 1,
            nodes: [
                { factory: 'item', type: 'hot-ball', data: { name: 'Ball' } },
                { type: 'hot-rod' },
                { factory: 'item', type: 'nope' }
            ]
        });
        expect(parsed.ok).toBe(true);
        expect(parsed.doc.nodes).toEqual([
            { factory: 'item', type: 'hot-ball', data: { name: 'Ball' } }
        ]);
        expect(parsed.doc.skipped).toBe(2);
    });

    it('names the first coin Coin and the next Coin 2', () => {
        expect(ctx.skinUniqueName([], 'Coin')).toBe('Coin');
        expect(ctx.skinUniqueName([{ data: { name: 'Coin' } }], 'Coin')).toBe('Coin 2');
        expect(ctx.skinUniqueName([
            { name: 'Coin' },
            { data: { name: 'Coin 2' } }
        ], 'Coin')).toBe('Coin 3');
    });

    it('lists the elements and every registered composite', () => {
        const elements = ctx.skinElementTypes();
        expect(elements).toEqual([
            { factory: 'item', type: 'hot-ball', label: 'Ball' },
            { factory: 'item', type: 'hot-rod', label: 'Rod' },
            { factory: 'item', type: 'back-highlight', label: 'Highlight' },
            { factory: 'item', type: 'shard', label: 'Shard' },
            { factory: 'item', type: 'pointer', label: 'Pointer' },
            { factory: 'item', type: 'round', label: 'Round' },
            { factory: 'item', type: 'round-highlight', label: 'RoundHighlight' },
            { factory: 'item', type: 'hex', label: 'Hex' },
            { factory: 'item', type: 'hex-highlight', label: 'HexHighlight' },
            { factory: 'item', type: 'circle', label: 'Circle' },
            { factory: 'item', type: 'core', label: 'Core' },
            { factory: 'item', type: 'sheet', label: 'Sheet' },
            { factory: 'item', type: 'disk', label: 'Disk' },
            { factory: 'item', type: 'pawn', label: 'Pawn' },
            { factory: 'item', type: 'rook', label: 'Rook' },
            { factory: 'item', type: 'knight', label: 'Knight' },
            { factory: 'item', type: 'bishop', label: 'Bishop' },
            { factory: 'item', type: 'queen', label: 'Queen' },
            { factory: 'item', type: 'king', label: 'King' },
            { factory: 'item', type: 'search', label: 'Search' },
            { factory: 'item', type: 'done', label: 'Done' },
            { factory: 'item', type: 'lack', label: 'Lack' },
            { factory: 'item', type: 'history', label: 'History' },
            { factory: 'item', type: 'mine', label: 'Mine' }
        ]);
        elements.forEach((entry) => {
            expect(entry.label.length).toBeGreaterThan(0);
        });

        const expected = [
            ['prime', 'Prime', ctx.UiPrime],
            ['stone', 'Stone', ctx.HotMapUiStone],
            ['stonePrime', 'Stone Prime', ctx.HotMapUiStonePrime],
            ['scissor', 'Scissor', ctx.HotMapUiScissor],
            ['scissorsPrime', 'Scissors Prime', ctx.HotMapUiScissorsPrime],
            ['paper', 'Paper', ctx.HotMapUiPaper],
            ['diskStack', 'Disk Stack', ctx.HotMapUiNewPaper],
            ['paperPrime', 'Paper Prime', ctx.HotMapUiPaperPrime],
            ['cross', 'Cross', ctx.HotMapUiCross],
            ['amountIndicator', 'Amount', ctx.HmHorisontalAmountIndicator],
            ['verticalAmountIndicator', 'Amount V', ctx.HmVerticalAmountIndicator],
            ['verticalTableAmountIndicator', 'Amount Table', ctx.HmVerticalTableAmountIndicator],
            ['coin', 'Coin', ctx.HmCoin],
            ['coin1', 'Coin 1', ctx.HmCoin1],
            ['coin3', 'Coin 3', ctx.HmCoin3]
        ];
        const composites = ctx.skinCompositeTypes();
        expect(composites.map((entry) => entry.type)).toEqual(expected.map((row) => row[0]));
        composites.forEach((entry, index) => {
            expect(entry.factory).toBe('composite');
            expect(entry.label).toBe(expected[index][1]);
            expect(entry.label.length).toBeGreaterThan(0);
            expect(entry.tabs).toBe(expected[index][2].PROP_TABS);
            expect(Array.isArray(entry.tabs)).toBe(true);
            expect(entry.tabs.length).toBeGreaterThan(0);
            expect(ctx.skinPaletteEntry('composite', entry.type)).toEqual(entry);
        });
        expect(ctx.skinPaletteEntry('item', 'hot-ball')).toEqual(elements[0]);
        expect(ctx.skinPaletteEntry('item', 'nope')).toBeNull();
    });

    it('places a ball and a coin on the file cells and keeps a parts delta', () => {
        const heatMap = createHeatMap(ctx);
        const ballCell = { col: 22, row: 48 };
        const coinCell = { col: 70, row: 120 };
        const partDelta = { col: 4, row: -2 };
        const coinData = {
            name: 'Coin',
            center: { col: coinCell.col, row: coinCell.row },
            parts: [
                {
                    object: {
                        center: { col: partDelta.col, row: partDelta.row },
                        params: { radius: 3 }
                    }
                }
            ]
        };
        const created = ctx.applySkinNodes(heatMap, [
            {
                factory: 'item',
                type: 'hot-ball',
                data: {
                    name: 'Ball',
                    orbitCenter: { col: ballCell.col, row: ballCell.row }
                }
            },
            {
                factory: 'composite',
                type: 'coin',
                data: coinData
            }
        ]);
        expect(created).toHaveLength(2);
        expect(created[0].kind).toBe('hot-ball');
        expect(created[0].motion.orbitCenter).toEqual(ballCell);
        expect(created[1].kind).toBe('hm-coin');
        expect(created[1].center).toEqual(coinCell);
        expect(heatMap.field.cols).toBe(130);
        expect(heatMap.field.rows).toBe(281);

        const frameGeom = ctx.skinFrameGeometry({ mode: 'scene' });
        const fieldGeom = ctx.skinFieldGeometry({ mode: 'scene' });
        const shifted = ctx.skinShiftDocument(coinData, (col, row) => (
            ctx.skinFrameToField(frameGeom, fieldGeom, col, row)
        ));
        const back = ctx.skinShiftDocument(shifted, (col, row) => (
            ctx.skinFieldToFrame(frameGeom, fieldGeom, col, row)
        ));
        expect(shifted.center.col).not.toBeCloseTo(coinCell.col, 4);
        expect(back.parts[0].object.center).toEqual(partDelta);
        expect(back.parts[0].object.params).toEqual({ radius: 3 });
        expect(back.center.col).toBeCloseTo(coinCell.col, 8);
        expect(back.center.row).toBeCloseTo(coinCell.row, 8);
        expect(coinData.parts[0].object.center).toEqual(partDelta);
    });

    it('skips an unknown item and creates nothing', () => {
        const parsed = ctx.skinParseDocument({
            kind: 'skin',
            version: 1,
            nodes: [
                { factory: 'item', type: 'hot-ball' },
                { factory: 'item', type: 'nope' }
            ]
        });
        expect(parsed.ok).toBe(true);
        expect(parsed.doc.nodes).toEqual([
            { factory: 'item', type: 'hot-ball' }
        ]);
        expect(parsed.doc.skipped).toBe(1);

        const heatMap = createHeatMap(ctx);
        const before = heatMap.field.balls.length;
        const created = ctx.applySkinNodes(heatMap, [
            { factory: 'item', type: 'nope' }
        ]);
        expect(created).toEqual([]);
        expect(heatMap.field.balls.length).toBe(before);
    });

    it('mounts the five heat keys and the created nodes', () => {
        const host = createHeatMap(ctx);
        const mounted = ctx.mountSkin(host.scene, { x: 0, y: 0, width: 30, height: 24 }, {
            heatMap: {
                diffusion: 4,
                cooling: 0.8,
                viewX: 10,
                viewY: 15,
                viewZ: 5,
                showFrames: false,
                showMenuFrames: true
            },
            nodes: [
                {
                    factory: 'item',
                    type: 'hot-ball',
                    data: { orbitCenter: { col: 3, row: 4 } }
                },
                { factory: 'item', type: 'nope' }
            ]
        });
        expect(mounted.heatMap.field.cols).toBe(10);
        expect(mounted.heatMap.field.rows).toBe(8);
        expect(mounted.heatMap.field.hit).toBeNull();
        expect(mounted.heatMap.params.diffusion).toBe(4);
        expect(mounted.heatMap.params.cooling).toBe(0.8);
        expect(mounted.heatMap.params.viewX).toBe(10);
        expect(mounted.heatMap.params.viewY).toBe(15);
        expect(mounted.heatMap.params.viewZ).toBe(5);
        expect(mounted.heatMap.showFrames).toBe(true);
        expect(mounted.heatMap.showMenuFrames).toBe(false);
        expect(mounted.nodes).toHaveLength(1);
        expect(mounted.nodes[0].motion.orbitCenter).toEqual({ col: 3, row: 4 });

        let updates = 0;
        mounted.heatMap.update = () => {
            updates += 1;
        };
        mounted.setVisible(false);
        expect(mounted.heatMap.playing).toBe(false);
        expect(mounted.heatMap.field.view.visible).toBe(false);
        mounted.update(0, 16);
        expect(updates).toBe(0);
        mounted.setVisible(true);
        expect(mounted.heatMap.playing).toBe(true);
        expect(mounted.heatMap.field.view.visible).toBe(true);
        mounted.update(0, 16);
        expect(updates).toBe(1);
    });

    it('moves a copied element 5 cells right and 5 down', () => {
        expect(ctx.skinCopyNodeShift(undefined)).toEqual({
            start: { x: 5, y: 5 },
            end: { x: 5, y: 5 },
            time: 1,
            loop: true
        });
        expect(ctx.skinCopyNodeShift({
            start: { x: 6, y: 1 },
            end: { x: 2, y: -3 }
        })).toEqual({
            start: { x: 11, y: 6 },
            end: { x: 7, y: 2 },
            time: 1,
            loop: true
        });
        const heatMap = createHeatMap(ctx);
        const orbitCenter = { col: 22, row: 48 };
        const [original] = ctx.applySkinNodes(heatMap, [{
            factory: 'item',
            type: 'hot-ball',
            shift: { start: { x: 1, y: 2 }, end: { x: 4, y: 2 } },
            data: { name: 'Ball', orbitCenter: orbitCenter, params: { energy: 1.2 } }
        }]);
        const data = original.serialize();
        data.name = 'Ball copy';
        const [copy] = ctx.applySkinNodes(heatMap, [{
            factory: 'item',
            type: 'hot-ball',
            data: data,
            shift: ctx.skinCopyNodeShift(original.skinShift)
        }]);
        expect(copy.name).toBe('Ball copy');
        expect(copy.motion.orbitCenter).toEqual(orbitCenter);
        expect(copy.motion.params.energy).toBe(original.motion.params.energy);
        expect(copy.skinShift.start).toEqual({ x: 6, y: 7 });
        expect(copy.skinShift.end).toEqual({ x: 9, y: 7 });
        expect(copy.channels.combined().offset).toEqual({ col: 6, row: 7 });
    });

    it('copies a missing shift as zeros and keeps a still shift of 6, 0', () => {
        expect(ctx.skinCopyShift(undefined)).toEqual({
            start: { x: 0, y: 0 },
            end: { x: 0, y: 0 },
            time: 1,
            loop: true
        });
        expect(ctx.skinCopyShift({ start: { x: 'no', y: 2 } })).toEqual({
            start: { x: 0, y: 2 },
            end: { x: 0, y: 0 },
            time: 1,
            loop: true
        });
        expect(ctx.skinShiftBlock(undefined)).toBeNull();
        expect(ctx.skinShiftBlock({ start: { x: 0, y: 0 }, end: { x: 0, y: 0 } })).toBeNull();
        expect(ctx.skinShiftBlock({ start: { x: 6, y: 0 }, end: { x: 6, y: 0 } })).toEqual({
            start: { x: 6, y: 0 },
            end: { x: 6, y: 0 },
            time: 1,
            loop: true
        });
    });

    it('converts a center and leaves shift x and y where the file put them', () => {
        const frameGeom = ctx.skinFrameGeometry({ mode: 'scene' });
        const fieldGeom = ctx.skinFieldGeometry({ mode: 'scene' });
        const shifted = ctx.skinShiftDocument({
            center: { col: 10, row: 20 },
            shift: { start: { x: 8, y: 1 }, end: { x: 3, y: -4 } }
        }, (col, row) => ctx.skinFrameToField(frameGeom, fieldGeom, col, row));
        expect(shifted.center.col).not.toBeCloseTo(10, 4);
        expect(shifted.shift.start.x).toBe(8);
        expect(shifted.shift.end.y).toBe(-4);
    });

    it('leaves a ball with no shift on its orbit center and out of serialize', () => {
        const heatMap = createHeatMap(ctx);
        const orbitCenter = { col: 22, row: 48 };
        const created = ctx.applySkinNodes(heatMap, [{
            factory: 'item',
            type: 'hot-ball',
            data: { name: 'Ball', orbitCenter: orbitCenter }
        }]);
        expect(created[0].motion.orbitCenter).toEqual(orbitCenter);
        expect(created[0].channels.combined().offset).toEqual({ col: 0, row: 0 });
        const saved = created[0].serialize();
        expect(saved.shift).toBeUndefined();
        expect(saved.skinShift).toBeUndefined();
        expect(saved.orbitCenter).toEqual(orbitCenter);
    });

    it('holds a constant shift off the ball without moving the orbit center', () => {
        const heatMap = createHeatMap(ctx);
        const orbitCenter = { col: 22, row: 48 };
        const created = ctx.applySkinNodes(heatMap, [{
            factory: 'item',
            type: 'hot-ball',
            shift: { start: { x: 6, y: 2 }, end: { x: 6, y: 2 } },
            data: { orbitCenter: orbitCenter }
        }]);
        const ball = created[0];
        expect(ball.motion.orbitCenter).toEqual(orbitCenter);
        expect(ball.channels.combined().offset).toEqual({ col: 6, row: 2 });
        for (let i = 0; i < 20; i += 1) {
            ctx.skinAdvanceShifts([ball], 16);
        }
        expect(ball.channels.combined().offset).toEqual({ col: 6, row: 2 });
        expect(ball.motion.orbitCenter).toEqual(orbitCenter);
    });

    it('slides a ball toward the end shift and then back without writing the place', () => {
        const heatMap = createHeatMap(ctx);
        const orbitCenter = { col: 22, row: 48 };
        const created = ctx.applySkinNodes(heatMap, [{
            factory: 'item',
            type: 'hot-ball',
            shift: { start: { x: 0, y: 0 }, end: { x: 20, y: 0 } },
            data: { orbitCenter: orbitCenter }
        }]);
        const ball = created[0];
        const samples = [];
        for (let i = 0; i < 500; i += 1) {
            ctx.skinAdvanceShifts([ball], 16);
            if (i % 10 === 9) {
                samples.push(ball.channels.combined().offset.col);
            }
        }
        const peakIndex = samples.reduce((best, value, index) => (
            value > samples[best] ? index : best
        ), 0);
        expect(samples[0]).toBeLessThan(5);
        expect(samples[peakIndex]).toBeGreaterThan(15);
        expect(peakIndex).toBeGreaterThan(0);
        expect(peakIndex).toBeLessThan(samples.length - 1);
        expect(samples[samples.length - 1]).toBeLessThan(samples[peakIndex]);
        expect(ball.motion.orbitCenter).toEqual(orbitCenter);
        const saved = ball.serialize();
        expect(saved.orbitCenter).toEqual(orbitCenter);
        expect(saved.shift).toBeUndefined();
        expect(saved.skinShift).toBeUndefined();
    });

    it('reaches the end shift in the set time and holds there when loop is off', () => {
        expect(ctx.skinCopyShift({ time: 40, loop: false }).time).toBe(30);
        expect(ctx.skinCopyShift({ time: 40, loop: false }).loop).toBe(false);
        const heatMap = createHeatMap(ctx);
        const created = ctx.applySkinNodes(heatMap, [{
            factory: 'item',
            type: 'hot-ball',
            shift: { start: { x: 0, y: 0 }, end: { x: 20, y: 0 }, time: 1, loop: false },
            data: { orbitCenter: { col: 4, row: 4 } }
        }]);
        const ball = created[0];
        for (let i = 0; i < 70; i += 1) {
            ctx.skinAdvanceShifts([ball], 16);
        }
        expect(ball.channels.combined().offset.col).toBeCloseTo(20, 5);
        expect(ball.skinShift.phase).toBe('done');
        ctx.skinAdvanceShifts([ball], 16);
        expect(ball.channels.combined().offset.col).toBeCloseTo(20, 5);
        expect(ctx.skinShiftBlock(ball.skinShift)).toMatchObject({ time: 1, loop: false });
    });

    it('shifts a coin as one group and leaves the shift off its parts', () => {
        const heatMap = createHeatMap(ctx);
        const center = { col: 10, row: 12 };
        const created = ctx.applySkinNodes(heatMap, [{
            factory: 'composite',
            type: 'coin',
            shift: { start: { x: 5, y: -2 }, end: { x: 5, y: -2 } },
            data: { name: 'Coin', center: center }
        }]);
        const coin = created[0];
        expect(coin.center).toEqual(center);
        heatMap.update(0, 16);
        expect(coin.channels.combined().offset).toEqual({ col: 5, row: -2 });
        expect(coin.center).toEqual(center);
        expect(coin.parts.length).toBeGreaterThan(0);
        coin.parts.forEach((part) => {
            expect(part.object.skinShift).toBeUndefined();
        });
    });

    it('mounts a constant shift and does not advance it while the field is stopped', () => {
        const host = createHeatMap(ctx);
        const orbitCenter = { col: 3, row: 4 };
        const mounted = ctx.mountSkin(host.scene, { x: 0, y: 0, width: 30, height: 24 }, {
            nodes: [{
                factory: 'item',
                type: 'hot-ball',
                shift: { start: { x: 4, y: 0 }, end: { x: 4, y: 0 } },
                data: { orbitCenter: orbitCenter }
            }]
        });
        const ball = mounted.nodes[0];
        expect(ball.motion.orbitCenter).toEqual(orbitCenter);
        mounted.update(0, 16);
        expect(ball.channels.combined().offset).toEqual({ col: 4, row: 0 });

        const moving = ctx.mountSkin(host.scene, { x: 0, y: 0, width: 30, height: 24 }, {
            nodes: [{
                factory: 'item',
                type: 'hot-ball',
                shift: { start: { x: 0, y: 0 }, end: { x: 20, y: 0 } },
                data: { orbitCenter: orbitCenter }
            }]
        });
        const traveler = moving.nodes[0];
        moving.update(0, 16);
        const moved = traveler.channels.combined().offset.col;
        expect(moved).toBeGreaterThan(0);
        moving.setVisible(false);
        moving.update(0, 16);
        expect(traveler.channels.combined().offset.col).toBeCloseTo(moved, 8);
        expect(traveler.motion.orbitCenter).toEqual(orbitCenter);
    });

    it('mounts an authored window on the editor field and shows the frame', () => {
        const host = createHeatMap(ctx);
        const cell = { col: 4, row: 5 };
        const bounds = { x: 12, y: 20, width: 90, height: 48 };
        const mounted = ctx.mountSkin(host.scene, bounds, {
            frame: { mode: 'window', cols: 20, rows: 12 },
            heatMap: { diffusion: 4, cooling: 0.8, viewX: 10, viewY: 15, viewZ: 5 },
            nodes: [{
                factory: 'item',
                type: 'hot-ball',
                data: { orbitCenter: cell }
            }]
        });
        const geom = ctx.skinFieldGeometry({ mode: 'window', cols: 20, rows: 12 });
        const shifted = ctx.skinFrameToField(geom, geom, cell.col, cell.row);
        const view = mounted.heatMap.field.view;
        expect(mounted.heatMap.field.cols).toBe(geom.fieldCols);
        expect(mounted.heatMap.field.rows).toBe(geom.fieldRows);
        expect(mounted.heatMap.bounds).toEqual(bounds);
        expect(mounted.nodes[0].motion.orbitCenter.col).toBeCloseTo(shifted.col, 6);
        expect(mounted.nodes[0].motion.orbitCenter.row).toBeCloseTo(shifted.row, 6);
        expect(mounted.heatMap.field.viewFrame.cols).toBe(20);
        expect(mounted.heatMap.field.viewFrame.rows).toBe(12);
        expect(view.crop).toEqual({
            x: mounted.heatMap.field.viewFrame.col,
            y: mounted.heatMap.field.viewFrame.row,
            width: 20,
            height: 12
        });
        expect(view.displayWidth).toBeCloseTo(geom.fieldPxW * bounds.width / geom.framePxW, 6);
        expect(view.displayHeight).toBeCloseTo(geom.fieldPxH * bounds.height / geom.framePxH, 6);
        expect(view.x).toBe(bounds.x + bounds.width / 2);
        expect(view.y).toBe(bounds.y + bounds.height / 2);
        const edge = ctx.skinHeatCell(mounted.heatMap, bounds.x, bounds.y);
        expect(edge.col).toBeCloseTo(mounted.heatMap.field.viewFrame.col, 6);
        expect(edge.row).toBeCloseTo(mounted.heatMap.field.viewFrame.row, 6);
        expect(ctx.skinHeatSpan(mounted.heatMap, bounds.width, 'col')).toBeCloseTo(19, 6);
    });
});
