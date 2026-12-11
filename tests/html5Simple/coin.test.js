import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createHeatMap, loadHeat, SITE_ROOT } from './harness.js';

function settle(heatMap, frames) {
    const count = frames || 50;
    for (let frame = 0; frame < count; frame += 1) {
        heatMap.field.update(frame * (1000 / 60), 1000 / 60);
    }
}

function samePoint(a, b) {
    expect(a.col).toBeCloseTo(b.col, 5);
    expect(a.row).toBeCloseTo(b.row, 5);
}

function stamped(round) {
    const field = round.emitter.field;
    field.src.fill(0);
    round.emitter.stamp(field.src);
    return field.src;
}

describe('HmCoin', () => {
    it('keeps one glisten round and a prime circle on the coin center', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const coin = new ctx.HmCoin(heatMap, {
            name: 'Coin',
            center: { col: 90, row: 96 },
            animate: false
        });
        expect(coin.kind).toBe('hm-coin');
        expect(coin.circle.kind).toBe('circle');
        expect(coin.item.kind).toBe('glisten-round');
        const file = JSON.parse(fs.readFileSync(path.join(SITE_ROOT, 'resources/coin2.json'), 'utf8'));
        const entry = file.coins[0];
        expect(coin.item.emitter.direction).toBe(entry.item.direction);
        expect(coin.item.emitter.glistenOn).toBe(entry.item.glistenOn !== false);
        expect(coin.item.emitter.cycling).toBe(entry.item.cycling !== false);
        expect(coin.item.emitter.from).toMatchObject(entry.item.from);
        expect(coin.item.emitter.to).toMatchObject(entry.item.to);
        expect(coin.item.emitter.params.glistenSpeed).toBe(entry.item.params.glistenSpeed);
        expect(coin.item.emitter.params.glistenDelay).toBe(entry.item.params.glistenDelay);
        expect(coin.item.emitter.params.glistenPower).toBe(entry.item.params.glistenPower);
        expect(coin.circle.emitter.cycling).toBe(entry.circle.cycling !== false);
        expect(coin.circle.emitter.from).toMatchObject(entry.circle.from);
        expect(coin.circle.emitter.to).toMatchObject(entry.circle.to);
        expect(coin.circle.emitter.params.glistenPower).toBe(entry.circle.params.glistenPower);
        samePoint(coin.circle.emitter.center, coin.center);
        samePoint(coin.item.emitter.center, coin.center);
        expect(ctx.createComposite('coin', heatMap, { animate: false }).kind).toBe('hm-coin');
    });

    it('loads coin3.json into HmCoin3 and leaves HmCoin on coin2', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const file = JSON.parse(fs.readFileSync(path.join(SITE_ROOT, 'resources/coin3.json'), 'utf8'));
        const entry = file.coins[0];
        const coin = new ctx.HmCoin3(heatMap, {
            center: { col: 90, row: 96 },
            animate: false
        });
        expect(coin).toBeInstanceOf(ctx.HmCoin);
        expect(coin.kind).toBe('hm-coin3');
        expect(coin.item.emitter.direction).toBe(entry.item.direction);
        expect(coin.item.emitter.from).toMatchObject(entry.item.from);
        expect(coin.item.emitter.to).toMatchObject(entry.item.to);
        expect(coin.item.emitter.params.glistenSpeed).toBe(entry.item.params.glistenSpeed);
        expect(coin.item.emitter.params.glistenPower).toBe(entry.item.params.glistenPower);
        expect(coin.circle.emitter.from).toMatchObject(entry.circle.from);
        expect(coin.circle.emitter.params.glistenSpeed).toBe(entry.circle.params.glistenSpeed);
        samePoint(coin.center, { col: 90, row: 96 });
        samePoint(coin.item.emitter.center, coin.center);
        const older = new ctx.HmCoin(heatMap, { animate: false });
        expect(older.item.emitter.direction).not.toBe(coin.item.emitter.direction);
        expect(ctx.createComposite('coin3', heatMap, { animate: false }).kind).toBe('hm-coin3');
    });

    it('loads coin1.json into HmCoin1', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const file = JSON.parse(fs.readFileSync(path.join(SITE_ROOT, 'resources/coin1.json'), 'utf8'));
        const entry = file.coins[0];
        const coin = new ctx.HmCoin1(heatMap, {
            center: { col: 50, row: 40 },
            animate: false
        });
        expect(coin).toBeInstanceOf(ctx.HmCoin);
        expect(coin.kind).toBe('hm-coin1');
        expect(coin.item.emitter.direction).toBe(entry.item.direction);
        expect(coin.item.emitter.from).toMatchObject(entry.item.from);
        expect(coin.item.emitter.to).toMatchObject(entry.item.to);
        expect(coin.item.emitter.params.glistenSpeed).toBe(entry.item.params.glistenSpeed);
        expect(coin.item.emitter.params.glistenPower).toBe(entry.item.params.glistenPower);
        expect(coin.circle.emitter.from).toMatchObject(entry.circle.from);
        expect(coin.circle.emitter.params.glistenSpeed).toBe(entry.circle.params.glistenSpeed);
        expect(coin.circle.emitter.params.glistenPower).toBe(entry.circle.params.glistenPower);
        samePoint(coin.center, { col: 50, row: 40 });
        samePoint(coin.item.emitter.center, coin.center);
        expect(ctx.createComposite('coin1', heatMap, { animate: false }).kind).toBe('hm-coin1');
    });

    it('refuses a second round and leaves the circle when the round is removed', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const coin = new ctx.HmCoin(heatMap, { animate: false });
        const circle = coin.circle;
        const round = coin.item;
        expect(coin.addItem()).toBeNull();
        expect(coin.removeItem()).toBe(round);
        settle(heatMap);
        expect(coin.item).toBeNull();
        expect(coin.circle).toBe(circle);
        const restored = coin.addItem({ animate: false });
        expect(restored.kind).toBe('glisten-round');
        expect(coin.addItem()).toBeNull();
        samePoint(restored.emitter.center, coin.center);
        samePoint(coin.circle.emitter.center, coin.center);
    });

    it('moves the circle and the round together', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const coin = new ctx.HmCoin(heatMap, {
            center: { col: 90, row: 96 },
            animate: false
        });
        coin.retarget({ col: 40, row: 30 });
        samePoint(coin.center, { col: 40, row: 30 });
        samePoint(coin.circle.emitter.center, coin.center);
        samePoint(coin.circle.emitter.target, coin.center);
        samePoint(coin.item.emitter.center, coin.center);
        samePoint(coin.item.emitter.target, coin.center);
    });

    it('sets the glisten direction and keeps it on the saved round', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const coin = new ctx.HmCoin(heatMap, { animate: false });
        expect(coin.setParam('item_direction', 90)).toBe(90);
        expect(coin.item.emitter.direction).toBe(90);
        expect(coin.nudgeParam('item_direction', 1)).toBe(105);
        const saved = coin.serialize();
        expect(saved.item.direction).toBe(105);
        const copy = new ctx.HmCoin(heatMap, { animate: false });
        copy.applySerialized(saved);
        expect(copy.item.emitter.direction).toBe(105);
        expect(copy.nudgeParam('item_direction', -1)).toBe(90);
        coin.removeItem();
        settle(heatMap);
        expect(coin.item).toBeNull();
        expect(coin.setParam('item_direction', 180)).toBe(180);
        const again = coin.addItem({ animate: false });
        expect(again.emitter.direction).toBe(180);
    });

    it('scales an HmCoin into the copper picture', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const host = { stoneMap: heatMap, stone: null };
        ctx.CopperCoinResultBar.prototype.composeMark.call(host, heatMap.field);
        const scale = 30 / 48;
        expect(host.stone.kind).toBe('hm-coin');
        expect(host.stone.circle.emitter.from.outer).toBeCloseTo(48 * scale, 5);
        expect(host.stone.circle.emitter.from.inner).toBe(28);
        expect(host.stone.item.kind).toBe('glisten-round');
        expect(host.stone.item.emitter.from.radius).toBe(28);
        expect(host.stone.item.emitter.direction).toBe(255);
        samePoint(host.stone.circle.emitter.center, host.stone.center);
        samePoint(host.stone.item.emitter.center, host.stone.center);
    });

    it('scales an HmCoin3 into the gold picture', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const host = { stoneMap: heatMap, stone: null };
        ctx.GoldCoinResultBar.prototype.composeMark.call(host, heatMap.field);
        const scale = 30 / 48;
        expect(host.stone.kind).toBe('hm-coin3');
        expect(host.stone).toBeInstanceOf(ctx.HmCoin3);
        expect(host.stone.circle.emitter.from.outer).toBeCloseTo(48 * scale, 5);
        expect(host.stone.circle.emitter.from.inner).toBe(28);
        expect(host.stone.item.kind).toBe('glisten-round');
        expect(host.stone.item.emitter.from.radius).toBe(28);
        expect(host.stone.item.emitter.direction).toBe(225);
        expect(ctx.GoldCoinResultBar.pictureFilter).toBeUndefined();
        samePoint(host.stone.circle.emitter.center, host.stone.center);
        samePoint(host.stone.item.emitter.center, host.stone.center);
    });

    it('scales an HmCoin1 into the silver picture and keeps only brightness', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const host = { stoneMap: heatMap, stone: null };
        ctx.SilverCoinResultBar.prototype.composeMark.call(host, heatMap.field);
        const scale = 30 / 48;
        expect(host.stone.kind).toBe('hm-coin1');
        expect(host.stone).toBeInstanceOf(ctx.HmCoin1);
        expect(host.stone.circle.emitter.from.outer).toBeCloseTo(48 * scale, 5);
        expect(host.stone.circle.emitter.from.inner).toBe(28);
        expect(host.stone.item.emitter.from.radius).toBe(30);
        expect(host.stone.item.emitter.to.radius).toBe(28);
        expect(host.stone.item.emitter.direction).toBe(60);
        expect(ctx.SilverCoinResultBar.pictureFilter).toBe('brightness');
        expect(ctx.CopperCoinResultBar.pictureFilter).toBeUndefined();
        samePoint(host.stone.item.emitter.center, host.stone.center);
        const data = new Uint8ClampedArray([200, 80, 20, 255, 0, 0, 0, 0]);
        ctx.resultPictureKeepBrightness(data);
        const brightness = Math.round(200 * 0.2126 + 80 * 0.7152 + 20 * 0.0722);
        expect(data[0]).toBe(brightness);
        expect(data[1]).toBe(brightness);
        expect(data[2]).toBe(brightness);
        expect(data[3]).toBe(255);
        expect(data[4]).toBe(0);
        expect(data[7]).toBe(0);
    });
});

describe('GlistenRound', () => {
    it('sweeps the glisten across the disk along the set direction', () => {
        const ctx = loadHeat();
        const heatMap = createHeatMap(ctx);
        const round = new ctx.GlistenRound(heatMap, {
            from: { radius: 24, heat: 0.15 },
            to: { radius: 24, heat: 0.15 },
            glistenOn: true,
            direction: 0,
            params: { glistenPower: 1 }
        });
        const center = round.emitter.center;
        const cols = round.emitter.cols;
        const midCol = Math.round(center.col);
        const midRow = Math.round(center.row);
        const at = (grid, col) => grid[midRow * cols + col];
        round.emitter.glisten = 0;
        round.emitter.glistenPhase = 'run';
        const towardRight = stamped(round);
        expect(at(towardRight, midCol - 16)).toBeGreaterThan(at(towardRight, midCol + 16));
        round.emitter.setParam('direction', 180);
        const towardLeft = stamped(round);
        expect(at(towardLeft, midCol + 16)).toBeGreaterThan(at(towardLeft, midCol - 16));
    });
});
