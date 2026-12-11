/**
 * Menu heat-map skin loaded from resources/ui-editor-init.json.
 * Off = current blank background. On = full-panel heat field + UI objects.
 */
const UI_SKIN_STORAGE_KEY = 'uiSkin';
const UI_SKIN_JSON_KEY = 'uiSkinInit';
const UI_SKIN_JSON_PATH = 'resources/ui-editor-init.json?v=135';

function isUiSkinOn() {
    try {
        return localStorage.getItem(UI_SKIN_STORAGE_KEY) === 'on';
    } catch (e) {
        return false;
    }
}

function setUiSkinOn(on) {
    try {
        localStorage.setItem(UI_SKIN_STORAGE_KEY, on ? 'on' : 'off');
    } catch (e) {
        // ignore
    }
}

function preloadUiSkin(scene) {
    if (!scene || !scene.load || scene.cache.json.exists(UI_SKIN_JSON_KEY)) {
        return;
    }
    scene.load.json(UI_SKIN_JSON_KEY, UI_SKIN_JSON_PATH);
}

function mountUiSkin(scene, bounds, options) {
    if (!scene || !scene.cache.json.exists(UI_SKIN_JSON_KEY)) {
        return null;
    }
    const opts = options || {};
    const heatMap = new UiHeatMap(scene, bounds, { interactive: false });
    if (heatMap.field.view) {
        heatMap.field.view.setDepth(-1000);
    }
    const balls = [
        new UiHotBall(heatMap, { name: 'Hot Ball 1' }),
        new UiHotBall(heatMap, { name: 'Hot Ball 2' }),
        new UiHotBall(heatMap, { name: 'Hot Ball 3' })
    ];
    const rods = [
        new UiHotRod(heatMap, { name: 'Hot Rod 1' }),
        new UiHotRod(heatMap, { name: 'Hot Rod 2' }),
        new UiHotRod(heatMap, { name: 'Hot Rod 3' })
    ];
    const raw = scene.cache.json.get(UI_SKIN_JSON_KEY);
    const highlightList = opts.highlighters === false ? [] : ((raw && raw.highlighters) || []);
    const highlighters = highlightList.map((item, index) => new UiBackHighlighter(heatMap, {
        name: (item && item.name) || `Back Highlight ${index + 1}`
    }));
    try {
        // Same cell coordinates as the editor stage. Both use the 390×844 grid.
        applyUiEditorPreset(heatMap, balls, raw, rods, highlighters);
    } catch (error) {
        console.warn('[UiSkin] Failed to apply preset', error);
    }
    return {
        heatMap,
        balls,
        rods,
        highlighters,
        setVisible(on) {
            heatMap.playing = !!on;
            if (heatMap.field.view) {
                heatMap.field.view.setVisible(!!on);
            }
        },
        update(time, delta) {
            if (heatMap.playing) {
                heatMap.update(time, delta);
            }
        }
    };
}

/**
 * Menu heat field fitted to a panel, with the first two menu hot rods.
 * Paths are refit so each line sweeps this rectangle and stays on it.
 * The menu rods use the same angles and heat, on the full stage.
 */
/**
 * Choose-a-game skin. Same heat field as the menu, with its own rods,
 * coins, and shards. It does not load the menu preset's balls or rods.
 */
function mountGameSelectSkin(scene, bounds) {
    if (!scene || typeof UiHeatMap !== 'function') {
        return null;
    }
    const heatMap = new UiHeatMap(scene, bounds, { interactive: false });
    if (heatMap.field.view) {
        heatMap.field.view.setDepth(-1000);
    }
    const raw = scene.cache && scene.cache.json && scene.cache.json.exists(UI_SKIN_JSON_KEY)
        ? scene.cache.json.get(UI_SKIN_JSON_KEY)
        : null;
    const heat = (raw && raw.heatMap) || {
        diffusion: 9,
        cooling: 2.56,
        viewX: 30,
        viewY: 35,
        viewZ: 0
    };
    heatMap.applySerialized(heat);
    const field = heatMap.field;
    const at = (x, y) => ({
        col: hotRodPctToCoord(field, 'col', x),
        row: hotRodPctToCoord(field, 'row', y)
    });
    const rods = [
        placeGameSelectRod(heatMap, 'Select Rod 1', -80, at(6, 8), at(94, 20), {
            thickness: 3,
            energy: 1.4,
            followSpeed: 0.32,
            delay: 2.4,
            gap: 1.6
        }),
        placeGameSelectRod(heatMap, 'Select Rod 2', -110, at(4, 86), at(96, 62), {
            thickness: 2.5,
            energy: 1.15,
            followSpeed: 0.5,
            delay: 1.1,
            gap: 2.2
        })
    ];
    const shards = [
        placeGameSelectShard(heatMap, 'Select Shard 1', 10, 38, -24, 16),
        placeGameSelectShard(heatMap, 'Select Shard 2', 90, 46, 22, -14),
        placeGameSelectShard(heatMap, 'Select Shard 3', 12, 84, 8, 28)
    ];
    const coins = [
        placeGameSelectCoin('coin', heatMap, 'Select Coin', 16, 15, 18),
        placeGameSelectCoin('coin1', heatMap, 'Select Coin 1', 86, 26, 14),
        placeGameSelectCoin('coin3', heatMap, 'Select Coin 3', 82, 88, 22)
    ].filter(Boolean);
    return {
        heatMap,
        rods,
        shards,
        coins,
        highlighters: [],
        setVisible(on) {
            heatMap.playing = !!on;
            if (heatMap.field.view) {
                heatMap.field.view.setVisible(!!on);
            }
        },
        update(time, delta) {
            if (heatMap.playing) {
                heatMap.update(time, delta);
            }
        }
    };
}

function placeGameSelectRod(heatMap, name, angle, start, end, params) {
    const rod = new UiHotRod(heatMap, { name: name });
    rod.applySerialized({
        name: name,
        isVisible: true,
        params: Object.assign({
            thickness: 3,
            energy: 1.3,
            followSpeed: 0.4,
            delay: 2,
            gap: 2,
            noiseAmt: 0,
            noiseGrain: 4,
            noiseFlicker: 1.6
        }, params),
        start: start,
        end: end,
        startAngle: angle,
        endAngle: angle,
        center: start,
        target: end
    });
    return rod;
}

function placeGameSelectShard(heatMap, name, x, y, angle, skew) {
    return new UiShard(heatMap, {
        name: name,
        centerX: x,
        centerY: y,
        cycling: true,
        params: { speed: 0.7, delay: 0.35, gap: 0.7 },
        from: {
            width: 8,
            height: 26,
            angle: angle,
            skew: skew,
            shapeHeat: 0.55,
            heat: 0.35,
            glisten: 0
        },
        to: {
            width: 14,
            height: 34,
            angle: angle + 18,
            skew: -skew,
            shapeHeat: 0.9,
            heat: 0.7,
            glisten: 100
        }
    });
}

function placeGameSelectCoin(kind, heatMap, name, x, y, radius) {
    if (typeof createComposite !== 'function') {
        return null;
    }
    const coin = createComposite(kind, heatMap, { name: name, centerX: x, centerY: y });
    if (!coin || typeof coin.setParam !== 'function') {
        return coin;
    }
    const ring = Math.max(8, radius);
    const hole = Math.max(4, ring - 4);
    coin.setParam('circle_fromOuter', ring);
    coin.setParam('circle_toOuter', ring);
    coin.setParam('circle_fromInner', hole);
    coin.setParam('circle_toInner', hole);
    coin.setParam('circle_fromHeat', 0.75);
    coin.setParam('circle_toHeat', 0.75);
    coin.setParam('item_fromRadius', hole);
    coin.setParam('item_toRadius', hole);
    coin.setParam('item_fromHeat', 0.5);
    coin.setParam('item_toHeat', 0.5);
    return coin;
}

/**
 * Outcome screen after a campaign match. Same heat field and the same
 * stage objects as the composite editor: stone, scissor, paper, core,
 * prime, the three primed pictures, the three amount bars, and the three coins.
 */
function mountOutcomeSkin(scene, bounds) {
    if (!scene || typeof UiHeatMap !== 'function') {
        return null;
    }
    const heatMap = new UiHeatMap(scene, bounds, { interactive: false });
    if (heatMap.field.view) {
        heatMap.field.view.setDepth(-1000);
    }
    const raw = scene.cache && scene.cache.json && scene.cache.json.exists('compositeHeatMapInit')
        ? scene.cache.json.get('compositeHeatMapInit')
        : null;
    const heat = (raw && raw.heatMap) || {
        diffusion: 9,
        cooling: 3,
        viewX: 0,
        viewY: 0,
        viewZ: 0
    };
    heatMap.applySerialized({
        diffusion: heat.diffusion,
        cooling: heat.cooling,
        viewX: heat.viewX,
        viewY: heat.viewY,
        viewZ: heat.viewZ,
        showFrames: false,
        showMenuFrames: false
    });
    const pieces = createOutcomeEditorPieces(heatMap);
    return {
        heatMap,
        pieces,
        highlighters: [],
        setVisible(on) {
            heatMap.playing = !!on;
            if (heatMap.field.view) {
                heatMap.field.view.setVisible(!!on);
            }
        },
        update(time, delta) {
            if (heatMap.playing) {
                heatMap.update(time, delta);
            }
        }
    };
}

function createOutcomeEditorPieces(heatMap) {
    const pieces = [];
    const add = (piece) => {
        if (piece) {
            pieces.push(piece);
        }
        return piece;
    };
    const stone = add(typeof HotMapUiStone === 'function'
        ? new HotMapUiStone(heatMap, { name: 'Stone' })
        : null);
    const scissor = add(typeof HotMapUiScissor === 'function'
        ? new HotMapUiScissor(heatMap, { name: 'Scissor' })
        : null);
    const paper = add(typeof HotMapUiNewPaper === 'function'
        ? new HotMapUiNewPaper(heatMap, { name: 'New Paper' })
        : null);
    if (stone && typeof stone.addItem === 'function') {
        stone.addItem();
    }
    if (scissor && typeof scissor.addItem === 'function') {
        scissor.addItem();
    }
    if (paper && typeof paper.addItem === 'function') {
        paper.addItem();
    }
    add(typeof UiCore === 'function'
        ? new UiCore(heatMap, { name: 'Core', centerX: 50, centerY: 48 })
        : null);
    add(typeof UiPrime === 'function'
        ? new UiPrime(heatMap, { name: 'Prime', centerX: 78, centerY: 22, animate: false })
        : null);
    add(typeof HotMapUiStonePrime === 'function'
        ? new HotMapUiStonePrime(heatMap, {
            name: 'Stone Prime',
            center: { col: 28, row: 48 },
            animate: false
        })
        : null);
    add(typeof HotMapUiScissorsPrime === 'function'
        ? new HotMapUiScissorsPrime(heatMap, {
            name: 'Scissors Prime',
            center: { col: 102, row: 210 },
            animate: false
        })
        : null);
    add(typeof HotMapUiPaperPrime === 'function'
        ? new HotMapUiPaperPrime(heatMap, {
            name: 'Paper Prime',
            center: { col: 36, row: 250 },
            animate: false
        })
        : null);
    add(typeof HmHorisontalAmountIndicator === 'function'
        ? new HmHorisontalAmountIndicator(heatMap, {
            name: 'Amount',
            width: 100,
            height: 16,
            maxAmount: 8,
            stored: 5,
            selected: 2,
            center: { col: 65, row: 36 }
        })
        : null);
    add(typeof HmVerticalAmountIndicator === 'function'
        ? new HmVerticalAmountIndicator(heatMap, {
            name: 'Amount V',
            width: 16,
            height: 100,
            maxAmount: 8,
            stored: 5,
            selected: 2,
            center: { col: 22, row: 160 }
        })
        : null);
    add(typeof HmVerticalTableAmountIndicator === 'function'
        ? new HmVerticalTableAmountIndicator(heatMap, {
            name: 'Amount Table',
            width: 44,
            height: 80,
            maxAmount: 8,
            columns: 2,
            stored: 5,
            selected: 2,
            center: { col: 108, row: 148 }
        })
        : null);
    add(typeof HmCoin === 'function'
        ? new HmCoin(heatMap, { name: 'Coin', center: { col: 90, row: 96 }, animate: false })
        : null);
    add(typeof HmCoin1 === 'function'
        ? new HmCoin1(heatMap, { name: 'Coin 1', center: { col: 50, row: 40 }, animate: false })
        : null);
    add(typeof HmCoin3 === 'function'
        ? new HmCoin3(heatMap, { name: 'Coin 3', center: { col: 130, row: 60 }, animate: false })
        : null);
    return pieces;
}

function mountUiSkinPanel(scene, bounds) {
    const heatMap = new UiHeatMap(scene, bounds, { interactive: false });
    const raw = scene && scene.cache && scene.cache.json.exists(UI_SKIN_JSON_KEY)
        ? scene.cache.json.get(UI_SKIN_JSON_KEY)
        : null;
    const heat = (raw && raw.heatMap) || {
        diffusion: 9,
        cooling: 2.56,
        viewX: 30,
        viewY: 35,
        viewZ: 0
    };
    heatMap.applySerialized(heat);
    const specs = (raw && raw.rods && raw.rods.length ? raw.rods : uiSkinPanelRods()).slice(0, 2);
    const rods = specs.map((item, index) => {
        const rod = new UiHotRod(heatMap, {
            name: (item && item.name) || `Hot Rod ${index + 1}`
        });
        const angle = item && item.startAngle != null ? item.startAngle : 0;
        rod.applySerialized(Object.assign({}, item, fitUiSkinRodPath(heatMap.field, angle)));
        return rod;
    });
    return { heatMap, rods };
}

function fitUiSkinRodPath(field, angleDeg) {
    const rad = (angleDeg || 0) * Math.PI / 180;
    const normal = { x: -Math.sin(rad), y: Math.cos(rad) };
    const cols = Math.max(1, field.cols - 1);
    const rows = Math.max(1, field.rows - 1);
    const origin = { col: cols * 0.5, row: rows * 0.5 };
    // Park inside the grid. A center past the edge stamps nothing, so the
    // menu's off-stage holds would leave this shorter window black.
    const inset = 3;
    const minCol = inset;
    const maxCol = Math.max(inset, cols - inset);
    const minRow = inset;
    const maxRow = Math.max(inset, rows - inset);
    const travel = (sign) => {
        const dx = normal.x * sign;
        const dy = normal.y * sign;
        let t = Infinity;
        if (dx > 1e-8) t = Math.min(t, (maxCol - origin.col) / dx);
        else if (dx < -1e-8) t = Math.min(t, (minCol - origin.col) / dx);
        if (dy > 1e-8) t = Math.min(t, (maxRow - origin.row) / dy);
        else if (dy < -1e-8) t = Math.min(t, (minRow - origin.row) / dy);
        return Number.isFinite(t) ? t : 0;
    };
    const dist = Math.max(1, Math.min(travel(1), travel(-1)));
    const start = {
        col: origin.col - normal.x * dist,
        row: origin.row - normal.y * dist
    };
    const end = {
        col: origin.col + normal.x * dist,
        row: origin.row + normal.y * dist
    };
    return { start: start, end: end, center: start, target: end };
}

function uiSkinPanelRods() {
    return [
        {
            name: 'Hot Rod 1',
            isVisible: true,
            params: {
                thickness: 4,
                energy: 1.5,
                followSpeed: 0.4,
                delay: 4,
                gap: 4,
                noiseAmt: 0,
                noiseGrain: 4,
                noiseFlicker: 1.6
            },
            startAngle: 0,
            endAngle: 0
        },
        {
            name: 'Hot Rod 2',
            isVisible: true,
            params: {
                thickness: 3,
                energy: 1.2,
                followSpeed: 0.4,
                delay: 1.9,
                gap: 2.6,
                noiseAmt: 0,
                noiseGrain: 4,
                noiseFlicker: 1.6
            },
            startAngle: 60,
            endAngle: 60
        }
    ];
}

function styleUiSkinText(text, on) {
    if (!text) {
        return;
    }
    if (on) {
        text.setColor('#ffffff');
        if (typeof text.setStroke === 'function') {
            text.setStroke('#000000', 4);
        }
    } else {
        text.setColor('#000000');
        if (typeof text.setStroke === 'function') {
            text.setStroke('#000000', 0);
        }
    }
}

function styleUiSkinMenuButton(scene, btn, on) {
    if (!btn || !btn.buttonText) {
        return;
    }
    const w = btn.buttonWidth;
    const h = btn.buttonHeight;
    const bg = btn.buttonBg;
    if (on) {
        drawUiSkinKnockoutButton(scene, btn);
        btn.buttonText.setVisible(false);
        if (btn.knockoutRt) {
            btn.knockoutRt.setVisible(true);
        }
        if (bg && w && h) {
            bg.clear();
            bg.lineStyle(2, 0xffffff, 1);
            bg.strokeRect(-w / 2, -h / 2, w, h);
        }
        return;
    }
    if (btn.knockoutRt) {
        btn.knockoutRt.setVisible(false);
    }
    btn.buttonText.setVisible(true);
    styleUiSkinText(btn.buttonText, false);
    if (bg && w && h) {
        bg.clear();
        bg.lineStyle(2, 0x000000, 1);
        bg.strokeRect(-w / 2, -h / 2, w, h);
    }
}

function drawUiSkinKnockoutButton(scene, btn) {
    const w = btn.buttonWidth;
    const h = btn.buttonHeight;
    if (!scene || !w || !h || !btn.buttonText) {
        return;
    }
    if (!btn.knockoutRt) {
        const rt = scene.add.renderTexture(0, 0, w, h);
        rt.setOrigin(0.5);
        btn.addAt(rt, 0);
        btn.knockoutRt = rt;
    }
    const rt = btn.knockoutRt;
    rt.clear();
    rt.fill(0x000000, 1, 0, 0, w, h);

    const font = (btn.buttonText.style && btn.buttonText.style.font) || `${UI.heading}px monospace`;
    const cutter = scene.make.text({
        x: 0,
        y: 0,
        text: btn.buttonText.text,
        add: false,
        style: {
            font,
            fill: '#ffffff',
            stroke: '#ffffff',
            strokeThickness: 3
        }
    });
    const x = Math.round((w - cutter.width) / 2);
    const y = Math.round((h - cutter.height) / 2);
    rt.erase(cutter, x, y);
    cutter.destroy();
}

function createUiSkinSwitch(scene, onToggle, options) {
    const opts = options || {};
    const width = scene.cameras.main.width;
    const height = scene.cameras.main.height;
    const btnW = 88;
    const btnH = 28;
    const y = opts.y != null ? opts.y : height - UI.pad - btnH / 2;
    const centerX = opts.x != null ? opts.x : width / 2;
    const label = scene.add.text(centerX - btnW / 2 - 8, y, 'SKIN', {
        font: `${UI.small}px monospace`,
        fill: '#000000'
    }).setOrigin(1, 0.5);
    const btn = scene.add.container(centerX + 20, y);
    const bg = scene.add.graphics();
    const text = scene.add.text(0, 0, 'OFF', {
        font: `${UI.small}px monospace`,
        fill: '#000000'
    }).setOrigin(0.5);
    btn.add([bg, text]);
    btn.buttonBg = bg;
    btn.buttonText = text;
    btn.tabWidth = btnW;
    btn.tabHeight = btnH;
    btn.skinLabel = label;
    const hitArea = new Phaser.Geom.Rectangle(-btnW / 2, -btnH / 2, btnW, btnH);
    btn.setInteractive(hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    bindPress(scene, btn, {
        onClick: () => {
            const next = !isUiSkinOn();
            setUiSkinOn(next);
            redrawUiSkinSwitch(btn, next);
            styleUiSkinText(label, next);
            if (typeof onToggle === 'function') {
                onToggle(next);
            }
        }
    });
    const on = isUiSkinOn();
    redrawUiSkinSwitch(btn, on);
    styleUiSkinText(label, on);
    return btn;
}

function redrawUiSkinSwitch(btn, on) {
    if (!btn) {
        return;
    }
    const w = btn.tabWidth;
    const h = btn.tabHeight;
    const bg = btn.buttonBg;
    bg.clear();
    if (on) {
        bg.fillStyle(0x000000, 1);
        bg.fillRect(-w / 2, -h / 2, w, h);
        btn.buttonText.setColor('#ffffff');
        btn.buttonText.setText('IN');
    } else {
        bg.lineStyle(2, 0x000000, 1);
        bg.strokeRect(-w / 2, -h / 2, w, h);
        btn.buttonText.setColor('#000000');
        btn.buttonText.setText('OFF');
    }
}

function pointerHitsUiSkinSwitch(scene, pointer, btn) {
    if (!btn || !pointer) {
        return false;
    }
    const bounds = btn.getBounds();
    if (Phaser.Geom.Rectangle.Contains(bounds, pointer.worldX, pointer.worldY)) {
        return true;
    }
    if (btn.skinLabel) {
        const labelBounds = btn.skinLabel.getBounds();
        if (Phaser.Geom.Rectangle.Contains(labelBounds, pointer.worldX, pointer.worldY)) {
            return true;
        }
    }
    return false;
}
