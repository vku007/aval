import { describe, expect, it } from 'vitest';
import { FIELD_BOUNDS, createHeatMap, loadHeat } from './harness.js';

const ctx = loadHeat();

function jsonCache(files) {
    return {
        exists(key) {
            return Object.prototype.hasOwnProperty.call(files, key);
        },
        get(key) {
            return files[key];
        }
    };
}

function ballSkin(cell, extraNodes) {
    return {
        kind: 'skin',
        version: 1,
        frame: { mode: 'scene' },
        heatMap: {
            diffusion: 4,
            cooling: 0.8,
            viewX: 10,
            viewY: 15,
            viewZ: 5
        },
        nodes: [
            {
                factory: 'item',
                type: 'hot-ball',
                data: {
                    name: 'Ball',
                    orbitCenter: { col: cell.col, row: cell.row }
                }
            }
        ].concat(extraNodes || [])
    };
}

function readHolder(name, file, config) {
    const holder = new ctx.SkinHolder(null, Object.assign({ name: name }, config));
    const files = {};
    files[holder.cacheKey()] = file;
    const scene = {
        cache: { json: jsonCache(files) },
        load: {
            calls: [],
            json(key, url) {
                this.calls.push({ key: key, url: url });
            }
        }
    };
    return { holder, scene, files };
}

function withWarn(fn) {
    const warnings = [];
    const warn = console.warn;
    console.warn = (...args) => {
        warnings.push(args.map((part) => String(part)).join(' '));
    };
    try {
        fn();
    } finally {
        console.warn = warn;
    }
    return warnings;
}

describe('skin holder', () => {
    it('attach sets scene.skinHolder, scene.isSkinned, and windowSkins', () => {
        const scene = {};
        const holder = ctx.SkinHolder.attach(scene, {
            name: 'MenuScene',
            skinned: true
        });
        expect(scene.skinHolder).toBe(holder);
        expect(holder).toBeInstanceOf(ctx.SkinHolder);
        expect(scene.isSkinned).toBe(true);
        expect(scene.windowSkins).toEqual({});
        expect(holder.name).toBe('MenuScene');
        expect(holder.version).toBe(1);
        expect(holder.kind).toBe('scene');
        expect(holder.fitRods).toBe(false);
        expect(holder.doc).toBeNull();
        expect(holder.mounted).toBeNull();
        expect(holder.path).toBe('resources/skins/MenuScene1skin.json');
        expect(holder.cacheKey()).toBe('MenuScene1skin');

        const windows = { shop: {} };
        const map = { windowSkins: windows };
        const mapHolder = ctx.SkinHolder.attach(map, {
            name: 'CampaignMapScene',
            version: 2,
            kind: 'window',
            fitRods: true
        });
        expect(map.skinHolder).toBe(mapHolder);
        expect(map.isSkinned).toBe(false);
        expect(map.windowSkins).toBe(windows);
        expect(mapHolder.path).toBe('resources/skins/CampaignMapScene2skin.json');
        expect(mapHolder.kind).toBe('window');
        expect(mapHolder.fitRods).toBe(true);

        const shop = new ctx.SkinHolder(map, {
            name: 'CampaignMapSceneShop',
            kind: 'window',
            fitRods: true
        });
        expect(shop.path).toBe('resources/skins/CampaignMapSceneShop1skin.json');
        expect(shop.cacheKey()).toBe('CampaignMapSceneShop1skin');
        expect(shop.fitRods).toBe(true);
    });

    it('preloads the cache key once and skips a key that is already loaded', () => {
        const holder = new ctx.SkinHolder(null, { name: 'MenuScene' });
        const scene = {
            cache: { json: jsonCache({}) },
            load: {
                calls: [],
                json(key, url) {
                    this.calls.push({ key: key, url: url });
                }
            }
        };
        holder.preload(null);
        holder.preload({});
        holder.preload(scene);
        expect(scene.load.calls).toEqual([
            {
                key: 'MenuScene1skin',
                url: 'resources/skins/MenuScene1skin.json?v=6'
            }
        ]);
        scene.cache.json = jsonCache({ MenuScene1skin: { kind: 'skin', version: 1, nodes: [] } });
        holder.preload(scene);
        expect(scene.load.calls).toHaveLength(1);
    });

    it('read of a document with kind other than skin leaves doc null', () => {
        const { holder, scene } = readHolder('MenuScene', {
            kind: 'ui-editor-preset',
            version: 1
        });
        const warnings = withWarn(() => {
            holder.read(scene);
        });
        expect(holder.doc).toBeNull();
        expect(warnings).toHaveLength(1);
        expect(warnings[0]).toContain(holder.path);
        expect(warnings[0]).toContain('Not a skin file');

        const missing = new ctx.SkinHolder(null, { name: 'MenuScene' });
        const empty = {
            cache: {
                json: {
                    exists() {
                        return false;
                    },
                    get() {
                        return null;
                    }
                }
            }
        };
        const missingWarnings = withWarn(() => {
            expect(() => missing.read(empty)).not.toThrow();
            expect(() => missing.read(null)).not.toThrow();
        });
        expect(missing.doc).toBeNull();
        expect(missingWarnings.length).toBeGreaterThan(0);
        expect(missingWarnings[0]).toContain(missing.path);
    });

    it('read of a valid one-ball skin sets doc', () => {
        const cell = { col: 22, row: 48 };
        const { holder, scene } = readHolder('MenuScene', ballSkin(cell));
        const warnings = withWarn(() => {
            holder.read(scene);
        });
        expect(warnings).toEqual([]);
        expect(holder.doc).not.toBeNull();
        expect(holder.doc.kind).toBe('skin');
        expect(holder.doc.version).toBe(1);
        expect(holder.doc.nodes).toHaveLength(1);
        expect(holder.doc.nodes[0].type).toBe('hot-ball');
        expect(holder.doc.nodes[0].data.orbitCenter).toEqual(cell);
        expect(holder.doc.heatMap).toEqual({
            diffusion: 4,
            cooling: 0.8,
            viewX: 10,
            viewY: 15,
            viewZ: 5
        });
    });

    it('mount on a heat-map scene keeps the ball center in frame cells', () => {
        const cell = { col: 22, row: 48 };
        const { holder, scene: cacheScene } = readHolder('MenuScene', ballSkin(cell));
        const host = createHeatMap(ctx);
        const scene = host.scene;
        scene.cache = cacheScene.cache;
        const depths = [];
        const addImage = scene.add.image.bind(scene.add);
        scene.add.image = (...args) => {
            const image = addImage(...args);
            const setDepth = image.setDepth.bind(image);
            image.setDepth = (depth) => {
                depths.push(depth);
                image.depth = depth;
                return setDepth(depth);
            };
            return image;
        };

        const bare = new ctx.SkinHolder(null, { name: 'BootScene' });
        expect(bare.mount(scene, FIELD_BOUNDS)).toBeNull();
        expect(bare.mounted).toBeNull();
        expect(bare.nodesOf('hot-ball')).toEqual([]);

        holder.read(scene);
        const mounted = holder.mount(scene, FIELD_BOUNDS);
        expect(mounted).toBe(holder.mounted);
        expect(mounted.heatMap.field.cols).toBe(130);
        expect(mounted.heatMap.field.rows).toBe(281);
        expect(mounted.nodes).toHaveLength(1);
        expect(mounted.nodes[0].kind).toBe('hot-ball');
        expect(mounted.nodes[0].motion.orbitCenter).toEqual(cell);
        const frameGeom = ctx.skinFrameGeometry({ mode: 'scene' });
        const fieldGeom = ctx.skinFieldGeometry({ mode: 'scene' });
        const shifted = ctx.skinFrameToField(frameGeom, fieldGeom, cell.col, cell.row);
        expect(shifted.col).not.toBeCloseTo(cell.col, 1);
        expect(mounted.nodes[0].motion.orbitCenter.col).toBe(cell.col);
        expect(mounted.nodes[0].motion.orbitCenter.row).toBe(cell.row);
        expect(mounted.heatMap.params.diffusion).toBe(4);
        expect(mounted.heatMap.params.cooling).toBe(0.8);
        expect(mounted.heatMap.params.viewX).toBe(10);
        expect(mounted.heatMap.params.viewY).toBe(15);
        expect(mounted.heatMap.params.viewZ).toBe(5);
        expect(depths).toEqual([-1000]);
        expect(holder.nodesOf('hot-ball')).toEqual([mounted.nodes[0]]);
        expect(holder.nodesOf('back-highlight')).toEqual([]);

        let updates = 0;
        mounted.update = () => {
            updates += 1;
        };
        holder.update(0, 16);
        expect(updates).toBe(1);
        holder.setVisible(false);
        expect(mounted.heatMap.playing).toBe(false);
        expect(mounted.heatMap.field.view.visible).toBe(false);
        holder.update(0, 16);
        expect(updates).toBe(1);
        holder.setVisible(true);
        expect(mounted.heatMap.playing).toBe(true);
        expect(mounted.heatMap.field.view.visible).toBe(true);
        holder.update(32, 16);
        expect(updates).toBe(2);
        holder.release();
    });

    it('release clears mounted and keeps doc', () => {
        const cell = { col: 22, row: 48 };
        const { holder, scene: cacheScene } = readHolder('MenuScene', ballSkin(cell));
        const host = createHeatMap(ctx);
        const scene = host.scene;
        scene.cache = cacheScene.cache;
        holder.read(scene);
        const doc = holder.doc;
        const mounted = holder.mount(scene, FIELD_BOUNDS);
        const field = mounted.heatMap.field;
        holder.release();
        expect(holder.mounted).toBeNull();
        expect(holder.doc).toBe(doc);
        expect(field.destroyed).toBe(true);
        expect(holder.nodesOf('hot-ball')).toEqual([]);
        holder.update(0, 16);
        holder.setVisible(false);

        const again = holder.mount(scene, FIELD_BOUNDS);
        expect(again).not.toBeNull();
        expect(holder.mounted).toBe(again);
        expect(again.nodes[0].motion.orbitCenter).toEqual(cell);
        expect(holder.doc).toBe(doc);
        holder.release();
        expect(holder.mounted).toBeNull();
        expect(holder.doc).toBe(doc);
    });

    it('refits each hot rod from serialize and fitUiSkinRodPath', () => {
        const cell = { col: 22, row: 48 };
        const fitted = {
            start: { col: 11, row: 12 },
            end: { col: 13, row: 14 },
            center: { col: 11, row: 12 },
            target: { col: 13, row: 14 }
        };
        const file = ballSkin(cell, [
            {
                factory: 'item',
                type: 'hot-rod',
                data: {
                    name: 'Hot Rod 1',
                    startAngle: 40,
                    endAngle: 40,
                    start: { col: 1, row: 2 },
                    end: { col: 8, row: 9 }
                }
            }
        ]);
        const seen = [];
        const fitPath = (field, angleDeg) => {
            seen.push({ cols: field.cols, angle: angleDeg });
            return {
                start: { col: fitted.start.col, row: fitted.start.row },
                end: { col: fitted.end.col, row: fitted.end.row },
                center: { col: fitted.center.col, row: fitted.center.row },
                target: { col: fitted.target.col, row: fitted.target.row }
            };
        };
        try {
            const skipped = readHolder('MenuScene', file, { fitRods: true });
            delete ctx.fitUiSkinRodPath;
            const skippedHost = createHeatMap(ctx);
            skippedHost.scene.cache = skipped.scene.cache;
            skipped.holder.read(skippedHost.scene);
            const skippedMount = skipped.holder.mount(skippedHost.scene, FIELD_BOUNDS);
            const skippedRod = skippedMount.nodes.find((node) => node.kind === 'hot-rod');
            expect(skippedRod.emitter.start).toEqual({ col: 1, row: 2 });
            expect(skippedRod.emitter.end).toEqual({ col: 8, row: 9 });
            skipped.holder.release();

            ctx.fitUiSkinRodPath = fitPath;
            const { holder, scene: cacheScene } = readHolder('MenuScene', file, { fitRods: true });
            const host = createHeatMap(ctx);
            host.scene.cache = cacheScene.cache;
            holder.read(host.scene);
            const mounted = holder.mount(host.scene, FIELD_BOUNDS);
            const rod = mounted.nodes.find((node) => node.kind === 'hot-rod');
            const ball = mounted.nodes.find((node) => node.kind === 'hot-ball');
            expect(holder.nodesOf('hot-rod')).toEqual([rod]);
            expect(ball.motion.orbitCenter).toEqual(cell);
            expect(rod.name).toBe('Hot Rod 1');
            expect(rod.emitter.start).toEqual(fitted.start);
            expect(rod.emitter.end).toEqual(fitted.end);
            expect(seen).toEqual([{ cols: mounted.heatMap.field.cols, angle: 40 }]);
            holder.release();
        } finally {
            delete ctx.fitUiSkinRodPath;
        }
    });

    it('keeps a rising rod rising when the fitted span points down', () => {
        const file = ballSkin({ col: 10, row: 10 }, [
            {
                factory: 'item',
                type: 'hot-rod',
                data: {
                    name: 'Rod',
                    startAngle: 0,
                    endAngle: 0,
                    start: { col: 56, row: 53 },
                    end: { col: 56, row: 18 }
                }
            }
        ]);
        const fitPath = () => ({
            start: { col: 10, row: 3 },
            end: { col: 10, row: 40 },
            center: { col: 10, row: 3 },
            target: { col: 10, row: 40 }
        });
        try {
            ctx.fitUiSkinRodPath = fitPath;
            const { holder, scene: cacheScene } = readHolder('CampaignMapSceneDig', file, { fitRods: true });
            const host = createHeatMap(ctx);
            host.scene.cache = cacheScene.cache;
            holder.read(host.scene);
            const mounted = holder.mount(host.scene, FIELD_BOUNDS);
            const rod = mounted.nodes.find((node) => node.kind === 'hot-rod');
            expect(rod.emitter.start).toEqual({ col: 10, row: 40 });
            expect(rod.emitter.end).toEqual({ col: 10, row: 3 });
            holder.release();
        } finally {
            delete ctx.fitUiSkinRodPath;
        }
    });

    it('keeps an authored window rod where the file placed it', () => {
        const start = { col: -20, row: 6 };
        const end = { col: 30, row: 6 };
        const file = {
            kind: 'skin',
            version: 1,
            frame: { mode: 'window', cols: 20, rows: 12 },
            heatMap: { diffusion: 4, cooling: 0.8, viewX: 0, viewY: 0, viewZ: 0 },
            nodes: [{
                factory: 'item',
                type: 'hot-rod',
                data: {
                    name: 'Rod',
                    startAngle: 90,
                    endAngle: 90,
                    start: start,
                    end: end
                }
            }]
        };
        const fitPath = () => ({
            start: { col: 1, row: 1 },
            end: { col: 2, row: 2 },
            center: { col: 1, row: 1 },
            target: { col: 2, row: 2 }
        });
        try {
            ctx.fitUiSkinRodPath = fitPath;
            const { holder, scene: cacheScene } = readHolder('CampaignMapSceneLeave', file, { fitRods: true });
            const host = createHeatMap(ctx);
            host.scene.cache = cacheScene.cache;
            holder.read(host.scene);
            const mounted = holder.mount(host.scene, { x: 4, y: 8, width: 60, height: 36 });
            const rod = mounted.nodes[0];
            const geom = ctx.skinFieldGeometry(file.frame);
            const shiftedStart = ctx.skinFrameToField(geom, geom, start.col, start.row);
            const shiftedEnd = ctx.skinFrameToField(geom, geom, end.col, end.row);
            expect(rod.emitter.start.col).toBeCloseTo(shiftedStart.col, 6);
            expect(rod.emitter.start.row).toBeCloseTo(shiftedStart.row, 6);
            expect(rod.emitter.end.col).toBeCloseTo(shiftedEnd.col, 6);
            expect(rod.emitter.end.row).toBeCloseTo(shiftedEnd.row, 6);
            holder.release();
        } finally {
            delete ctx.fitUiSkinRodPath;
        }
    });
});
