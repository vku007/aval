import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { createHeatMap, loadHeat, SITE_ROOT } from './harness.js';

function loadScene(ctx) {
    ctx.Phaser.Scene = class Scene {};
    const source = fs.readFileSync(
        path.join(SITE_ROOT, 'js/scenes/BlitzGameScene.js'),
        'utf8'
    );
    vm.runInContext(
        `${source}\n;globalThis.BlitzGameScene = BlitzGameScene;\nglobalThis.localAdvancedPanelBoxes = localAdvancedPanelBoxes;\nglobalThis.localAdvancedHealthLayout = localAdvancedHealthLayout;\nglobalThis.scalePlayerComposite = scalePlayerComposite;\nglobalThis.PLAYER_COMPOSITE_SCALE = PLAYER_COMPOSITE_SCALE;\nglobalThis.enemyInventoryStorageSpec = enemyInventoryStorageSpec;\nglobalThis.resolveInventoryGrids = resolveInventoryGrids;`,
        ctx,
        { filename: 'BlitzGameScene.js' }
    );
}

function advancedStart(enemyItems) {
    return {
        payload: {
            playerContext: {
                inventory: {
                    items: {
                        stones: 21,
                        scissors: 12,
                        papers: 12,
                        NA_effect_stone: 3,
                        NA_effect_scissors: 2,
                        NA_effect_papers: 5,
                        NT_effect: 3
                    }
                }
            },
            enemyContext: enemyItems
                ? { inventory: { items: enemyItems } }
                : {}
        }
    };
}

const NPC_START = {
    stones: 21,
    scissors: 12,
    papers: 12,
    NA_effect_stone: 3,
    NA_effect_scissors: 2,
    NA_effect_papers: 5,
    NT_effect: 3
};

function fill(group, count) {
    for (let index = 0; index < count; index += 1) {
        group.addItem({ animate: false });
    }
}

function box(boxes, label) {
    return boxes.find((item) => item.label === label);
}

describe('enemy storage indicators', () => {
    it('gives the enemy band the same panels as the player inventory', () => {
        const ctx = loadHeat();
        loadScene(ctx);
        const boxes = ctx.localAdvancedPanelBoxes(390, 844);
        const enemyBand = box(boxes, 'enemy_inventory');
        const playerBand = box(boxes, 'inventory');
        const reveal = box(boxes, 'enemy_data');
        expect(enemyBand.height).toBe(playerBand.height);
        expect(playerBand.height).toBeCloseTo(844 * 0.075, 5);
        expect(reveal.y).toBe(enemyBand.y + enemyBand.height);
        expect(reveal.height).toBeCloseTo(844 * 0.3, 5);
        expect(box(boxes, 'score').height).toBeCloseTo(60, 5);
        expect(box(boxes, 'current turn').height).toBeCloseTo(844 * (0.55 - (60 + 22) / 844), 5);
        expect(box(boxes, 'info').height).toBeCloseTo(22, 5);
        expect(box(boxes, 'info').y).toBeCloseTo(box(boxes, 'current turn').y + box(boxes, 'current turn').height, 5);
        expect(playerBand.y).toBeCloseTo(box(boxes, 'info').y + box(boxes, 'info').height, 5);
        expect(box(boxes, 'footer')).toBeUndefined();
        expect(playerBand.y + playerBand.height).toBeCloseTo(844, 5);
        const score = box(boxes, 'score');
        const heatMap = createHeatMap(ctx);
        const health = ctx.localAdvancedHealthLayout(score, 3, heatMap);
        expect(health.hot).toBe(0.5);
        expect(health.cool).toBe(0.4);
        expect(health.right).toBeLessThanOrEqual(390 - 60 - 16);
        expect(health.cellH).toBeGreaterThan(4);
        [
            ['enemy_stone_storage_panel', 'stone_storage_panel'],
            ['enemy_scissors_storage_panel', 'scissors_storage_panel'],
            ['enemy_paper_storage_panel', 'paper_storage_panel'],
            ['enemy_NT_effects_panel', 'NT_effects_panel']
        ].forEach(([enemyLabel, playerLabel]) => {
            const enemy = box(boxes, enemyLabel);
            const player = box(boxes, playerLabel);
            expect(enemy.width).toBe(player.width);
            expect(enemy.height).toBe(player.height);
        });
    });

    it('draws the player composites at 75 percent of the default size', () => {
        const ctx = loadHeat();
        loadScene(ctx);
        const heatMap = createHeatMap(ctx);
        const stone = new ctx.HotMapUiStone(heatMap);
        const enemy = new ctx.HotMapUiStone(heatMap);
        ctx.scalePlayerComposite(stone);
        expect(ctx.PLAYER_COMPOSITE_SCALE).toBe(0.75);
        expect(stone.ballInit.radius).toBeCloseTo(enemy.ballInit.radius * 0.75, 5);
        expect(stone.ballInit.orbitRadius).toBeCloseTo(enemy.ballInit.orbitRadius * 0.75, 5);
        const paper = new ctx.HotMapUiNewPaper(heatMap);
        const paperDefault = paper.sheetInit.radTo;
        ctx.scalePlayerComposite(paper);
        expect(paper.sheetInit.radTo).toBeCloseTo(paperDefault * 0.75, 5);
        expect(paper.distance).toBeCloseTo(6 * 0.75, 5);
    });

    it('shows the NPC stacks as stored and leaves them unselected', () => {
        const ctx = loadHeat();
        loadScene(ctx);
        const heatMap = createHeatMap(ctx);
        const boxes = ctx.localAdvancedPanelBoxes(390, 844);
        const scene = Object.create(ctx.BlitzGameScene.prototype);
        scene.heatMap = heatMap;
        scene.panelBoxes = boxes;
        scene.stone = new ctx.HotMapUiStone(heatMap);
        scene.scissor = new ctx.HotMapUiScissor(heatMap);
        scene.paper = new ctx.HotMapUiNewPaper(heatMap);
        scene.selectedEffects = [];
        scene.gameData = advancedStart(NPC_START);
        scene.createStoneStorageIndicators(box(boxes, 'stone_storage_panel'));
        scene.createEnemyInventoryReadout(boxes);

        const stones = scene.enemyStonesIndicator;
        const effects = scene.enemyStoneNaIndicator;
        expect(stones).toBeInstanceOf(ctx.HmVerticalTableAmountIndicator);
        expect(stones.columns).toBe(4);
        expect(stones.rows).toBe(6);
        expect(stones.direction).toBe('desc');
        expect(stones.shape).toBe('rectangle');
        expect(stones.maxAmount).toBe(24);
        expect(stones.items).toHaveLength(24);
        expect(stones.stored).toBe(21);
        expect(stones.selected).toBe(0);
        expect(stones.name).toBe('Enemy Stones');
        expect(stones.items[0].emitter.current.height).toBeCloseTo(1, 5);
        expect(stones.items[0].emitter.current.width).toBeCloseTo(3, 5);
        expect(scene.stonesIndicator.items[0].emitter.current.height).toBeCloseTo(1, 5);
        expect(scene.stonesIndicator.items[0].emitter.current.width).toBeCloseTo(3, 5);

        const span = heatMap.field.cols - 1;
        const cells = (pixels) => (pixels / heatMap.bounds.width) * span;
        const stonePanel = box(boxes, 'enemy_stone_storage_panel');
        expect(effects.columns).toBe(2);
        expect(effects.direction).toBe('asc');
        expect(effects.shape).toBe('round');
        expect(effects.maxAmount).toBe(8);
        expect(effects.stored).toBe(3);
        expect(effects.selected).toBe(0);
        expect(effects.name).toBe('Enemy NA Stones');
        expect(effects.width).toBeCloseTo(cells(stonePanel.width * 0.24), 5);
        expect(effects.items[0].emitter.center.col).toBeCloseTo(effects.items[1].emitter.center.col, 5);
        expect(effects.items[4].emitter.center.col).toBeGreaterThan(effects.items[0].emitter.center.col);

        expect(scene.enemyScissorsIndicator.stored).toBe(12);
        expect(scene.enemyScissorsIndicator.selected).toBe(0);
        expect(scene.enemyScissorsIndicator.shape).toBe('rectangle');
        expect(scene.enemyScissorsNaIndicator.stored).toBe(2);
        expect(scene.enemyScissorsNaIndicator.columns).toBe(2);
        expect(scene.enemyScissorsNaIndicator.maxAmount).toBe(8);
        expect(scene.enemyPapersIndicator.stored).toBe(12);
        expect(scene.enemyPapersIndicator.columns).toBe(4);
        expect(scene.enemyPapersNaIndicator.stored).toBe(5);
        expect(scene.enemyPapersNaIndicator.shape).toBe('round');
        expect(scene.enemyScissorsIndicator.center.col).toBeGreaterThan(stones.center.col);
        expect(scene.enemyPapersIndicator.center.col).toBeGreaterThan(scene.enemyScissorsIndicator.center.col);

        const nt = scene.enemyNtEffectsIndicator;
        expect(nt).toBeInstanceOf(ctx.HmVerticalTableAmountIndicator);
        expect(nt.name).toBe('Enemy NT Effects');
        expect(nt.columns).toBe(2);
        expect(nt.direction).toBe('asc');
        expect(nt.shape).toBe('round');
        expect(nt.maxAmount).toBe(6);
        expect(nt.stored).toBe(3);
        expect(nt.selected).toBe(0);
        const ntPanel = box(boxes, 'enemy_NT_effects_panel');
        expect(nt.width).toBeCloseTo(cells(ntPanel.width - 8), 5);
        expect(nt.items[0].emitter.center.col).toBeCloseTo(nt.items[2].emitter.center.col, 5);
        expect(nt.items[3].emitter.center.col).toBeGreaterThan(nt.items[0].emitter.center.col);

        fill(scene.stone, 3);
        scene.selectedEffects = ['NegateSize'];
        scene.stoneCountText = { setVisible() {}, setText() {}, setFont() {}, width: 0 };
        scene.stoneNaText = { setVisible() {}, setText() {}, setFont() {}, width: 0 };
        scene.scissorsCountText = { setVisible() {}, setText() {}, setFont() {}, width: 0 };
        scene.scissorsNaText = { setVisible() {}, setText() {}, setFont() {}, width: 0 };
        scene.paperCountText = { setVisible() {}, setText() {}, setFont() {}, width: 0 };
        scene.paperNaText = { setVisible() {}, setText() {}, setFont() {}, width: 0 };
        scene.ntEffectText = { setVisible() {}, setText() {}, setFont() {}, width: 0, panelBox: box(boxes, 'NT_effects_panel') };
        scene.createStorageIndicators(box(boxes, 'scissors_storage_panel'), {
            itemKey: 'scissors',
            effectKey: 'NA_effect_scissors',
            compositeKey: 'scissor',
            countText: 'scissorsCountText',
            naText: 'scissorsNaText',
            itemsName: 'scissorsIndicator',
            effectsName: 'scissorsNaIndicator',
            itemsLabel: 'Scissors',
            effectsLabel: 'NA Scissors'
        });
        scene.createStorageIndicators(box(boxes, 'paper_storage_panel'), {
            itemKey: 'papers',
            effectKey: 'NA_effect_papers',
            compositeKey: 'paper',
            countText: 'paperCountText',
            naText: 'paperNaText',
            itemsName: 'paperIndicator',
            effectsName: 'paperNaIndicator',
            itemsLabel: 'Papers',
            effectsLabel: 'NA Papers'
        });
        scene.createNtEffectsIndicator(box(boxes, 'NT_effects_panel'));
        scene.syncStoneStorageIndicators();
        scene.syncEnemyStorageIndicators();
        expect(scene.stonesIndicator.selected).toBe(3);
        expect(scene.stoneNaIndicator.selected).toBe(1);
        expect(stones.selected).toBe(0);
        expect(effects.selected).toBe(0);
        expect(scene.enemyScissorsIndicator.selected).toBe(0);
        expect(scene.enemyScissorsNaIndicator.selected).toBe(0);
        expect(scene.enemyPapersIndicator.selected).toBe(0);
        expect(scene.enemyPapersNaIndicator.selected).toBe(0);
        expect(nt.selected).toBe(0);

        scene.gameData = advancedStart({
            stones: 18,
            scissors: 12,
            papers: 12,
            NA_effect_stone: 3,
            NA_effect_scissors: 2,
            NA_effect_papers: 5,
            NT_effect: 2
        });
        scene.syncEnemyStorageIndicators();
        expect(stones.stored).toBe(18);
        expect(stones.selected).toBe(0);
        expect(nt.stored).toBe(2);
        expect(nt.selected).toBe(0);

        scene.gameData = advancedStart(null);
        scene.syncEnemyStorageIndicators();
        expect(stones.stored).toBe(0);
        expect(effects.stored).toBe(0);
        expect(scene.enemyScissorsIndicator.stored).toBe(0);
        expect(scene.enemyPapersIndicator.stored).toBe(0);
        expect(scene.enemyPapersNaIndicator.stored).toBe(0);
        expect(nt.stored).toBe(0);
        expect(stones.selected).toBe(0);
    });

    it('uses a separate item grid for the player and the enemy', () => {
        const ctx = loadHeat();
        loadScene(ctx);
        const resolved = ctx.resolveInventoryGrids({
            player: { items: { columns: 3, rows: 5 } },
            enemy: { items: { columns: 13, rows: 4 }, na: { columns: 2.5, rows: 3 } }
        });
        expect(resolved.player.items).toEqual({ columns: 3, rows: 5 });
        expect(resolved.player.na).toEqual({ columns: 2, rows: 4 });
        expect(resolved.player.nt).toEqual({ columns: 2, rows: 3 });
        expect(resolved.enemy.items).toEqual({ columns: 4, rows: 6 });
        expect(resolved.enemy.na).toEqual({ columns: 2, rows: 4 });
        expect(resolved.enemy.nt).toEqual({ columns: 2, rows: 3 });

        const heatMap = createHeatMap(ctx);
        const boxes = ctx.localAdvancedPanelBoxes(390, 844);
        const scene = Object.create(ctx.BlitzGameScene.prototype);
        scene.heatMap = heatMap;
        scene.inventoryGrids = {
            player: { items: { columns: 3, rows: 5 } },
            enemy: { items: { columns: 2, rows: 4 } }
        };
        scene._showInventorySelection = false;
        scene.selectedEffects = [];
        scene.gameData = advancedStart(NPC_START);
        scene.createStoneStorageIndicators(box(boxes, 'stone_storage_panel'));
        scene.createNtEffectsIndicator(box(boxes, 'NT_effects_panel'));
        scene.createEnemyInventoryReadout(boxes);
        scene.syncStoneStorageIndicators();
        scene.syncEnemyStorageIndicators();

        expect(scene.stonesIndicator.columns).toBe(3);
        expect(scene.stonesIndicator.rows).toBe(5);
        expect(scene.stonesIndicator.maxAmount).toBe(15);
        expect(scene.stonesIndicator.items).toHaveLength(15);
        expect(scene.stonesIndicator.stored).toBe(15);
        expect(scene.stoneNaIndicator.columns).toBe(2);
        expect(scene.stoneNaIndicator.rows).toBe(4);
        expect(scene.stoneNaIndicator.maxAmount).toBe(8);
        expect(scene.ntEffectsIndicator.columns).toBe(2);
        expect(scene.ntEffectsIndicator.rows).toBe(3);
        expect(scene.ntEffectsIndicator.maxAmount).toBe(6);

        const enemyStones = scene.enemyStonesIndicator;
        expect(enemyStones.columns).toBe(2);
        expect(enemyStones.rows).toBe(4);
        expect(enemyStones.maxAmount).toBe(8);
        expect(enemyStones.stored).toBe(8);
        expect(enemyStones.selected).toBe(0);
        expect(scene.enemyStoneNaIndicator.columns).toBe(2);
        expect(scene.enemyStoneNaIndicator.rows).toBe(4);
        expect(scene.enemyStoneNaIndicator.maxAmount).toBe(8);
        expect(scene.enemyNtEffectsIndicator.columns).toBe(2);
        expect(scene.enemyNtEffectsIndicator.rows).toBe(3);
        expect(scene.enemyNtEffectsIndicator.maxAmount).toBe(6);
        expect(scene.enemyNtEffectsIndicator.selected).toBe(0);
    });
});
