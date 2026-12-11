/**
 * CampaignMapScene
 * Title, turn and stock pictures, hexes, tile dock, hint, message, and
 * session. The shop is a modal visit with OK and CANCEL, no close glyph,
 * and the basket is sent only on OK. + and − write the order, one
 * at a time, starting at 0. There is no Buy. The unit price is a
 * numeral and a run of the wallet's copper picture. Chosen goods
 * and the total sit under the price list. Log, found, and the fee card are
 * dim-layer panels. Dig and leave confirm on a heat-field card before the
 * command is sent. Dig and leave offer OK and Cancel, with no close glyph.
 * Those buttons are solid, and each sits on a back highlight. A finished
 * run with a score opens CampaignVictoryScene instead of a score card.
 * The history log is that same heat field. Its events scroll. OK closes it,
 * with no close glyph. Each of
 * those buttons has a back highlight on the card.
 * The map sits on the main-scene heat field and its hot rods.
 * The shop panel and the dig card fit that same heat field to their rectangle.
 * Each shop resource is the outcome scene's animated picture,
 * scaled to the row. The player's stock uses those same pictures
 * in two rows: gestures, then effects. Each gesture count has a
 * two-row rectangle amount table just to its right, with enough
 * columns for that stack's cap, sized so three fit on the row.
 * Each effect count has a two-column round amount table just to
 * its right, with enough rows for that stack's cap, sized so four
 * fit on the row. The stock row height stays as it is.
 * Tile products and the other
 * stack icons use those pictures too. A seen tile's attack control,
 * in the dock, is the Go pictogram from the game scene, drawn on a
 * black round the same way Leave is. An owned tile's upgrade control
 * is the Cross from resources/Plus_composite.json, the animated plus
 * on that composite, on a black round the same way Leave is. The mine outline and the
 * plus stroke remain the fallback when that file is not loaded. An owned
 * tile's dig control is the skin editor's Disk: the round disk and
 * its four balls, fitted into the button. The pick stroke remains
 * the fallback when that Disk cannot be created. The turn counter is a solid
 * black rectangle on the upper-left of the map, one tile down, over
 * the hexes. It reads "{n} Turns". The attack action is the prime
 * pictogram from the extended game, the same height as that counter,
 * on the upper-right of the map. When the action is already used,
 * only the glistening ring remains. Leave uses the game scene's cancel
 * cross, at that button's size, in the title's right corner. History
 * takes the map gutter, or the right of the session row when a hex
 * occupies that corner. Next turn is half the session
 * width. Marketplace is wide enough for that word. Both use the
 * main-menu button fill and a back highlight.
 * While a battle is open, Play is the Go pictogram from the game scene
 * and Cancel is that scene's cancel cross. Both sit on a black round,
 * the same way as the dock attack control.
 * The scene holds the view,
 * its ETag, and one notice.
 * Hovering a picture writes its short description into the hint line.
 */
class CampaignMapScene extends Phaser.Scene {
    constructor() {
        super({ key: 'CampaignMapScene' });
        SkinHolder.attach(this, { name: 'CampaignMapScene', version: 1, skinned: true });
        [
            ['shop', 'CampaignMapSceneShop'],
            ['log', 'CampaignMapSceneLog'],
            ['leave', 'CampaignMapSceneLeave'],
            ['score', 'CampaignMapSceneScore'],
            ['dig', 'CampaignMapSceneDig'],
            ['attack', 'CampaignMapSceneAttack']
        ].forEach(([key, name]) => {
            this.windowSkins[key] = new SkinHolder(this, {
                name: name,
                version: 1,
                kind: 'window',
                fitRods: true
            });
        });
    }

    init(data) {
        exitTestsCanvas(this);
        this.readStartData(data);
    }

    preload() {
        this.skinHolder.preload(this);
        this.eachWindowHolder((holder) => holder.preload(this));
    }

    create(data) {
        exitTestsCanvas(this);
        this.generation = (this.generation || 0) + 1;
        this.alive = true;
        this.left = false;
        this.view = null;
        this.etag = null;
        this.notice = null;
        this.sheet = null;
        this.selected = null;
        this.focusId = null;
        this.shopFocus = null;
        this.scoreClosed = false;
        this.moveAlreadyPlayed = false;
        this.battleKey = '';
        this.emptyBattleGets = 0;
        this.shopBasket = {};
        this.paintingShop = false;
        this.paintingDig = false;
        this.paintingAttack = false;
        this.paintingLeave = false;
        this.paintingScore = false;
        this.paintingLog = false;
        this.logScroll = 0;
        this.shopDrawn = false;
        this.digDrawn = false;
        this.attackDrawn = false;
        this.leaveDrawn = false;
        this.scoreDrawn = false;
        this.logDrawn = false;
        this.releaseShopMarks();
        this.releaseShopReceipts();
        this.releaseShopCopper();
        this.releaseStockMarks();
        this.releaseItemAmounts();
        this.releaseShopSkin();
        this.releaseDigSkin();
        this.releaseAttackSkin();
        this.releaseLeaveSkin();
        this.releaseScoreSkin();
        this.releaseLogSkin();
        this.releaseMapSkin();
        this.releaseAttackPrime();
        this.releaseDockGo();
        this.releaseMineUpgrade();
        this.releaseDigDisk();
        this.releaseBattleGo();
        this.releaseBattleAutobattle();
        this.releaseBattleCancel();
        this.releaseLeaveCross();
        this.errorText = null;
        this.showReload = false;
        this.busy = false;
        this.attackConfirm = null;
        this.digConfirm = null;
        this.hideAttackFeeNotice = false;
        this.uiObjects = [];
        this.hoverHint = '';
        this.hoverToken = null;
        this.hintText = null;
        this.hintPlace = null;
        this.clearingUi = false;
        this.instanceId = null;
        this.settledGameId = null;
        this.settledOver = false;
        this.pendingOutcome = null;
        this.refreshQueued = false;
        this.readStartData(data);
        const generation = this.generation;
        this.events.once('shutdown', () => {
            this.releaseShopMarks();
            this.releaseShopReceipts();
            this.releaseStockMarks();
            this.releaseItemAmounts();
            this.releaseStackMarks();
            this.releaseShopSkin();
            this.releaseDigSkin();
            this.releaseAttackSkin();
            this.releaseLeaveSkin();
            this.releaseScoreSkin();
            this.releaseLogSkin();
            this.releaseMapSkin();
            this.releaseAttackPrime();
            this.releaseDockGo();
            this.releaseMineUpgrade();
            this.releaseDigDisk();
            this.releaseBattleGo();
            this.releaseBattleAutobattle();
            this.releaseBattleCancel();
            this.releaseLeaveCross();
            if (this.generation === generation) this.alive = false;
        });
        this.readCampaignSkins();
        fxEnter(this);
        this.draw();
        this.boot(generation);
    }

    readStartData(data) {
        if (!data) return;
        if (data.instanceId) this.instanceId = data.instanceId;
        if (data.settledGameId) this.settledGameId = data.settledGameId;
        if (data.settledOver) this.settledOver = true;
    }

    current(generation) {
        return this.alive && this.generation === generation;
    }

    async boot(generation) {
        const ok = await this.reload(generation);
        if (!this.current(generation) || !ok) return;
        const battle = this.view && this.view.activeBattle;
        if (this.settledOver && battle && battle.gameId && battle.gameId === this.settledGameId) {
            this.settledOver = false;
            const again = await this.reload(generation);
            if (!this.current(generation) || !again) return;
            this.settledOver = true;
        }
        await this.repairEmptyBattle(generation);
        if (!this.current(generation) || this.showReload) return;
        if (this.openBattleResult(generation)) return;
        if (this.openCampaignVictory()) return;
        this.draw();
    }

    async repairEmptyBattle(generation) {
        const battle = this.view && this.view.activeBattle;
        if (!battle || battle.gameId || this.emptyBattleGets >= 1) return;
        this.emptyBattleGets += 1;
        await this.reload(generation);
    }

    async reload(generation) {
        const ticket = generation || this.generation;
        try {
            const result = await this.readWithRetry(() => campaignClient.get(this.instanceId));
            if (!this.current(ticket)) return false;
            this.applyGet(result);
            this.showReload = false;
            this.errorText = null;
            return true;
        } catch (error) {
            if (!this.current(ticket)) return false;
            this.noteReadError(error);
            this.draw();
            return false;
        }
    }

    async readWithRetry(getter) {
        try {
            return await getter();
        } catch (error) {
            if (error.statusCode === 412 || error.message === 'Could not read the campaign') {
                return getter();
            }
            throw error;
        }
    }

    noteReadError(error) {
        if (error.statusCode === 404) {
            this.goCatalog();
            return;
        }
        if (error.statusCode === 412 || error.statusCode === 0 || error.message === 'Could not read the campaign') {
            this.showReload = true;
            this.errorText = 'Could not read the campaign';
            return;
        }
        this.errorText = (error.data && error.data.detail) || error.message;
    }

    applyGet(result) {
        this.view = result.body.campaign;
        this.etag = result.etag;
        this.notice = null;
        this.pendingOutcome = (result.body && result.body.battleOutcome) || null;
        this.syncBattle();
    }

    openBattleResult() {
        if (!this.settledOver || !this.pendingOutcome || !this.instanceId) return false;
        const outcome = this.pendingOutcome;
        this.settledOver = false;
        this.pendingOutcome = null;
        this.left = true;
        fxGoTo(this, CampaignLabels.battleSceneKey(outcome), {
            instanceId: this.instanceId,
            battleOutcome: outcome
        });
        return true;
    }

    applyCommand(result) {
        const body = result.body || {};
        this.view = body.campaign;
        this.etag = result.etag;
        this.pendingOutcome = body.battleOutcome || null;
        if (body.found) this.notice = { kind: 'found', found: body.found, lost: body.lost };
        else this.notice = null;
        this.errorText = null;
        this.syncBattle();
    }

    syncBattle() {
        const battle = this.view && this.view.activeBattle;
        const key = battle ? `${battle.q}:${battle.r}:${battle.gameId || ''}` : '';
        if (key !== this.battleKey) {
            this.battleKey = key;
            this.moveAlreadyPlayed = false;
            if (!battle || battle.gameId) this.emptyBattleGets = 0;
        }
    }

    async post(body) {
        if (this.busy || this.left || !body || !this.view || !this.etag) return;
        const generation = this.generation;
        this.busy = true;
        this.errorText = null;
        try {
            const result = await campaignClient.act(this.view.id, body, this.etag);
            if (!this.current(generation)) return;
            this.applyCommand(result);
            const outcome = result.body && result.body.battleOutcome;
            if (outcome && this.view && this.view.id) {
                this.left = true;
                fxGoTo(this, CampaignLabels.battleSceneKey(outcome), {
                    instanceId: this.view.id,
                    battleOutcome: outcome
                });
                return;
            }
            this.leaveToCatalog(body);
        } catch (error) {
            if (!this.current(generation)) return;
            await this.onCommandError(error, generation);
            if (this.current(generation)) this.leaveToCatalog(body);
        } finally {
            this.busy = false;
            if (this.current(generation) && !this.left) this.draw();
        }
    }

    async onCommandError(error, generation) {
        const status = error.statusCode;
        const detail = (error.data && error.data.detail) || '';
        if (status === 412 || status === 0 || error.message === 'Could not read the campaign') {
            await this.reload(generation);
            return;
        }
        if (status === 409 && error.data && error.data.gameId) {
            await this.reload(generation);
            this.sheet = null;
            this.selected = null;
            return;
        }
        if (status === 409 && detail === 'The battle already has a move') {
            await this.reload(generation);
            this.moveAlreadyPlayed = true;
            return;
        }
        if (status === 409 && detail === 'No open battle') {
            await this.reload(generation);
            return;
        }
        if (status === 404) {
            this.goCatalog();
            return;
        }
        this.errorText = detail || error.message;
    }

    onOffer(action) {
        if (!action || !action.enabled || !action.send || !action.body || this.busy || this.blockingCard()) return;
        if (action.id === 'dig') {
            this.digConfirm = action;
            this.refresh();
            return;
        }
        if (action.confirm === 'fee' && !CampaignOffers.hidesAttackFeeNotice(this.registry.get('currentUser'))) {
            this.attackConfirm = action;
            this.hideAttackFeeNotice = false;
            this.refresh();
            return;
        }
        this.post(action.body);
    }

    toggleHideAttackFeeNotice() {
        if (!this.attackConfirm || this.busy) return;
        this.hideAttackFeeNotice = !this.hideAttackFeeNotice;
        this.refresh();
    }

    async closeAttackConfirm() {
        if (!this.attackConfirm || this.busy) return;
        const hide = !!this.hideAttackFeeNotice;
        this.attackConfirm = null;
        this.hideAttackFeeNotice = false;
        this.refresh();
        if (hide) await this.saveHideAttackFeeNotice();
    }

    closeDigConfirm() {
        if (!this.digConfirm || this.busy) return;
        this.digConfirm = null;
        this.refresh();
    }

    confirmDig() {
        const action = this.digConfirm;
        if (!action || this.busy || this.left) return;
        this.digConfirm = null;
        this.refresh();
        if (this.alive && !this.left) this.post(action.body);
    }

    blockingCard() {
        return !!(this.attackConfirm || this.digConfirm);
    }

    async confirmAttack() {
        const action = this.attackConfirm;
        if (!action || this.busy || this.left) return;
        const hide = !!this.hideAttackFeeNotice;
        this.attackConfirm = null;
        this.hideAttackFeeNotice = false;
        this.refresh();
        if (hide) await this.saveHideAttackFeeNotice();
        if (this.alive && !this.left) this.post(action.body);
    }

    async saveHideAttackFeeNotice() {
        if (typeof gameAPI === 'undefined' || !this.etag) return;
        try {
            const result = await gameAPI.patchMe({ settings: { hideAttackFeeNotice: true } }, this.etag);
            if (!this.alive) return;
            if (result && result.etag) this.etag = result.etag;
            if (result && result.body) {
                gameAPI.user = result.body;
                this.registry.set('currentUser', result.body);
            }
        } catch (error) {
            console.error('[CampaignMapScene] Could not store the fee-card setting', error);
        }
    }

    noteTap() {
        if (!this.errorText) return;
        this.errorText = null;
    }

    onCell(tile) {
        if (this.busy || this.blockingCard() || !this.view || this.view.activeBattle || this.scoreOpen()) return;
        this.noteTap();
        const same = this.selected && this.selected.q === tile.q && this.selected.r === tile.r;
        if (same) {
            this.selected = null;
            this.focusId = null;
        } else {
            this.selected = { q: tile.q, r: tile.r };
            const actions = CampaignOffers.tileSheet(this.view, tile).actions;
            this.focusId = this.defaultFocus(actions);
        }
        this.refresh();
    }

    openSheet(name) {
        if (this.busy || this.blockingCard()) return;
        if (name === 'shop' && this.sheet === 'shop') return;
        this.noteTap();
        if (this.notice) this.notice = null;
        if (name === 'shop') {
            this.shopBasket = {};
            this.sheet = 'shop';
            this.refresh();
            return;
        }
        this.sheet = this.sheet === name ? null : name;
        if (name === 'log') this.logScroll = 0;
        this.refresh();
    }

    closePanel() {
        if (this.busy) return;
        this.noteTap();
        this.logScroll = 0;
        this.sheet = null;
        this.refresh();
    }

    closeScore() {
        if (this.busy) return;
        this.noteTap();
        this.scoreClosed = true;
        this.refresh();
    }

    scoreOpen() {
        return !!(this.view && this.view.score && !this.scoreClosed);
    }

    openCampaignVictory() {
        if (this.left || !this.scoreOpen()) return false;
        const view = this.view;
        this.left = true;
        fxGoTo(this, 'CampaignVictoryScene', {
            score: view.score,
            scoreWeights: view.rules && view.rules.scoreWeights
        });
        return true;
    }

    onTileAction(action) {
        if (this.busy || !action) return;
        this.noteTap();
        this.focusId = action.id;
        if (!action.enabled) {
            this.refresh();
            return;
        }
        this.onOffer(action);
    }

    focusShop(row) {
        if (this.busy || !row) return;
        this.noteTap();
        this.shopFocus = row;
        this.refresh();
    }

    defaultFocus(actions) {
        const order = ['attack', 'dig', 'upgrade', 'search'];
        const list = actions || [];
        for (let i = 0; i < order.length; i += 1) {
            const id = order[i];
            if (list.some((action) => action.id === id)) return id;
        }
        return null;
    }

    nudge(item, delta) {
        if (this.busy) return;
        this.noteTap();
        const rows = CampaignOffers.shopRows(this.view, this.shopBasket);
        const row = rows.find((entry) => entry.item === item);
        if (!row) return;
        if (delta > 0 && !row.canAdd) {
            this.shopFocus = row;
            this.refresh();
            return;
        }
        if (delta < 0 && row.amount < 1) {
            this.refresh();
            return;
        }
        const next = row.amount + delta;
        this.shopBasket = next < 1
            ? CampaignOffers.shopBasket.clearLine(this.shopBasket, item)
            : CampaignOffers.shopBasket.stage(this.shopBasket, item, next);
        this.shopFocus = row;
        this.refresh();
    }

    clearShopLine(item) {
        if (this.busy) return;
        this.noteTap();
        this.shopBasket = CampaignOffers.shopBasket.clearLine(this.shopBasket, item);
        this.refresh();
    }

    cancelShop() {
        if (this.busy) return;
        this.noteTap();
        this.closeShopVisit();
        this.refresh();
    }

    closeShopVisit() {
        this.shopBasket = {};
        this.sheet = null;
    }

    async commitShop() {
        if (this.busy || this.left || !this.view) return;
        const body = CampaignOffers.shopBasket.commitBody(this.view, this.shopBasket);
        if (!body) {
            this.cancelShop();
            return;
        }
        if (!this.etag) return;
        const generation = this.generation;
        this.busy = true;
        this.errorText = null;
        try {
            const result = await campaignClient.act(this.view.id, body, this.etag);
            if (!this.current(generation)) return;
            this.applyCommand(result);
            this.closeShopVisit();
            const outcome = result.body && result.body.battleOutcome;
            if (outcome && this.view && this.view.id) {
                this.left = true;
                fxGoTo(this, CampaignLabels.battleSceneKey(outcome), {
                    instanceId: this.view.id,
                    battleOutcome: outcome
                });
            }
        } catch (error) {
            if (!this.current(generation)) return;
            const status = error.statusCode;
            const detail = (error.data && error.data.detail) || '';
            if (status === 400) {
                this.errorText = detail || error.message;
                return;
            }
            if (status === 412 || status === 0 || error.message === 'Could not read the campaign') {
                this.closeShopVisit();
                await this.reload(generation);
                return;
            }
            await this.onCommandError(error, generation);
        } finally {
            this.busy = false;
            if (this.current(generation) && !this.left) this.draw();
        }
    }

    dismissNotice() {
        this.noteTap();
        this.notice = null;
        this.refresh();
    }

    refresh() {
        if (this.refreshQueued) return;
        this.refreshQueued = true;
        queueMicrotask(() => {
            this.refreshQueued = false;
            if (this.alive && !this.left) this.draw();
        });
    }

    onReload() {
        if (this.busy || this.left) return;
        const generation = this.generation;
        this.busy = true;
        this.reload(generation).finally(() => {
            this.busy = false;
            if (this.current(generation) && !this.left) this.draw();
        });
    }

    onPlay() {
        const battle = this.view && this.view.activeBattle;
        if (this.busy || this.left || !battle || !battle.gameId) return;
        this.left = true;
        fxGoTo(this, 'BlitzGameScene', {
            gameId: battle.gameId,
            campaignId: this.view.id,
            returnTo: 'CampaignMapScene'
        });
    }

    onBack() {
        if (this.left || this.blockingCard()) return;
        this.left = true;
        fxGoTo(this, 'CampaignCatalogScene');
    }

    leaveToCatalog(body) {
        if (this.left || !body || body.type !== 'leave') return;
        if (this.view && this.view.status === 'finished' && this.view.finishReason === 'abandoned') {
            this.goCatalog();
        }
    }

    goCatalog() {
        if (this.left) return;
        this.left = true;
        fxGoTo(this, 'CampaignCatalogScene');
    }

    selectedTile() {
        if (!this.selected || !this.view) return null;
        return (this.view.tiles || []).find((tile) => tile.q === this.selected.q && tile.r === this.selected.r) || null;
    }

    update(time, delta) {
        if (this.isSkinned && this.skinHolder) {
            this.skinHolder.update(time, delta);
        }
        this.eachWindowHolder((holder) => {
            if (holder.mounted) holder.update(time, delta);
        });
        this.tickPictures(this.shopMarks, time, delta);
        this.tickPictures(this.shopReceiptMarks, time, delta);
        if (this.shopCopper && this.shopCopper.update) this.shopCopper.update(time, delta);
        this.tickPictures(this.stockMarks, time, delta);
        this.tickPictures(this.stackMarks, time, delta);
        if (this.attackPrime && this.attackPrime.update) {
            this.attackPrime.update(time, delta);
        }
        if (this.dockGo && this.dockGo.update) {
            this.dockGo.update(time, delta);
        }
        if (this.mineUpgrade && this.mineUpgrade.update) {
            this.mineUpgrade.update(time, delta);
        }
        if (this.digDisk && this.digDisk.update) {
            this.digDisk.update(time, delta);
        }
        if (this.battleGo && this.battleGo.update) {
            this.battleGo.update(time, delta);
        }
        if (this.battleAutobattle && this.battleAutobattle.update) {
            this.battleAutobattle.update(time, delta);
        }
        if (this.battleCancel && this.battleCancel.update) {
            this.battleCancel.update(time, delta);
        }
        if (this.leaveCross && this.leaveCross.update) {
            this.leaveCross.update(time, delta);
        }
        this.tickPictures(this.itemAmounts, time, delta);
    }

    tickPictures(marks, time, delta) {
        if (!marks) return;
        Object.keys(marks).forEach((key) => {
            const mark = marks[key];
            if (mark && mark.update) mark.update(time, delta);
        });
    }

    draw() {
        if (this.left) return;
        if (this.openCampaignVictory()) return;
        this.ensureMapSkin();
        this.hideSessionHighlights();
        this.shopDrawn = false;
        this.digDrawn = false;
        this.attackDrawn = false;
        this.leaveDrawn = false;
        this.scoreDrawn = false;
        this.logDrawn = false;
        this.shopMarksUsed = {};
        this.shopReceiptMarksUsed = {};
        this.stockMarksUsed = {};
        this.itemAmountsUsed = {};
        this.stackMarkCursor = 0;
        this.attackPrimeUsed = false;
        this.dockGoUsed = false;
        this.mineUpgradeUsed = false;
        this.digDiskUsed = false;
        this.battleGoUsed = false;
        this.battleAutobattleUsed = false;
        this.battleCancelUsed = false;
        this.leaveCrossUsed = false;
        this.clearingUi = true;
        this.hoverHint = '';
        this.hoverToken = null;
        this.hintText = null;
        this.hintPlace = null;
        this.clearUi();
        this.clearingUi = false;
        try {
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        const view = this.view;
        if (!view) {
            this.drawLoading(width, height);
            return;
        }
        if (view.activeBattle && this.sheet && this.sheet !== 'log') {
            this.sheet = null;
            this.shopBasket = {};
        }
        this.reconcileFocus();
        const tile = this.selectedTile();
        const battle = !!view.activeBattle;
        const showingScore = this.scoreOpen();
        const dock = !!(tile && !battle && !showingScore);
        const garrison = !!(dock && tile.garrison);
        const bands = this.bandLayout(width, height, { dock: dock, garrison: garrison });
        if (!bands) {
            this.text(12, 24, view.title || '', UI.heading, 0, 0, width - 24);
            this.oneLine(12, 56, width - 24, 24, this.errorText || '', UI.body);
            this.button(12, Math.max(96, height - 48), 88, 40, 'Back', () => this.onBack(), true, null, this.elementLine('back'));
            return;
        }
        this.drawTitleText(bands.title, view);
        this.drawStatus(bands.status, view);
        this.drawStock(bands.stock, view);
        const field = CampaignLayout.hexField(width, height);
        const hexes = this.drawHexes(field);
        const plate = this.measureTurnPlate(field, view, hexes && hexes.size);
        this.drawTurn(field, plate);
        this.drawAttack(field, view, plate);
        const historyPlace = this.placeHistory(bands, hexes);
        if (dock) this.drawDock(bands.dock, tile);
        if (garrison) this.drawGarrison(bands.garrison, tile);
        this.drawCopy(bands);
        this.drawSession(bands.session, historyPlace);
        this.drawReload(bands.map);
        this.drawPanels(width, height);
        if (!this.blockingCard()) this.drawTitleControls(bands.title, view);
        this.drawShopSheet();
        } finally {
            if (!this.shopDrawn) {
                this.releaseShopSkin();
                this.releaseShopCopper();
            }
            if (!this.digDrawn) this.releaseDigSkin();
            if (!this.attackDrawn) this.releaseAttackSkin();
            if (!this.leaveDrawn) this.releaseLeaveSkin();
            if (!this.scoreDrawn) this.releaseScoreSkin();
            if (!this.logDrawn) this.releaseLogSkin();
            this.releaseUnusedShopMarks();
            this.releaseUnusedShopReceipts();
            this.releaseUnusedStockMarks();
            this.releaseUnusedItemAmounts();
            this.releaseUnusedStackMarks();
            if (!this.attackPrimeUsed) this.releaseAttackPrime();
            if (!this.dockGoUsed) this.releaseDockGo();
            if (!this.mineUpgradeUsed) this.releaseMineUpgrade();
            if (!this.digDiskUsed) this.releaseDigDisk();
            if (!this.battleGoUsed) this.releaseBattleGo();
            if (!this.battleAutobattleUsed) this.releaseBattleAutobattle();
            if (!this.battleCancelUsed) this.releaseBattleCancel();
            if (!this.leaveCrossUsed) this.hideLeaveCross();
        }
    }

    bandLayout(width, height, flags) {
        if (typeof CampaignLayout === 'undefined' || !CampaignLayout || typeof CampaignLayout.bands !== 'function') {
            return null;
        }
        try {
            return CampaignLayout.bands(width, height, flags);
        } catch (error) {
            return null;
        }
    }

    reconcileFocus() {
        const tile = this.selectedTile();
        if (!tile) {
            this.focusId = null;
            return;
        }
        const actions = CampaignOffers.tileSheet(this.view, tile).actions;
        if (!this.focusId || !actions.some((action) => action.id === this.focusId)) {
            this.focusId = this.defaultFocus(actions);
        }
    }

    hudMode() {
        const view = this.view;
        if (this.errorText) return 'error';
        const battle = view && view.activeBattle;
        if (battle && !battle.gameId) return 'finishing';
        if (battle && this.moveAlreadyPlayed) return 'battle-moved';
        if (battle) return 'battle';
        if (view && view.status === 'finished') return 'finished';
        return 'play';
    }

    freshShopFocus() {
        if (!this.shopFocus || !this.view) return null;
        const rows = CampaignOffers.shopRows(this.view, this.shopBasket);
        const item = this.shopFocus.item;
        return rows.find((row) => row.item === item) || null;
    }

    hudLines() {
        const view = this.view;
        if (typeof CampaignHudCopy === 'undefined' || !CampaignHudCopy || typeof CampaignHudCopy.lines !== 'function') {
            return { hint: '', message: '' };
        }
        const mode = this.hudMode();
        const shopOpen = this.sheet === 'shop' && !(view && view.activeBattle);
        const selected = this.selectedTile();
        const tile = mode === 'play' || mode === 'error' || mode === 'finished' ? selected : null;
        let action = null;
        if (shopOpen) {
            const rows = CampaignOffers.shopRows(view, this.shopBasket);
            this.shopFocus = this.freshShopFocus() || rows[0] || null;
            action = this.shopFocus;
        } else if (tile && (mode === 'play' || mode === 'error')) {
            const actions = CampaignOffers.tileSheet(view, tile).actions;
            action = actions.find((entry) => entry.id === this.focusId) || null;
        }
        return CampaignHudCopy.lines(view, tile, action, mode, this.errorText);
    }

    drawLoading(width, height) {
        const bands = this.bandLayout(width, height, { dock: false, garrison: false });
        const message = this.errorText || 'Loading...';
        if (!bands || !bands.map || bands.map.h < 24 || !bands.title || bands.title.h <= 0) {
            this.text(width / 2, 48, message, UI.body, 0.5, 0, Math.max(16, width - 24));
            if (this.showReload) {
                this.button(12, 96, Math.max(40, width - 24), 44, 'Reload', () => this.onReload(), true, null, this.elementLine('reload'));
            }
            this.button(12, Math.max(150, height - 48), 88, 40, 'Back', () => this.onBack(), true, null, this.elementLine('back'));
            return;
        }
        this.oneLine(bands.map.x + 12, bands.map.y + 12, bands.map.w - 24, 24, message, UI.body);
        if (this.showReload) {
            const reloadY = bands.map.h >= 96 ? bands.map.y + 44 : bands.map.y + Math.max(0, bands.map.h - 44);
            this.button(
                bands.map.x + 12,
                reloadY,
                Math.min(160, Math.max(40, bands.map.w - 24)),
                40,
                'Reload',
                () => this.onReload(),
                true,
                null,
                this.elementLine('reload')
            );
        }
        this.drawTitleControls(bands.title, null);
    }

    drawTitleText(band, view) {
        if (!band || !(band.h > 0)) return;
        const battle = !!(view && view.activeBattle);
        const leaveInTitle = !!(view && !battle && CampaignOffers.chrome(view).leave);
        const left = battle ? 8 : 50;
        const right = leaveInTitle ? campaignLeaveCrossSize() + 2 : (view ? 50 : 8);
        const maxW = Math.max(0, band.w - left - right);
        const title = view && view.title ? String(view.title) : '';
        const shown = this.ellipsis(title, maxW, 16);
        if (!shown) return;
        const made = this.text(band.x + band.w / 2, band.y + band.h / 2, shown, 16, 0.5, 0.5);
        const line = shown !== title ? title : this.elementLine('title');
        this.hoverZone(
            made.x - made.width / 2,
            made.y - made.height / 2,
            made.width,
            made.height,
            line
        );
    }

    drawTitleControls(band, view) {
        if (!band || !(band.h > 0) || band.w < 44) return;
        const size = Math.min(44, band.h);
        const battle = !!(view && view.activeBattle);
        if (!battle) {
            this.drawGlyphButton('back', band.x + 2, band.y, size, size, () => this.onBack(), this.elementLine('back'));
        }
        if (!view) return;
        const leave = !battle && CampaignOffers.chrome(view).leave;
        if (leave) {
            const cross = campaignLeaveCrossSize();
            this.placeLeaveCross(band.x + band.w - cross, band.y);
            return;
        }
        this.drawGlyphButton(
            'history',
            band.x + band.w - size - 2,
            band.y,
            size,
            size,
            () => this.openSheet('log'),
            this.elementLine('history')
        );
    }

    drawCopy(bands) {
        const copy = this.hudLines();
        this.hintPlace = {
            x: bands.hint.x + 8,
            y: bands.hint.y,
            w: bands.hint.w - 16,
            h: bands.hint.h
        };
        this.hintText = this.placeHint(this.hoverHint || copy.hint);
        this.oneLine(bands.message.x + 8, bands.message.y, bands.message.w - 16, bands.message.h, copy.message, 14);
    }

    measureTurnPlate(rect, view, tileSize) {
        if (!rect || !(rect.w > 0) || !(rect.h > 0) || !view) return null;
        const label = `${view.turns} Turns`;
        const font = 16;
        const padX = 10;
        const padY = 6;
        const made = this.add.text(0, 0, label, {
            font: `${font}px monospace`,
            fill: '#ffffff'
        }).setOrigin(0.5, 0.5);
        const w = Math.min(Math.max(0, rect.w - 4), Math.ceil(made.width + padX * 2));
        const h = Math.ceil(made.height + padY * 2);
        const tile = typeof tileSize === 'number' && tileSize > 0 ? tileSize * Math.sqrt(3) : 0;
        let y = rect.y + 2 + tile;
        const maxY = rect.y + Math.max(0, rect.h - h);
        if (y > maxY) y = maxY;
        return { made: made, w: w, h: h, y: y };
    }

    drawTurn(rect, plate) {
        if (!rect || !plate) {
            if (plate && plate.made && plate.made.destroy) plate.made.destroy();
            return;
        }
        const x = rect.x + 2;
        const y = plate.y;
        const w = plate.w;
        const h = plate.h;
        const box = this.add.graphics();
        box.fillStyle(0x000000, 1);
        box.fillRect(x, y, w, h);
        box.lineStyle(2, 0xffffff, 1);
        box.strokeRect(x + 1, y + 1, Math.max(0, w - 2), Math.max(0, h - 2));
        this.track(box);
        plate.made.setPosition(x + w / 2, y + h / 2);
        this.children.bringToTop(plate.made);
        this.track(plate.made);
        this.hoverZone(x, y, w, h, this.elementLine('turn'));
    }

    drawAttack(rect, view, plate) {
        if (!rect || !view || !plate) return;
        const size = plate.h;
        const x = Math.max(rect.x + 2, rect.x + rect.w - 2 - size);
        const y = plate.y;
        this.placeAttackPrime(x, y, size, view.actionPoints >= 1);
        this.hoverZone(x, y, size, size, this.elementLine('action', { filled: view.actionPoints >= 1 }));
    }

    placeAttackPrime(x, y, size, available) {
        this.attackPrimeUsed = true;
        const mark = this.attackPrime;
        if (!mark || mark.size !== size) {
            if (mark && mark.destroy) mark.destroy();
            this.attackPrime = new CampaignAttackPrime(this, size);
        }
        this.attackPrime.place(x, y, available);
    }

    releaseAttackPrime() {
        const mark = this.attackPrime;
        this.attackPrime = null;
        this.attackPrimeUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    placeDockGo(x, y, size) {
        if (!(size > 0) || typeof UiPointer !== 'function' || typeof UiHeatMap !== 'function') {
            this.drawGlyph('attack', x, y, size);
            return;
        }
        this.dockGoUsed = true;
        const mark = this.dockGo;
        if (!mark || mark.size !== size || !mark.blackRound) {
            if (mark && mark.destroy) mark.destroy();
            this.dockGo = new CampaignDockGo(this, size, { blackRound: true });
        }
        this.dockGo.place(x, y);
    }

    placeMineUpgrade(x, y, size) {
        if (!(size > 0) || typeof createComposite !== 'function' || typeof UiHeatMap !== 'function') {
            return false;
        }
        const preset = typeof hmPlusCrossPreset === 'function' ? hmPlusCrossPreset(this) : null;
        if (!preset || typeof hmScaledCrossPreset !== 'function') {
            return false;
        }
        this.mineUpgradeUsed = true;
        const mark = this.mineUpgrade;
        if (!mark || mark.size !== size || !mark.ready) {
            if (mark && mark.destroy) mark.destroy();
            this.mineUpgrade = new CampaignMineUpgrade(this, size);
        }
        if (!this.mineUpgrade || !this.mineUpgrade.ready) {
            this.releaseMineUpgrade();
            return false;
        }
        this.mineUpgrade.place(x, y);
        return true;
    }

    placeDigDisk(x, y, size) {
        if (!(size > 0) || typeof createItem !== 'function' || typeof UiHeatMap !== 'function') {
            return false;
        }
        this.digDiskUsed = true;
        const mark = this.digDisk;
        if (!mark || mark.size !== size || !mark.ready) {
            if (mark && mark.destroy) mark.destroy();
            this.digDisk = new CampaignDigDisk(this, size);
        }
        if (!this.digDisk || !this.digDisk.ready) {
            this.releaseDigDisk();
            return false;
        }
        this.digDisk.place(x, y);
        return true;
    }

    releaseDigDisk() {
        const mark = this.digDisk;
        this.digDisk = null;
        this.digDiskUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    releaseMineUpgrade() {
        const mark = this.mineUpgrade;
        this.mineUpgrade = null;
        this.mineUpgradeUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    releaseDockGo() {
        const mark = this.dockGo;
        this.dockGo = null;
        this.dockGoUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    placeBattleGo(x, y, size, onClick, line) {
        if (!(size > 0) || typeof UiPointer !== 'function' || typeof UiHeatMap !== 'function') {
            this.drawGlyphButton('play', x, y, size, size, onClick, line);
            return;
        }
        this.battleGoUsed = true;
        const mark = this.battleGo;
        if (!mark || mark.size !== size || !mark.blackRound) {
            if (mark && mark.destroy) mark.destroy();
            this.battleGo = new CampaignDockGo(this, size, { blackRound: true });
        }
        this.battleGo.place(x, y);
        this.hit(x, y, size, size, onClick, line);
    }

    placeBattleAutobattle(x, y, size, onClick, line) {
        if (!(size > 0) || typeof UiPointer !== 'function' || typeof UiHeatMap !== 'function') {
            this.drawGlyphButton('autobattle', x, y, size, size, onClick, line);
            return;
        }
        this.battleAutobattleUsed = true;
        const mark = this.battleAutobattle;
        if (!mark || mark.size !== size) {
            if (mark && mark.destroy) mark.destroy();
            this.battleAutobattle = new CampaignBattleAutobattle(this, size);
        }
        this.battleAutobattle.place(x, y);
        this.hit(x, y, size, size, onClick, line);
    }

    releaseBattleGo() {
        const mark = this.battleGo;
        this.battleGo = null;
        this.battleGoUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    releaseBattleAutobattle() {
        const mark = this.battleAutobattle;
        this.battleAutobattle = null;
        this.battleAutobattleUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    placeBattleCancel(x, y, size, onClick, line) {
        if (!(size > 0) || typeof createComposite !== 'function' || typeof UiHeatMap !== 'function') {
            this.drawGlyphButton('cancelAttack', x, y, size, size, onClick, line);
            return;
        }
        this.battleCancelUsed = true;
        const mark = this.battleCancel;
        if (!mark || mark.size !== size) {
            if (mark && mark.destroy) mark.destroy();
            this.battleCancel = new CampaignBattleCancel(this, size);
        }
        this.battleCancel.place(x, y);
        this.hit(x, y, size, size, onClick, line);
    }

    releaseBattleCancel() {
        const mark = this.battleCancel;
        this.battleCancel = null;
        this.battleCancelUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    placeLeaveCross(x, y) {
        this.leaveCrossUsed = true;
        const size = campaignLeaveCrossSize();
        let button = this.leaveCross;
        if (!button && typeof HmSkinnedCrossButton === 'function') {
            button = new HmSkinnedCrossButton(this, {
                x: x,
                y: y,
                size: size,
                minSize: size,
                maxSize: size
            });
            button.isEnabled = true;
            button.root.setDepth(0);
            bindPress(this, button.root, {
                tapFx: 'none',
                isEnabled: () => !this.busy,
                onClick: () => {
                    if (!this.busy) this.openSheet('leave');
                }
            });
            this.armHover(button.root, this.elementLine('leave'));
            if (button.root.input) button.root.input.cursor = 'pointer';
            this.leaveCross = button;
        }
        if (!button) {
            this.drawGlyphButton('leave', x, y, size, size, () => this.openSheet('leave'), this.elementLine('leave'));
            return;
        }
        button.localX = x;
        button.localY = y;
        button.clamp();
        button.root.setVisible(true);
        button.root.setDepth(0);
        if (button.root.input) button.root.input.enabled = true;
        button.redraw();
        this.children.bringToTop(button.root);
    }

    hideLeaveCross() {
        const button = this.leaveCross;
        if (!button || !button.root) return;
        button.root.setVisible(false);
        if (button.root.input) button.root.input.enabled = false;
    }

    releaseLeaveCross() {
        const button = this.leaveCross;
        this.leaveCross = null;
        this.leaveCrossUsed = false;
        if (!button) return;
        const root = button.root;
        button.root = null;
        if (root && root.destroy) root.destroy();
        const map = button.heatMap;
        button.heatMap = null;
        const field = map && map.field;
        if (field && !field.destroyed && typeof field.destroy === 'function') field.destroy();
        const scene = button.scene;
        const key = button.faceKey;
        if (scene && scene.textures && key && scene.textures.exists(key)) scene.textures.remove(key);
    }

    drawStatus(rect, view) {
        if (!rect || !(rect.h > 0) || !view) return;
        const icon = Math.min(26, Math.max(16, rect.h - 10));
        const currencies = (view.inventory && view.inventory.currencies) || {};
        this.drawCountRow(
            { x: rect.x + 6, y: rect.y, w: Math.max(0, rect.w - 6), h: rect.h },
            CampaignLabels.CURRENCY_ORDER,
            (key) => this.countOf(currencies, key),
            null,
            null,
            icon,
            (key) => this.elementLine(key)
        );
    }

    drawStock(rect, view) {
        const items = (view.inventory && view.inventory.items) || {};
        const caps = CampaignLabels.inventoryCaps(view.rules);
        const order = CampaignLabels.ITEM_ORDER;
        const rowH = rect && rect.h > 0 ? rect.h / 2 : 0;
        const countOf = (key) => this.countOf(items, key);
        const describe = (key, count, full) => this.elementLine('stack', { key: key, full: full });
        this.drawPictureRow(
            rect ? { x: rect.x, y: rect.y, w: rect.w, h: rowH } : rect,
            order.slice(0, 3),
            countOf,
            caps,
            describe,
            { layout: 'rows', shape: 'rectangle' }
        );
        this.drawPictureRow(
            rect ? { x: rect.x, y: rect.y + rowH, w: rect.w, h: rowH } : rect,
            order.slice(3),
            countOf,
            caps,
            describe,
            { layout: 'columns', shape: 'round' }
        );
    }

    drawPictureRow(rect, keys, countOf, caps, describe, showTables) {
        if (!rect || !(rect.h > 0) || !(rect.w > 0) || !keys || !keys.length) return;
        const picture = typeof STONES_RESULT_ICON === 'number' ? STONES_RESULT_ICON : 40;
        const icon = Math.min(picture, Math.max(16, rect.h - 8));
        const font = 19.5;
        const pad = 6;
        const y = rect.y + (rect.h - icon) / 2;
        const tableSpec = this.itemAmountSpec(showTables);
        const tableBox = tableSpec ? this.itemAmountBox(rect, keys, countOf, caps, icon, font, tableSpec) : null;
        let x = rect.x + 4;
        for (let index = 0; index < keys.length; index += 1) {
            if (x > rect.x + rect.w - 12) break;
            const key = keys[index];
            const iconX = x;
            this.placeStockResource(key, x, y, icon);
            const count = countOf(key);
            const full = !!(caps && typeof caps[key] === 'number' && count >= caps[key]);
            if (full) this.drawGlyph('cap', x, y, icon);
            const label = this.text(x + icon + 2, y + icon / 2, String(count), font, 0, 0.5);
            let span = icon + 2 + label.width;
            if (tableBox) {
                const tableX = label.x + label.width + 3;
                const tableY = label.y - tableBox.height / 2;
                this.placeItemAmount(key, tableX, tableY, tableBox.width, tableBox.height, count, caps && caps[key], tableSpec);
                span = tableX + tableBox.width - iconX;
            }
            if (typeof describe === 'function') {
                this.hoverZone(iconX, y, span, icon, describe(key, count, full));
            }
            x += span + pad;
        }
    }

    itemAmountTables(showTables) {
        return !!showTables
            && typeof CampaignItemAmount !== 'undefined'
            && typeof HmVerticalTableAmountIndicator === 'function'
            && typeof UiHeatMap === 'function';
    }

    itemAmountSpec(showTables) {
        if (!this.itemAmountTables(showTables)) return null;
        const spec = showTables && typeof showTables === 'object' ? showTables : {};
        return {
            layout: spec.layout === 'columns' ? 'columns' : 'rows',
            shape: spec.shape === 'round' ? 'round' : 'rectangle'
        };
    }

    itemAmountBox(rect, keys, countOf, caps, icon, font, spec) {
        let numberWidth = 0;
        for (let index = 0; index < keys.length; index += 1) {
            const key = keys[index];
            const cap = caps && caps[key];
            const count = countOf(key);
            numberWidth = Math.max(
                numberWidth,
                this.amountNumberWidth(String(count), font),
                this.amountNumberWidth(String(Math.max(0, Math.round(Number(cap) || 0))), font)
            );
        }
        const maxHeight = spec && spec.layout === 'columns' ? rect.h : 22;
        return CampaignItemAmount.box(rect.w, rect.h, icon, numberWidth, keys.length, maxHeight);
    }

    amountNumberWidth(sample, font) {
        const light = this.lightInk();
        const made = this.add.text(0, 0, sample || '0', {
            font: `${font}px monospace`,
            fill: light ? '#ffffff' : '#000000'
        });
        if (light && typeof made.setStroke === 'function') made.setStroke('#000000', 4);
        const width = made.width;
        made.destroy();
        return width;
    }

    placeItemAmount(key, x, y, width, height, count, cap, spec) {
        if (!this.itemAmounts) this.itemAmounts = {};
        if (!this.itemAmountsUsed) this.itemAmountsUsed = {};
        this.itemAmountsUsed[key] = true;
        const layout = spec && spec.layout;
        const shape = spec && spec.shape === 'round' ? 'round' : 'rectangle';
        const grid = CampaignItemAmount.grid(cap, layout);
        let mark = this.itemAmounts[key];
        if (!mark || mark.width !== width || mark.height !== height || mark.columns !== grid.columns || mark.rows !== grid.rows || mark.shape !== shape) {
            if (mark && mark.destroy) mark.destroy();
            mark = new CampaignItemAmountTable(this, key, width, height, grid, count, shape);
            this.itemAmounts[key] = mark;
        }
        mark.place(x, y, count);
    }

    releaseUnusedItemAmounts() {
        const used = this.itemAmountsUsed || {};
        const marks = this.itemAmounts || {};
        Object.keys(marks).forEach((key) => {
            if (used[key]) return;
            const mark = marks[key];
            delete marks[key];
            if (mark && mark.destroy) mark.destroy();
        });
    }

    releaseItemAmounts() {
        const marks = this.itemAmounts || {};
        this.itemAmounts = {};
        this.itemAmountsUsed = {};
        Object.keys(marks).forEach((key) => {
            const mark = marks[key];
            if (mark && mark.destroy) mark.destroy();
        });
    }

    drawCountRow(rect, keys, countOf, caps, gapIndex, iconSize, describe) {
        if (!rect || !(rect.h > 0) || !(rect.w > 0) || !keys || !keys.length) return;
        const icon = Math.min(iconSize || 22, Math.max(12, rect.h - 8));
        const font = icon <= 16 ? 11 : 19.5;
        const pad = icon <= 16 ? 3 : 6;
        const y = rect.y + (rect.h - icon) / 2;
        let x = rect.x + 4;
        for (let index = 0; index < keys.length; index += 1) {
            if (gapIndex != null && index === gapIndex) x += 12;
            if (x > rect.x + rect.w - 12) break;
            const key = keys[index];
            const iconX = x;
            this.drawStackIcon(key, x, y, icon);
            const count = countOf(key);
            const full = !!(caps && typeof caps[key] === 'number' && count >= caps[key]);
            if (full) this.drawGlyph('cap', x, y, icon);
            const label = this.text(x + icon + 2, y + icon / 2, String(count), font, 0, 0.5);
            const span = icon + 2 + label.width;
            if (typeof describe === 'function') {
                this.hoverZone(iconX, y, span, icon, describe(key, count, full));
            }
            x += span + pad;
        }
    }

    countOf(source, key) {
        const value = source && source[key];
        return typeof value === 'number' ? value : 0;
    }

    drawReload(rect) {
        if (!this.showReload || !rect || rect.h < 40 || rect.w < 48) return;
        const bw = Math.min(140, rect.w - 16);
        const bh = 40;
        const y = rect.h >= 120 ? rect.y + rect.h - bh - 4 : rect.y + 4;
        this.button(rect.x + 8, y, bw, bh, 'Reload', () => this.onReload(), true, null, this.elementLine('reload'));
    }

    drawHexes(rect) {
        const tiles = (this.view && this.view.tiles) || [];
        if (!rect || !(rect.w > 0) || !(rect.h > 0)) return { centers: [], size: 0 };
        const layout = CampaignHex.layout(tiles, rect.w, rect.h);
        if (!layout.size) return { centers: [], size: 0 };
        const ox = rect.x + (rect.w - layout.width) / 2 - layout.minX;
        const oy = rect.y + (rect.h - layout.height) / 2 - layout.minY;
        const centers = [];
        tiles.forEach((tile) => {
            const at = CampaignHex.center(tile.q, tile.r, layout.size);
            const center = { x: ox + at.x, y: oy + at.y };
            centers.push(center);
            this.drawHex(tile, center.x, center.y, layout.size);
        });
        return { centers: centers, size: layout.size };
    }

    drawHex(tile, cx, cy, size) {
        const selected = this.selected && this.selected.q === tile.q && this.selected.r === tile.r;
        const battle = this.view.activeBattle;
        const isBattle = battle && battle.q === tile.q && battle.r === tile.r;
        const attackable = CampaignHex.adjacentToOwned(tile, this.view.tiles);
        const lit = this.lightInk();
        let lineWidth = 1;
        let lineColor = lit ? 0xffffff : 0x000000;
        let fill = null;
        let fillAlpha = 1;
        if (tile.visibility === 'hidden') {
            lineColor = lit ? 0x888888 : 0x999999;
        } else if (tile.visibility === 'blocked') {
            lineColor = lit ? 0xbbbbbb : 0x999999;
            fill = lit ? 0x000000 : 0xcccccc;
            fillAlpha = lit ? 0.35 : 1;
        } else if (tile.visibility === 'owned') {
            lineWidth = 2;
            fill = lit ? 0xffffff : 0xf3f3f3;
            fillAlpha = lit ? 0.14 : 1;
        }
        if (attackable) lineWidth = 3;
        if (selected || isBattle) lineWidth = 4;

        const raw = CampaignHex.localPoints(size);
        const points = [];
        for (let i = 0; i < raw.length; i += 2) {
            points.push(new Phaser.Geom.Point(raw[i], raw[i + 1]));
        }
        const g = this.add.graphics();
        g.lineStyle(lineWidth, lineColor, 1);
        g.beginPath();
        g.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i += 1) g.lineTo(points[i].x, points[i].y);
        g.closePath();
        if (fill !== null) {
            g.fillStyle(fill, fillAlpha);
            g.fillPath();
        }
        g.strokePath();
        const holder = this.add.container(cx, cy, [g]);
        holder.setInteractive(new Phaser.Geom.Polygon(points), Phaser.Geom.Polygon.Contains);
        holder.on('pointerup', () => this.onCell(tile));
        this.armHover(holder, this.elementLine('hex', {
            tile: tile,
            attackable: attackable,
            battle: !!isBattle
        }));
        this.track(holder);

        if (tile.visibility === 'owned') this.drawOwnedMark(cx, cy, size, tile);
        else if (tile.visibility === 'seen') this.drawSeenMark(cx, cy, size, tile);
    }

    drawOwnedMark(cx, cy, size, tile) {
        const product = tile.income && tile.income.product;
        const icon = Math.min(18, size * 0.4);
        const select = () => this.onCell(tile);
        if (product) {
            this.drawStackIcon(product, cx - icon / 2, cy - icon - 1, icon);
            this.hoverZone(
                cx - icon / 2,
                cy - icon - 1,
                icon,
                icon,
                this.elementLine('product', { key: product }),
                select
            );
        }
        const max = tile.maxMines;
        const mines = typeof tile.mines === 'number' ? tile.mines : 0;
        const mineLine = this.elementLine('mines', { mines: mines, max: max });
        if (typeof max === 'number' && max > 5) {
            const made = this.text(cx, cy + 6, `${mines}/${max}`, 11, 0.5, 0.5);
            this.hoverZone(made.x - made.width / 2, made.y - made.height / 2, made.width, made.height, mineLine, select);
        } else if (typeof max === 'number' && max > 0) {
            const pip = Math.min(8, Math.max(6, size * 0.16));
            const rowW = max * pip + Math.max(0, max - 1);
            let px = cx - rowW / 2;
            const py = cy + 2;
            for (let i = 0; i < max; i += 1) {
                this.drawGlyph('mine', px, py, pip, { filled: i < mines });
                px += pip + 1;
            }
            this.hoverZone(cx - rowW / 2, py, rowW, pip, mineLine, select);
        }
        if (tile.objective) this.drawCornerObjective(cx, cy, size, select);
    }

    drawSeenMark(cx, cy, size, tile) {
        const letter = this.difficultyLetter(tile.difficulty);
        const select = () => this.onCell(tile);
        if (letter) {
            const made = this.text(cx, cy + size * 0.06, letter, Math.max(13, Math.floor(size * 0.4)), 0.5, 0.5);
            this.hoverZone(
                made.x - made.width / 2,
                made.y - made.height / 2,
                made.width,
                made.height,
                this.elementLine('difficulty', { value: tile.difficulty }),
                select
            );
        }
        if (tile.objective) this.drawCornerObjective(cx, cy, size, select);
    }

    drawCornerObjective(cx, cy, size, onClick) {
        const mark = Math.max(8, Math.min(14, size * 0.28));
        const x = cx + size * 0.08;
        const y = cy - size * 0.62;
        this.drawGlyph('objective', x, y, mark);
        this.hoverZone(x, y, mark, mark, this.elementLine('objective'), onClick);
    }

    difficultyLetter(value) {
        if (value === 'easy') return 'E';
        if (value === 'normal') return 'N';
        if (value === 'hard') return 'H';
        return '';
    }

    lengthNumeral(value) {
        if (value === 'BO5') return '5';
        if (value === 'BO7') return '7';
        return '';
    }

    placeHistory(bands, hexes) {
        const view = this.view;
        if (!view || view.activeBattle || !CampaignOffers.chrome(view).leave) return 'title';
        if (!bands || !bands.map || typeof CampaignLayout === 'undefined' || typeof CampaignLayout.leaveSlot !== 'function') {
            return 'session';
        }
        let slot = null;
        try {
            slot = CampaignLayout.leaveSlot(bands.map, hexes && hexes.centers, hexes && hexes.size);
        } catch (error) {
            return 'session';
        }
        if (slot && slot.place === 'gutter' && slot.rect) {
            const rect = slot.rect;
            this.drawGlyphButton(
                'history',
                rect.x,
                rect.y,
                rect.w,
                rect.h,
                () => this.openSheet('log'),
                this.elementLine('history')
            );
            return 'gutter';
        }
        return 'session';
    }

    drawDock(rect, tile) {
        if (!rect || !(rect.h > 0) || !tile) return;
        const actions = CampaignOffers.tileSheet(this.view, tile).actions;
        const size = Math.min(48, rect.h - 8);
        const gap = 6;
        const rowW = actions.length ? actions.length * size + (actions.length - 1) * gap : 0;
        let ax = rect.x + rect.w - 6 - rowW;
        const ay = rect.y + (rect.h - size) / 2;
        this.drawDockInfo(rect.x + 4, rect.y, Math.max(0, ax - rect.x - 10), rect.h, tile);
        actions.forEach((action) => {
            this.drawTileAction(action, ax, ay, size);
            ax += size + gap;
        });
    }

    drawDockInfo(x, y, w, h, tile) {
        if (!(w > 0) || !(h > 0)) return;
        if (tile.visibility === 'hidden') {
            const mark = Math.min(32, h - 12);
            const gx = x + 4;
            const gy = y + (h - mark) / 2;
            this.drawGlyph('fog', gx, gy, mark, { fallback: '' });
            this.hoverZone(gx, gy, mark, mark, this.elementLine('fog'));
            return;
        }
        if (tile.visibility === 'blocked') return;
        let cursor = x + 4;
        if (tile.visibility === 'seen') {
            const letter = this.difficultyLetter(tile.difficulty);
            if (letter) {
                const made = this.text(cursor, y + h / 2, letter, 20, 0, 0.5);
                this.hoverZone(made.x, made.y - made.height / 2, made.width, made.height, this.elementLine('difficulty', { value: tile.difficulty }));
                cursor += made.width + 8;
            }
            const length = this.lengthNumeral(tile.rounds);
            if (length) {
                const made = this.text(cursor, y + h / 2, length, 18, 0, 0.5);
                this.hoverZone(made.x, made.y - made.height / 2, made.width, made.height, this.elementLine('rounds', { value: tile.rounds }));
                cursor += made.width + 8;
            }
            if (tile.objective) {
                const oy = y + (h - 22) / 2;
                this.drawGlyph('objective', cursor, oy, 22);
                this.hoverZone(cursor, oy, 22, 22, this.elementLine('objective'));
            }
            return;
        }
        if (tile.visibility !== 'owned') return;
        const product = tile.income && tile.income.product;
        const icon = Math.min(28, h - 16);
        if (product) {
            const iy = y + (h - icon) / 2;
            this.drawStackIcon(product, cursor, iy, icon);
            this.hoverZone(cursor, iy, icon, icon, this.elementLine('product', { key: product }));
            cursor += icon + 6;
        }
        cursor += this.drawMineReadout(cursor, y, h, tile.mines, tile.maxMines) + 6;
        if (tile.income && typeof tile.income.perTurn === 'number') {
            const made = this.text(cursor, y + h / 2, String(tile.income.perTurn), 16, 0, 0.5);
            this.hoverZone(
                made.x,
                made.y - made.height / 2,
                made.width,
                made.height,
                this.elementLine('income', { perTurn: tile.income.perTurn })
            );
            cursor += made.width + 6;
        }
        if (tile.objective) {
            const oy = y + (h - 22) / 2;
            this.drawGlyph('objective', cursor, oy, 22);
            this.hoverZone(cursor, oy, 22, 22, this.elementLine('objective'));
        }
    }

    drawMineReadout(x, y, h, mines, maxMines) {
        const filledCount = typeof mines === 'number' ? mines : 0;
        const max = typeof maxMines === 'number' ? maxMines : 0;
        const line = this.elementLine('mines', { mines: filledCount, max: max });
        if (max > 5) {
            const made = this.text(x, y + h / 2, `${filledCount}/${max}`, 14, 0, 0.5);
            this.hoverZone(made.x, made.y - made.height / 2, made.width, made.height, line);
            return made.width;
        }
        const pip = Math.min(16, Math.max(8, h - 24));
        const py = y + (h - pip) / 2;
        let cursor = x;
        for (let i = 0; i < max; i += 1) {
            this.drawGlyph('mine', cursor, py, pip, { filled: i < filledCount });
            cursor += pip + 2;
        }
        const width = Math.max(0, cursor - x - (max ? 2 : 0));
        if (max > 0) this.hoverZone(x, py, width, pip, line);
        return width;
    }

    drawGarrison(rect, tile) {
        const inventory = (tile.garrison && tile.garrison.inventory) || {};
        const items = inventory.items || {};
        this.drawCountRow(
            rect,
            CampaignLabels.ITEM_ORDER,
            (key) => this.countOf(items, key),
            null,
            null,
            16,
            (key) => this.elementLine('stack', { key: key, who: 'defender' })
        );
    }

    drawSession(band, historyPlace) {
        if (!band || !(band.h > 0)) return;
        const view = this.view;
        if (view.activeBattle) {
            this.drawBattleActions(band);
            return;
        }
        const chrome = CampaignOffers.chrome(view);
        const edge = 6;
        const gap = 8;
        const size = Math.min(48, band.h - 4);
        const y = band.y + (band.h - size) / 2;
        let right = band.x + band.w - edge;
        if (historyPlace === 'session' && chrome.leave) {
            right -= size;
            this.drawGlyphButton(
                'history',
                right,
                y,
                size,
                size,
                () => this.openSheet('log'),
                this.elementLine('history')
            );
            right -= gap;
        }
        const shopRight = right;
        if (chrome.shop) {
            right -= size;
            right -= gap;
        }
        let nextTurnEnd = band.x + edge;
        if (chrome.endTurn) {
            const offer = CampaignOffers.endTurn(view);
            if (offer) {
                const x = band.x + edge;
                const full = Math.max(size, right - x);
                const w = Math.max(size, Math.round(full / 2));
                this.drawSessionButton(
                    'next turn',
                    x,
                    y,
                    w,
                    size,
                    () => this.onOffer(offer),
                    this.actionLine(offer),
                    'nextTurn',
                    'Next Turn'
                );
                nextTurnEnd = x + w;
            }
        }
        if (chrome.shop) {
            const label = 'Marketplace';
            const want = Math.ceil(this.sessionLabelWidth(label) + 36);
            const maxW = Math.max(size, shopRight - gap - nextTurnEnd);
            const w = Math.min(Math.max(size, want), maxW);
            this.drawSessionButton(
                label,
                shopRight - w,
                y,
                w,
                size,
                () => this.openSheet('shop'),
                this.elementLine('market'),
                'market',
                'Marketplace'
            );
        }
    }

    drawBattleActions(band) {
        const battle = CampaignOffers.battle(this.view, this.moveAlreadyPlayed);
        const actions = battle.actions || [];
        const size = Math.min(48, band.h - 4);
        const gap = 8;
        const y = band.y + (band.h - size) / 2;
        let x = band.x + 8;
        actions.forEach((action) => {
            const line = this.actionLine(action);
            const press = () => {
                if (action.id === 'play') this.onPlay();
                else this.onOffer(action);
            };
            if (action.id === 'play') this.placeBattleGo(x, y, size, press, line);
            else if (action.id === 'autobattle') this.placeBattleAutobattle(x, y, size, press, line);
            else if (action.id === 'cancel') this.placeBattleCancel(x, y, size, press, line);
            else this.drawGlyphButton(action.glyph, x, y, size, size, press, line);
            x += size + gap;
        });
    }

    sessionLabelWidth(label) {
        const probe = this.add.text(0, 0, label, {
            font: `${UI.heading}px monospace`,
            fill: '#000000'
        });
        const width = probe.width;
        probe.destroy();
        return width;
    }

    drawSessionButton(label, x, y, w, h, onClick, line, highlightKey, highlightName) {
        const btn = this.add.container(x + w / 2, y + h / 2);
        const bg = this.add.graphics();
        const text = this.add.text(0, 0, label, {
            font: `${UI.heading}px monospace`,
            fill: '#000000'
        }).setOrigin(0.5);
        btn.add([bg, text]);
        btn.buttonBg = bg;
        btn.buttonText = text;
        btn.buttonWidth = w;
        btn.buttonHeight = h;
        btn.setInteractive(
            new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
            Phaser.Geom.Rectangle.Contains
        );
        bindPress(this, btn, {
            isEnabled: () => !this.busy,
            onClick: () => {
                if (!this.busy && onClick) onClick();
            }
        });
        this.armHover(btn, line);
        if (typeof styleUiSkinMenuButton === 'function') styleUiSkinMenuButton(this, btn, true);
        this.placeSessionHighlight(highlightKey, highlightName, btn);
        this.track(btn);
        return btn;
    }

    hideSessionHighlights() {
        const marks = this.sessionHighlights;
        if (!marks) return;
        Object.keys(marks).forEach((key) => {
            if (marks[key]) marks[key].isVisible = false;
        });
    }

    placeSessionHighlight(key, name, btn) {
        if (!this.sessionHighlights) this.sessionHighlights = {};
        const host = this.skinHolder && this.skinHolder.mounted;
        this.placeHeatHighlight(host, this.sessionHighlights, key, name, btn);
    }

    placeLeaveHighlight(key, name, btn) {
        this.placeWindowHighlight('leave', key, name, btn);
    }

    placeShopHighlight(key, name, btn) {
        this.placeWindowHighlight('shop', key, name, btn);
    }

    hideShopHighlight(key) {
        const holder = this.windowHolder('shop');
        const host = holder && holder.mounted;
        const mark = host && host.marks && host.marks[key];
        if (mark) mark.isVisible = false;
    }

    placeScoreHighlight(key, name, btn) {
        this.placeWindowHighlight('score', key, name, btn);
    }

    placeLogHighlight(key, name, btn) {
        this.placeWindowHighlight('log', key, name, btn);
    }

    placeWindowHighlight(windowKey, key, name, btn) {
        const holder = this.windowHolder(windowKey);
        const host = holder && holder.mounted;
        if (!host) return;
        if (!host.marks) host.marks = {};
        this.placeHeatHighlight(host, host.marks, key, name, btn);
    }

    placeHeatHighlight(host, marks, key, name, btn) {
        const heatMap = host && host.heatMap;
        const field = heatMap && heatMap.field;
        if (!heatMap || !field || field.destroyed || typeof UiBackHighlighter !== 'function') return;
        const cell = this.heatCell(heatMap, btn.x, btn.y);
        const pose = this.sessionPose(heatMap, btn.buttonWidth, btn.buttonHeight);
        let highlight = marks[key];
        const owned = highlight && typeof heatMapOwns === 'function' && heatMapOwns(heatMap, highlight);
        if (!owned) {
            highlight = new UiBackHighlighter(heatMap, {
                name: name,
                cycling: false,
                center: cell,
                target: { col: cell.col, row: cell.row },
                params: { speed: 6, delay: 0.5, gap: 0.4 },
                from: { width: pose.fromW, height: pose.fromH, angle: 0, heat: 0.1 },
                to: { width: pose.toW, height: pose.toH, angle: 0, heat: 0.9 }
            });
            highlight.armHover();
            marks[key] = highlight;
            if (host.highlighters) host.highlighters.push(highlight);
        } else {
            const emitter = highlight.emitter;
            emitter.setParam('fromWidth', pose.fromW);
            emitter.setParam('fromHeight', pose.fromH);
            emitter.setParam('toWidth', pose.toW);
            emitter.setParam('toHeight', pose.toH);
            emitter.setCenter(cell);
            emitter.center.col = cell.col;
            emitter.center.row = cell.row;
        }
        highlight.isVisible = true;
        btn.on('pointerover', () => highlight.setHovered(true));
        btn.on('pointerout', () => highlight.setHovered(false));
        const inside = typeof pointerInsideMenuButton === 'function' && pointerInsideMenuButton(this, btn);
        highlight.setHovered(inside);
        if (!inside) {
            const emitter = highlight.emitter;
            emitter.current.width = emitter.from.width;
            emitter.current.height = emitter.from.height;
            emitter.current.heat = emitter.from.heat;
        }
    }

    heatCell(heatMap, x, y) {
        const field = heatMap.field;
        const bounds = heatMap.bounds;
        return {
            col: ((x - bounds.x) / Math.max(bounds.width, 1)) * (field.cols - 1),
            row: ((y - bounds.y) / Math.max(bounds.height, 1)) * (field.rows - 1)
        };
    }

    sessionPose(heatMap, width, height) {
        const field = heatMap.field;
        const bounds = heatMap.bounds;
        const cellW = (width / Math.max(bounds.width, 1)) * Math.max(1, field.cols - 1);
        const cellH = (height / Math.max(bounds.height, 1)) * Math.max(1, field.rows - 1);
        const fromW = this.evenCell(cellW);
        const fromH = this.evenCell(cellH);
        return {
            fromW: fromW,
            fromH: fromH,
            toW: Math.min(240, fromW + 2),
            toH: Math.min(240, fromH + 4)
        };
    }

    evenCell(value) {
        const size = Math.max(4, Math.round(value));
        return size - (size % 2);
    }

    drawGlyphButton(name, x, y, w, h, onClick, line) {
        const slot = Math.min(w, h);
        this.drawGlyph(name, x + (w - slot) / 2, y + (h - slot) / 2, slot);
        this.hit(x, y, w, h, onClick, line);
    }

    drawTileAction(action, x, y, size) {
        const numeral = typeof action.subscript === 'number';
        const glyph = numeral ? size - 16 : size - 4;
        const gx = x + (numeral ? 1 : (size - glyph) / 2);
        const gy = y + (size - glyph) / 2;
        if (action.id === 'attack') {
            this.placeDockGo(gx, gy, glyph);
        } else if (action.id === 'upgrade') {
            if (!this.placeMineUpgrade(gx, gy, glyph)) {
                if (this.glyphPaths('mine')) {
                    this.drawGlyph('mine', gx, gy, glyph);
                    this.drawGlyph('plus', gx, gy, glyph);
                } else {
                    this.fitWord('Upgrade', x, y, size);
                }
            }
        } else if (action.id === 'dig') {
            const disk = size - 4;
            const dx = x + (size - disk) / 2;
            const dy = y + (size - disk) / 2;
            if (!this.placeDigDisk(dx, dy, disk)) {
                this.drawGlyph(action.glyph, gx, gy, glyph);
            }
        } else {
            this.drawGlyph(action.glyph, gx, gy, glyph);
        }
        if (numeral) this.text(x + size - 1, y + size - 1, String(action.subscript), 11, 1, 1);
        const overlay = this.reasonOverlay(action.reason);
        if (overlay) this.drawGlyph(overlay, gx, gy, glyph);
        this.hit(x, y, size, size, () => this.onTileAction(action), this.actionLine(action));
    }

    drawPanels(width, height) {
        if (this.attackConfirm) {
            this.drawAttackConfirm(width, height);
            return;
        }
        if (this.digConfirm) {
            this.drawDigConfirm(width, height);
            return;
        }
        if (this.notice) {
            this.drawCardPanel(() => this.drawFoundPanel());
            return;
        }
        const name = this.panelName();
        if (name === 'log') this.drawLogPanel();
        else if (name === 'leave') this.drawLeavePanel(width, height);
    }

    drawCardPanel(draw) {
        this.paintingCard = true;
        try {
            draw();
        } finally {
            this.paintingCard = false;
        }
    }

    lightInk() {
        if (this.paintingDig || this.paintingAttack || this.paintingLeave || this.paintingScore || this.paintingLog) return true;
        if (this.paintingCard) return false;
        return !!this.paintingShop || !!this.mapSkin;
    }

    ensureMapSkin() {
        const holder = this.skinHolder;
        if (!holder) return;
        const mounted = holder.mounted;
        const field = mounted && mounted.heatMap && mounted.heatMap.field;
        if (mounted && field && !field.destroyed && mounted.heatMap.scene === this) {
            this.mapSkin = mounted;
            return;
        }
        this.releaseMapSkin();
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        this.mapSkin = holder.mount(this, { x: 0, y: 0, width: width, height: height });
    }

    releaseMapSkin() {
        if (this.skinHolder) this.skinHolder.release();
        this.mapSkin = null;
        this.sessionHighlights = null;
    }

    readCampaignSkins() {
        if (this.skinHolder) this.skinHolder.read(this);
        this.eachWindowHolder((holder) => holder.read(this));
    }

    windowHolder(key) {
        return this.windowSkins && this.windowSkins[key];
    }

    eachWindowHolder(fn) {
        const windows = this.windowSkins || {};
        Object.keys(windows).forEach((key) => {
            if (windows[key]) fn(windows[key], key);
        });
    }

    mountWindowHolder(key, rect) {
        const holder = this.windowHolder(key);
        if (!holder) return null;
        const next = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
        const host = holder.mounted;
        const field = host && host.heatMap && host.heatMap.field;
        const same = host && host.rect
            && host.rect.x === next.x
            && host.rect.y === next.y
            && host.rect.w === next.w
            && host.rect.h === next.h;
        if (same && field && !field.destroyed && host.heatMap.scene === this) {
            this.raiseWindowSkin(host);
            return host;
        }
        holder.release();
        const mounted = holder.mount(this, {
            x: rect.x,
            y: rect.y,
            width: rect.w,
            height: rect.h
        });
        if (!mounted) return null;
        mounted.rect = next;
        const view = mounted.heatMap && mounted.heatMap.field && mounted.heatMap.field.view;
        if (view && typeof view.setDepth === 'function') view.setDepth(0);
        this.raiseWindowSkin(mounted);
        return mounted;
    }

    raiseWindowSkin(host) {
        const view = host && host.heatMap && host.heatMap.field && host.heatMap.field.view;
        if (view && this.children && typeof this.children.bringToTop === 'function') {
            this.children.bringToTop(view);
        }
    }

    releaseWindowHolder(key) {
        const holder = this.windowHolder(key);
        if (holder) holder.release();
    }

    panelName() {
        if (this.sheet === 'log') return 'log';
        if (this.view && this.view.activeBattle) return null;
        if (this.sheet === 'shop' || this.sheet === 'leave') return this.sheet;
        return null;
    }

    drawDim(onTap) {
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        const dim = this.add.rectangle(0, 0, width, height, 0x000000, 0.45);
        dim.setOrigin(0, 0);
        dim.setInteractive();
        dim.on('pointerup', () => {
            if (this.busy) return;
            if (onTap) onTap();
        });
        this.track(dim);
    }

    drawCard(rect) {
        const bg = this.add.graphics();
        bg.fillStyle(0xffffff, 1);
        bg.fillRect(rect.x, rect.y, rect.w, rect.h);
        bg.lineStyle(2, 0x000000, 1);
        bg.strokeRect(rect.x, rect.y, rect.w, rect.h);
        bg.setInteractive(new Phaser.Geom.Rectangle(rect.x, rect.y, rect.w, rect.h), Phaser.Geom.Rectangle.Contains);
        this.track(bg);
    }

    cardRect(wanted) {
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        const margin = 10;
        const top = 46;
        const maxH = Math.max(80, height - top - 10);
        const h = Math.min(maxH, Math.max(96, wanted));
        return { x: margin, y: top, w: Math.max(40, width - margin * 2), h: h };
    }

    shopClearance() {
        const bands = this.bandLayout(this.cameras.main.width, this.cameras.main.height, {
            dock: false,
            garrison: false
        });
        if (!bands || !bands.stock) return 132;
        return bands.stock.y + bands.stock.h;
    }

    shopRect(wanted) {
        const rect = this.cardRect(wanted);
        const height = this.cameras.main.height;
        const margin = 10;
        const minY = this.shopClearance() + 8;
        const maxH = Math.max(96, height - minY - margin);
        const h = Math.min(rect.h, maxH);
        let y = Math.round((height - h) / 2);
        const maxY = Math.max(minY, height - margin - h);
        if (y < minY) y = minY;
        if (y > maxY) y = maxY;
        return { x: rect.x, y: y, w: rect.w, h: h };
    }

    drawShopSheet() {
        if (this.attackConfirm || this.digConfirm || this.notice) return;
        if (this.panelName() !== 'shop') return;
        this.drawShopPanel();
    }

    drawShopPanel() {
        const rows = CampaignOffers.shopRows(this.view, this.shopBasket);
        const height = this.cameras.main.height;
        const clearance = this.shopClearance();
        const top = 8;
        const sentenceH = 22;
        const btnH = 44;
        const bottom = 8;
        const slots = Math.max(1, rows.length) + 1;
        const chrome = top + sentenceH + btnH + bottom;
        const available = Math.max(48, height - clearance - 8 - 10 - chrome);
        const rowH = Math.min(48, Math.max(36, Math.floor(available / slots)));
        const rect = this.shopRect(chrome + slots * rowH);
        const icon = this.shopRowIcon(rowH);
        this.paintingShop = true;
        this.shopCopperCursor = 0;
        this.shopChosenCoinIndex = null;
        try {
            this.drawDim(null);
            this.ensureShopSkin(rect);
            this.shopDrawn = true;
            this.drawShopFrame(rect);
            this.prepareShopCopper(this.shopCoinSize(icon));
            const billW = this.shopBillColumn(rows);
            let y = rect.y + top;
            this.drawShopSentence(rect.x + 8, y, rect.w - 16, sentenceH);
            y += sentenceH;
            rows.forEach((row) => {
                this.drawShopRow(row, rect.x + 8, y, rect.w - 16, rowH, billW);
                y += rowH;
            });
            this.drawShopChosen(rect.x + 8, y, rect.w - 16, rowH, icon);
            this.hideShopCopperTail();
            this.raiseShopChosen();
            const btnY = rect.y + rect.h - bottom - btnH;
            this.drawShopActions(rect, btnY, btnH);
        } finally {
            this.paintingShop = false;
        }
    }

    ensureShopSkin(rect) {
        this.shopSkin = this.mountWindowHolder('shop', rect);
    }

    releaseShopSkin() {
        this.releaseWindowHolder('shop');
        this.shopSkin = null;
    }

    placeStockResource(key, x, y, size) {
        this.placeKeptPicture('stockMarks', key, x, y, size);
    }

    placeShopResource(key, x, y, size) {
        this.placeKeptPicture('shopMarks', key, x, y, size);
    }

    placeKeptPicture(storeName, key, x, y, size) {
        if (typeof ResultResourcePicture !== 'function' || !ResultResourcePicture.supports(key)) {
            this.drawStackIcon(key, x, y, size);
            return;
        }
        if (!this[storeName]) this[storeName] = {};
        const used = this[`${storeName}Used`];
        if (used) used[key] = true;
        const marks = this[storeName];
        let mark = marks[key];
        if (!mark || mark.size !== size || mark.kind !== key) {
            if (mark && mark.destroy) mark.destroy();
            marks[key] = new ResultResourcePicture(this, key, x, y, size);
            return;
        }
        mark.place(x, y);
    }

    releaseUnusedStockMarks() {
        this.releaseUnusedPictures('stockMarks');
    }

    releaseStockMarks() {
        this.releasePictures('stockMarks');
    }

    releaseUnusedShopMarks() {
        this.releaseUnusedPictures('shopMarks');
    }

    releaseShopMarks() {
        this.releasePictures('shopMarks');
    }

    releaseUnusedShopReceipts() {
        this.releaseUnusedPictures('shopReceiptMarks');
    }

    releaseShopReceipts() {
        this.releasePictures('shopReceiptMarks');
    }

    placeShopReceipt(key, x, y, size) {
        this.placeKeptPicture('shopReceiptMarks', key, x, y, size);
    }

    shopRowIcon(rowH) {
        const picture = typeof STONES_RESULT_ICON === 'number' ? STONES_RESULT_ICON : 40;
        return Math.min(picture, Math.max(16, rowH - 4));
    }

    shopCoinSize(icon) {
        return icon * 0.75;
    }

    prepareShopCopper(size) {
        const face = this.shopCopper;
        if (face && face.size === size && face.image && face.image.scene) {
            face.image.setPosition(-10000, -10000);
            face.image.setVisible(false);
            return face;
        }
        this.releaseShopCopper();
        if (typeof ResultResourcePicture !== 'function' || !ResultResourcePicture.supports('copper') || !(size > 0)) {
            return null;
        }
        this.shopCopper = new ResultResourcePicture(this, 'copper', -10000, -10000, size);
        if (this.shopCopper.image) {
            this.shopCopper.image.setPosition(-10000, -10000);
            this.shopCopper.image.setVisible(false);
        }
        this.shopCopperCopies = [];
        this.shopCopperCursor = 0;
        return this.shopCopper;
    }

    placeShopCopperCopy(x, y, size) {
        const face = this.shopCopper;
        if (!face || !face.stoneKey || !face.image || !face.image.scene) return null;
        if (!this.shopCopperCopies) this.shopCopperCopies = [];
        const index = this.shopCopperCursor || 0;
        this.shopCopperCursor = index + 1;
        let image = this.shopCopperCopies[index];
        if (!image || !image.scene) {
            image = this.add.image(x, y, face.stoneKey).setOrigin(0, 0);
            this.shopCopperCopies[index] = image;
        } else if (!image.texture || image.texture.key !== face.stoneKey) {
            image.setTexture(face.stoneKey);
        }
        image.setVisible(true);
        image.setPosition(x, y);
        image.setDisplaySize(size, size);
        if (this.children && typeof this.children.bringToTop === 'function') {
            this.children.bringToTop(image);
        }
        return image;
    }

    raiseShopChosen() {
        const used = this.shopReceiptMarksUsed || {};
        const marks = this.shopReceiptMarks || {};
        Object.keys(used).forEach((key) => {
            const image = marks[key] && marks[key].image;
            if (image && image.scene && this.children && typeof this.children.bringToTop === 'function') {
                this.children.bringToTop(image);
            }
        });
        if (this.shopChosenCoinIndex == null) return;
        const coin = (this.shopCopperCopies || [])[this.shopChosenCoinIndex];
        if (coin && coin.scene && this.children && typeof this.children.bringToTop === 'function') {
            this.children.bringToTop(coin);
        }
    }

    hideShopCopperTail() {
        const copies = this.shopCopperCopies || [];
        const used = this.shopCopperCursor || 0;
        for (let i = used; i < copies.length; i += 1) {
            if (copies[i]) copies[i].setVisible(false);
        }
    }

    releaseShopCopper() {
        const copies = this.shopCopperCopies || [];
        copies.forEach((image) => {
            if (image && image.destroy) image.destroy();
        });
        this.shopCopperCopies = [];
        this.shopCopperCursor = 0;
        const face = this.shopCopper;
        this.shopCopper = null;
        if (face && face.destroy) face.destroy();
    }

    releaseUnusedPictures(storeName) {
        const used = this[`${storeName}Used`] || {};
        const marks = this[storeName] || {};
        Object.keys(marks).forEach((key) => {
            if (used[key]) return;
            const mark = marks[key];
            delete marks[key];
            if (mark && mark.destroy) mark.destroy();
        });
    }

    releasePictures(storeName) {
        const marks = this[storeName] || {};
        this[storeName] = {};
        this[`${storeName}Used`] = {};
        Object.keys(marks).forEach((key) => {
            const mark = marks[key];
            if (mark && mark.destroy) mark.destroy();
        });
    }

    drawShopFrame(rect) {
        const shield = this.add.zone(rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w, rect.h).setInteractive();
        this.track(shield);
        const g = this.add.graphics();
        g.lineStyle(2, 0xffffff, 1);
        g.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
        this.track(g);
    }

    shopBillColumn(rows) {
        let widest = 0;
        (rows || []).forEach((row) => {
            const probe = this.add.text(0, 0, String(row.line), {
                font: '14px monospace',
                fill: '#000000'
            });
            probe.setVisible(false);
            if (probe.width > widest) widest = probe.width;
            probe.destroy();
        });
        return widest > 0 ? widest + 4 : 0;
    }

    drawShopRow(row, x, y, w, h, billW) {
        const icon = this.shopRowIcon(h);
        const iconY = y + (h - icon) / 2;
        this.placeShopResource(row.item, x, iconY, icon);
        const closed = row.amount < 1 && !row.canAdd;
        if (closed) {
            const overlay = this.reasonOverlay(row.reason);
            if (overlay) this.drawGlyph(overlay, x, iconY, icon);
        }
        const step = Math.min(32, h - 8);
        let right = x + w;
        this.hideShopHighlight('buy-' + row.item);
        right -= step;
        const plusX = right;
        right -= 4 + 24;
        const amountX = right;
        right -= 4 + step;
        const minusX = right;
        const numX = x + icon + 6;
        const numeral = this.text(numX, y + h / 2, String(row.line), 14, 0, 0.5);
        const slotX = numX + (billW || 0);
        const slotW = Math.max(0, minusX - slotX);
        const coins = this.drawShopCoins(row.line, slotX, slotW, this.shopCoinSize(icon), y, h);
        const glyphY = y + (h - step) / 2;
        const minusGlyph = this.drawGlyph('minus', minusX, glyphY, step);
        if (minusGlyph && row.amount < 1) minusGlyph.setAlpha(0.55);
        this.hit(minusX, y, step, h, () => this.nudge(row.item, -1), this.elementLine('fewer'));
        const amount = this.text(amountX + 12, y + h / 2, String(row.amount), 14, 0.5, 0.5);
        this.hoverZone(
            amount.x - amount.width / 2,
            amount.y - amount.height / 2,
            amount.width,
            amount.height,
            this.elementLine('amount')
        );
        const plusGlyph = this.drawGlyph('plus', plusX, glyphY, step);
        if (plusGlyph && !row.canAdd) plusGlyph.setAlpha(0.55);
        const plusLine = row.canAdd ? this.elementLine('more') : this.buyLine(row);
        this.hit(plusX, y, step, h, () => this.nudge(row.item, 1), plusLine);
        const focus = closed ? () => this.focusShop(row) : null;
        this.hoverZone(x, iconY, icon, icon, this.elementLine('stack', { key: row.item }), focus);
        const priceLine = this.elementLine('price', { copper: row.price });
        this.hoverZone(
            numeral.x,
            numeral.y - numeral.height / 2,
            Math.max(numeral.width, billW || 0),
            numeral.height,
            priceLine,
            focus
        );
        if (coins) this.hoverZone(coins.x, coins.y, coins.w, coins.h, priceLine, focus);
    }

    drawShopCoins(count, slotX, slotW, icon, y, h) {
        if (!(slotW > 0) || !(count > 0) || !(icon > 0)) return null;
        const run = CampaignOffers.shopBasket.coinRun(count, slotW, icon);
        if (!run || !(run.count > 0) || !(run.diameter > 0)) return null;
        const diameter = run.diameter;
        const stride = run.stride;
        const coinY = y + (h - diameter) / 2;
        for (let i = 0; i < run.count; i += 1) {
            this.placeShopCopperCopy(slotX + i * stride, coinY, diameter);
        }
        const width = run.count <= 1 ? diameter : ((run.count - 1) * stride) + diameter;
        return { x: slotX, y: coinY, w: width, h: diameter };
    }

    shopTotal() {
        const total = CampaignOffers.shopBasket.total(this.view, this.shopBasket);
        return typeof total === 'number' && isFinite(total) ? total : 0;
    }

    drawShopSentence(x, y, w, h) {
        this.oneLine(x, y, w, h, 'Buy with copper. OK keeps the choice.', 14);
    }

    drawShopChosen(x, y, w, h, icon) {
        const basket = this.shopBasket || {};
        const order = (typeof CampaignLabels !== 'undefined' && CampaignLabels.SHOP_ORDER) || [];
        const lines = [];
        order.forEach((key) => {
            const amount = basket[key];
            if (typeof amount === 'number' && amount >= 1) lines.push({ item: key, amount: amount });
        });
        if (!lines.length || !(icon > 0) || !(h > 0)) return;
        const font = icon <= 16 ? 11 : 19.5;
        const totalLabel = String(this.shopTotal());
        const probe = this.add.text(0, 0, totalLabel, {
            font: `${font}px monospace`,
            fill: '#000000'
        });
        probe.setVisible(false);
        const totalW = probe.width;
        probe.destroy();
        const gap = 8;
        const coin = this.shopCoinSize(icon);
        const copperW = coin + 2 + totalW;
        const limit = x + Math.max(0, w - copperW - gap);
        const iconY = y + (h - icon) / 2;
        let cursor = x;
        lines.forEach((line) => {
            if (cursor >= limit) return;
            this.placeShopReceipt(line.item, cursor, iconY, icon);
            const count = this.text(cursor + icon + 2, y + h / 2, String(line.amount), font, 0, 0.5);
            const span = icon + 2 + count.width + gap;
            const hitW = Math.min(span, Math.max(0, limit - cursor));
            this.hit(cursor, y, hitW, h, () => this.clearShopLine(line.item), this.elementLine('shopClear'));
            cursor += span;
        });
        const copperX = x + w - copperW;
        const coinY = y + (h - coin) / 2;
        this.shopChosenCoinIndex = this.shopCopperCursor || 0;
        this.placeShopCopperCopy(copperX, coinY, coin);
        this.text(copperX + icon + 2, y + h / 2, totalLabel, font, 0, 0.5);
    }

    drawShopActions(rect, btnY, btnH) {
        const total = this.shopTotal();
        const gap = 8;
        const btnW = (rect.w - 32 - gap) / 2;
        this.button(
            rect.x + 16,
            btnY,
            btnW,
            btnH,
            'OK',
            () => this.commitShop(),
            true,
            null,
            this.elementLine('shopOk', { total: total })
        );
        this.button(
            rect.x + 16 + btnW + gap,
            btnY,
            btnW,
            btnH,
            'CANCEL',
            () => this.cancelShop(),
            true,
            null,
            this.elementLine('shopCancel', { total: total })
        );
    }

    drawLogPanel() {
        this.paintingLog = true;
        try {
            const entries = (this.view && this.view.log) || [];
            const rowH = 36;
            const pad = 16;
            const btnH = 44;
            const gap = 12;
            const contentH = Math.max(rowH, entries.length * rowH);
            const chrome = pad + gap + btnH + pad;
            const rect = this.cardRect(Math.min(520, chrome + contentH));
            const listH = Math.max(1, rect.h - chrome);
            this.drawDim(() => this.closePanel());
            this.ensureLogSkin(rect);
            this.logDrawn = true;
            this.drawDigFrame(rect);
            const listX = rect.x + pad;
            const listY = rect.y + pad;
            const listW = rect.w - pad * 2;
            this.drawLogList(listX, listY, listW, listH);
            this.button(
                listX,
                rect.y + rect.h - pad - btnH,
                listW,
                btnH,
                'OK',
                () => this.closePanel(),
                true,
                null,
                this.elementLine('close', { panel: 'log' })
            );
        } finally {
            this.paintingLog = false;
        }
    }

    ensureLogSkin(rect) {
        this.logSkin = this.mountWindowHolder('log', rect);
    }

    releaseLogSkin() {
        this.releaseWindowHolder('log');
        this.logSkin = null;
    }

    drawLogList(x, y, w, h) {
        const entries = (this.view && this.view.log) || [];
        const rowH = 36;
        const contentH = entries.length ? entries.length * rowH : rowH;
        const maxScroll = Math.max(0, contentH - h);
        const scroll = Math.min(maxScroll, Math.max(0, this.logScroll || 0));
        this.logScroll = scroll;
        const holder = this.add.container(x, y - scroll);
        const textW = maxScroll > 0 ? w - 10 : w;
        if (!entries.length) {
            const empty = this.makeText('—', UI.small, holder);
            empty.setPosition(0, 8);
            this.hoverZone(x, y, Math.min(24, w), Math.min(24, h), this.elementLine('logEmpty'));
        } else {
            entries.forEach((entry, index) => {
                const row = this.add.container(0, index * rowH);
                this.fillLogRow(row, entry, textW, rowH);
                holder.add(row);
            });
        }
        this.track(holder);
        const mask = this.make.graphics({ add: false });
        mask.fillStyle(0xffffff, 1);
        mask.fillRect(x, y, w, h);
        const geom = mask.createGeometryMask();
        holder.setMask(geom);
        this.track({
            destroy: () => {
                geom.destroy();
                mask.destroy();
            }
        });
        const bar = this.add.graphics();
        this.track(bar);
        const paintBar = (offset) => {
            bar.clear();
            if (maxScroll <= 0) return;
            const thumbH = Math.max(18, Math.min(h, (h * h) / contentH));
            const travel = Math.max(1, h - thumbH);
            const thumbY = y + travel * (offset / maxScroll);
            const trackX = x + w - 4;
            bar.fillStyle(0x000000, 0.55);
            bar.fillRect(trackX - 1, thumbY, 4, thumbH);
            bar.fillStyle(0xffffff, 0.95);
            bar.fillRect(trackX, thumbY + 1, 2, Math.max(1, thumbH - 2));
        };
        paintBar(scroll);
        if (!entries.length) return;
        if (maxScroll <= 0) {
            entries.forEach((entry, index) => {
                this.hoverZone(x, y + index * rowH, w, rowH, this.elementLine('log', {
                    turn: entry.turn,
                    summary: entry.summary
                }));
            });
            return;
        }
        const zone = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive();
        const token = {};
        const hoverEntry = (pointer) => {
            const index = Math.floor((pointer.worldY - holder.y) / rowH);
            const inside = pointer.worldY >= y && pointer.worldY <= y + h
                && pointer.worldX >= x && pointer.worldX <= x + w;
            const entry = inside && index >= 0 && index < entries.length ? entries[index] : null;
            if (!entry) {
                if (this.hoverToken === token) this.clearHover(token);
                return;
            }
            this.hoverToken = token;
            this.showHover(this.elementLine('log', { turn: entry.turn, summary: entry.summary }));
        };
        const apply = (next) => {
            const clamped = Math.min(maxScroll, Math.max(0, next));
            this.logScroll = clamped;
            holder.y = y - clamped;
            paintBar(clamped);
        };
        let drag = null;
        const onMove = (pointer) => {
            hoverEntry(pointer);
            if (!drag || !pointer.isDown) return;
            apply(drag.scroll - (pointer.y - drag.y));
        };
        const onUp = () => {
            drag = null;
            this.input.off('pointermove', onMove);
            this.input.off('pointerup', onUp);
            this.input.off('pointerupoutside', onUp);
        };
        zone.on('pointerdown', (pointer) => {
            drag = { y: pointer.y, scroll: this.logScroll || 0 };
            this.input.on('pointermove', onMove);
            this.input.on('pointerup', onUp);
            this.input.on('pointerupoutside', onUp);
        });
        zone.on('pointermove', (pointer) => hoverEntry(pointer));
        zone.on('pointerover', (pointer) => hoverEntry(pointer));
        zone.on('pointerout', () => {
            if (this.hoverToken === token) this.clearHover(token);
        });
        zone.on('wheel', (pointer, _dx, dy) => {
            if (pointer && pointer.event && typeof pointer.event.preventDefault === 'function') {
                pointer.event.preventDefault();
            }
            apply((this.logScroll || 0) + dy);
        });
        this.track(zone);
        this.track({
            destroy: () => {
                this.input.off('pointermove', onMove);
                this.input.off('pointerup', onUp);
                this.input.off('pointerupoutside', onUp);
            }
        });
    }

    fillLogRow(row, entry, w, h) {
        const turn = this.makeText(entry && entry.turn != null ? String(entry.turn) : '', 12, row);
        turn.setOrigin(0, 0.5);
        turn.setPosition(0, h / 2);
        const pics = entry ? this.logPictures(entry.type) : null;
        const icon = 22;
        const turnW = 34;
        if (pics) {
            pics.forEach((name) => this.drawGlyph(name, turnW, (h - icon) / 2, icon, null, row));
        }
        const summaryX = pics ? turnW + icon + 6 : turnW;
        const summary = entry && entry.summary != null ? String(entry.summary) : '';
        const shown = this.ellipsis(summary, Math.max(8, w - summaryX), 12);
        const text = this.makeText(shown, 12, row);
        text.setOrigin(0, 0.5);
        text.setPosition(summaryX, h / 2);
    }

    logPictures(type) {
        const map = {
            income: ['nextTurn'],
            dig: ['dig'],
            search: ['search'],
            purchase: ['market'],
            attack: ['attack'],
            battle_won: ['attack', 'done'],
            battle_lost: ['attack', 'break'],
            battle_refunded: ['attack', 'return'],
            mines_increased: ['mine', 'plus'],
            left: ['leave'],
            victory: ['objective']
        };
        return Object.prototype.hasOwnProperty.call(map, type) ? map[type] : null;
    }

    drawLeavePanel(width, height) {
        this.paintingLeave = true;
        try {
            const dim = this.add.rectangle(0, 0, width, height, 0x000000, 0.45);
            dim.setOrigin(0, 0);
            dim.setInteractive();
            dim.on('pointerup', () => this.closePanel());
            this.track(dim);

            const cardW = Math.min(340, width - 32);
            const wrap = cardW - 32;
            const line = 'Leave this chapter? It will not be scored.';
            const probe = this.add.text(-1000, -1000, line, {
                font: `${UI.body}px monospace`,
                wordWrap: { width: wrap }
            });
            probe.setVisible(false);
            const textH = probe.height;
            probe.destroy();

            const btnH = 44;
            const cardH = 16 + textH + 16 + btnH + 16;
            const rect = {
                x: (width - cardW) / 2,
                y: Math.max(16, (height - cardH) / 2),
                w: cardW,
                h: cardH
            };
            this.ensureLeaveSkin(rect);
            this.leaveDrawn = true;
            this.drawDigFrame(rect);
            this.text(rect.x + 16, rect.y + 16, line, UI.body, 0, 0, wrap);
            const gap = 8;
            const btnW = (cardW - 32 - gap) / 2;
            const btnY = rect.y + 16 + textH + 16;
            this.button(rect.x + 16, btnY, btnW, btnH, 'OK', () => this.post({ type: 'leave' }), true, null, this.elementLine('leave'));
            this.button(rect.x + 16 + btnW + gap, btnY, btnW, btnH, 'CANCEL', () => this.closePanel(), true, null, this.elementLine('close', { panel: 'leave' }));
        } finally {
            this.paintingLeave = false;
        }
    }

    ensureLeaveSkin(rect) {
        this.leaveSkin = this.mountWindowHolder('leave', rect);
    }

    releaseLeaveSkin() {
        this.releaseWindowHolder('leave');
        this.leaveSkin = null;
    }

    drawScorePanel() {
        this.paintingScore = true;
        try {
            const lines = CampaignScoreLines.lines(
                this.view.score,
                this.view.rules && this.view.rules.scoreWeights
            );
            const wrap = Math.max(40, this.cameras.main.width - 52);
            const btnH = 44;
            let textH = 0;
            lines.forEach((line) => {
                const probe = this.add.text(-1000, -1000, line.text, {
                    font: `${UI.body}px monospace`,
                    wordWrap: { width: wrap }
                });
                probe.setVisible(false);
                textH += probe.height + 4;
                probe.destroy();
            });
            if (!lines.length) textH = UI.body + 4;
            const rect = this.cardRect(16 + textH + 12 + btnH + 16);
            this.drawDim(null);
            this.ensureScoreSkin(rect);
            this.scoreDrawn = true;
            this.drawDigFrame(rect);
            let y = rect.y + 16;
            lines.forEach((line) => {
                const made = this.text(rect.x + 16, y, line.text, UI.body, 0, 0, rect.w - 32);
                y += made.height + 4;
            });
            this.button(
                rect.x + 16,
                y + 12,
                rect.w - 32,
                btnH,
                'OK',
                () => this.closeScore(),
                true,
                null,
                this.elementLine('close', { panel: 'score' })
            );
        } finally {
            this.paintingScore = false;
        }
    }

    ensureScoreSkin(rect) {
        this.scoreSkin = this.mountWindowHolder('score', rect);
    }

    releaseScoreSkin() {
        this.releaseWindowHolder('score');
        this.scoreSkin = null;
    }

    drawFoundPanel() {
        const entries = this.foundEntries(this.notice && this.notice.found);
        const carry = CampaignLabels.carryLine(this.notice && this.notice.lost);
        const rowH = 36;
        const wanted = 16 + entries.length * rowH + (carry ? 48 : 0) + 56;
        const rect = this.cardRect(Math.max(120, wanted));
        this.drawDim(() => this.dismissNotice());
        this.drawCard(rect);
        let y = rect.y + 12;
        entries.forEach((entry) => {
            this.drawStackIcon(entry.key, rect.x + 12, y, 28);
            const count = this.text(rect.x + 48, y + 14, String(entry.count), 14, 0, 0.5);
            this.hoverZone(rect.x + 12, y, 36 + count.width, 28, this.elementLine('found', entry));
            y += rowH;
        });
        if (carry) {
            const made = this.text(rect.x + 12, y, carry, UI.body, 0, 0, rect.w - 24);
            y += made.height + 8;
        }
        this.button(rect.x + 12, y, rect.w - 24, 40, 'DISMISS', () => this.dismissNotice(), true, null, this.elementLine('dismiss'));
    }

    foundEntries(found) {
        if (!found || typeof found !== 'object') return [];
        const nested = found.items || found.currencies;
        const items = nested ? (found.items || {}) : found;
        const currencies = nested ? (found.currencies || {}) : {};
        const out = [];
        const push = (key, source) => {
            const count = source[key];
            if (typeof count === 'number' && count > 0) out.push({ key: key, count: count });
        };
        CampaignLabels.ITEM_ORDER.forEach((key) => push(key, items));
        CampaignLabels.CURRENCY_ORDER.forEach((key) => push(key, currencies));
        return out;
    }

    drawStackIcon(key, x, y, size) {
        if (typeof ResultResourcePicture === 'function' && ResultResourcePicture.supports(key)) {
            this.placeStackPicture(key, x, y, size);
            return;
        }
        this.drawStackGlyph(key, x, y, size);
    }

    drawStackGlyph(key, x, y, size) {
        const spec = this.stackSpec(key);
        if (!spec || !this.glyphPaths(spec.glyph)) {
            const word = typeof CampaignLabels !== 'undefined' ? CampaignLabels.word(key) : String(key);
            this.fitWord(word, x, y, size);
            return;
        }
        this.drawGlyph(spec.glyph, x, y, size, {
            filled: spec.fill != null,
            fillColor: spec.fill
        });
        if (spec.na) this.drawGlyph('na', x, y, size);
    }

    placeStackPicture(kind, x, y, size) {
        if (typeof ResultResourcePicture !== 'function' || !ResultResourcePicture.supports(kind)) {
            this.drawStackGlyph(kind, x, y, size);
            return;
        }
        if (!this.stackMarks) this.stackMarks = [];
        const index = this.stackMarkCursor || 0;
        this.stackMarkCursor = index + 1;
        const mark = this.stackMarks[index];
        if (!mark || mark.size !== size || mark.kind !== kind) {
            if (mark && mark.destroy) mark.destroy();
            this.stackMarks[index] = new ResultResourcePicture(this, kind, x, y, size);
            return;
        }
        mark.place(x, y);
    }

    releaseUnusedStackMarks() {
        const used = this.stackMarkCursor || 0;
        const marks = this.stackMarks || [];
        while (marks.length > used) {
            const mark = marks.pop();
            if (mark && mark.destroy) mark.destroy();
        }
    }

    releaseStackMarks() {
        const marks = this.stackMarks || [];
        this.stackMarks = [];
        this.stackMarkCursor = 0;
        marks.forEach((mark) => {
            if (mark && mark.destroy) mark.destroy();
        });
    }

    stackSpec(key) {
        if (key === 'stones') return { glyph: 'stone' };
        if (key === 'scissors') return { glyph: 'scissors' };
        if (key === 'papers') return { glyph: 'paper' };
        if (key === 'NA_effect_stone') return { glyph: 'stone', na: true };
        if (key === 'NA_effect_scissors') return { glyph: 'scissors', na: true };
        if (key === 'NA_effect_papers') return { glyph: 'paper', na: true };
        if (key === 'NT_effect') return { glyph: 'core' };
        if (key === 'gold') return { glyph: 'coin', fill: 0xC4A35A };
        if (key === 'silver') return { glyph: 'coin', fill: 0xB0B0B0 };
        if (key === 'copper') return { glyph: 'coin', fill: 0xB87333 };
        return null;
    }

    drawGlyph(name, x, y, size, options, parent) {
        const opts = options || {};
        if (!(size > 0)) return;
        const strokes = this.glyphPaths(name);
        if (!strokes) {
            const word = Object.prototype.hasOwnProperty.call(opts, 'fallback')
                ? opts.fallback
                : this.glyphWord(name);
            if (word) this.fitWord(word, x, y, size, parent);
            return;
        }
        const g = this.add.graphics();
        const scale = size / 24;
        const lineWidth = size >= 36 ? 2 : 1.5;
        const light = this.lightInk();
        const fill = opts.fillColor == null ? (light ? 0xffffff : 0x000000) : opts.fillColor;
        const line = light ? 0xffffff : 0x000000;
        strokes.forEach((stroke) => {
            const pts = stroke.points || [];
            if (pts.length < 2) return;
            const trace = () => {
                g.beginPath();
                g.moveTo(x + pts[0][0] * scale, y + pts[0][1] * scale);
                for (let i = 1; i < pts.length; i += 1) {
                    g.lineTo(x + pts[i][0] * scale, y + pts[i][1] * scale);
                }
                if (stroke.closed) g.closePath();
            };
            trace();
            if (opts.filled && stroke.closed) {
                g.fillStyle(fill, 1);
                g.fillPath();
            }
            if (light) {
                trace();
                g.lineStyle(lineWidth + 2, 0x000000, 1);
                g.strokePath();
            }
            trace();
            g.lineStyle(lineWidth, line, 1);
            g.strokePath();
        });
        if (parent) parent.add(g);
        else this.track(g);
        return g;
    }

    glyphPaths(name) {
        if (!name || typeof CampaignGlyphs === 'undefined' || !CampaignGlyphs || typeof CampaignGlyphs.paths !== 'function') {
            return null;
        }
        const strokes = CampaignGlyphs.paths(name);
        if (!strokes || !strokes.length) return null;
        return strokes;
    }

    glyphWord(name) {
        const words = {
            coin: 'Coin',
            stone: 'Stone',
            scissors: 'Scissors',
            paper: 'Paper',
            core: 'Core',
            attack: 'Attack',
            dig: 'Dig',
            search: 'Search',
            upgrade: 'Upgrade',
            nextTurn: 'End turn',
            market: 'Shop',
            history: 'Log',
            leave: 'Leave',
            back: 'Back',
            play: 'Play',
            autobattle: 'Autobattle',
            close: 'Close'
        };
        return words[name] || '';
    }

    fitWord(word, x, y, size, parent) {
        if (!word || !(size > 0)) return;
        const font = Math.max(8, Math.min(12, Math.floor(size * 0.45)));
        const shown = this.ellipsis(word, size, font);
        if (!shown) return;
        const made = this.makeText(shown, font, parent);
        made.setOrigin(0.5, 0.5);
        made.setPosition(x + size / 2, y + size / 2);
        if (!parent) this.track(made);
    }

    makeText(value, size, parent) {
        const light = this.lightInk();
        const made = this.add.text(0, 0, value == null ? '' : String(value), {
            font: `${size}px monospace`,
            fill: light ? '#ffffff' : '#000000'
        });
        if (light && typeof made.setStroke === 'function') made.setStroke('#000000', 3);
        if (parent) parent.add(made);
        return made;
    }

    reasonOverlay(reason) {
        if (reason === 'cannot_afford' || reason === 'need_kit' || reason === 'need_gesture' || reason === 'attack_spent') {
            return 'lack';
        }
        if (reason === 'already_used') return 'done';
        if (reason === 'inventory_full' || reason === 'mine_full' || reason === 'no_room') return 'cap';
        if (reason === 'finished' || reason === 'battle_in_progress') return 'lock';
        return null;
    }

    elementLine(kind, data) {
        if (typeof CampaignHudCopy === 'undefined' || !CampaignHudCopy || typeof CampaignHudCopy.element !== 'function') {
            return '';
        }
        return CampaignHudCopy.element(kind, data);
    }

    actionLine(action) {
        if (!action || typeof CampaignHudCopy === 'undefined' || !CampaignHudCopy) return '';
        const hint = CampaignHudCopy.lines(
            this.view,
            this.selectedTile(),
            action,
            this.hudMode(),
            this.errorText
        ).hint;
        return hint || this.elementLine(action.id);
    }

    buyLine(row) {
        return this.actionLine({
            id: 'buy',
            enabled: !!(row && row.enabled),
            reason: row && row.reason,
            cost: row && row.line,
            line: row && row.line
        });
    }

    placeHint(value) {
        const place = this.hintPlace;
        if (!place || !(place.h > 0) || !(place.w > 0)) return null;
        const shown = this.ellipsis(value, place.w, 14);
        const made = this.text(place.x, place.y + place.h / 2, shown, 14, 0, 0.5);
        made.setVisible(!!shown);
        return made;
    }

    showHover(line) {
        const next = line || '';
        if (next === this.hoverHint) return;
        this.hoverHint = next;
        this.paintHint();
    }

    clearHover(token) {
        if (this.clearingUi || this.hoverToken !== token) return;
        this.hoverHint = '';
        this.hoverToken = null;
        this.paintHint();
    }

    paintHint() {
        const label = this.hintText;
        const place = this.hintPlace;
        if (!label || !label.scene || !place) return;
        const value = this.hoverHint ? this.hoverHint : this.hudLines().hint;
        const shown = this.ellipsis(value, place.w, 14);
        label.setText(shown);
        label.setVisible(!!shown);
    }

    armHover(target, line) {
        if (!target || !line) return;
        const token = {};
        target.on('pointerover', () => {
            this.hoverToken = token;
            this.showHover(line);
        });
        target.on('pointerout', () => this.clearHover(token));
    }

    hoverZone(x, y, w, h, line, onClick) {
        if (!line || !(w > 0) || !(h > 0)) return null;
        const zone = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive();
        this.armHover(zone, line);
        if (onClick) {
            zone.on('pointerup', () => {
                if (!this.busy) onClick();
            });
        }
        this.track(zone);
        return zone;
    }

    hit(x, y, w, h, onClick, line) {
        if (!(w > 0) || !(h > 0)) return null;
        const zone = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive();
        bindPress(this, zone, {
            isEnabled: () => !this.busy,
            onClick: () => {
                if (!this.busy && onClick) onClick();
            }
        });
        this.armHover(zone, line);
        this.track(zone);
        return zone;
    }

    oneLine(x, y, w, h, value, size) {
        const shown = this.ellipsis(value, w, size);
        if (!shown || !(h > 0) || !(w > 0)) return null;
        return this.text(x, y + h / 2, shown, size, 0, 0.5);
    }

    ellipsis(value, maxWidth, size) {
        const raw = value == null ? '' : String(value);
        if (!raw || !(maxWidth > 0)) return '';
        const probe = this.add.text(-1000, -1000, raw, {
            font: `${size}px monospace`,
            fill: '#000000'
        });
        probe.setVisible(false);
        try {
            if (probe.width <= maxWidth) return raw;
            const mark = '…';
            let low = 0;
            let high = raw.length;
            while (low < high) {
                const mid = Math.ceil((low + high) / 2);
                probe.setText(raw.slice(0, mid) + mark);
                if (probe.width <= maxWidth) low = mid;
                else high = mid - 1;
            }
            return low > 0 ? raw.slice(0, low) + mark : mark;
        } finally {
            probe.destroy();
        }
    }

    drawDigConfirm(width, height) {
        if (!this.digConfirm) return;
        this.paintingDig = true;
        try {
            const dim = this.add.rectangle(0, 0, width, height, 0x000000, 0.45);
            dim.setOrigin(0, 0);
            dim.setInteractive();
            dim.on('pointerup', () => this.closeDigConfirm());
            this.track(dim);

            const cardW = Math.min(340, width - 32);
            const wrap = cardW - 32;
            const line = this.digConfirmLine();
            const probe = this.add.text(-1000, -1000, line, {
                font: `${UI.body}px monospace`,
                wordWrap: { width: wrap }
            });
            probe.setVisible(false);
            const textH = probe.height;
            probe.destroy();

            const btnH = 44;
            const cardH = 16 + textH + 16 + btnH + 16;
            const rect = {
                x: (width - cardW) / 2,
                y: Math.max(16, (height - cardH) / 2),
                w: cardW,
                h: cardH
            };
            this.ensureDigSkin(rect);
            this.digDrawn = true;
            this.drawDigFrame(rect);
            this.text(rect.x + 16, rect.y + 16, line, UI.body, 0, 0, wrap);
            const gap = 8;
            const btnW = (cardW - 32 - gap) / 2;
            const btnY = rect.y + 16 + textH + 16;
            this.button(rect.x + 16, btnY, btnW, btnH, 'OK', () => this.confirmDig(), true, null, this.elementLine('digOk'));
            this.button(rect.x + 16 + btnW + gap, btnY, btnW, btnH, 'CANCEL', () => this.closeDigConfirm(), true, null, this.elementLine('digCancel'));
        } finally {
            this.paintingDig = false;
        }
    }

    digConfirmLine() {
        if (typeof CampaignHudCopy === 'undefined' || !CampaignHudCopy || !CampaignHudCopy.digConfirm) {
            return 'Dig this land.';
        }
        return CampaignHudCopy.digConfirm(this.view, this.selectedTile(), this.digConfirm);
    }

    ensureDigSkin(rect) {
        this.digSkin = this.mountWindowHolder('dig', rect);
    }

    releaseDigSkin() {
        this.releaseWindowHolder('dig');
        this.digSkin = null;
    }

    drawDigFrame(rect) {
        const shield = this.add.zone(rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w, rect.h).setInteractive();
        this.track(shield);
        const frame = this.add.graphics();
        frame.lineStyle(2, 0xffffff, 1);
        frame.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
        this.track(frame);
    }

    drawAttackConfirm(width, height) {
        if (!this.attackConfirm) return;
        this.paintingAttack = true;
        try {
            const dim = this.add.rectangle(0, 0, width, height, 0x000000, 0.45);
            dim.setOrigin(0, 0);
            dim.setInteractive();
            dim.on('pointerup', () => this.closeAttackConfirm());
            this.track(dim);

            const cardW = Math.min(340, width - 32);
            const cardH = 220;
            const rect = {
                x: (width - cardW) / 2,
                y: (height - cardH) / 2,
                w: cardW,
                h: cardH
            };
            this.ensureAttackSkin(rect);
            this.attackDrawn = true;
            this.drawDigFrame(rect);
            this.text(width / 2, rect.y + 16, CampaignOffers.attackFeeLine(this.view), UI.body, 0.5, 0, cardW - 24);
            this.drawFeeCheckbox(rect.x + 16, rect.y + 56, cardW - 32);
            const btnW = cardW - 24;
            this.button(rect.x + 12, rect.y + 96, btnW, 44, 'ATTACK', () => this.confirmAttack(), true, null, this.actionLine(this.attackConfirm));
            this.button(rect.x + 12, rect.y + 148, btnW, 36, 'BACK', () => this.closeAttackConfirm(), true, null, this.elementLine('attackBack'));
        } finally {
            this.paintingAttack = false;
        }
    }

    ensureAttackSkin(rect) {
        this.attackSkin = this.mountWindowHolder('attack', rect);
    }

    releaseAttackSkin() {
        this.releaseWindowHolder('attack');
        this.attackSkin = null;
    }

    drawFeeCheckbox(x, y, w) {
        const box = 18;
        const checked = !!this.hideAttackFeeNotice;
        const light = this.lightInk();
        const ink = light ? 0xffffff : 0x000000;
        const row = this.add.container(x, y);
        const square = this.add.graphics();
        square.lineStyle(2, ink, 1);
        square.strokeRect(0, 0, box, box);
        if (checked) {
            square.fillStyle(ink, 1);
            square.fillRect(4, 4, box - 8, box - 8);
        }
        const label = this.add.text(box + 8, box / 2, 'do not show this window', {
            font: `${UI.body}px monospace`,
            fill: light ? '#ffffff' : '#000000'
        }).setOrigin(0, 0.5);
        if (light && typeof label.setStroke === 'function') label.setStroke('#000000', 4);
        row.add([square, label]);
        const hitW = Math.min(w, box + 8 + label.width);
        row.setInteractive(new Phaser.Geom.Rectangle(0, -4, hitW, box + 8), Phaser.Geom.Rectangle.Contains);
        bindPress(this, row, {
            isEnabled: () => !this.busy,
            onClick: () => this.toggleHideAttackFeeNotice()
        });
        this.armHover(row, this.elementLine('feeHide'));
        this.track(row);
    }

    text(x, y, value, size, originX, originY, wrap) {
        const light = this.lightInk();
        const made = this.add.text(x, y, String(value), {
            font: `${size}px monospace`,
            fill: light ? '#ffffff' : '#000000',
            align: originX === 0.5 ? 'center' : 'left',
            wordWrap: wrap ? { width: wrap } : undefined
        }).setOrigin(originX || 0, originY || 0);
        if (light && typeof made.setStroke === 'function') made.setStroke('#000000', 4);
        this.track(made);
        return made;
    }

    button(x, y, w, h, label, onClick, enabled, fontSize, line) {
        const light = this.lightInk();
        const text = this.add.text(0, 0, label, {
            font: `${fontSize || Math.min(UI.body, 14)}px monospace`,
            fill: enabled ? (light ? '#ffffff' : '#000000') : '#999999',
            align: 'center',
            wordWrap: { width: Math.max(16, w - 8) }
        }).setOrigin(0.5);
        if (light && enabled && typeof text.setStroke === 'function') text.setStroke('#000000', 3);
        const height = Math.max(h, text.height + 8);
        const bg = this.add.graphics();
        bg.lineStyle(2, enabled ? (light ? 0xffffff : 0x000000) : 0x999999, 1);
        if (!enabled) {
            bg.fillStyle(0xeeeeee, 1);
            bg.fillRect(-w / 2, -height / 2, w, height);
        }
        bg.strokeRect(-w / 2, -height / 2, w, height);
        const btn = this.add.container(x + w / 2, y + height / 2, [bg, text]);
        btn.setInteractive(
            new Phaser.Geom.Rectangle(-w / 2, -height / 2, w, height),
            Phaser.Geom.Rectangle.Contains
        );
        bindPress(this, btn, {
            isEnabled: () => enabled && !this.busy,
            onClick: () => {
                if (enabled && !this.busy) onClick();
            }
        });
        this.armHover(btn, line);
        this.track(btn);
        if ((this.paintingLeave || this.paintingDig || this.paintingScore || this.paintingLog || this.paintingShop) && typeof styleUiSkinMenuButton === 'function') {
            btn.buttonBg = bg;
            btn.buttonText = text;
            btn.buttonWidth = w;
            btn.buttonHeight = height;
            styleUiSkinMenuButton(this, btn, true);
            if (this.paintingLeave) this.placeLeaveHighlight(label, label, btn);
            else if (this.paintingDig) this.placeWindowHighlight('dig', label, label, btn);
            else if (this.paintingScore) this.placeScoreHighlight(label, label, btn);
            else if (this.paintingLog) this.placeLogHighlight(label, label, btn);
            else this.placeShopHighlight(label === 'CANCEL' ? 'cancel' : 'ok', label, btn);
        }
        return height;
    }

    track(obj) {
        this.uiObjects.push(obj);
        return obj;
    }

    clearUi() {
        (this.uiObjects || []).forEach((obj) => {
            if (obj && obj.destroy) obj.destroy();
        });
        this.uiObjects = [];
    }
}

function campaignLeaveCrossSize() {
    if (typeof LOCAL_ADVANCED_CANCEL_BUTTON === 'number') return LOCAL_ADVANCED_CANCEL_BUTTON;
    if (typeof HM_SKINNED_HEAT_SIZE === 'number') return HM_SKINNED_HEAT_SIZE;
    return 60;
}

/**
 * Amount table for one campaign stack. Gestures are rectangle cells.
 * Effects are rounds. The heat field is private and 1 cell per pixel.
 * Diffusion stays off so the marks stay in their cells. Near-black
 * pixels are cleared so the table sits on the map skin.
 */
let CAMPAIGN_ITEM_AMOUNT_SEQ = 0;

class CampaignItemAmountTable {
    constructor(scene, key, width, height, grid, count, shape) {
        this.scene = scene;
        this.key = key;
        this.width = width;
        this.height = height;
        this.columns = grid.columns;
        this.rows = grid.rows;
        this.shape = shape === 'round' ? 'round' : 'rectangle';
        this.held = Math.max(0, Math.round(count) || 0);
        CAMPAIGN_ITEM_AMOUNT_SEQ += 1;
        this.texKey = `campaign-item-amount-${CAMPAIGN_ITEM_AMOUNT_SEQ}`;
        this.map = new UiHeatMap(scene, {
            x: 0,
            y: 0,
            width: width,
            height: height
        }, {
            interactive: false,
            cellPx: 1,
            present: false,
            minCols: 1,
            minRows: 1
        });
        const field = this.map.field;
        field.setParam('diffusion', 0);
        field.setParam('cooling', 3);
        if (field.view) field.view.setVisible(false);
        const cols = field.cols;
        const rows = field.rows;
        this.indicator = new HmVerticalTableAmountIndicator(this.map, {
            name: key,
            columns: grid.columns,
            rows: grid.rows,
            direction: 'asc',
            shape: this.shape,
            width: Math.max(1, cols - 1),
            height: Math.max(1, rows - 1),
            center: {
                col: (cols - 1) / 2,
                row: (rows - 1) / 2
            },
            stored: this.held
        });
        this.canvas = uiStageButtonFaceCanvas(scene, this.texKey, cols, rows);
        this.image = scene.add.image(0, 0, this.texKey).setOrigin(0, 0).setVisible(false);
        this.image.setDisplaySize(width, height);
    }

    place(x, y, count) {
        const image = this.image;
        if (!image || !image.scene) return;
        image.setPosition(Math.round(x), Math.round(y));
        image.setDisplaySize(this.width, this.height);
        image.setVisible(true);
        const held = Math.max(0, Math.round(count) || 0);
        if (this.indicator && (this.indicator.stored !== held || this.indicator.selected !== 0)) {
            this.indicator.setAmount(held, 0);
        }
        this.held = held;
        this.paint(0, 16);
    }

    update(time, delta) {
        this.paint(time, delta);
    }

    paint(time, delta) {
        const map = this.map;
        if (!map) return;
        map.update(time, delta);
        const field = map.field;
        const src = field && field.painted !== false && field.ctx ? field.ctx.canvas : null;
        const canvas = this.canvas;
        if (!src || !canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(src, 0, 0, w, h);
        const pixels = ctx.getImageData(0, 0, w, h);
        const data = pixels.data;
        for (let i = 0; i < data.length; i += 4) {
            if (data[i] < 12 && data[i + 1] < 8 && data[i + 2] < 8) {
                data[i + 3] = 0;
            }
        }
        ctx.putImageData(pixels, 0, 0);
        const texture = this.scene.textures.get(this.texKey);
        if (texture && typeof texture.refresh === 'function') texture.refresh();
    }

    destroy() {
        const image = this.image;
        this.image = null;
        if (image && image.scene && image.destroy) image.destroy();
        const map = this.map;
        const scene = this.scene;
        const texKey = this.texKey;
        this.map = null;
        this.indicator = null;
        this.canvas = null;
        if (map && map.field && !map.field.destroyed && typeof map.field.destroy === 'function') {
            map.field.destroy();
        }
        if (scene && scene.textures && texKey && scene.textures.exists(texKey)) {
            scene.textures.remove(texKey);
        }
    }
}

/**
 * The game scene's Go pictogram.
 * The pointer scale matches the Go button. The dock attack control
 * and Play in an open battle both keep the black round.
 */
let CAMPAIGN_DOCK_GO_SEQ = 0;

class CampaignDockGo {
    constructor(scene, size, options) {
        this.scene = scene;
        this.size = size;
        this.blackRound = !!(options && options.blackRound);
        CAMPAIGN_DOCK_GO_SEQ += 1;
        this.key = `campaign-dock-go-${CAMPAIGN_DOCK_GO_SEQ}`;
        const source = typeof HM_SKINNED_HEAT_SIZE === 'number' ? HM_SKINNED_HEAT_SIZE : 60;
        this.map = new UiHeatMap(scene, {
            x: 0,
            y: 0,
            width: source,
            height: source
        }, {
            interactive: false,
            cellPx: 1,
            present: false,
            minCols: 1,
            minRows: 1
        });
        if (typeof applyCompositeHeatMapDefault === 'function') {
            applyCompositeHeatMapDefault({
                heatMap: this.map,
                cache: scene.cache
            });
        }
        const field = this.map.field;
        if (field.view) field.view.setVisible(false);
        const center = {
            col: (field.cols - 1) / 2,
            row: (field.rows - 1) / 2
        };
        const file = typeof hmPointerButtonFile === 'function' ? hmPointerButtonFile(scene) : null;
        if (file && file.heatMap && typeof this.map.applySerialized === 'function') {
            this.map.applySerialized(file.heatMap);
        }
        this.pointer = new UiPointer(this.map, {
            name: 'Go',
            center: center,
            target: center
        });
        const preset = file && file.pointers && file.pointers[0];
        if (preset && typeof hmScaledPointerPreset === 'function') {
            this.pointer.applySerialized(hmScaledPointerPreset(preset));
        } else {
            console.warn('[CampaignDockGo] pointer.json is not loaded');
        }
        this.pointer.emitter.setCenter(center);
        this.pointer.emitter.center.col = center.col;
        this.pointer.emitter.center.row = center.row;
        this.canvas = uiStageButtonFaceCanvas(scene, this.key, size, size);
        this.image = scene.add.image(0, 0, this.key).setOrigin(0, 0);
        this.image.setDisplaySize(size, size);
        this.paint(0, 16);
    }

    place(x, y) {
        const image = this.image;
        if (!image || !image.scene) return;
        image.setPosition(x, y);
        image.setDisplaySize(this.size, this.size);
        image.setAlpha(1);
        image.scene.children.bringToTop(image);
    }

    update(time, delta) {
        this.paint(time, delta);
    }

    paint(time, delta) {
        const map = this.map;
        if (!map) return;
        map.update(time, delta);
        const field = map.field;
        const src = field && field.painted !== false && field.ctx ? field.ctx.canvas : null;
        const canvas = this.canvas;
        if (!src || !canvas) return;
        const size = this.size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(src, 0, 0, size, size);
        ctx.restore();
        if (!this.blackRound) {
            const pixels = ctx.getImageData(0, 0, size, size);
            const data = pixels.data;
            for (let i = 0; i < data.length; i += 4) {
                if (data[i] < 12 && data[i + 1] < 8 && data[i + 2] < 8) {
                    data[i + 3] = 0;
                }
            }
            ctx.putImageData(pixels, 0, 0);
        }
        const texture = this.scene.textures.get(this.key);
        if (texture && typeof texture.refresh === 'function') texture.refresh();
    }

    destroy() {
        const image = this.image;
        this.image = null;
        if (image && image.scene && image.destroy) image.destroy();
        const map = this.map;
        const scene = this.scene;
        const key = this.key;
        this.map = null;
        this.pointer = null;
        this.canvas = null;
        if (map && map.field && !map.field.destroyed && typeof map.field.destroy === 'function') {
            map.field.destroy();
        }
        if (scene && scene.textures && key && scene.textures.exists(key)) {
            scene.textures.remove(key);
        }
    }
}

/**
 * Autobattle on the open-battle row.
 * Same black round and triangle as Play. Two triangles, each 75% of Play,
 * with their centers half a triangle-height apart so the two overlap
 * on a vertical line.
 */
let CAMPAIGN_BATTLE_AUTOBATTLE_SEQ = 0;

class CampaignBattleAutobattle {
    constructor(scene, size) {
        this.scene = scene;
        this.size = size;
        CAMPAIGN_BATTLE_AUTOBATTLE_SEQ += 1;
        this.key = `campaign-battle-autobattle-${CAMPAIGN_BATTLE_AUTOBATTLE_SEQ}`;
        const source = typeof HM_SKINNED_HEAT_SIZE === 'number' ? HM_SKINNED_HEAT_SIZE : 60;
        this.map = new UiHeatMap(scene, {
            x: 0,
            y: 0,
            width: source,
            height: source
        }, {
            interactive: false,
            cellPx: 1,
            present: false,
            minCols: 1,
            minRows: 1
        });
        if (typeof applyCompositeHeatMapDefault === 'function') {
            applyCompositeHeatMapDefault({
                heatMap: this.map,
                cache: scene.cache
            });
        }
        const field = this.map.field;
        if (field.view) field.view.setVisible(false);
        const center = {
            col: (field.cols - 1) / 2,
            row: (field.rows - 1) / 2
        };
        const file = typeof hmPointerButtonFile === 'function' ? hmPointerButtonFile(scene) : null;
        if (file && file.heatMap && typeof this.map.applySerialized === 'function') {
            this.map.applySerialized(file.heatMap);
        }
        const preset = file && file.pointers && file.pointers[0];
        const scaled = preset && typeof hmScaledPointerPreset === 'function'
            ? hmScaledPointerPreset(preset)
            : null;
        if (scaled && typeof hmScalePointerPose === 'function') {
            hmScalePointerPose(scaled.from, 0.75);
            hmScalePointerPose(scaled.to, 0.75);
        } else {
            console.warn('[CampaignBattleAutobattle] pointer.json is not loaded');
        }
        const triHeight = scaled && scaled.from && typeof scaled.from.height === 'number'
            ? scaled.from.height
            : 32;
        const shift = triHeight * 0.5;
        this.pointers = [-shift / 2, shift / 2].map((dy, index) => {
            const point = { col: center.col, row: center.row + dy };
            const pointer = new UiPointer(this.map, {
                name: index === 0 ? 'Autobattle upper' : 'Autobattle lower',
                center: point,
                target: point
            });
            if (scaled && typeof pointer.applySerialized === 'function') {
                pointer.applySerialized(scaled);
            }
            pointer.emitter.setCenter(point);
            pointer.emitter.center.col = point.col;
            pointer.emitter.center.row = point.row;
            return pointer;
        });
        this.canvas = uiStageButtonFaceCanvas(scene, this.key, size, size);
        this.image = scene.add.image(0, 0, this.key).setOrigin(0, 0);
        this.image.setDisplaySize(size, size);
        this.paint(0, 16);
    }

    place(x, y) {
        const image = this.image;
        if (!image || !image.scene) return;
        image.setPosition(x, y);
        image.setDisplaySize(this.size, this.size);
        image.setAlpha(1);
        image.scene.children.bringToTop(image);
    }

    update(time, delta) {
        this.paint(time, delta);
    }

    paint(time, delta) {
        const map = this.map;
        if (!map) return;
        map.update(time, delta);
        const field = map.field;
        const src = field && field.painted !== false && field.ctx ? field.ctx.canvas : null;
        const canvas = this.canvas;
        if (!src || !canvas) return;
        const size = this.size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(src, 0, 0, size, size);
        ctx.restore();
        const texture = this.scene.textures.get(this.key);
        if (texture && typeof texture.refresh === 'function') texture.refresh();
    }

    destroy() {
        const image = this.image;
        this.image = null;
        this.pointers = null;
        if (image && image.scene && image.destroy) image.destroy();
        const map = this.map;
        const scene = this.scene;
        const key = this.key;
        this.map = null;
        this.canvas = null;
        if (map && map.field && !map.field.destroyed && typeof map.field.destroy === 'function') {
            map.field.destroy();
        }
        if (scene && scene.textures && key && scene.textures.exists(key)) {
            scene.textures.remove(key);
        }
    }
}

/**
 * Dig on an owned tile.
 * The skin editor's Disk: a round disk and four balls, fitted into
 * the button. Near-black field pixels are cleared so it sits on the dock.
 */
let CAMPAIGN_DIG_DISK_SEQ = 0;

class CampaignDigDisk {
    constructor(scene, size) {
        this.scene = scene;
        this.size = size;
        this.ready = false;
        CAMPAIGN_DIG_DISK_SEQ += 1;
        this.key = `campaign-dig-disk-${CAMPAIGN_DIG_DISK_SEQ}`;
        const source = typeof HM_SKINNED_HEAT_SIZE === 'number' ? HM_SKINNED_HEAT_SIZE : 60;
        this.map = new UiHeatMap(scene, {
            x: 0,
            y: 0,
            width: source,
            height: source
        }, {
            interactive: false,
            cellPx: 1,
            present: false,
            minCols: 1,
            minRows: 1
        });
        if (typeof applyCompositeHeatMapDefault === 'function') {
            applyCompositeHeatMapDefault({
                heatMap: this.map,
                cache: scene.cache
            });
        }
        const field = this.map.field;
        if (field.view) field.view.setVisible(false);
        const center = {
            col: (field.cols - 1) / 2,
            row: (field.rows - 1) / 2
        };
        this.disk = typeof createItem === 'function'
            ? createItem('disk', this.map, {
                name: 'Disk',
                center: center
            })
            : null;
        if (this.disk) {
            const reach = this.disk.ballRadius + this.disk.ballSize;
            const room = ((field.cols - 1) / 2) - 2;
            const scale = reach > room && reach > 0 ? room / reach : 1;
            ['radFrom', 'radTo', 'ballRadius', 'ballSize'].forEach((key) => {
                this.disk[key] *= scale;
            });
            this.disk.radius = this.disk.radFrom;
            this.disk.heat = this.disk.heatFrom;
            if (typeof this.disk.rebuildBallOffsets === 'function') this.disk.rebuildBallOffsets();
            this.ready = this.disk.ballCount === 4;
        }
        if (!this.ready) {
            console.warn('[CampaignDigDisk] the skin editor Disk is not available');
        }
        this.canvas = uiStageButtonFaceCanvas(scene, this.key, size, size);
        this.image = scene.add.image(0, 0, this.key).setOrigin(0, 0);
        this.image.setDisplaySize(size, size);
        this.paint(0, 16);
    }

    place(x, y) {
        const image = this.image;
        if (!image || !image.scene) return;
        image.setPosition(x, y);
        image.setDisplaySize(this.size, this.size);
        image.setAlpha(1);
        image.scene.children.bringToTop(image);
    }

    update(time, delta) {
        this.paint(time, delta);
    }

    paint(time, delta) {
        const map = this.map;
        if (!map) return;
        map.update(time, delta);
        const field = map.field;
        const src = field && field.painted !== false && field.ctx ? field.ctx.canvas : null;
        const canvas = this.canvas;
        if (!src || !canvas) return;
        const size = this.size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(src, 0, 0, size, size);
        const pixels = ctx.getImageData(0, 0, size, size);
        const data = pixels.data;
        for (let i = 0; i < data.length; i += 4) {
            if (data[i] < 12 && data[i + 1] < 8 && data[i + 2] < 8) {
                data[i + 3] = 0;
            }
        }
        ctx.putImageData(pixels, 0, 0);
        const texture = this.scene.textures.get(this.key);
        if (texture && typeof texture.refresh === 'function') texture.refresh();
    }

    destroy() {
        const image = this.image;
        this.image = null;
        if (image && image.scene && image.destroy) image.destroy();
        const map = this.map;
        const scene = this.scene;
        const key = this.key;
        this.map = null;
        this.disk = null;
        this.canvas = null;
        if (map && map.field && !map.field.destroyed && typeof map.field.destroy === 'function') {
            map.field.destroy();
        }
        if (scene && scene.textures && key && scene.textures.exists(key)) {
            scene.textures.remove(key);
        }
    }
}

/**
 * Upgrade on an owned tile.
 * The Cross from resources/Plus_composite.json, on a black round
 * the same way as Leave.
 */
let CAMPAIGN_MINE_UPGRADE_SEQ = 0;

class CampaignMineUpgrade {
    constructor(scene, size) {
        this.scene = scene;
        this.size = size;
        this.ready = false;
        CAMPAIGN_MINE_UPGRADE_SEQ += 1;
        this.key = `campaign-mine-upgrade-${CAMPAIGN_MINE_UPGRADE_SEQ}`;
        const source = typeof HM_SKINNED_HEAT_SIZE === 'number' ? HM_SKINNED_HEAT_SIZE : 60;
        this.map = new UiHeatMap(scene, {
            x: 0,
            y: 0,
            width: source,
            height: source
        }, {
            interactive: false,
            cellPx: 1,
            present: false,
            minCols: 1,
            minRows: 1
        });
        if (typeof applyCompositeHeatMapDefault === 'function') {
            applyCompositeHeatMapDefault({
                heatMap: this.map,
                cache: scene.cache
            });
        }
        const field = this.map.field;
        if (field.view) field.view.setVisible(false);
        const center = {
            col: (field.cols - 1) / 2,
            row: (field.rows - 1) / 2
        };
        const file = typeof hmPlusCompositeFile === 'function' ? hmPlusCompositeFile(scene) : null;
        if (file && file.heatMap && typeof this.map.applySerialized === 'function') {
            this.map.applySerialized(file.heatMap);
        }
        const preset = file && file.cross;
        this.cross = createComposite('cross', this.map, {
            name: 'Upgrade',
            center: center
        });
        if (preset && this.cross && typeof this.cross.applySerialized === 'function' && typeof hmScaledCrossPreset === 'function') {
            const scale = typeof hmPlusCrossFitScale === 'function' ? hmPlusCrossFitScale(preset) : undefined;
            this.cross.applySerialized(Object.assign({}, hmScaledCrossPreset(preset, scale), { center: center }));
            if (typeof this.cross.layoutItems === 'function') this.cross.layoutItems();
            this.ready = true;
        } else {
            console.warn('[CampaignMineUpgrade] Plus_composite.json is not loaded');
        }
        this.canvas = uiStageButtonFaceCanvas(scene, this.key, size, size);
        this.image = scene.add.image(0, 0, this.key).setOrigin(0, 0);
        this.image.setDisplaySize(size, size);
        this.paint(0, 16);
    }

    place(x, y) {
        const image = this.image;
        if (!image || !image.scene) return;
        image.setPosition(x, y);
        image.setDisplaySize(this.size, this.size);
        image.setAlpha(1);
        image.scene.children.bringToTop(image);
    }

    update(time, delta) {
        this.paint(time, delta);
    }

    paint(time, delta) {
        const map = this.map;
        if (!map) return;
        map.update(time, delta);
        const field = map.field;
        const src = field && field.painted !== false && field.ctx ? field.ctx.canvas : null;
        const canvas = this.canvas;
        if (!src || !canvas) return;
        const size = this.size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(src, 0, 0, size, size);
        ctx.restore();
        const texture = this.scene.textures.get(this.key);
        if (texture && typeof texture.refresh === 'function') texture.refresh();
    }

    destroy() {
        const image = this.image;
        this.image = null;
        if (image && image.scene && image.destroy) image.destroy();
        const map = this.map;
        const scene = this.scene;
        const key = this.key;
        this.map = null;
        this.cross = null;
        this.canvas = null;
        if (map && map.field && !map.field.destroyed && typeof map.field.destroy === 'function') {
            map.field.destroy();
        }
        if (scene && scene.textures && key && scene.textures.exists(key)) {
            scene.textures.remove(key);
        }
    }
}

/**
 * The game scene's cancel cross, for the open battle's Cancel control.
 * The cross scale matches the Cancel button. The black round stays,
 * the same way as the dock attack control.
 */
let CAMPAIGN_BATTLE_CANCEL_SEQ = 0;

class CampaignBattleCancel {
    constructor(scene, size) {
        this.scene = scene;
        this.size = size;
        CAMPAIGN_BATTLE_CANCEL_SEQ += 1;
        this.key = `campaign-battle-cancel-${CAMPAIGN_BATTLE_CANCEL_SEQ}`;
        const source = typeof HM_SKINNED_HEAT_SIZE === 'number' ? HM_SKINNED_HEAT_SIZE : 60;
        this.map = new UiHeatMap(scene, {
            x: 0,
            y: 0,
            width: source,
            height: source
        }, {
            interactive: false,
            cellPx: 1,
            present: false,
            minCols: 1,
            minRows: 1
        });
        if (typeof applyCompositeHeatMapDefault === 'function') {
            applyCompositeHeatMapDefault({
                heatMap: this.map,
                cache: scene.cache
            });
        }
        const field = this.map.field;
        if (field.view) field.view.setVisible(false);
        const center = {
            col: (field.cols - 1) / 2,
            row: (field.rows - 1) / 2
        };
        this.cross = createComposite('cross', this.map, {
            name: 'Cancel',
            center: center
        });
        const preset = typeof hmCrossButtonPreset === 'function' ? hmCrossButtonPreset(scene) : null;
        if (preset && this.cross && typeof this.cross.applySerialized === 'function' && typeof hmScaledCrossPreset === 'function') {
            this.cross.applySerialized(Object.assign({}, hmScaledCrossPreset(preset), { center: center }));
            if (typeof this.cross.layoutItems === 'function') this.cross.layoutItems();
        } else {
            console.warn('[CampaignBattleCancel] cross.json is not loaded');
        }
        this.canvas = uiStageButtonFaceCanvas(scene, this.key, size, size);
        this.image = scene.add.image(0, 0, this.key).setOrigin(0, 0);
        this.image.setDisplaySize(size, size);
        this.paint(0, 16);
    }

    place(x, y) {
        const image = this.image;
        if (!image || !image.scene) return;
        image.setPosition(x, y);
        image.setDisplaySize(this.size, this.size);
        image.setAlpha(1);
        image.scene.children.bringToTop(image);
    }

    update(time, delta) {
        this.paint(time, delta);
    }

    paint(time, delta) {
        const map = this.map;
        if (!map) return;
        map.update(time, delta);
        const field = map.field;
        const src = field && field.painted !== false && field.ctx ? field.ctx.canvas : null;
        const canvas = this.canvas;
        if (!src || !canvas) return;
        const size = this.size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(src, 0, 0, size, size);
        ctx.restore();
        const texture = this.scene.textures.get(this.key);
        if (texture && typeof texture.refresh === 'function') texture.refresh();
    }

    destroy() {
        const image = this.image;
        this.image = null;
        if (image && image.scene && image.destroy) image.destroy();
        const map = this.map;
        const scene = this.scene;
        const key = this.key;
        this.map = null;
        this.cross = null;
        this.canvas = null;
        if (map && map.field && !map.field.destroyed && typeof map.field.destroy === 'function') {
            map.field.destroy();
        }
        if (scene && scene.textures && key && scene.textures.exists(key)) {
            scene.textures.remove(key);
        }
    }
}

/**
 * The extended game's prime, painted into a circle.
 * The ring scale matches the prime button on that game.
 */
let CAMPAIGN_ATTACK_PRIME_SEQ = 0;

class CampaignAttackPrime {
    constructor(scene, size) {
        this.scene = scene;
        this.size = size;
        CAMPAIGN_ATTACK_PRIME_SEQ += 1;
        this.key = `campaign-attack-prime-${CAMPAIGN_ATTACK_PRIME_SEQ}`;
        const source = typeof HM_SKINNED_HEAT_SIZE === 'number' ? HM_SKINNED_HEAT_SIZE : 60;
        this.map = new UiHeatMap(scene, {
            x: 0,
            y: 0,
            width: source,
            height: source
        }, {
            interactive: false,
            cellPx: 1,
            present: false,
            minCols: 1,
            minRows: 1
        });
        if (typeof applyCompositeHeatMapDefault === 'function') {
            applyCompositeHeatMapDefault({
                heatMap: this.map,
                cache: scene.cache
            });
        }
        const field = this.map.field;
        if (field.view) field.view.setVisible(false);
        this.prime = new UiPrime(this.map, {
            name: 'Attack',
            animate: false,
            center: {
                col: (field.cols - 1) / 2,
                row: (field.rows - 1) / 2
            }
        });
        if (typeof hmFitPrimeLengths === 'function') {
            hmFitPrimeLengths(this.prime, (source / 2) / 48);
        }
        this.canvas = uiStageButtonFaceCanvas(scene, this.key, size, size);
        this.image = scene.add.image(0, 0, this.key).setOrigin(0, 0);
        this.image.setDisplaySize(size, size);
        this.paint(0, 16);
    }

    place(x, y, available) {
        const image = this.image;
        if (!image || !image.scene) return;
        image.setPosition(x, y);
        image.setDisplaySize(this.size, this.size);
        image.setAlpha(1);
        this.showCenter(!!available);
        image.scene.children.bringToTop(image);
    }

    showCenter(on) {
        const prime = this.prime;
        if (!prime || this.centerShown === on) return;
        this.centerShown = on;
        if (prime.round) prime.round.isVisible = on;
        if (prime.item) prime.item.isVisible = on;
        if (prime.circle) prime.circle.isVisible = true;
        this.paint(0, 16);
    }

    update(time, delta) {
        this.paint(time, delta);
    }

    paint(time, delta) {
        const map = this.map;
        if (!map) return;
        map.update(time, delta);
        const field = map.field;
        const src = field && field.painted !== false && field.ctx ? field.ctx.canvas : null;
        const canvas = this.canvas;
        if (!src || !canvas) return;
        const size = this.size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(src, 0, 0, size, size);
        ctx.restore();
        const texture = this.scene.textures.get(this.key);
        if (texture && typeof texture.refresh === 'function') texture.refresh();
    }

    destroy() {
        const image = this.image;
        this.image = null;
        if (image && image.scene && image.destroy) image.destroy();
        const map = this.map;
        const scene = this.scene;
        const key = this.key;
        this.map = null;
        this.prime = null;
        this.canvas = null;
        if (map && map.field && !map.field.destroyed && typeof map.field.destroy === 'function') {
            map.field.destroy();
        }
        if (scene && scene.textures && key && scene.textures.exists(key)) {
            scene.textures.remove(key);
        }
    }
}
