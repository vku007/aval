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
            if (this.skinHolder) this.skinHolder.release();
        });
        this.skinHolder.read(this);
        console.log('[GameSelectScene] create() started');
        fxEnter(this);
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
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
        const gap = 16;
        const totalHeight = buttons.reduce((sum, btn) => sum + btn.height, 0) + gap * (buttons.length - 1);
        let y = 140 + (height - 140 - 24 - totalHeight) / 2;

        buttons.forEach((btn) => {
            const made = this.createMenuButton(
                width / 2,
                y + btn.height / 2,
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
            y += btn.height + gap;
        });
        this.setSelectSkin(this.isSkinned);
    }

    update(time, delta) {
        if (this.isSkinned && this.skinHolder) {
            this.skinHolder.update(time, delta);
        }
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
    }

    onBackClick() {
        console.log('[GameSelectScene] Back clicked');
        fxGoTo(this, 'MenuScene');
    }

    onSelectKind(kind) {
        console.log('[GameSelectScene] Selected kind:', kind);
        if (kind === 'chapter') {
            fxGoTo(this, 'CampaignCatalogScene', undefined, { flash: true });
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
