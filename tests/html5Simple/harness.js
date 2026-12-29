import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '../..');
export const SITE_ROOT = path.join(REPO_ROOT, 'site/html5Simple');
export const GOLDEN_PATH = path.join(HERE, 'goldens/idle.json');

/** Phone stage. cols/rows match UiSkin's 390×844 grid (cell size 3). */
export const FIELD_BOUNDS = { x: 0, y: 0, width: 390, height: 844 };
export const IDLE_FRAMES = 120;
export const DT_MS = 1000 / 60;

const HEAT_SCRIPTS = [
    'js/fx/HeatMapFx.js',
    'js/fx/RotatedHeatMapFx.js',
    'js/fx/HotRodFx.js',
    'js/fx/BackHighlightFx.js',
    'js/fx/ChessSplineShapes.js',
    'js/fx/SplineHighlightFx.js',
    'js/fx/PointerFx.js',
    'js/fx/RoundFx.js',
    'js/fx/HexHighlightFx.js',
    'js/fx/CircleFx.js',
    'js/fx/SheetFx.js',
    'js/heat/anim/easing.js',
    'js/heat/anim/channels.js',
    'js/heat/anim/definitions.js',
    'js/heat/anim/run.js',
    'js/heat/anim/animator.js',
    'js/heat/anim/library/blocks.js',
    'js/heat/behaviours/behaviours.js',
    'js/heat/node/HeatNode.js',
    'js/heat/node/HeatItem.js',
    'js/heat/node/HeatComposite.js',
    'js/heat/node/registry.js',
    'js/heat/composites/stone.js',
    'js/heat/composites/scissor.js',
    'js/heat/composites/paper.js',
    'js/heat/composites/diskStack.js',
    'js/heat/composites/cross.js',
    'js/heat/composites/amountIndicator.js',
    'js/ui/UiHeatMap.js',
    'js/ui/UiEditorPreset.js',
    'js/ui/UiHotBall.js',
    'js/ui/UiHotRod.js',
    'js/ui/HorisontalPulse.js',
    'js/ui/VictoryPulse.js',
    'js/ui/VerticalPulse.js',
    'js/ui/UiBackHighlighter.js',
    'js/ui/UiSplineHighlight.js',
    'js/ui/PawnPict.js',
    'js/ui/UiShard.js',
    'js/ui/UiPointer.js',
    'js/ui/UiRound.js',
    'js/ui/RoundHighlight.js',
    'js/ui/UiHex.js',
    'js/ui/HexHighlight.js',
    'js/ui/UiCircle.js',
    'js/ui/UiSheet.js',
    'js/ui/UiNewSheet.js',
    'js/ui/HotMapUiComposite.js',
    'js/ui/UiCore.js',
    'js/ui/UiPrime.js',
    'js/ui/HotMapUiStone.js',
    'js/ui/HotMapUiStonePrime.js',
    'js/ui/HotMapUiScissor.js',
    'js/ui/HotMapUiScissorsPrime.js',
    'js/ui/HotMapUiPaper.js',
    'js/ui/HotMapUiNewPaper.js',
    'js/ui/HotMapUiPaperPrime.js',
    'js/ui/HotMapUiCross.js',
    'js/ui/HmHorisontalAmountIndicator.js',
    'js/ui/HmVerticalAmountIndicator.js',
    'js/ui/HmVerticalTableAmountIndicator.js',
    'js/ui/GlistenRound.js',
    'js/ui/HmCoin.js',
    'js/ui/HmCoin1.js',
    'js/ui/HmCoin3.js',
    'js/ui/SkinDocument.js',
    'js/ui/SkinHolder.js',
    'js/ui/UiSkin.js',
    'js/ui/UiStageButton.js',
    'js/ui/HmSkinnedButton.js',
    'js/ui/HmSkinnedCoreButton.js',
    'js/ui/ResultBar.js'
];

const EXPORTED = [
    'Orbit',
    'Follow',
    'PathLoop',
    'PoseCycle',
    'Glisten',
    'CornerGlisten',
    'BallRunner',
    'DiskLoop',
    'Spin',
    'heatEase',
    'HeatChannels',
    'HeatRun',
    'tracks',
    'wait',
    'set',
    'call',
    'sequence',
    'parallel',
    'stagger',
    'transition',
    'move',
    'grow',
    'spin',
    'fade',
    'flash',
    'shake',
    'gather',
    'pose',
    'sweep',
    'arc',
    'stoneDrama',
    'stoneShard',
    'heatSample',
    'heatFrame',
    'heatPresentPose',
    'heatFieldWait',
    'heatDoneRun',
    'scissorEnter',
    'scissorDrama',
    'projectBackHighlightTilt',
    'stampBackHighlightRect',
    'stampSplineHighlight',
    'SPLINE_MASK_CACHE',
    'sampleClosedCubicSpline',
    'splinePointAt',
    'PAWN_SPLINE_POINTS',
    'CHESS_SPLINE_SHAPES',
    'CHESS_SPLINE_NAMES',
    'stampHotRodLine',
    'stoneEnter',
    'stoneSpread',
    'stoneTangent',
    'stoneShardFlights',
    'rotatedOrbitOffset',
    'HeatNode',
    'HeatItem',
    'HeatComposite',
    'createItem',
    'createComposite',
    'UiHeatMap',
    'UiHotBall',
    'UiHotRod',
    'UiBackHighlighter',
    'UiSplineHighlight',
    'PawnPict',
    'RookPict',
    'KnightPict',
    'BishopPict',
    'QueenPict',
    'KingPict',
    'SearchPict',
    'DonePict',
    'LackPict',
    'HistoryPict',
    'MinePict',
    'ChessPict',
    'UiShard',
    'UiPointer',
    'UiRound',
    'RoundHighlight',
    'UiHex',
    'HexHighlight',
    'UiCircle',
    'UiCore',
    'UiPrime',
    'UiSheet',
    'UiNewSheet',
    'HotMapUiStone',
    'HotMapUiStonePrime',
    'HotMapUiScissor',
    'HotMapUiScissorsPrime',
    'HotMapUiPaper',
    'HotMapUiNewPaper',
    'hotMapActivePartCount',
    'HotMapUiPaperPrime',
    'HotMapUiCross',
    'HmHorisontalAmountIndicator',
    'HmVerticalAmountIndicator',
    'HmVerticalTableAmountIndicator',
    'GlistenRound',
    'HmCoin',
    'HmCoin1',
    'HmCoin3',
    'skinFrameGeometry',
    'skinFieldGeometry',
    'skinFrameToField',
    'skinFieldToFrame',
    'skinShiftDocument',
    'skinCopyShift',
    'skinCopyNodeShift',
    'skinShiftBlock',
    'skinAttachShift',
    'skinNudgeShift',
    'skinAdvanceShifts',
    'skinParseDocument',
    'skinEmptyDocument',
    'skinElementTypes',
    'skinCompositeTypes',
    'skinPaletteEntry',
    'skinUniqueName',
    'skinProjectWindows',
    'applySkinNodes',
    'mountSkin',
    'skinHeatCell',
    'skinHeatSpan',
    'SkinHolder',
    'amountIndicatorMeasure',
    'amountIndicatorRole',
    'amountIndicatorHeat',
    'layoutAmountIndicator',
    'AMOUNT_INDICATOR_CAP',
    'AMOUNT_INDICATOR_COLD',
    'AMOUNT_INDICATOR_HOT',
    'AMOUNT_INDICATOR_HOTTEST',
    'AMOUNT_INDICATOR_HEAT_DURATION',
    'ResultBar',
    'RoundsResultBar',
    'StonesResultBar',
    'CopperCoinResultBar',
    'SilverCoinResultBar',
    'GoldCoinResultBar',
    'resultPictureKeepBrightness',
    'StonePrimeResultBar',
    'ScissorsResultBar',
    'ScissorsPrimeResultBar',
    'PaperResultBar',
    'PaperPrimeResultBar',
    'CoreResultBar',
    'createResultBarHighlight',
    'rotatedOrbitOffset',
    'resultBarCaptionText',
    'resultBarCaptionPoint',
    'resultBarSeekRise',
    'resultBarLabel',
    'resultBarLabelX',
    'resultBarLeftShare',
    'resultBarSplitForLabel',
    'resultBarPanels',
    'resultBarProgress',
    'HorisontalPulse',
    'VerticalPulse',
    'VictoryPulse',
    'heatMapOwns',
    'wrapPhaseDeg',
    'setSheetGlistenOn'
];

const PRIME_PRESET_FILE = JSON.parse(
    fs.readFileSync(path.join(SITE_ROOT, 'resources/prime-1.json'), 'utf8')
);
const COIN_PRESET_FILE = JSON.parse(
    fs.readFileSync(path.join(SITE_ROOT, 'resources/coin2.json'), 'utf8')
);
const COIN1_PRESET_FILE = JSON.parse(
    fs.readFileSync(path.join(SITE_ROOT, 'resources/coin1.json'), 'utf8')
);
const COIN3_PRESET_FILE = JSON.parse(
    fs.readFileSync(path.join(SITE_ROOT, 'resources/coin3.json'), 'utf8')
);
const POWN_SKIN_FILE = JSON.parse(
    fs.readFileSync(path.join(SITE_ROOT, 'resources/skins/sets/pownSkin.json'), 'utf8')
);

function createSceneStub() {
    const zone = {
        setOrigin() { return this; },
        setInteractive() { return this; },
        on() { return this; },
        destroy() {}
    };
    return {
        cache: {
            json: {
                exists(key) {
                    return key === 'primePreset' || key === 'coinPreset' || key === 'coin1Preset' || key === 'coin3Preset' || key === 'pownSkin';
                },
                get(key) {
                    if (key === 'primePreset') {
                        return PRIME_PRESET_FILE;
                    }
                    if (key === 'coinPreset') {
                        return COIN_PRESET_FILE;
                    }
                    if (key === 'coin1Preset') {
                        return COIN1_PRESET_FILE;
                    }
                    if (key === 'coin3Preset') {
                        return COIN3_PRESET_FILE;
                    }
                    if (key === 'pownSkin') {
                        return POWN_SKIN_FILE;
                    }
                    return null;
                }
            }
        },
        textures: {
            exists() { return false; },
            remove() {},
            createCanvas() {
                return {
                    getContext() {
                        return {
                            fillStyle: '#000000',
                            fillRect() {},
                            createImageData(width, height) {
                                return {
                                    data: new Uint8ClampedArray(width * height * 4),
                                    width,
                                    height
                                };
                            },
                            putImageData() {}
                        };
                    },
                    refresh() {}
                };
            }
        },
        add: {
            image() {
                return {
                    setDisplaySize(width, height) {
                        this.displayWidth = width;
                        this.displayHeight = height;
                        return this;
                    },
                    setCrop(x, y, width, height) {
                        this.crop = { x: x, y: y, width: width, height: height };
                        this.isCropped = true;
                        return this;
                    },
                    setPosition(x, y) {
                        this.x = x;
                        this.y = y;
                        return this;
                    },
                    setDepth() { return this; },
                    setVisible(on) {
                        this.visible = on !== false;
                        return this;
                    },
                    destroy() {}
                };
            },
            zone() { return zone; }
        },
        events: {
            once() {}
        }
    };
}

/**
 * Classic scripts share one browser global. Node's vm gives each runInContext
 * its own top-level lexical scope, so the files are concatenated and the
 * names the tests call are copied onto globalThis.
 */
export function loadHeat() {
    const sandbox = {
        console,
        Math,
        Number,
        String,
        Boolean,
        Object,
        Array,
        Error,
        JSON,
        Date,
        RegExp,
        parseInt,
        parseFloat,
        isNaN,
        isFinite,
        NaN,
        Infinity,
        undefined,
        Float32Array,
        Uint8ClampedArray,
        ArrayBuffer,
        Promise,
        Set,
        Phaser: {
            Math: {
                Clamp(value, min, max) {
                    return Math.max(min, Math.min(max, value));
                }
            },
            Geom: {
                Rectangle: function Rectangle() {}
            }
        },
        document: {
            createElement() {
                return { click() {}, style: {} };
            },
            body: { appendChild() {}, removeChild() {} }
        },
        localStorage: {
            getItem() { return null; },
            setItem() {}
        }
    };
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    const context = vm.createContext(sandbox);
    const source = HEAT_SCRIPTS.map((file) => {
        const text = fs.readFileSync(path.join(SITE_ROOT, file), 'utf8');
        // UiSkin declares fitUiSkinRodPath. Keep that name out of this script
        // scope so the holder test can delete and replace the global.
        if (file === 'js/ui/UiSkin.js') {
            return [
                '(function () {',
                text,
                'globalThis.mountGameSelectSkin = mountGameSelectSkin;',
                'globalThis.mountOutcomeSkin = mountOutcomeSkin;',
                '})()'
            ].join('\n');
        }
        return text;
    }).join('\n;\n');
    const footer = EXPORTED.map((name) => `globalThis.${name} = ${name};`).join('\n');
    vm.runInContext(`${source}\n;\n${footer}`, context, { filename: 'heat-scripts.js' });
    return context;
}

export function createHeatMap(ctx) {
    return new ctx.UiHeatMap(createSceneStub(), FIELD_BOUNDS, { interactive: false });
}

export function hashGrid(grid) {
    const bytes = Buffer.from(grid.buffer, grid.byteOffset, grid.byteLength);
    return crypto.createHash('sha256').update(bytes).digest('hex');
}

export async function stepField(heatMap, frames = IDLE_FRAMES) {
    const field = heatMap.field;
    for (let frame = 0; frame < frames; frame += 1) {
        if (frame % 20 === 0) {
            await new Promise((resolve) => {
                setImmediate(resolve);
            });
        }
        field.update(frame * DT_MS, DT_MS);
    }
    return hashGrid(field.src);
}

/**
 * Composites have no `{ animate: false }` yet. Park enter/spread/travel at the
 * pose those animations commit, then hash the idle loops from that pose.
 */
export function parkCompositeIdle(ctx, composite) {
    if (composite.kind === 'hot-map-stone') {
        composite.parts.forEach((part) => {
            const object = part.object;
            const motion = object.motion;
            const spread = object._slots && object._slots.layout && object._slots.layout.active;
            if (spread && spread.status === 'running') {
                spread.finish();
            }
            const enter = object._slots && object._slots.life && object._slots.life.active;
            if (enter && (enter.status === 'running' || enter.status === 'paused')) {
                enter.cancel();
            }
            if (motion.orbitTarget) {
                motion.orbitCenter.col = motion.orbitTarget.col;
                motion.orbitCenter.row = motion.orbitTarget.row;
            }
            motion.centerFollow = null;
            motion.phaseGoal = null;
            motion.phaseFollow = null;
        });
        return;
    }
    if (composite.kind === 'hot-map-scissor') {
        composite.parts.forEach((part) => {
            const object = part.object;
            const emitter = object.emitter;
            if (typeof object.cancelAll === 'function') {
                object.cancelAll();
            }
            emitter.center.col = emitter.target.col;
            emitter.center.row = emitter.target.row;
        });
        return;
    }
    if (composite.kind === 'hot-map-paper') {
        composite.parts.forEach((part) => {
            const emitter = part.object.emitter;
            emitter.center.col = emitter.target.col;
            emitter.center.row = emitter.target.row;
            if (emitter.travel) {
                emitter.travel.stage = 'done';
            }
            emitter.glistenHold = false;
            ctx.setSheetGlistenOn(emitter, emitter.glistenAfterMove !== false);
        });
        return;
    }
    if (composite.kind === 'hot-map-new-paper') {
        composite.parts.forEach((part) => {
            part.object.ballTravel = null;
        });
    }
}

export function idleCases() {
    return {
        'hot-ball': (ctx, heatMap) => {
            new ctx.UiHotBall(heatMap);
        },
        'hot-rod': (ctx, heatMap) => {
            new ctx.UiHotRod(heatMap);
        },
        'back-highlight': (ctx, heatMap) => {
            new ctx.UiBackHighlighter(heatMap);
        },
        shard: (ctx, heatMap) => {
            new ctx.UiShard(heatMap, {
                from: { width: 56, height: 8, skew: -60, shapeHeat: 0.2, glisten: 0, heat: 0.5 },
                to: { width: 70, height: 10, skew: -30, shapeHeat: 0.6, glisten: 80, heat: 1.2 }
            });
        },
        sheet: (ctx, heatMap) => {
            new ctx.UiSheet(heatMap);
        },
        'new-sheet': (ctx, heatMap) => {
            new ctx.UiNewSheet(heatMap);
        },
        stone: (ctx, heatMap) => {
            const group = new ctx.HotMapUiStone(heatMap);
            group.addItem();
            group.addItem();
            group.addItem();
            parkCompositeIdle(ctx, group);
        },
        scissor: (ctx, heatMap) => {
            const group = new ctx.HotMapUiScissor(heatMap);
            group.addItem();
            group.addItem();
            group.addItem();
            parkCompositeIdle(ctx, group);
        },
        paper: (ctx, heatMap) => {
            const group = new ctx.HotMapUiPaper(heatMap);
            group.addItem();
            group.addItem();
            group.addItem();
            parkCompositeIdle(ctx, group);
        },
        'new-paper': (ctx, heatMap) => {
            const group = new ctx.HotMapUiNewPaper(heatMap);
            group.addItem();
            group.addItem();
            group.addItem();
            parkCompositeIdle(ctx, group);
        }
    };
}

export async function captureIdleHashes() {
    const ctx = loadHeat();
    const cases = idleCases();
    const hashes = {};
    for (const name of Object.keys(cases)) {
        await new Promise((resolve) => {
            setImmediate(resolve);
        });
        const heatMap = createHeatMap(ctx);
        cases[name](ctx, heatMap);
        hashes[name] = await stepField(heatMap);
    }
    return {
        frames: IDLE_FRAMES,
        dtMs: DT_MS,
        width: FIELD_BOUNDS.width,
        height: FIELD_BOUNDS.height,
        cases: hashes
    };
}
