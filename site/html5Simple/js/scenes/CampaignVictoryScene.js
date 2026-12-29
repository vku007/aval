/**
 * CampaignVictoryScene
 * The chapter score after a campaign win. OK returns to the chapter.
 * The background is the composite editor's heat field and the same stage objects.
 */
class CampaignVictoryScene extends Phaser.Scene {
    constructor() {
        super({ key: 'CampaignVictoryScene' });
        SkinHolder.attach(this, { name: 'CampaignVictoryScene', version: 1, skinned: true });
    }

    init(data) {
        this.score = data && data.score;
        this.scoreWeights = data && data.scoreWeights;
        this.notice = data && data.ladder;
        this.definitionId = (data && data.definitionId) || 'chapter-i';
        this.left = false;
    }

    preload() {
        this.skinHolder.preload(this);
    }

    create() {
        if (typeof exitTestsCanvas === 'function') exitTestsCanvas(this);
        fxEnter(this);
        this.skinHolder.read(this);
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        this.skinHolder.mount(this, { x: 0, y: 0, width: width, height: height });
        this.events.once('shutdown', () => {
            if (this.skinHolder) this.skinHolder.release();
        });

        const scored = (typeof CampaignScoreLines !== 'undefined')
            ? CampaignScoreLines.lines(this.score, this.scoreWeights)
            : [];
        const notice = this.notice;
        const coins = (typeof LadderCopy !== 'undefined')
            ? LadderCopy.coinLines(notice && notice.coins)
            : [];
        const medal = notice && notice.medal === true ? ['Silver medal'] : [];
        const ladder = (typeof LadderCopy !== 'undefined')
            ? LadderCopy.victoryLines(notice)
            : [];
        const lines = ['Victory']
            .concat(scored.map((line) => line.text))
            .concat(coins)
            .concat(medal)
            .concat(ladder);
        const size = (typeof UI !== 'undefined' && UI.body) ? UI.body : 16;
        const skinned = !!(this.skinHolder.mounted && this.skinHolder.mounted.heatMap);
        let y = Math.max(120, (height - (lines.length * (size + 18) + 80)) / 2);
        this.lines = [];
        lines.forEach((line) => {
            const text = this.add.text(width / 2, y, line, {
                font: `${size}px monospace`,
                fill: '#000000',
                align: 'center',
                wordWrap: { width: width - 48 }
            }).setOrigin(0.5, 0).setDepth(10);
            if (typeof styleUiSkinText === 'function') {
                styleUiSkinText(text, skinned);
            }
            this.lines.push(text);
            y += text.height + 16;
        });
        this.okButton(width, y + 24, skinned);
        if (skinned) {
            this.linkOkHighlight();
        }
    }

    update(time, delta) {
        if (this.isSkinned && this.skinHolder) {
            this.skinHolder.update(time, delta);
        }
    }

    okButton(width, y, skinned) {
        const w = Math.min(280, width - 48);
        const h = (typeof UI !== 'undefined' && UI.menuBtnH) ? UI.menuBtnH : 44;
        const btn = this.add.container(width / 2, y + h / 2);
        btn.setDepth(10);
        const bg = this.add.graphics();
        bg.lineStyle(2, 0x000000, 1);
        bg.strokeRect(-w / 2, -h / 2, w, h);
        const text = this.add.text(0, 0, 'OK', {
            font: `${(typeof UI !== 'undefined' && UI.heading) ? UI.heading : 16}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);
        btn.add([bg, text]);
        btn.menuLabel = 'OK';
        btn.buttonBg = bg;
        btn.buttonText = text;
        btn.buttonWidth = w;
        btn.buttonHeight = h;
        btn.setInteractive(
            new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
            Phaser.Geom.Rectangle.Contains
        );
        bindPress(this, btn, {
            isEnabled: () => !this.left,
            onClick: () => this.leave()
        });
        if (skinned && typeof styleUiSkinMenuButton === 'function') {
            styleUiSkinMenuButton(this, btn, true);
        }
        this.okBtn = btn;
    }

    linkOkHighlight() {
        const host = this.skinHolder && this.skinHolder.mounted;
        const btn = this.okBtn;
        if (!host || !host.heatMap || !btn || typeof UiBackHighlighter !== 'function') {
            return;
        }
        if (!Array.isArray(host.highlighters)) host.highlighters = [];
        const field = host.heatMap.field;
        const bounds = host.heatMap.bounds;
        const cell = {
            col: ((btn.x - bounds.x) / Math.max(bounds.width, 1)) * (field.cols - 1),
            row: ((btn.y - bounds.y) / Math.max(bounds.height, 1)) * (field.rows - 1)
        };
        const highlight = new UiBackHighlighter(host.heatMap, {
            name: 'OK',
            cycling: false,
            center: cell,
            target: { col: cell.col, row: cell.row },
            params: { speed: 6, delay: 0.5, gap: 0.4 },
            from: { width: 106, height: 18, angle: 0, heat: 0.1 },
            to: { width: 108, height: 22, angle: 0, heat: 0.9 }
        });
        host.highlighters.push(highlight);
        highlight.armHover();
        btn.menuHighlight = highlight;
        btn.on('pointerover', () => highlight.setHovered(true));
        btn.on('pointerout', () => highlight.setHovered(false));
    }

    leave() {
        if (this.left) return;
        this.left = true;
        fxGoTo(this, 'ChapterScene', { definitionId: this.definitionId || 'chapter-i' });
    }
}
