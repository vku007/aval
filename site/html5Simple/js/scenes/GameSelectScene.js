/**
 * GameSelectScene
 * Choose a game. When the menu skin is on, this scene uses that same
 * heat field with its own rods, coins, and shards.
 */
class GameSelectScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameSelectScene' });
        SkinHolder.attach(this, { name: 'GameSelectScene', version: 1, skinned: false });
        console.log('[GameSelectScene] Constructor called');
    }

    init() {
        this.isSkinned = isUiSkinOn();
    }

    preload() {
        this.skinHolder.preload(this);
    }

    create() {
        this.events.once('shutdown', () => {
            this.ladderAlive = false;
            if (this.skinHolder) this.skinHolder.release();
        });
        this.skinHolder.read(this);
        console.log('[GameSelectScene] create() started');
        fxEnter(this);
        const width = this.cameras.main.width;
        this.menuButtons = [];
        const user = this.registry.get('currentUser');
        const displayName = user?.name || 'Not Logged In';

        this.playerText = this.add.text(UI.pad, UI.pad, `Player: ${displayName}`, {
            font: `${UI.body}px monospace`,
            fill: '#000000',
            wordWrap: { width: width - UI.pad * 2 }
        }).setOrigin(0, 0);

        this.titleText = this.add.text(width / 2, 56, 'Warm Adventure', {
            font: `${UI.title}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);

        this.subtitleText = this.add.text(width / 2, 88, 'Choose a game', {
            font: `${UI.body}px monospace`,
            fill: '#666666'
        }).setOrigin(0.5);

        const buttons = [
            {
                label: 'CHAPTER I',
                kind: 'chapter',
                height: UI.menuPrimaryH,
                strong: true
            },
            {
                label: 'CUSTOM CAMPAIGN',
                kind: 'custom',
                height: UI.menuPrimaryH,
                strong: true
            },
            {
                label: 'BLITZ GAME',
                kind: 'blitz',
                height: UI.menuPrimaryH,
                strong: true
            },
            {
                label: 'BACK',
                kind: null,
                height: UI.menuBtnH,
                strong: false
            }
        ];
        this.selectGap = 16;
        this.ladderAlive = true;
        this.ladderPanel = new LadderComponent(this, {
            name: 'Ladder',
            width: UI.menuBtnW + 32
        });
        this.ladderPanel.root.setVisible(false);
        if (this.ladderPanel.root.input) this.ladderPanel.root.input.enabled = false;

        buttons.forEach((btn) => {
            const made = this.createMenuButton(
                width / 2,
                0,
                btn.label,
                () => {
                    if (btn.kind) {
                        this.onSelectKind(btn.kind, made);
                    } else {
                        this.onBackClick();
                    }
                },
                btn.height,
                {
                    strong: btn.strong,
                    idleKind: btn.strong && UI.fx.menuPrimaryPulse ? 'pulse' : null,
                    particles: true
                }
            );
            this.menuButtons.push(made);
        });
        this.layoutSelectStack();
        this.setSelectSkin(this.isSkinned);
        this.loadLadder();
    }

    layoutSelectStack() {
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        const gap = this.selectGap || 16;
        const ladderGap = 40;
        const top = this.subtitleText.y + this.subtitleText.height + 18;
        const bottom = height - 24;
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
        if (this.isSkinned) this.linkSelectHighlights();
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
            console.log('[GameSelectScene] Ladder summary failed:', error && error.message);
        }
    }

    applySummary(summary) {
        const panel = this.ladderPanel;
        if (!summary || !this.ladderAlive || !panel || typeof LadderCopy === 'undefined') return;
        const activity = summary.activity ? LadderCopy.activity(summary.activity) : '';
        const chase = summary.weeklyChase;
        let info = '';
        let remaining = null;
        if (chase && typeof ladderRemaining === 'function' && typeof mainLadderChaseParts === 'function') {
            remaining = ladderRemaining(chase.resetAt, summary.serverNow);
            info = mainLadderChaseParts(chase, remaining).info || '';
        }
        const lines = [activity, info].filter((line) => !!line);
        const show = lines.length > 0;
        if (show) panel.setInfo(lines, remaining);
        panel.root.setVisible(show);
        if (panel.root.input) panel.root.input.enabled = show;
        this.layoutSelectStack();
    }

    tickChase(delta) {
        const panel = this.ladderPanel;
        if (!panel || !panel.root.visible) return;
        const before = panel.height;
        panel.tick(delta);
        if (panel.height !== before) this.layoutSelectStack();
    }

    setSelectSkin(on) {
        this.isSkinned = !!on;
        const holder = this.skinHolder;
        if (this.isSkinned) {
            if (!this.selectSkinLive()) {
                if (holder.mounted) holder.release();
                const mounted = holder.mount(this, {
                    x: 0,
                    y: 0,
                    width: this.cameras.main.width,
                    height: this.cameras.main.height
                });
                if (mounted && !Array.isArray(mounted.highlighters)) mounted.highlighters = [];
            } else {
                holder.setVisible(true);
            }
            if (holder.mounted) this.linkSelectHighlights();
        } else if (holder.mounted) {
            holder.setVisible(false);
        }
        this.styleSelectText(this.playerText, this.isSkinned, '#000000');
        this.styleSelectText(this.titleText, this.isSkinned, '#000000');
        this.styleSelectText(this.subtitleText, this.isSkinned, '#666666');
        (this.menuButtons || []).forEach((btn) => {
            styleUiSkinMenuButton(this, btn, this.isSkinned);
        });
    }

    styleSelectText(text, on, offColor) {
        if (!text) {
            return;
        }
        if (!on) {
            text.setColor(offColor);
            if (typeof text.setStroke === 'function') {
                text.setStroke('#000000', 0);
            }
            return;
        }
        styleUiSkinText(text, true);
    }

    selectSkinLive() {
        const mounted = this.skinHolder && this.skinHolder.mounted;
        const heatMap = mounted && mounted.heatMap;
        const field = heatMap && heatMap.field;
        return !!(heatMap && field && !field.destroyed && heatMap.scene === this);
    }

    linkSelectHighlights() {
        const host = this.skinHolder && this.skinHolder.mounted;
        if (!host || !host.heatMap) {
            return;
        }
        if (!Array.isArray(host.highlighters)) host.highlighters = [];
        (this.menuButtons || []).forEach((btn) => {
            let highlight = btn.menuHighlight;
            if (!highlight || !heatMapOwns(host.heatMap, highlight)) {
                highlight = createGameSelectHighlight(host.heatMap, btn);
                host.highlighters.push(highlight);
            } else if (typeof placeMenuHighlightOnButton === 'function') {
                placeMenuHighlightOnButton(host.heatMap, highlight, btn);
            }
            if (btn.menuHighlight === highlight) {
                return;
            }
            highlight.armHover();
            btn.menuHighlight = highlight;
            btn.on('pointerover', () => highlight.setHovered(true));
            btn.on('pointerout', () => highlight.setHovered(false));
            if (typeof pointerInsideMenuButton === 'function' && pointerInsideMenuButton(this, btn)) {
                highlight.setHovered(true);
            }
        });
        this.linkSelectLadderHighlight();
    }

    linkSelectLadderHighlight() {
        const panel = this.ladderPanel;
        if (!panel) return;
        const host = this.skinHolder && this.skinHolder.mounted;
        const heatMap = host && host.heatMap;
        const field = heatMap && heatMap.field;
        if (!heatMap || !field || field.destroyed) return;
        if (!Array.isArray(host.highlighters)) host.highlighters = [];
        let item = panel.highlight;
        if (!item || !heatMapOwns(heatMap, item)) item = null;
        if (!panel.root.visible) {
            if (item) item.isVisible = false;
            return;
        }
        if (!item && typeof createLadderHighlight === 'function') {
            item = createLadderHighlight(heatMap, panel);
            host.highlighters.push(item);
        }
        if (!item) return;
        item.isVisible = true;
        if (typeof fitLadderHighlight === 'function') fitLadderHighlight(heatMap, item, panel);
        if (panel.highlight === item) return;
        item.armHover();
        panel.highlight = item;
        panel.root.on('pointerover', () => item.setHovered(true));
        panel.root.on('pointerout', () => item.setHovered(false));
        if (typeof pointerInsideMenuButton === 'function' && pointerInsideMenuButton(this, panel.root)) {
            item.setHovered(true);
        }
    }

    onBackClick() {
        console.log('[GameSelectScene] Back clicked');
        fxGoTo(this, 'MenuScene');
    }

    onSelectKind(kind) {
        console.log('[GameSelectScene] Selected kind:', kind);
        if (kind === 'chapter') {
            fxGoTo(this, 'ChapterScene', { definitionId: 'chapter-i' }, { flash: true });
            return;
        }
        if (kind === 'custom') {
            fxGoTo(this, 'CampaignSetupScene', undefined, { flash: true });
            return;
        }
        if (kind === 'blitz') {
            // {} replaces the last start payload. A missing payload would keep a campaign match.
            fxGoTo(this, 'BlitzGameScene', {}, { flash: true });
        }
    }

    createMenuButton(x, y, label, callback, btnHeight = UI.menuBtnH, options = {}) {
        const btn = this.add.container(x, y);
        const btnWidth = UI.menuBtnW;

        const bg = this.add.graphics();
        bg.lineStyle(2, 0x000000, 1);
        bg.strokeRect(-btnWidth / 2, -btnHeight / 2, btnWidth, btnHeight);

        const text = this.add.text(0, 0, label, {
            font: `${UI.heading}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);

        btn.add([bg, text]);
        btn.menuLabel = label;
        btn.buttonBg = bg;
        btn.buttonText = text;
        btn.buttonWidth = btnWidth;
        btn.buttonHeight = btnHeight;

        const hitArea = new Phaser.Geom.Rectangle(-btnWidth / 2, -btnHeight / 2, btnWidth, btnHeight);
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

function createGameSelectHighlight(heatMap, btn) {
    const field = heatMap.field;
    const bounds = heatMap.bounds;
    const cell = {
        col: ((btn.x - bounds.x) / Math.max(bounds.width, 1)) * (field.cols - 1),
        row: ((btn.y - bounds.y) / Math.max(bounds.height, 1)) * (field.rows - 1)
    };
    const primary = btn.buttonHeight >= UI.menuPrimaryH;
    return new UiBackHighlighter(heatMap, {
        name: btn.menuLabel || 'Select',
        cycling: false,
        center: cell,
        target: { col: cell.col, row: cell.row },
        params: { speed: 6, delay: 0.5, gap: 0.4 },
        from: { width: 106, height: primary ? 22 : 18, angle: 0, heat: 0.1 },
        to: { width: 108, height: primary ? 26 : 22, angle: 0, heat: 0.9 }
    });
}
