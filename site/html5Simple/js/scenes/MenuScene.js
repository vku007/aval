/**
 * MenuScene
 * Candy style menu with the account button, Start Game, UI Tests, and Exit
 */
class MenuScene extends Phaser.Scene {
    constructor() {
        super({ key: 'MenuScene' });
        SkinHolder.attach(this, { name: 'MenuScene', version: 1, skinned: false });
        console.log('[MenuScene] Constructor called');
    }

    init() {
        exitTestsCanvas(this);
        this.isSkinned = isUiSkinOn();
    }

    preload() {
        this.skinHolder.preload(this);
        this.load.json('html5Build', 'resources/build.json');
    }

    create() {
        exitTestsCanvas(this);
        this.events.once('shutdown', () => {
            this.ladderAlive = false;
            if (this.skinHolder) this.skinHolder.release();
        });
        this.skinHolder.read(this);
        console.log('[MenuScene] create() started');
        fxEnter(this);
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        this.menuButtons = [];
        // Get user from registry
        const user = this.registry.get('currentUser');
        console.log('[MenuScene] User from registry:', user);
        const displayName = user?.name || 'Not Logged In';
        console.log('[MenuScene] Display name:', displayName);
        
        // User panel (upper left corner)
        this.playerText = this.add.text(UI.pad, UI.pad, `Player: ${displayName}`, {
            font: `${UI.body}px monospace`,
            fill: '#000000',
            wordWrap: { width: width - UI.pad * 2 }
        }).setOrigin(0, 0);

        this.currentDisplayName = displayName;
        this.standingLine = null;
        this.chaseLine = null;
        this.resetLine = null;
        this.menuChase = null;
        this.chaseRemaining = null;
        this.ladderAlive = true;
        this.ladderPanel = new MainLadderComponent(this, () => this.openLadder());

        this.titleText = this.add.text(width / 2, 176, 'Warm Adventure', {
            font: `${UI.title}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);

        this.subtitleText = this.add.text(width / 2, 212, 'Pick a match', {
            font: `${UI.body}px monospace`,
            fill: '#666666'
        }).setOrigin(0.5);

        if (isUiDebug()) {
            this.add.text(width / 2, 232, `${width}x${height}`, {
                font: `${UI.small}px monospace`,
                fill: '#666666'
            }).setOrigin(0.5);
        }

        const buttons = [
            {
                label: accountButtonLabel(this.registry.get('role')),
                heatName: 'Account',
                onClick: () => this.onAccountClick(),
                height: UI.menuBtnH
            },
            { label: 'START GAME', onClick: () => this.onStartGameClick(), height: UI.menuPrimaryH },
            { label: 'INVENTORY', onClick: () => this.onInventoryClick(), height: UI.menuBtnH },
            { label: 'UI TESTS', onClick: () => this.onUiTestsClick(), height: UI.menuBtnH },
            { label: 'EXIT', onClick: () => console.log('Exit Clicked'), height: UI.menuBtnH },
        ];
        const gap = 16;
        const skinH = 28;
        const buildH = 16;
        const buildMargin = 8;
        this.menuStackGap = gap;
        this.menuSkinH = skinH;
        this.menuBuildH = buildH;
        this.menuBuildMargin = buildMargin;

        buttons.forEach((btn) => {
            const isPrimary = btn.label === 'START GAME';
            const made = this.createMenuButton(width / 2, 0, btn.label, btn.onClick, btn.height, {
                strong: isPrimary,
                idleKind: isPrimary && UI.fx.menuPrimaryPulse ? 'pulse' : null,
                particles: true,
                heatName: btn.heatName || ''
            });
            if (btn.heatName === 'Account') {
                this.accountBtn = made;
            }
            if (isPrimary) {
                this.startGameBtn = made;
            }
            this.menuButtons.push(made);
        });

        const buildY = height - buildMargin - buildH / 2;
        const skinY = buildY - buildH / 2 - 10 - skinH / 2;
        this.skinSwitch = createUiSkinSwitch(this, (on) => this.setMenuSkin(on), { y: skinY });
        const buildInfo = this.cache.json.exists('html5Build') ? this.cache.json.get('html5Build') : null;
        this.buildText = this.add.text(width / 2, buildY, html5BuildLine(buildInfo), {
            font: `${UI.small}px monospace`,
            fill: '#666666'
        }).setOrigin(0.5);
        this.layoutMenuStack();
        this.setMenuSkin(this.isSkinned);
        this.loadLadder();
    }

    linkMenuHighlights() {
        const host = this.skinHolder && this.skinHolder.mounted;
        const heatMap = host && host.heatMap;
        const field = heatMap && heatMap.field;
        if (!heatMap || !field || field.destroyed) {
            return;
        }
        const list = this.skinHolder.nodesOf('back-highlight') || [];
        (this.menuButtons || []).forEach((btn) => {
            const key = menuHighlightKey(btn.heatName || btn.menuLabel);
            if (!key) {
                return;
            }
            let item = btn.menuHighlight;
            if (!item || !heatMapOwns(heatMap, item) || menuHighlightKey(item.name) !== key) {
                item = list.find((candidate) => {
                    return menuHighlightKey(candidate.name) === key && heatMapOwns(heatMap, candidate);
                });
            }
            if (!item) {
                item = createMenuButtonHighlight(heatMap, btn);
                if (item && Array.isArray(host.nodes)) {
                    host.nodes.push(item);
                    list.push(item);
                }
            }
            if (!item) {
                return;
            }
            placeMenuHighlightOnButton(heatMap, item, btn);
            if (btn.menuHighlight === item) {
                return;
            }
            item.armHover();
            btn.menuHighlight = item;
            btn.on('pointerover', () => item.setHovered(true));
            btn.on('pointerout', () => item.setHovered(false));
            if (pointerInsideMenuButton(this, btn)) {
                item.setHovered(true);
            }
        });
        this.linkLadderHighlight();
    }

    layoutMenuStack() {
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        const gap = this.menuStackGap || 16;
        const ladderGap = 40;
        const skinH = this.menuSkinH || 28;
        const buildH = this.menuBuildH || 16;
        const buildMargin = this.menuBuildMargin || 8;
        const top = this.subtitleText.y + this.subtitleText.height + 18;
        const bottom = height - buildMargin - buildH - 10 - skinH - 12;
        const panel = this.ladderPanel;
        const panelVisible = !!(panel && panel.root.visible);
        const panelH = panelVisible ? panel.height : 0;
        const buttons = this.menuButtons || [];
        const buttonsH = buttons.reduce((sum, btn) => sum + btn.buttonHeight, 0) + gap * Math.max(0, buttons.length - 1);
        const stackH = buttonsH + (panelVisible ? panelH + ladderGap : 0);
        let y = top + Math.max(0, (bottom - top - stackH) / 2);
        if (panelVisible) {
            panel.setPosition(width / 2, y + panelH / 2);
            y += panelH + ladderGap;
        }
        buttons.forEach((btn) => {
            btn.setY(y + btn.buttonHeight / 2);
            y += btn.buttonHeight + gap;
        });
        if (this.isSkinned) {
            this.linkMenuHighlights();
        }
    }

    linkLadderHighlight() {
        const panel = this.ladderPanel;
        if (!panel) {
            return;
        }
        const host = this.skinHolder && this.skinHolder.mounted;
        const heatMap = host && host.heatMap;
        const field = heatMap && heatMap.field;
        if (!heatMap || !field || field.destroyed) {
            return;
        }
        const list = this.skinHolder.nodesOf('back-highlight') || [];
        let item = panel.highlight;
        if (!item || !heatMapOwns(heatMap, item) || menuHighlightKey(item.name) !== 'ladder') {
            item = list.find((candidate) => {
                return menuHighlightKey(candidate.name) === 'ladder' && heatMapOwns(heatMap, candidate);
            });
        }
        if (!panel.root.visible) {
            if (item) {
                item.isVisible = false;
            }
            return;
        }
        if (!item) {
            item = createLadderHighlight(heatMap, panel);
            if (item && Array.isArray(host.nodes)) {
                host.nodes.push(item);
                list.push(item);
            }
        }
        if (!item) {
            return;
        }
        item.isVisible = true;
        fitLadderHighlight(heatMap, item, panel);
        if (panel.highlight === item) {
            return;
        }
        item.armHover();
        panel.highlight = item;
        panel.root.on('pointerover', () => item.setHovered(true));
        panel.root.on('pointerout', () => item.setHovered(false));
        if (pointerInsideMenuButton(this, panel.root)) {
            item.setHovered(true);
        }
    }

    update(time, delta) {
        if (this.isSkinned && this.skinHolder) {
            this.skinHolder.update(time, delta);
        }
        this.tickChase(delta);
    }

    async loadLadder() {
        if (typeof ladderClient === 'undefined' || typeof LadderCopy === 'undefined') return;
        try {
            const result = await ladderClient.summary();
            if (!this.ladderAlive) return;
            this.applySummary(result.body);
        } catch (error) {
            console.log('[MenuScene] Ladder summary failed:', error && error.message);
        }
    }

    applySummary(summary) {
        if (!summary || !this.ladderAlive || !this.ladderPanel) return;
        this.standingLine = summary.standing ? LadderCopy.standing(summary.standing) : null;
        const chase = summary.closestChase;
        this.menuChase = chase || null;
        if (chase) {
            this.chaseRemaining = ladderRemaining(chase.resetAt, summary.serverNow);
            const parts = mainLadderChaseParts(chase, this.chaseRemaining);
            this.chaseLine = parts.info;
            this.resetLine = parts.reset;
        } else {
            this.chaseRemaining = null;
            this.chaseLine = null;
            this.resetLine = null;
        }
        this.ladderPanel.setContent(this.standingLine, this.chaseLine, this.resetLine);
        this.layoutMenuStack();
    }

    tickChase(delta) {
        if (!this.menuChase || this.chaseRemaining == null || !this.ladderPanel || typeof LadderCopy === 'undefined') return;
        this.chaseRemaining = Math.max(0, this.chaseRemaining - (Number(delta) || 0));
        const parts = mainLadderChaseParts(this.menuChase, this.chaseRemaining);
        if (parts.info === this.chaseLine && parts.reset === this.resetLine) return;
        this.chaseLine = parts.info;
        this.resetLine = parts.reset;
        const moved = this.ladderPanel.setContent(this.standingLine, this.chaseLine, this.resetLine);
        if (moved) this.layoutMenuStack();
    }

    openLadder() {
        if (!this.ladderAlive) return;
        fxGoTo(this, 'LadderScene');
    }

    onInventoryClick() {
        fxGoTo(this, 'InventoryScene', { returnTo: 'MenuScene' });
    }

    setMenuSkin(on) {
        this.isSkinned = !!on;
        const holder = this.skinHolder;
        if (this.isSkinned) {
            if (!this.menuSkinLive()) {
                if (holder.mounted) holder.release();
                holder.mount(this, {
                    x: 0,
                    y: 0,
                    width: this.cameras.main.width,
                    height: this.cameras.main.height
                });
            } else {
                holder.setVisible(true);
            }
            if (holder.mounted) this.linkMenuHighlights();
        } else if (holder.mounted) {
            holder.setVisible(false);
        }
        styleUiSkinText(this.playerText, this.isSkinned);
        styleUiSkinText(this.titleText, this.isSkinned);
        styleUiSkinText(this.subtitleText, this.isSkinned);
        styleUiSkinText(this.buildText, this.isSkinned);
        if (this.buildText && !this.isSkinned) {
            this.buildText.setColor('#666666');
        }
        (this.menuButtons || []).forEach((btn) => {
            styleUiSkinMenuButton(this, btn, this.isSkinned);
        });
    }

    menuSkinLive() {
        const mounted = this.skinHolder && this.skinHolder.mounted;
        const heatMap = mounted && mounted.heatMap;
        const field = heatMap && heatMap.field;
        return !!(heatMap && field && !field.destroyed && heatMap.scene === this);
    }

    onAccountClick() {
        if (this.scene.isActive('AccountModalScene')) return;
        const mode = accountButtonLabel(this.registry.get('role')) === 'LOG OUT' ? 'logout' : 'sign-in';
        this.scene.launch('AccountModalScene', {
            mode: mode,
            onSuccess: (user, role) => this.updatePlayerPanel(user, role)
        });
    }

    setAccountLabel(label) {
        const btn = this.accountBtn;
        if (!btn || !btn.buttonText) return;
        btn.buttonText.setText(label);
        btn.menuLabel = label;
        styleUiSkinMenuButton(this, btn, this.isSkinned);
    }

    onStartGameClick() {
        console.log('[MenuScene] Start Game button clicked');
        fxGoTo(this, 'GameSelectScene', undefined, { flash: true });
    }

    onUiTestsClick() {
        console.log('[MenuScene] UI Tests button clicked');
        fxGoTo(this, 'TestsScene');
    }

    updatePlayerPanel(user, role) {
        const nextRole = arguments.length > 1 ? role : tokenRole(gameAPI.token);
        this.registry.set('role', nextRole);
        if (user) {
            this.registry.set('currentUser', user);
            if (this.playerText && user.name) {
                this.playerText.setText(`Player: ${user.name}`);
                this.currentDisplayName = user.name;
            }
        }
        this.setAccountLabel(accountButtonLabel(nextRole));
    }

    createMenuButton(x, y, label, callback, btnHeight = UI.menuBtnH, options = {}) {
        const btn = this.add.container(x, y);
        
        const btnWidth = UI.menuBtnW;

        const bg = this.add.graphics();
        bg.lineStyle(2, 0x000000, 1);
        bg.strokeRect(-btnWidth/2, -btnHeight/2, btnWidth, btnHeight);
        
        const text = this.add.text(0, 0, label, {
            font: `${UI.heading}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);
        
        btn.add([bg, text]);
        btn.menuLabel = label;
        btn.heatName = options.heatName || '';
        btn.buttonBg = bg;
        btn.buttonText = text;
        btn.buttonWidth = btnWidth;
        btn.buttonHeight = btnHeight;
        
        const hitArea = new Phaser.Geom.Rectangle(-btnWidth/2, -btnHeight/2, btnWidth, btnHeight);
        btn.setInteractive(hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });

        bindPress(this, btn, {
            onClick: callback,
            strong: !!options.strong,
            particles: !!options.particles,
            idleKind: options.idleKind || null
        });

        if (options.idleKind) {
            fxStartIdle(this, btn, options.idleKind);
        }
        return btn;
    }
}

function menuHighlightKey(name) {
    return String(name || '').toLowerCase().replace(/\s+/g, '');
}

function menuButtonHeatCell(heatMap, btn) {
    const field = heatMap.field;
    const bounds = heatMap.bounds;
    return {
        col: ((btn.x - bounds.x) / Math.max(bounds.width, 1)) * (field.cols - 1),
        row: ((btn.y - bounds.y) / Math.max(bounds.height, 1)) * (field.rows - 1)
    };
}

function placeMenuHighlightOnButton(heatMap, item, btn) {
    const emitter = item && item.emitter;
    if (!emitter || typeof emitter.setCenter !== 'function') {
        return;
    }
    const next = emitter.setCenter(menuButtonHeatCell(heatMap, btn));
    emitter.center.col = next.col;
    emitter.center.row = next.row;
}

function menuHeatCells(heatMap, pixels, axis) {
    const field = heatMap.field;
    const bounds = heatMap.bounds;
    const vertical = axis === 'row';
    const span = vertical ? field.rows - 1 : field.cols - 1;
    const size = vertical ? bounds.height : bounds.width;
    return (pixels / Math.max(size, 1)) * span;
}

function createLadderHighlight(heatMap, panel) {
    const cell = menuButtonHeatCell(heatMap, panel.root);
    const w = menuHeatCells(heatMap, panel.width, 'col');
    const h = menuHeatCells(heatMap, panel.height, 'row');
    return new UiBackHighlighter(heatMap, {
        name: 'Ladder',
        cycling: false,
        center: cell,
        target: { col: cell.col, row: cell.row },
        params: { speed: 6, delay: 0.5, gap: 0.4 },
        from: { width: w, height: h, angle: 0, heat: 0.1 },
        to: { width: w + 4, height: h + 4, angle: 0, heat: 0.9 }
    });
}

function fitLadderHighlight(heatMap, item, panel) {
    const emitter = item && item.emitter;
    if (!emitter || typeof emitter.setCenter !== 'function') {
        return;
    }
    const next = emitter.setCenter(menuButtonHeatCell(heatMap, panel.root));
    emitter.center.col = next.col;
    emitter.center.row = next.row;
    const w = Math.max(4, menuHeatCells(heatMap, panel.width, 'col'));
    const h = Math.max(4, menuHeatCells(heatMap, panel.height, 'row'));
    emitter.setParam('fromWidth', w);
    emitter.setParam('fromHeight', h);
    emitter.setParam('toWidth', w + 4);
    emitter.setParam('toHeight', h + 4);
    emitter.setParam('fromHeat', 0.1);
    emitter.setParam('toHeat', 0.9);
    if (!emitter.hover) {
        emitter.current = copyBackHighlightPose(emitter.from);
    }
}

function createMenuButtonHighlight(heatMap, btn) {
    const cell = menuButtonHeatCell(heatMap, btn);
    const primary = btn.buttonHeight >= UI.menuPrimaryH;
    return new UiBackHighlighter(heatMap, {
        name: btn.heatName || btn.menuLabel || 'Menu',
        cycling: false,
        center: cell,
        target: { col: cell.col, row: cell.row },
        params: { speed: 6, delay: 0.5, gap: 0.4 },
        from: { width: 106, height: primary ? 22 : 18, angle: 0, heat: 0.1 },
        to: { width: 108, height: primary ? 26 : 22, angle: 0, heat: 0.9 }
    });
}

function pointerInsideMenuButton(scene, btn) {
    const pointer = scene.input && scene.input.activePointer;
    if (!pointer || !btn) {
        return false;
    }
    const bounds = btn.getBounds();
    return Phaser.Geom.Rectangle.Contains(bounds, pointer.worldX, pointer.worldY);
}

