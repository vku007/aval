/**
 * UIEditorScene
 * Stage canvas only. Same logical size and scale as the main scene.
 * Effects, props, and objects live on a second Phaser canvas.
 */
class UIEditorScene extends Phaser.Scene {
    constructor(config) {
        const key = config && config.key ? config.key : 'UIEditorScene';
        super({ key: key });
        SkinHolder.attach(this, { name: 'UIEditorScene', version: 1, skinned: false });
        console.log('[' + key + '] Constructor called');
    }

    toolsSceneClass() {
        return UIEditorToolsScene;
    }

    init() {
        exitTestsCanvas(this);
    }

    create() {
        exitTestsCanvas(this);
        console.log('[' + this.scene.key + '] create() started');
        fxEnter(this);
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        this._left = false;

        this.heatMap = new UiHeatMap(this, {
            x: 0,
            y: 0,
            width: width,
            height: height
        });
        this.add.text(12, 12, 'STAGE', {
            font: `bold ${UI.small}px monospace`,
            fill: '#c8c8c8',
            stroke: '#000000',
            strokeThickness: 3
        }).setOrigin(0, 0);
        this.heatMap.onTap = (cell) => {
            if (this.selectedObject && typeof this.selectedObject.retarget === 'function') {
                this.selectedObject.retarget(cell);
            }
        };

        this.seedObjects();
        this.stageMarkup = createUiStageMarkup(this, width, height);
        this.menuMarkup = createUiMenuMarkup(this, width, height);
        this.applyEditorDefaults();
        this.events.once('shutdown', () => closeEditorTools());
        openEditorTools(this, this.toolsSceneClass());
    }

    seedObjects() {
        this.balls = [
            new UiHotBall(this.heatMap, {
                name: 'Hot Ball 1',
                params: { phase: 0, tiltX: 0, tiltY: 0, tiltZ: 0, orbitRadius: 16 }
            }),
            new UiHotBall(this.heatMap, {
                name: 'Hot Ball 2',
                params: { phase: 90, tiltX: 90, tiltY: 0, tiltZ: 0, orbitRadius: 16 }
            }),
            new UiHotBall(this.heatMap, {
                name: 'Hot Ball 3',
                params: { phase: 180, tiltX: 0, tiltY: 90, tiltZ: 0, orbitRadius: 16 }
            })
        ];
        this.rods = [
            new UiHotRod(this.heatMap, {
                name: 'Hot Rod 1',
                params: { energy: 1.5, thickness: 4, delay: 0.4, startAngle: 0, endAngle: 40 }
            }),
            new UiHotRod(this.heatMap, {
                name: 'Hot Rod 2',
                params: { energy: 1.2, thickness: 3, delay: 0.6, startAngle: 60, endAngle: 120 }
            }),
            new UiHotRod(this.heatMap, {
                name: 'Hot Rod 3',
                params: { energy: 1.8, thickness: 5, delay: 0.2, startAngle: 120, endAngle: 20 }
            })
        ];
        this.highlighters = createUiEditorHighlights(this.heatMap);
        this.objects = this.balls.concat(this.rods, this.highlighters);
        this.selectedObject = this.balls[0];
    }

    applyEditorDefaults() {
    }

    update(time, delta) {
        if (this.heatMap && typeof this.heatMap.update === 'function') {
            this.heatMap.update(time, delta);
        }
    }

    hubSceneKey() {
        return 'OldUiScenes';
    }

    leave() {
        if (this._left) {
            return;
        }
        this._left = true;
        closeEditorTools();
        fxGoTo(this, this.hubSceneKey());
    }
}

function createUiEditorHighlights(heatMap) {
    return [
        new UiBackHighlighter(heatMap, {
            name: 'Back Highlight 1',
            centerX: 32,
            centerY: 42,
            to: { width: 72, height: 28, angle: 18, heat: 1.8 }
        }),
        new UiBackHighlighter(heatMap, {
            name: 'Back Highlight 2',
            centerX: 68,
            centerY: 62,
            from: { width: 24, height: 18, angle: 12, heat: 0.7 },
            to: { width: 64, height: 36, angle: -20, heat: 1.5 }
        })
    ];
}

function openEditorTools(host, toolsScene) {
    const tools = document.getElementById('editor-tools');
    if (!tools || !host) {
        return;
    }
    document.body.classList.add('ui-editor');
    tools.hidden = false;
    syncEditorToolsBox();
    window.requestAnimationFrame(() => {
        if (!host.scene || !host.scene.isActive() || host._left) {
            return;
        }
        const parent = document.getElementById('phaser-tools');
        const width = Math.max(640, parent.clientWidth || tools.clientWidth || 640);
        const height = Math.max(480, parent.clientHeight || tools.clientHeight || 480);
        closeEditorToolsGame();
        window.editorToolsGame = new Phaser.Game({
            type: Phaser.AUTO,
            parent: 'phaser-tools',
            width: width,
            height: height,
            backgroundColor: '#ffffff',
            scale: {
                mode: Phaser.Scale.FIT,
                autoCenter: Phaser.Scale.CENTER_BOTH,
                width: width,
                height: height
            },
            callbacks: {
                preBoot: (game) => {
                    game.registry.set('editorHost', host);
                }
            },
            scene: [toolsScene || UIEditorToolsScene]
        });
    });
}

function closeEditorToolsGame() {
    if (!window.editorToolsGame) {
        return;
    }
    const toolsGame = window.editorToolsGame;
    window.editorToolsGame = null;
    toolsGame.destroy(true);
}

function closeEditorTools() {
    document.body.classList.remove('ui-editor');
    const tools = document.getElementById('editor-tools');
    if (tools) {
        tools.hidden = true;
    }
    closeEditorToolsGame();
}

function syncEditorToolsBox() {
    if (!document.body.classList.contains('ui-editor')) {
        return;
    }
    const tools = document.getElementById('editor-tools');
    if (!tools) {
        return;
    }
    const frameH = getComputedStyle(document.documentElement).getPropertyValue('--game-frame-h').trim();
    if (frameH) {
        tools.style.height = frameH;
    }
    if (window.editorToolsGame && window.editorToolsGame.scale) {
        window.editorToolsGame.scale.refresh();
    }
}

function uiObjectTypeLabel(object) {
    const kind = object && object.kind;
    if (kind === 'hot-ball') {
        return 'Ball';
    }
    if (kind === 'hot-rod') {
        return 'Rod';
    }
    if (kind === 'back-highlight') {
        return 'Highlight';
    }
    if (kind === 'hot-map-stone') {
        return 'Stone';
    }
    if (kind === 'hot-map-stone-prime') {
        return 'Stone Prime';
    }
    if (kind === 'hot-map-scissor') {
        return 'Scissor';
    }
    if (kind === 'hot-map-scissors-prime') {
        return 'Scissors Prime';
    }
    if (kind === 'hot-map-paper-prime') {
        return 'Paper Prime';
    }
    if (kind === 'hot-map-paper') {
        return 'Paper';
    }
    if (kind === 'hot-map-new-paper') {
        return 'Disk';
    }
    if (kind === 'hot-map-cross') {
        return 'Cross';
    }
    if (kind === 'amount-indicator') {
        return 'Amount';
    }
    if (kind === 'vertical-amount-indicator') {
        return 'Amount V';
    }
    if (kind === 'vertical-table-amount-indicator') {
        return 'Amount Table';
    }
    if (kind === 'hm-coin') {
        return 'Coin';
    }
    if (kind === 'hm-coin1') {
        return 'Coin 1';
    }
    if (kind === 'hm-coin3') {
        return 'Coin 3';
    }
    if (kind === 'new-sheet') {
        return 'New Sheet';
    }
    if (kind === 'shard') {
        return 'Shard';
    }
    if (kind === 'pointer') {
        return 'Pointer';
    }
    if (kind === 'round') {
        return 'Round';
    }
    if (kind === 'round-highlight') {
        return 'RoundHighlight';
    }
    if (kind === 'spline-highlight') {
        return (object.shape && CHESS_SPLINE_NAMES[object.shape]) || 'Spline';
    }
    if (kind === 'circle') {
        return 'Circle';
    }
    if (kind === 'core') {
        return 'Core';
    }
    if (kind === 'prime') {
        return 'Prime';
    }
    if (kind === 'sheet') {
        return 'Sheet';
    }
    return kind ? String(kind) : '';
}

function uiObjectCopyName(name) {
    const base = String(name || 'Object').trim();
    return base + ' copy';
}

function shiftUiObjectPoint(field, point) {
    if (!field || !point || typeof point.col !== 'number' || typeof point.row !== 'number') {
        return point;
    }
    const dx = Math.max(2, (field.cols - 1) * 0.08);
    const dy = Math.max(2, (field.rows - 1) * 0.08);
    return {
        col: Math.max(0, Math.min(field.cols - 1, point.col + dx)),
        row: Math.max(0, Math.min(field.rows - 1, point.row + dy))
    };
}

function shiftUiObjectCopy(kind, data, field) {
    if (!data) {
        return;
    }
    if (kind === 'hot-rod') {
        data.start = shiftUiObjectPoint(field, data.start);
        return;
    }
    if (kind === 'hot-ball') {
        data.orbitCenter = shiftUiObjectPoint(field, data.orbitCenter);
        if (data.orbitTarget) {
            data.orbitTarget = shiftUiObjectPoint(field, data.orbitTarget);
        }
        return;
    }
    if (kind === 'back-highlight' || kind === 'round-highlight' || kind === 'spline-highlight' || kind === 'shard' || kind === 'sheet' || kind === 'pointer' || kind === 'round' || kind === 'circle' || kind === 'core' || kind === 'prime') {
        data.center = shiftUiObjectPoint(field, data.center);
        data.target = shiftUiObjectPoint(field, data.target || data.center);
        return;
    }
    if ((kind === 'hot-map-cross' || kind === 'hot-map-stone-prime' || kind === 'hot-map-scissors-prime' || kind === 'hot-map-paper-prime' || kind === 'amount-indicator' || kind === 'vertical-amount-indicator' || kind === 'vertical-table-amount-indicator' || kind === 'hm-coin' || kind === 'hm-coin1' || kind === 'hm-coin3') && data.center) {
        data.center = shiftUiObjectPoint(field, data.center);
    }
}
