/**
 * CampaignMapScene
 * Title, turn and stock pictures, hexes, tile dock, hint, message, and
 * session. The shop is a modal visit with OK and CANCEL, no close glyph,
 * and the basket is sent only on OK. + and − write the order, one
 * at a time, starting at 0. There is no Buy. A row whose stack
 * cannot take another unit lights a RoundHighlight behind its
 * picture: heat 0 while there is room, heat 1 when the purse is
 * full, and back to 0 when room returns. The unit price is a
 * numeral and a run of the wallet's copper picture. Chosen goods
 * and the total sit under the price list. Log, found, and the fee card are
 * dim-layer panels. Next Turn locks the map, flies each paying hex's payday,
 * then opens the new-turn card on its own heat field, centered on the frame.
 * The card names the turn on a heat disk and each landed resource as +N
 * with its word. OK closes it, with no close glyph, and OK has a back
 * highlight on the card. Dig and leave confirm on a heat-field card before the
 * command is sent. Dig and leave offer OK and Cancel, with no close glyph.
 * Those buttons are solid, and each sits on a back highlight. The fee card
 * offers ATTACK and BACK the same way: solid, each on a back highlight. A finished
 * run with a score opens CampaignVictoryScene instead of a score card.
 * The history log is that same heat field. Its events scroll. OK closes it,
 * with no close glyph, and OK has a back highlight on the card. Each row
 * names the action in words. A resource name in that line is the outcome
 * picture for that resource.
 * History is HistoryPict, the three-bar spline from
 * resources/shapes/history.json, in the same heat style as the chess
 * pictograms, drawn square with no black round. The history
 * stroke remains the fallback when that picture cannot be created.
 * Mine marks are MinePict, the rounded-square spline from
 * resources/shapes/mine.json, in that same heat style. Filled mines
 * stay bright and empty slots fade. The mine stroke remains the
 * fallback when that picture cannot be created.
 * The title back control is UiBack: the Go triangle turned −90° so it
 * points left, with the glisten still running vertically, on a black
 * round the same size as Cancel. The triangle is inset so its corners
 * stay inside. The coin row is centered between those two rounds.
 * The stroke glyph remains the fallback.
 * The map sits on the main-scene heat field and its hot rods.
 * Hexes are opaque plates with a 4px gap: owned land is black
 * inside with a bright red glow, a seen fight is black, an
 * unavailable hex is dark glowing red, and fog
 * is a black plate with a faint stroke. The selected hex lights a
 * HexHighlight fitted to that hex.
 * The shop panel and the dig card fit that same heat field to their rectangle.
 * Each shop resource is the outcome scene's animated picture,
 * scaled to the row. The player's stock uses those same pictures
 * in two rows: gestures, then effects. Each gesture count has a
 * two-row rectangle amount table just to its right, with enough
 * columns for that stack's cap, sized so three fit on the row.
 * Each effect count has a two-column round amount table just to
 * its right, with enough rows for that stack's cap, sized so four
 * fit on the row. The stock row height stays as it is.
 * A stack at its cap lights a RoundHighlight behind its picture.
 * That disk is placed at heat 0, eases to heat 1 while the
 * count stays at the cap, and eases back to 0 when the count drops.
 * Tile products and the other
 * stack icons use those pictures too. A seen fight shows PawnPict.
 * The citadel, the objective hex, shows KingPict. Heat pips under
 * that piece are the wins needed: 3 for
 * best of 5, 4 for best of 7. The letter remains the fallback when
 * that picture cannot be created. A seen tile's attack control,
 * in the dock, is the Go pictogram from the game scene, drawn on a
 * black round the same size as Leave. An owned tile's upgrade control
 * is the Cross from resources/Plus_composite.json, the animated plus
 * on that composite, on a black round the same way Leave is. The mine outline and the
 * plus stroke remain the fallback when that file is not loaded. A full mine
 * lights a RoundHighlight on that control: heat 0 until the mine count
 * reaches its max, then heat 0.25, and back to 0 if the count drops.
 * That same full mine fades the upgrade control. An owned
 * tile's dig control is the skin editor's Disk: the round disk and
 * its four balls, fitted into the button. A dig that will not fit
 * lights a RoundHighlight on that control: heat 0 while the yield
 * fits, heat 1 when the purse cannot take it, and back to 0 when
 * there is room again. The pick stroke remains
 * the fallback when that Disk cannot be created. An owned tile's
 * search control is SearchPict, the magnifier spline from
 * resources/shapes/search.json, in the same heat style as the chess
 * pictograms, fitted to the same dock slot as Dig and Upgrade,
 * on a black round the same way Leave is.
 * The search stroke remains the fallback when that picture cannot
 * be created. A spent dock action, and a shop row that cannot add,
 * overlay DonePict, the checkmark spline from
 * resources/shapes/done.json, in that same heat style. The check
 * stroke remains the fallback when that picture cannot be created.
 * A dock action or shop row the wallet cannot pay overlays LackPict,
 * the slash spline from resources/shapes/lack.json, in that same
 * heat style. The lack stroke remains the fallback when that
 * picture cannot be created.
 * The turn counter is a heat disk on a black round, the same size as
 * Leave, on the upper-left of the map, one tile down, over the hexes.
 * The disk carries a white turn number on a black well. The old "{n} Turns" plate remains
 * the fallback when that disk cannot be created. The attack action is the prime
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
            ['attack', 'CampaignMapSceneAttack'],
            ['newTurn', 'CampaignMapSceneNewTurn']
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
        if (typeof preloadPawnPict === 'function') preloadPawnPict(this);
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
        this.departed = null;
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
        this.paintingNewTurn = false;
        this.logScroll = 0;
        this.shopDrawn = false;
        this.digDrawn = false;
        this.attackDrawn = false;
        this.leaveDrawn = false;
        this.scoreDrawn = false;
        this.logDrawn = false;
        this.newTurnDrawn = false;
        this.newTurnDiskUsed = false;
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
        this.releaseNewTurnSkin();
        this.releaseNewTurnDisk();
        this.releaseLogPictures();
        this.releaseMapSkin();
        this.releaseAttackPrime();
        this.releaseTurnDisk();
        this.releaseDockGo();
        this.releaseMineUpgrade();
        this.releaseDigDisk();
        this.releaseSearchPict();
        this.releaseDonePicts();
        this.releaseLackPicts();
        this.releaseHistoryPict();
        this.releaseMinePicts();
        this.releaseWinPicts();
        this.releaseBattleGo();
        this.releaseBattleAutobattle();
        this.releaseBattleCancel();
        this.releaseLeaveCross();
        this.releaseTitleBack();
        this.errorText = null;
        this.showReload = false;
        this.busy = false;
        this.attackConfirm = null;
        this.digConfirm = null;
        this.endTurnHold = null;
        this.endTurnFly = null;
        this.endTurnCard = null;
        this.hexDraw = null;
        this.releaseEndTurnFly();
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
            this.releaseNewTurnSkin();
            this.releaseNewTurnDisk();
            this.releaseLogPictures();
            this.releaseMapSkin();
            this.releaseAttackPrime();
            this.releaseTurnDisk();
            this.releaseDockGo();
            this.releaseMineUpgrade();
            this.releaseDigDisk();
            this.releaseSearchPict();
            this.releaseDonePicts();
            this.releaseLackPicts();
            this.releaseHistoryPict();
            this.releaseMinePicts();
            this.releaseWinPicts();
            this.releaseBattleGo();
            this.releaseBattleAutobattle();
            this.releaseBattleCancel();
            this.releaseLeaveCross();
            this.releaseTitleBack();
            this.releaseEndTurnFly();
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
        this.clearEndTurnBeat();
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
        if (action.id === 'end_turn') {
            this.beginEndTurn(action.body);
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
        return !!(this.attackConfirm || this.digConfirm || this.departed || this.endTurnHold || this.endTurnFly || this.endTurnCard);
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
            scoreWeights: view.rules && view.rules.scoreWeights,
            ladder: view.ladder,
            definitionId: view.definitionId || 'chapter-i'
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
        this.goChapter();
    }

    leaveToCatalog(body) {
        if (this.left || !body || body.type !== 'leave') return;
        if (!(this.view && this.view.status === 'finished' && this.view.finishReason === 'abandoned')) return;
        const coins = this.view.ladder && this.view.ladder.coins;
        this.sheet = null;
        this.departed = (typeof LadderCopy !== 'undefined' && LadderCopy.leaveSheet)
            ? LadderCopy.leaveSheet(coins)
            : ['Left. No score.'];
    }

    goCatalog() {
        this.goChapter();
    }

    goChapter() {
        if (this.left) return;
        this.left = true;
        const definitionId = (this.view && this.view.definitionId) || 'chapter-i';
        fxGoTo(this, 'ChapterScene', { definitionId: definitionId });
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
        this.tickPictures(this.logMarks, time, delta);
        if (this.attackPrime && this.attackPrime.update) {
            this.attackPrime.update(time, delta);
        }
        if (this.turnDisk && this.turnDisk.update) {
            this.turnDisk.update(time, delta);
        }
        if (this.newTurnDisk && this.newTurnDisk.update) {
            this.newTurnDisk.update(time, delta);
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
        if (this.searchPict && this.searchPict.update) {
            this.searchPict.update(time, delta);
        }
        this.tickPictures(this.donePicts, time, delta);
        this.tickPictures(this.lackPicts, time, delta);
        if (this.historyPict && this.historyPict.update) {
            this.historyPict.update(time, delta);
        }
        this.tickPictures(this.minePicts, time, delta);
        this.tickPictures(this.winPicts, time, delta);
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
        if (this.titleBack && this.titleBack.update) {
            this.titleBack.update(time, delta);
        }
        this.tickPictures(this.itemAmounts, time, delta);
        this.tickPictures(this.pawnPicts, time, delta);
        this.tickEndTurnFly(time, delta);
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
        this.newTurnDrawn = false;
        this.newTurnDiskUsed = false;
        this.pawnPictsUsed = {};
        this.shopMarksUsed = {};
        this.shopReceiptMarksUsed = {};
        this.stockMarksUsed = {};
        this.stockFullMarksUsed = {};
        this.shopFullMarksUsed = {};
        this.itemAmountsUsed = {};
        this.stackMarkCursor = 0;
        this.attackPrimeUsed = false;
        this.turnDiskUsed = false;
        this.dockGoUsed = false;
        this.mineUpgradeUsed = false;
        this.digDiskUsed = false;
        this.searchPictUsed = false;
        this.donePictsUsed = {};
        this.lackPictsUsed = {};
        this.historyPictUsed = false;
        this.minePictsUsed = {};
        this.winPictsUsed = {};
        this.battleGoUsed = false;
        this.battleAutobattleUsed = false;
        this.battleCancelUsed = false;
        this.leaveCrossUsed = false;
        this.titleBackUsed = false;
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
        const rails = this.endTurnHold || view;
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
        this.drawStatus(bands.status, rails);
        this.drawStock(bands.stock, rails);
        const field = CampaignLayout.hexField(width, height);
        if (!this.selectedTile()) this.hideSelectHighlight();
        const hexes = this.drawHexes(field);
        this.drawEndTurnFly();
        const plate = this.measureTurnPlate(field, rails, hexes && hexes.size);
        this.drawTurn(field, plate);
        this.drawAttack(field, rails, plate);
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
            if (!this.logDrawn) {
                this.releaseLogSkin();
                this.releaseLogPictures();
            }
            if (!this.newTurnDrawn) this.releaseNewTurnSkin();
            if (!this.newTurnDiskUsed) this.releaseNewTurnDisk();
            this.releaseUnusedShopMarks();
            this.releaseUnusedShopReceipts();
            this.releaseUnusedStockMarks();
            this.hideUnusedStockFullMarks();
            this.releaseUnusedItemAmounts();
            this.releaseUnusedStackMarks();
            if (!this.attackPrimeUsed) this.releaseAttackPrime();
            if (!this.turnDiskUsed) this.releaseTurnDisk();
            if (!this.dockGoUsed) this.releaseDockGo();
            if (!this.mineUpgradeUsed) this.releaseMineUpgrade();
            if (!this.digDiskUsed) this.releaseDigDisk();
            if (!this.searchPictUsed) this.releaseSearchPict();
            this.releaseUnusedDonePicts();
            this.releaseUnusedLackPicts();
            if (!this.battleGoUsed) this.releaseBattleGo();
            if (!this.battleAutobattleUsed) this.releaseBattleAutobattle();
            if (!this.battleCancelUsed) this.releaseBattleCancel();
            if (!this.leaveCrossUsed) this.hideLeaveCross();
            if (!this.historyPictUsed) this.releaseHistoryPict();
            this.releaseUnusedMinePicts();
            this.releaseUnusedWinPicts();
            if (!this.titleBackUsed) this.releaseTitleBack();
            this.hideUnusedPawnPicts();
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
        const control = campaignLeaveCrossSize();
        const left = battle ? 8 : control;
        const right = leaveInTitle ? control : (view ? 50 : 8);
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
            const shown = campaignLeaveCrossSize();
            this.placeTitleBack(band.x, band.y, shown, () => this.onBack(), this.elementLine('back'));
        }
        if (!view) return;
        const leave = !battle && CampaignOffers.chrome(view).leave;
        if (leave) {
            const cross = campaignLeaveCrossSize();
            this.placeLeaveCross(band.x + band.w - cross, band.y);
            return;
        }
        this.drawHistoryButton(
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
        const turns = typeof view.turns === 'number' ? view.turns : 0;
        const size = Math.min(campaignLeaveCrossSize(), Math.max(0, rect.w - 4), Math.max(0, rect.h - 4));
        const tile = typeof tileSize === 'number' && tileSize > 0 ? tileSize * Math.sqrt(3) : 0;
        let y = rect.y + 2 + tile;
        const maxY = rect.y + Math.max(0, rect.h - size);
        if (y > maxY) y = maxY;
        return { turns: turns, w: size, h: size, y: y };
    }

    drawTurn(rect, plate) {
        if (!rect || !plate) return;
        const x = rect.x + 2;
        const y = plate.y;
        const size = plate.h;
        if (this.placeTurnDisk(x, y, size, plate.turns)) {
            this.hoverZone(x, y, size, size, this.elementLine('turn'));
            return;
        }
        const label = `${plate.turns} Turns`;
        const made = this.text(x + size / 2, y + size / 2, label, 16, 0.5, 0.5);
        const w = Math.min(Math.max(0, rect.w - 4), Math.ceil(made.width + 20));
        const h = Math.ceil(made.height + 12);
        made.setPosition(x + w / 2, y + h / 2);
        const box = this.add.graphics();
        box.fillStyle(0x000000, 1);
        box.fillRect(x, y, w, h);
        box.lineStyle(2, 0xffffff, 1);
        box.strokeRect(x + 1, y + 1, Math.max(0, w - 2), Math.max(0, h - 2));
        this.track(box);
        this.children.bringToTop(made);
        this.hoverZone(x, y, w, h, this.elementLine('turn'));
    }

    placeTurnDisk(x, y, size, turns) {
        if (!(size > 0) || typeof UiRound !== 'function' || typeof UiHeatMap !== 'function') {
            return false;
        }
        this.turnDiskUsed = true;
        const mark = this.turnDisk;
        if (!mark || mark.size !== size) {
            if (mark && mark.destroy) mark.destroy();
            this.turnDisk = new CampaignTurnDisk(this, size);
        }
        if (!this.turnDisk || !this.turnDisk.image) {
            this.releaseTurnDisk();
            return false;
        }
        this.turnDisk.place(x, y, turns);
        return true;
    }

    releaseTurnDisk() {
        const mark = this.turnDisk;
        this.turnDisk = null;
        this.turnDiskUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    placeNewTurnDisk(x, y, size, turns) {
        if (!(size > 0) || typeof UiRound !== 'function' || typeof UiHeatMap !== 'function') {
            return false;
        }
        this.newTurnDiskUsed = true;
        const mark = this.newTurnDisk;
        if (!mark || mark.size !== size) {
            if (mark && mark.destroy) mark.destroy();
            this.newTurnDisk = new CampaignTurnDisk(this, size);
        }
        if (!this.newTurnDisk || !this.newTurnDisk.image) {
            this.releaseNewTurnDisk();
            return false;
        }
        this.newTurnDisk.place(x, y, turns);
        this.raisePicture(this.newTurnDisk);
        return true;
    }

    releaseNewTurnDisk() {
        const mark = this.newTurnDisk;
        this.newTurnDisk = null;
        this.newTurnDiskUsed = false;
        if (mark && mark.destroy) mark.destroy();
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

    placeMineUpgrade(x, y, size, faded) {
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
        this.mineUpgrade.place(x, y, faded);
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

    placeSearchPict(x, y, size) {
        if (!(size > 0) || typeof SearchPict !== 'function') {
            return false;
        }
        this.searchPictUsed = true;
        const mark = this.searchPict;
        if (!mark || mark.size !== size || !mark.ready) {
            if (mark && mark.destroy) mark.destroy();
            this.searchPict = new SearchPict(this, size);
            if (this.searchPict && typeof this.searchPict.fitToSlot === 'function') {
                this.searchPict.fitToSlot();
            }
        }
        if (!this.searchPict || !this.searchPict.ready) {
            this.releaseSearchPict();
            return false;
        }
        this.searchPict.blackRound = true;
        return this.searchPict.place(x + size / 2, y + size / 2);
    }

    releaseSearchPict() {
        const mark = this.searchPict;
        this.searchPict = null;
        this.searchPictUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    placeDonePict(key, x, y, size) {
        if (!(size > 0) || typeof DonePict !== 'function') {
            return false;
        }
        if (!this.donePicts) this.donePicts = {};
        if (!this.donePictsUsed) this.donePictsUsed = {};
        this.donePictsUsed[key] = true;
        let pict = this.donePicts[key];
        if (!pict || pict.size !== size || !pict.ready) {
            if (pict && pict.destroy) pict.destroy();
            pict = new DonePict(this, size);
            if (pict && typeof pict.fitToSlot === 'function') pict.fitToSlot();
            this.donePicts[key] = pict;
        }
        if (!pict || !pict.ready) {
            return false;
        }
        return pict.place(x + size / 2, y + size / 2);
    }

    releaseUnusedDonePicts() {
        const marks = this.donePicts || {};
        const used = this.donePictsUsed || {};
        Object.keys(marks).forEach((key) => {
            if (!used[key] && marks[key] && marks[key].destroy) {
                marks[key].destroy();
                delete marks[key];
            }
        });
    }

    releaseDonePicts() {
        const marks = this.donePicts || {};
        Object.keys(marks).forEach((key) => {
            if (marks[key] && marks[key].destroy) marks[key].destroy();
        });
        this.donePicts = {};
        this.donePictsUsed = {};
    }

    placeLackPict(key, x, y, size) {
        if (!(size > 0) || typeof LackPict !== 'function') {
            return false;
        }
        if (!this.lackPicts) this.lackPicts = {};
        if (!this.lackPictsUsed) this.lackPictsUsed = {};
        this.lackPictsUsed[key] = true;
        let pict = this.lackPicts[key];
        if (!pict || pict.size !== size || !pict.ready) {
            if (pict && pict.destroy) pict.destroy();
            pict = new LackPict(this, size);
            if (pict && typeof pict.fitToSlot === 'function') pict.fitToSlot();
            this.lackPicts[key] = pict;
        }
        if (!pict || !pict.ready) {
            return false;
        }
        return pict.place(x + size / 2, y + size / 2);
    }

    releaseUnusedLackPicts() {
        const marks = this.lackPicts || {};
        const used = this.lackPictsUsed || {};
        Object.keys(marks).forEach((key) => {
            if (!used[key] && marks[key] && marks[key].destroy) {
                marks[key].destroy();
                delete marks[key];
            }
        });
    }

    releaseLackPicts() {
        const marks = this.lackPicts || {};
        Object.keys(marks).forEach((key) => {
            if (marks[key] && marks[key].destroy) marks[key].destroy();
        });
        this.lackPicts = {};
        this.lackPictsUsed = {};
    }

    drawHistoryButton(x, y, w, h, onClick, line) {
        const size = Math.min(w, h);
        const px = x + (w - size) / 2;
        const py = y + (h - size) / 2;
        if (!this.placeHistoryPict(px, py, size)) {
            this.drawGlyphButton('history', x, y, w, h, onClick, line);
            return;
        }
        this.hit(x, y, w, h, onClick, line);
    }

    placeHistoryPict(x, y, size) {
        if (!(size > 0) || typeof HistoryPict !== 'function') {
            return false;
        }
        this.historyPictUsed = true;
        const mark = this.historyPict;
        if (!mark || mark.size !== size || !mark.ready) {
            if (mark && mark.destroy) mark.destroy();
            this.historyPict = new HistoryPict(this, size);
            if (this.historyPict && typeof this.historyPict.fitToSlot === 'function') {
                this.historyPict.fitToSlot();
            }
        }
        if (!this.historyPict || !this.historyPict.ready) {
            this.releaseHistoryPict();
            return false;
        }
        return this.historyPict.place(x + size / 2, y + size / 2);
    }

    releaseHistoryPict() {
        const mark = this.historyPict;
        this.historyPict = null;
        this.historyPictUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    drawMinePict(key, x, y, size, filled) {
        if (!this.placeMinePict(key, x, y, size, filled)) {
            return this.drawGlyph('mine', x, y, size, { filled: !!filled });
        }
        const pict = this.minePicts && this.minePicts[key];
        return pict && pict.image;
    }

    placeMinePict(key, x, y, size, filled) {
        if (!(size > 0) || typeof MinePict !== 'function') {
            return false;
        }
        if (!this.minePicts) this.minePicts = {};
        if (!this.minePictsUsed) this.minePictsUsed = {};
        this.minePictsUsed[key] = true;
        const slot = Math.max(8, Math.round(size));
        let pict = this.minePicts[key];
        if (!pict || pict.size !== slot || !pict.ready) {
            if (pict && pict.destroy) pict.destroy();
            pict = new MinePict(this, slot);
            if (pict && typeof pict.fitToSlot === 'function') pict.fitToSlot();
            this.minePicts[key] = pict;
        }
        if (!pict || !pict.ready) {
            return false;
        }
        if (!pict.place(x + size / 2, y + size / 2)) {
            return false;
        }
        if (pict.image && pict.image.setAlpha) {
            pict.image.setAlpha(filled ? 1 : 0.4);
        }
        return true;
    }

    releaseUnusedMinePicts() {
        const marks = this.minePicts || {};
        const used = this.minePictsUsed || {};
        Object.keys(marks).forEach((key) => {
            if (!used[key] && marks[key] && marks[key].destroy) {
                marks[key].destroy();
                delete marks[key];
            }
        });
    }

    releaseMinePicts() {
        const marks = this.minePicts || {};
        Object.keys(marks).forEach((key) => {
            if (marks[key] && marks[key].destroy) marks[key].destroy();
        });
        this.minePicts = {};
        this.minePictsUsed = {};
    }

    drawWinPict(key, x, y, size) {
        if (!this.placeWinPict(key, x, y, size)) {
            const pip = this.add.graphics();
            pip.fillStyle(0xff7a32, 1);
            pip.fillCircle(x + size / 2, y + size / 2, size / 2);
            this.track(pip);
        }
    }

    placeWinPict(key, x, y, size) {
        if (!(size > 0) || typeof UiRound !== 'function' || typeof UiHeatMap !== 'function') {
            return false;
        }
        if (!this.winPicts) this.winPicts = {};
        if (!this.winPictsUsed) this.winPictsUsed = {};
        this.winPictsUsed[key] = true;
        const slot = Math.max(8, Math.round(size));
        let pict = this.winPicts[key];
        if (!pict || pict.size !== slot) {
            if (pict && pict.destroy) pict.destroy();
            pict = new CampaignWinPip(this, slot);
            this.winPicts[key] = pict;
        }
        if (!pict || !pict.image) {
            return false;
        }
        pict.place(x, y);
        return true;
    }

    releaseUnusedWinPicts() {
        const marks = this.winPicts || {};
        const used = this.winPictsUsed || {};
        Object.keys(marks).forEach((key) => {
            if (!used[key] && marks[key] && marks[key].destroy) {
                marks[key].destroy();
                delete marks[key];
            }
        });
    }

    releaseWinPicts() {
        const marks = this.winPicts || {};
        Object.keys(marks).forEach((key) => {
            if (marks[key] && marks[key].destroy) marks[key].destroy();
        });
        this.winPicts = {};
        this.winPictsUsed = {};
    }

    releaseMineUpgrade() {
        const mark = this.mineUpgrade;
        this.mineUpgrade = null;
        this.mineUpgradeUsed = false;
        if (mark && mark.destroy) mark.destroy();
    }

    placeTitleBack(x, y, size, onClick, line) {
        if (!(size > 0) || typeof UiBack !== 'function' || typeof UiHeatMap !== 'function') {
            this.drawGlyphButton('back', x, y, size, size, onClick, line);
            return;
        }
        this.titleBackUsed = true;
        const mark = this.titleBack;
        if (!mark || mark.size !== size) {
            if (mark && mark.destroy) mark.destroy();
            this.titleBack = new UiBack(this, size);
        }
        this.titleBack.place(x, y);
        this.hit(x, y, size, size, onClick, line);
    }

    releaseTitleBack() {
        const mark = this.titleBack;
        this.titleBack = null;
        this.titleBackUsed = false;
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
        const battle = !!view.activeBattle;
        const leave = !battle && CampaignOffers.chrome(view).leave;
        const button = campaignLeaveCrossSize();
        const gapX = leave ? rect.x + button : rect.x + 6;
        const gapW = leave
            ? Math.max(0, rect.w - button * 2)
            : Math.max(0, rect.w - 6);
        this.drawCountRow(
            { x: gapX, y: rect.y, w: gapW, h: rect.h },
            CampaignLabels.CURRENCY_ORDER,
            (key) => this.countOf(currencies, key),
            null,
            null,
            icon,
            (key) => this.elementLine(key),
            leave ? 'center' : null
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
            const cap = caps && caps[key];
            const full = typeof cap === 'number' && count >= cap;
            if (typeof cap === 'number') this.placeFullValueHighlight(key, x, y, icon, full);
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

    drawCountRow(rect, keys, countOf, caps, gapIndex, iconSize, describe, align) {
        if (!rect || !(rect.h > 0) || !(rect.w > 0) || !keys || !keys.length) return;
        const icon = Math.min(iconSize || 22, Math.max(12, rect.h - 8));
        const font = icon <= 16 ? 11 : 19.5;
        const pad = icon <= 16 ? 3 : 6;
        const y = rect.y + (rect.h - icon) / 2;
        let x = rect.x + 4;
        if (align === 'center') {
            let width = 0;
            for (let index = 0; index < keys.length; index += 1) {
                if (gapIndex != null && index === gapIndex) width += 12;
                const count = countOf(keys[index]);
                width += icon + 2 + this.amountNumberWidth(String(count), font);
                if (index < keys.length - 1) width += pad;
            }
            x = rect.x + Math.max(0, (rect.w - width) / 2);
        }
        for (let index = 0; index < keys.length; index += 1) {
            if (gapIndex != null && index === gapIndex) x += 12;
            if (x > rect.x + rect.w - 12) break;
            const key = keys[index];
            const iconX = x;
            this.drawStackIcon(key, x, y, icon);
            const count = countOf(key);
            const cap = caps && caps[key];
            const full = typeof cap === 'number' && count >= cap;
            if (typeof cap === 'number') this.placeFullValueHighlight(key, x, y, icon, full);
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
        const drawSize = CampaignHex.drawSize(layout.size);
        const ox = rect.x + (rect.w - layout.width) / 2 - layout.minX;
        const oy = rect.y + (rect.h - layout.height) / 2 - layout.minY;
        const centers = [];
        tiles.forEach((tile) => {
            const at = CampaignHex.center(tile.q, tile.r, layout.size);
            centers.push({ x: ox + at.x, y: oy + at.y });
        });
        this.placeSelectHighlight(tiles, centers, drawSize);
        tiles.forEach((tile, index) => {
            const center = centers[index];
            this.drawHex(tile, center.x, center.y, layout.size, drawSize);
        });
        this.hexDraw = { centers: centers, size: layout.size, drawSize: drawSize, tiles: tiles };
        return { centers: centers, size: layout.size, drawSize: drawSize };
    }

    hexPoints(size) {
        const raw = CampaignHex.localPoints(size);
        const points = [];
        for (let i = 0; i < raw.length; i += 2) {
            points.push(new Phaser.Geom.Point(raw[i], raw[i + 1]));
        }
        return points;
    }

    traceHex(g, points) {
        g.beginPath();
        g.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i += 1) g.lineTo(points[i].x, points[i].y);
        g.closePath();
    }

    drawHex(tile, cx, cy, size, drawSize) {
        const selected = this.selected && this.selected.q === tile.q && this.selected.r === tile.r;
        const battle = this.view.activeBattle;
        const isBattle = battle && battle.q === tile.q && battle.r === tile.r;
        const attackable = CampaignHex.adjacentToOwned(tile, this.view.tiles);
        const vis = tile.visibility;
        let lineWidth = vis === 'owned' ? 2 : 1;
        let lineColor = 0xffffff;
        let fill = null;
        if (vis === 'hidden') {
            lineColor = 0x888888;
            fill = 0x000000;
        } else if (vis === 'blocked') {
            lineColor = 0xe05050;
            fill = 0x3a0a0a;
        } else if (vis === 'owned') {
            lineColor = 0xff8a3a;
            fill = 0xff5a18;
        } else if (vis === 'seen') {
            lineColor = 0xffffff;
            fill = 0x000000;
        }
        if (attackable) lineWidth = 3;
        if (isBattle) lineWidth = 4;

        const plate = Math.max(8, (drawSize || size) - (selected ? 6 : 0));
        const drawPoints = this.hexPoints(plate);
        const hitPoints = this.hexPoints(size);
        const g = this.add.graphics();
        this.traceHex(g, drawPoints);
        if (fill !== null) {
            g.fillStyle(fill, 1);
            g.fillPath();
        }
        if (vis === 'blocked') {
            const inner = this.hexPoints(plate * 0.72);
            this.traceHex(g, inner);
            g.fillStyle(0x6b1414, 1);
            g.fillPath();
        } else if (vis === 'owned') {
            const inner = this.hexPoints(plate * 0.74);
            this.traceHex(g, inner);
            g.fillStyle(0x000000, 1);
            g.fillPath();
        }
        const holder = this.add.container(cx, cy, [g]);
        if (vis === 'blocked') this.glowHex(holder, plate, 0xc43030, 0.45);
        if (vis === 'owned') this.glowHex(holder, plate, 0xff6a20, 1, 10);
        const stroke = this.add.graphics();
        this.traceHex(stroke, drawPoints);
        stroke.lineStyle(lineWidth, lineColor, 1);
        stroke.strokePath();
        holder.add(stroke);
        holder.setInteractive(new Phaser.Geom.Polygon(hitPoints), Phaser.Geom.Polygon.Contains);
        holder.on('pointerup', () => this.onCell(tile));
        this.armHover(holder, this.elementLine('hex', {
            tile: tile,
            attackable: attackable,
            battle: !!isBattle
        }));
        this.track(holder);

        if (vis === 'owned') {
            this.hexInk = 'light';
            this.drawOwnedMark(cx, cy, plate, tile);
            this.hexInk = null;
        } else if (vis === 'seen') {
            this.hexInk = 'light';
            this.drawSeenMark(cx, cy, plate, tile);
            this.hexInk = null;
        }
    }

    drawOwnedMark(cx, cy, size, tile) {
        const product = tile.income && tile.income.product;
        const icon = Math.min(36, size * 0.8);
        const select = () => this.onCell(tile);
        const max = tile.maxMines;
        const mines = typeof tile.mines === 'number' ? tile.mines : 0;
        const mineLine = this.elementLine('mines', { mines: mines, max: max });
        const pip = typeof max === 'number' && max > 0 && max <= 5
            ? Math.min(8, Math.max(6, size * 0.16))
            : 0;
        const extra = typeof max === 'number' && max > 5 ? 12 : pip;
        const gap = product && extra ? 3 : 0;
        const block = (product ? icon : 0) + gap + extra;
        const top = product || extra ? cy - block / 2 : cy;
        if (product) {
            this.drawStackIcon(product, cx - icon / 2, top, icon);
            this.hoverZone(
                cx - icon / 2,
                top,
                icon,
                icon,
                this.elementLine('product', { key: product }),
                select
            );
        }
        if (typeof max === 'number' && max > 5) {
            const made = this.text(cx, top + (product ? icon + gap : 0) + 6, `${mines}/${max}`, 11, 0.5, 0.5);
            this.hoverZone(made.x - made.width / 2, made.y - made.height / 2, made.width, made.height, mineLine, select);
        } else if (typeof max === 'number' && max > 0) {
            const rowW = max * pip + Math.max(0, max - 1);
            let px = cx - rowW / 2;
            const py = top + (product ? icon + gap : 0);
            for (let i = 0; i < max; i += 1) {
                this.drawMinePict(tile.q + ',' + tile.r + ',' + i, px, py, pip, i < mines);
                px += pip + 1;
            }
            this.hoverZone(cx - rowW / 2, py, rowW, pip, mineLine, select);
        }
        if (tile.objective && !this.placeKingPict(tile, cx, cy + size * 0.06, size * 0.96)) {
            this.drawCornerObjective(cx, cy, size, select);
        }
    }

    drawSeenMark(cx, cy, size, tile) {
        const letter = this.difficultyLetter(tile.difficulty);
        const select = () => this.onCell(tile);
        const wins = this.winsNeeded(tile.rounds);
        const pip = wins ? Math.min(10, Math.max(8, size * 0.18)) : 0;
        const pieceY = wins ? cy - pip * 0.55 : cy + size * 0.06;
        const pieceSize = tile.objective ? size * 0.72 : size * 0.58;
        if (tile.objective && this.placeKingPict(tile, cx, pieceY, pieceSize)) {
            const mark = Math.max(13, Math.floor(size * 0.4));
            this.hoverZone(
                cx - mark / 2,
                pieceY - mark / 2,
                mark,
                mark,
                this.elementLine('objective'),
                select
            );
        } else if (this.placeFightPict(tile, cx, pieceY, pieceSize)) {
            const mark = Math.max(13, Math.floor(size * 0.4));
            this.hoverZone(
                cx - mark / 2,
                pieceY - mark / 2,
                mark,
                mark,
                this.elementLine('difficulty', { value: tile.difficulty }),
                select
            );
        } else if (letter) {
            const made = this.text(cx, pieceY, letter, Math.max(13, Math.floor(size * 0.4)), 0.5, 0.5);
            this.hoverZone(
                made.x - made.width / 2,
                made.y - made.height / 2,
                made.width,
                made.height,
                this.elementLine('difficulty', { value: tile.difficulty }),
                select
            );
        }
        if (wins) {
            this.drawWinPips(tile.q + ',' + tile.r, cx, cy + size * 0.30, pip, wins, select);
        }
        if (tile.objective) this.drawCornerObjective(cx, cy, size, select);
    }

    glowHex(holder, plate, color, alpha, width) {
        const glow = this.add.graphics();
        this.traceHex(glow, this.hexPoints(plate + 1.5));
        glow.lineStyle(width || 5, color, alpha);
        glow.strokePath();
        holder.add(glow);
    }

    placeSelectHighlight(tiles, centers, drawSize) {
        const selected = this.selectedTile();
        if (!selected || !(drawSize > 0)) {
            this.hideSelectHighlight();
            return;
        }
        const index = (tiles || []).findIndex((tile) => tile && tile.q === selected.q && tile.r === selected.r);
        const center = index >= 0 ? centers[index] : null;
        if (!center) {
            this.hideSelectHighlight();
            return;
        }
        const host = this.skinHolder && this.skinHolder.mounted;
        const heatMap = host && host.heatMap;
        const field = heatMap && heatMap.field;
        if (!heatMap || !field || field.destroyed || typeof HexHighlight !== 'function') {
            this.hideSelectHighlight();
            const ring = this.add.graphics();
            const ink = selected.visibility === 'owned' ? 0xff8a3a : 0xffffff;
            ring.lineStyle(3, ink, 1);
            ring.strokePoints(this.hexPoints(drawSize).map((point) => ({ x: center.x + point.x, y: center.y + point.y })), true);
            this.track(ring);
            return;
        }
        const cell = this.heatCell(heatMap, center.x, center.y);
        const spanW = skinHeatSpan(heatMap, drawSize, 'col');
        const spanH = skinHeatSpan(heatMap, drawSize, 'row');
        const radius = Math.max(2, Math.min(spanW, spanH));
        let highlight = this.selectHighlight;
        const owned = highlight
            && highlight.kind === 'hex-highlight'
            && typeof heatMapOwns === 'function'
            && heatMapOwns(heatMap, highlight);
        if (!owned) {
            if (highlight && typeof highlight.detach === 'function') highlight.detach();
            highlight = new HexHighlight(heatMap, {
                name: 'hexSelect',
                cycling: false,
                center: cell,
                target: { col: cell.col, row: cell.row },
                params: { speed: 6, delay: 0, gap: 0 },
                from: { radius: radius, heat: 0.02 },
                to: { radius: radius, heat: 1 }
            });
            const emitter = highlight.emitter;
            emitter.from.heat = 0;
            emitter.to.heat = 1;
            emitter.from.radius = radius;
            emitter.to.radius = radius;
            highlight.armHover();
            this.selectHighlight = highlight;
            if (host.highlighters) host.highlighters.push(highlight);
        } else {
            const emitter = highlight.emitter;
            emitter.from.radius = radius;
            emitter.to.radius = radius;
            emitter.current.radius = radius;
            emitter.from.heat = 0;
            emitter.to.heat = 1;
            emitter.setCenter(cell);
            emitter.center.col = cell.col;
            emitter.center.row = cell.row;
        }
        highlight.isVisible = true;
        highlight.setHovered(true);
    }

    hideSelectHighlight() {
        const highlight = this.selectHighlight;
        if (!highlight) return;
        highlight.isVisible = true;
        if (typeof highlight.setHovered === 'function') highlight.setHovered(false);
    }

    releaseSelectHighlight() {
        const highlight = this.selectHighlight;
        this.selectHighlight = null;
        if (highlight && typeof highlight.detach === 'function') highlight.detach();
    }

    drawCornerObjective(cx, cy, size, onClick) {
        const mark = Math.max(8, Math.min(14, size * 0.28));
        const x = cx + size * 0.08;
        const y = cy - size * 0.62;
        this.drawGlyph('objective', x, y, mark);
        this.hoverZone(x, y, mark, mark, this.elementLine('objective'), onClick);
    }

    placeKingPict(tile, x, y, pixelSize) {
        return this.placeChessPict(tile, typeof KingPict === 'function' ? KingPict : null, x, y, pixelSize);
    }

    placePawnPict(tile, x, y, pixelSize) {
        return this.placeChessPict(tile, typeof PawnPict === 'function' ? PawnPict : null, x, y, pixelSize);
    }

    fightPictCtor(tile) {
        if (!tile) return null;
        if (tile.objective) return typeof KingPict === 'function' ? KingPict : null;
        return typeof PawnPict === 'function' ? PawnPict : null;
    }

    placeFightPict(tile, x, y, pixelSize) {
        return this.placeChessPict(tile, this.fightPictCtor(tile), x, y, pixelSize);
    }

    placeDockFightPict(tile, x, y, pixelSize) {
        if (!tile) return false;
        const dockTile = { q: 'dock-' + tile.q, r: tile.r };
        return this.placeChessPict(dockTile, this.fightPictCtor(tile), x, y, pixelSize);
    }

    winsNeeded(rounds) {
        if (rounds === 'BO5') return 3;
        if (rounds === 'BO7') return 4;
        return 0;
    }

    drawWinPips(prefix, cx, cy, pip, wins, onClick) {
        if (!(wins > 0) || !(pip > 0)) return;
        const rowW = wins * pip + Math.max(0, wins - 1);
        let px = cx - rowW / 2;
        const py = cy - pip / 2;
        for (let i = 0; i < wins; i += 1) {
            this.drawWinPict(prefix + ',win,' + i, px, py, pip);
            px += pip + 1;
        }
        this.hoverZone(cx - rowW / 2, py, rowW, pip, this.elementLine('rounds', {
            value: wins === 4 ? 'BO7' : 'BO5'
        }), onClick);
    }

    placeChessPict(tile, Ctor, x, y, pixelSize) {
        if (!tile || typeof Ctor !== 'function') {
            return false;
        }
        if (!this.pawnPicts) this.pawnPicts = {};
        const size = Math.max(8, Math.round(pixelSize));
        const key = tile.q + ',' + tile.r;
        let pict = this.pawnPicts[key];
        if (!pict || pict.size !== size || pict.constructor !== Ctor || !pict.ready) {
            if (pict && pict.destroy) pict.destroy();
            pict = new Ctor(this, size);
            this.pawnPicts[key] = pict;
        }
        pict.rim = true;
        if (!pict.place(x, y)) {
            return false;
        }
        if (!this.pawnPictsUsed) this.pawnPictsUsed = {};
        this.pawnPictsUsed[key] = true;
        return true;
    }

    hideUnusedPawnPicts() {
        const marks = this.pawnPicts || {};
        const used = this.pawnPictsUsed || {};
        Object.keys(marks).forEach((key) => {
            if (!used[key] && marks[key]) marks[key].hide();
        });
    }

    releasePawnPicts() {
        const marks = this.pawnPicts || {};
        Object.keys(marks).forEach((key) => {
            if (marks[key] && marks[key].destroy) marks[key].destroy();
        });
        this.pawnPicts = {};
        this.pawnPictsUsed = {};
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
            slot = CampaignLayout.leaveSlot(bands.map, hexes && hexes.centers, hexes && (hexes.drawSize || hexes.size));
        } catch (error) {
            return 'session';
        }
        if (slot && slot.place === 'gutter' && slot.rect) {
            const rect = slot.rect;
            this.drawHistoryButton(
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
        const leave = Math.min(campaignLeaveCrossSize(), Math.max(0, rect.h - 4));
        const gap = 6;
        const sizes = actions.map((action) => action.id === 'attack' ? leave : size);
        const rowW = sizes.reduce((sum, btn) => sum + btn, 0) + Math.max(0, actions.length - 1) * gap;
        let ax = rect.x + rect.w - 6 - rowW;
        this.drawDockInfo(rect.x + 4, rect.y, Math.max(0, ax - rect.x - 10), rect.h, tile);
        actions.forEach((action, index) => {
            const btn = sizes[index];
            const ay = rect.y + (rect.h - btn) / 2;
            this.drawTileAction(action, ax, ay, btn);
            ax += btn + gap;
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
            const piece = Math.min(32, h - 16);
            const py = y + (h - piece) / 2;
            if (this.placeDockFightPict(tile, cursor + piece / 2, y + h / 2, piece)) {
                this.hoverZone(
                    cursor,
                    py,
                    piece,
                    piece,
                    tile.objective
                        ? this.elementLine('objective')
                        : this.elementLine('difficulty', { value: tile.difficulty })
                );
                cursor += piece + 8;
            } else {
                const letter = this.difficultyLetter(tile.difficulty);
                if (letter) {
                    const made = this.text(cursor, y + h / 2, letter, 20, 0, 0.5);
                    this.hoverZone(made.x, made.y - made.height / 2, made.width, made.height, this.elementLine('difficulty', { value: tile.difficulty }));
                    cursor += made.width + 8;
                }
            }
            const wins = this.winsNeeded(tile.rounds);
            if (wins) {
                const pip = 10;
                this.drawWinPips('dock-' + tile.q + ',' + tile.r, cursor + (wins * pip + Math.max(0, wins - 1)) / 2, y + h / 2, pip, wins);
                cursor += wins * pip + Math.max(0, wins - 1) + 8;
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
            this.drawMinePict('dock-' + i, cursor, py, pip, i < filledCount);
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
            this.drawHistoryButton(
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
        return skinHeatCell(heatMap, x, y);
    }

    sessionPose(heatMap, width, height) {
        const cellW = skinHeatSpan(heatMap, width, 'col');
        const cellH = skinHeatSpan(heatMap, height, 'row');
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
        const tile = action.id === 'upgrade' ? this.selectedTile() : null;
        const mines = tile && typeof tile.mines === 'number' ? tile.mines : 0;
        const maxMines = tile && typeof tile.maxMines === 'number' ? tile.maxMines : 0;
        const mineFull = action.id === 'upgrade' && maxMines > 0 && mines >= maxMines;
        if (action.id === 'attack') {
            this.placeDockGo(x, y, size);
        } else if (action.id === 'upgrade') {
            if (!this.placeMineUpgrade(gx, gy, glyph, mineFull)) {
                if (this.glyphPaths('mine')) {
                    const mineGlyph = this.drawMinePict('upgrade', gx, gy, glyph, true);
                    const plusGlyph = this.drawGlyph('plus', gx, gy, glyph);
                    if (mineFull && mineGlyph && mineGlyph.setAlpha) mineGlyph.setAlpha(0.55);
                    if (mineFull && plusGlyph) plusGlyph.setAlpha(0.55);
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
        } else if (action.id === 'search') {
            const slot = size - 4;
            const sx = x + (size - slot) / 2;
            const sy = y + (size - slot) / 2;
            if (!this.placeSearchPict(sx, sy, slot)) {
                this.drawGlyph(action.glyph, gx, gy, glyph);
            }
        } else {
            this.drawGlyph(action.glyph, gx, gy, glyph);
        }
        if (numeral) this.text(x + size - 1, y + size - 1, String(action.subscript), 11, 1, 1);
        if (action.id === 'upgrade') {
            this.placeFullValueHighlight('mine-full', x, y, size, mineFull, null, 0.25);
        }
        if (action.id === 'dig') {
            this.placeFullValueHighlight('dig-full', x, y, size, this.digCarryFull());
        }
        const overlay = this.reasonOverlay(action.reason);
        if (overlay && !(action.id === 'dig' && action.reason === 'inventory_full')) {
            if (overlay === 'done' || overlay === 'lack') {
                const slot = action.id === 'attack' ? size : size - 4;
                const sx = x + (size - slot) / 2;
                const sy = y + (size - slot) / 2;
                const placed = overlay === 'done'
                    ? this.placeDonePict(action.id, sx, sy, slot)
                    : this.placeLackPict(action.id, sx, sy, slot);
                if (!placed) {
                    this.drawGlyph(overlay, action.id === 'attack' ? x : gx, action.id === 'attack' ? y : gy, action.id === 'attack' ? size : glyph);
                }
            } else {
                this.drawGlyph(overlay, action.id === 'attack' ? x : gx, action.id === 'attack' ? y : gy, action.id === 'attack' ? size : glyph);
            }
        }
        this.hit(x, y, size, size, () => this.onTileAction(action), this.actionLine(action));
    }

    drawPanels(width, height) {
        this.popupPaint = true;
        try {
            if (this.departed) {
                this.drawDepartedPanel(width, height);
                return;
            }
            if (this.attackConfirm) {
                this.drawAttackConfirm(width, height);
                return;
            }
            if (this.digConfirm) {
                this.drawDigConfirm(width, height);
                return;
            }
            if (this.endTurnFly) {
                this.drawEndTurnSkip();
                return;
            }
            if (this.endTurnCard) {
                this.drawNewTurnPanel();
                return;
            }
            if (this.notice) {
                this.drawCardPanel(() => this.drawFoundPanel());
                return;
            }
            const name = this.panelName();
            if (name === 'log') this.drawLogPanel();
            else if (name === 'leave') this.drawLeavePanel(width, height);
        } finally {
            this.popupPaint = false;
        }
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
        if (this.paintingDig || this.paintingAttack || this.paintingLeave || this.paintingScore || this.paintingLog || this.paintingNewTurn) return true;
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
        this.releasePawnPicts();
        this.releaseStockFullMarks();
        this.releaseSelectHighlight();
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
            const view = field.view;
            if (view && typeof view.setDepth === 'function') view.setDepth(CAMPAIGN_POPUP_DEPTH);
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
        if (view && typeof view.setDepth === 'function') view.setDepth(CAMPAIGN_POPUP_DEPTH);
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

    newTurnRect(wanted) {
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        const cardW = Math.min(340, width - 32);
        const margin = 16;
        const maxH = Math.max(96, height - margin * 2);
        const h = Math.min(maxH, Math.max(160, wanted));
        return {
            x: Math.round((width - cardW) / 2),
            y: Math.max(margin, Math.round((height - h) / 2)),
            w: cardW,
            h: h
        };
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
        this.popupPaint = true;
        try {
            this.drawShopPanel();
        } finally {
            this.popupPaint = false;
        }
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
        this.releaseFullMarks('shopFullMarks');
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
            this.raisePicture(marks[key]);
            return;
        }
        mark.place(x, y);
        this.raisePicture(mark);
    }

    releaseUnusedStockMarks() {
        this.releaseUnusedPictures('stockMarks');
    }

    releaseStockMarks() {
        this.releasePictures('stockMarks');
    }

    placeFullValueHighlight(key, x, y, size, full, mountedHost, heat) {
        const store = mountedHost ? 'shopFullMarks' : 'stockFullMarks';
        const usedName = store + 'Used';
        if (!this[store]) this[store] = {};
        if (!this[usedName]) this[usedName] = {};
        this[usedName][key] = true;
        const host = mountedHost || (this.skinHolder && this.skinHolder.mounted);
        const heatMap = host && host.heatMap;
        const field = heatMap && heatMap.field;
        if (!heatMap || !field || field.destroyed || typeof RoundHighlight !== 'function') return;
        const toHeat = typeof heat === 'number' ? heat : 1;
        const cell = this.heatCell(heatMap, x + size / 2, y + size / 2);
        const spanW = skinHeatSpan(heatMap, size, 'col');
        const spanH = skinHeatSpan(heatMap, size, 'row');
        const radius = Math.max(2, Math.min(spanW, spanH) / 2);
        let highlight = this[store][key];
        const owned = highlight
            && highlight.kind === 'round-highlight'
            && typeof heatMapOwns === 'function'
            && heatMapOwns(heatMap, highlight);
        if (!owned) {
            if (highlight && typeof highlight.detach === 'function') highlight.detach();
            highlight = new RoundHighlight(heatMap, {
                name: key,
                cycling: false,
                center: cell,
                target: { col: cell.col, row: cell.row },
                params: { speed: 6, delay: 0, gap: 0 },
                from: { radius: radius, heat: 0.02 },
                to: { radius: radius, heat: toHeat }
            });
            const emitter = highlight.emitter;
            emitter.from.heat = 0;
            emitter.to.heat = toHeat;
            emitter.from.radius = radius;
            emitter.to.radius = radius;
            highlight.armHover();
            this[store][key] = highlight;
            if (host.highlighters) host.highlighters.push(highlight);
        } else {
            const emitter = highlight.emitter;
            emitter.from.radius = radius;
            emitter.to.radius = radius;
            emitter.current.radius = radius;
            emitter.from.heat = 0;
            emitter.to.heat = toHeat;
            emitter.setCenter(cell);
            emitter.center.col = cell.col;
            emitter.center.row = cell.row;
        }
        highlight.isVisible = true;
        highlight.setHovered(!!full);
    }

    hideUnusedStockFullMarks() {
        this.hideUnusedFullMarks('stockFullMarks');
        this.hideUnusedFullMarks('shopFullMarks');
    }

    hideUnusedFullMarks(store) {
        const used = this[store + 'Used'] || {};
        const marks = this[store] || {};
        Object.keys(marks).forEach((key) => {
            if (used[key]) return;
            const mark = marks[key];
            if (!mark) return;
            mark.isVisible = false;
            if (typeof mark.setHovered === 'function') mark.setHovered(false);
        });
    }

    releaseStockFullMarks() {
        this.releaseFullMarks('stockFullMarks');
    }

    releaseFullMarks(store) {
        const marks = this[store] || {};
        this[store] = {};
        this[store + 'Used'] = {};
        Object.keys(marks).forEach((key) => {
            const mark = marks[key];
            if (mark && typeof mark.detach === 'function') mark.detach();
        });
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
        this.raisePicture(image);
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
        const shopHost = this.shopSkin || (this.windowHolder('shop') && this.windowHolder('shop').mounted);
        if (shopHost) this.placeFullValueHighlight(row.item, x, iconY, icon, row.reason === 'no_room', shopHost);
        if (closed && row.reason !== 'no_room') {
            const overlay = this.reasonOverlay(row.reason);
            if (overlay === 'done' || overlay === 'lack') {
                const placed = overlay === 'done'
                    ? this.placeDonePict('shop-' + row.item, x, iconY, icon)
                    : this.placeLackPict('shop-' + row.item, x, iconY, icon);
                if (!placed) {
                    this.drawGlyph(overlay, x, iconY, icon);
                }
            } else if (overlay) {
                this.drawGlyph(overlay, x, iconY, icon);
            }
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
        this.releaseLogPictures();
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
        const turnW = 34;
        const word = typeof CampaignLabels !== 'undefined' && CampaignLabels.logAction
            ? CampaignLabels.logAction(entry && entry.type)
            : '';
        const action = this.makeText(word, 12, row);
        action.setOrigin(0, 0.5);
        action.setPosition(turnW, h / 2);
        const column = this.logActionColumn();
        let x = turnW + Math.max(column, action.width) + 8;
        const parts = typeof CampaignLabels !== 'undefined' && CampaignLabels.logParts
            ? CampaignLabels.logParts(entry && entry.summary)
            : [{ text: entry && entry.summary != null ? String(entry.summary) : '' }];
        const icon = 22;
        let cut = false;
        parts.forEach((part) => {
            if (cut || x >= w) return;
            if (part && part.resource) {
                if (x + icon > w) {
                    this.placeLogEllipsis(row, x, h, w);
                    cut = true;
                    return;
                }
                if (!this.placeLogPicture(part.resource, row, x, (h - icon) / 2, icon)) {
                    x += this.placeLogText(row, CampaignLabels.word(part.resource), x, h, w - x);
                    return;
                }
                x += icon + 2;
                return;
            }
            const raw = part && part.text != null ? String(part.text) : '';
            if (!raw) return;
            const shown = this.ellipsis(raw, Math.max(1, w - x), 12);
            if (!shown) return;
            if (shown !== raw) cut = true;
            const text = this.makeText(shown, 12, row);
            text.setOrigin(0, 0.5);
            text.setPosition(x, h / 2);
            x += text.width;
        });
    }

    placeLogText(row, value, x, h, room) {
        const shown = this.ellipsis(value, Math.max(1, room), 12);
        if (!shown) return 0;
        const text = this.makeText(shown, 12, row);
        text.setOrigin(0, 0.5);
        text.setPosition(x, h / 2);
        return text.width;
    }

    placeLogEllipsis(row, x, h, w) {
        const shown = this.ellipsis('…', Math.max(1, w - x), 12);
        if (!shown) return;
        const text = this.makeText(shown, 12, row);
        text.setOrigin(0, 0.5);
        text.setPosition(x, h / 2);
    }

    logActionColumn() {
        if (this._logActionColumn) return this._logActionColumn;
        const probe = this.add.text(-1000, -1000, 'Upgrade', {
            font: '12px monospace',
            fill: '#000000'
        });
        probe.setVisible(false);
        this._logActionColumn = Math.ceil(probe.width);
        probe.destroy();
        return this._logActionColumn;
    }

    placeLogPicture(kind, row, x, y, size) {
        if (typeof ResultResourcePicture !== 'function' || !ResultResourcePicture.supports(kind)) {
            return false;
        }
        const pic = new ResultResourcePicture(this, kind, x, y, size);
        if (!this.logMarks) this.logMarks = [];
        this.logMarks.push(pic);
        const image = pic.image;
        if (image && row) {
            row.add(image);
            image.setPosition(x, y);
            image.setDisplaySize(size, size);
        }
        this.raisePicture(pic);
        return true;
    }

    releaseLogPictures() {
        const marks = this.logMarks || [];
        this.logMarks = [];
        marks.forEach((mark) => {
            if (!mark) return;
            if (mark.image && !mark.image.scene) mark.image = null;
            if (mark.destroy) mark.destroy();
        });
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

    drawDepartedPanel(width, height) {
        this.paintingLeave = true;
        try {
            const lines = this.departed && this.departed.length ? this.departed : ['Left. No score.'];
            const dim = this.add.rectangle(0, 0, width, height, 0x000000, 0.45);
            dim.setOrigin(0, 0);
            dim.setInteractive();
            this.track(dim);

            const cardW = Math.min(340, width - 32);
            const wrap = cardW - 32;
            let textH = 0;
            lines.forEach((line) => {
                const probe = this.add.text(-1000, -1000, line, {
                    font: `${UI.body}px monospace`,
                    wordWrap: { width: wrap }
                });
                probe.setVisible(false);
                textH += probe.height + 6;
                probe.destroy();
            });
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
            let y = rect.y + 16;
            lines.forEach((line) => {
                const made = this.text(rect.x + 16, y, line, UI.body, 0, 0, wrap);
                y += made.height + 6;
            });
            this.button(rect.x + 16, y + 10, cardW - 32, btnH, 'OK', () => this.goChapter(), true, null, this.elementLine('leave'));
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

    mapField() {
        const mounted = this.skinHolder && this.skinHolder.mounted;
        return mounted && mounted.heatMap ? mounted.heatMap.field : null;
    }

    fieldLive(field) {
        return !!(field && field.destroyed !== true && this.mapField() === field);
    }

    clearEndTurnBeat() {
        this.endTurnSeq = (this.endTurnSeq || 0) + 1;
        this.endTurnHold = null;
        this.endTurnCard = null;
        this.releaseEndTurnFly();
    }

    async beginEndTurn(body) {
        if (this.busy || this.left || !body || !this.view || !this.etag) return;
        const generation = this.generation;
        const snapshot = this.view;
        const hexSnap = this.hexDraw;
        this.endTurnSeq = (this.endTurnSeq || 0) + 1;
        const seq = this.endTurnSeq;
        this.busy = true;
        this.errorText = null;
        this.sheet = null;
        this.endTurnHold = snapshot;
        this.endTurnCard = null;
        try {
            const result = await campaignClient.act(this.view.id, body, this.etag);
            if (!this.current(generation) || this.endTurnSeq !== seq) return;
            this.applyCommand(result);
            const fly = (typeof CampaignPayday !== 'undefined' && CampaignPayday.flyUps)
                ? CampaignPayday.flyUps(snapshot)
                : [];
            if (fly.length && hexSnap && hexSnap.size > 0) {
                this.endTurnFly = {
                    items: fly,
                    hex: hexSnap,
                    duration: 1.6,
                    rise: hexSnap.size * Math.sqrt(3),
                    tokens: null,
                    run: null,
                    field: null,
                    elapsed: 0,
                    done: null
                };
                this.draw();
                await this.waitEndTurnFly(generation, seq);
                if (!this.current(generation) || this.endTurnSeq !== seq) return;
                this.releaseEndTurnFly();
            }
            if (!this.current(generation) || this.endTurnSeq !== seq) return;
            this.endTurnHold = null;
            this.endTurnCard = (typeof CampaignPayday !== 'undefined' && CampaignPayday.receipt)
                ? CampaignPayday.receipt(snapshot, this.view)
                : { turns: this.view && this.view.turns, collected: [], lost: null };
        } catch (error) {
            if (!this.current(generation)) return;
            this.clearEndTurnBeat();
            await this.onCommandError(error, generation);
        } finally {
            this.busy = false;
            if (this.current(generation) && !this.left) this.draw();
        }
    }

    async waitEndTurnFly(generation, seq) {
        const fly = this.endTurnFly;
        if (!fly) return;
        const field = this.mapField();
        if (field && typeof heatFieldWait === 'function') {
            const run = heatFieldWait(field, fly.duration);
            fly.run = run;
            fly.field = field;
            if (run && run.finished) await run.finished;
            return;
        }
        await new Promise((resolve) => {
            fly.done = resolve;
        });
    }

    skipEndTurnFly() {
        const fly = this.endTurnFly;
        if (!fly) return;
        if (fly.run && typeof fly.run.finish === 'function') {
            fly.run.finish();
            return;
        }
        fly.elapsed = fly.duration;
        if (typeof fly.done === 'function') {
            const done = fly.done;
            fly.done = null;
            done();
        }
    }

    closeNewTurn() {
        if (!this.endTurnCard || this.busy) return;
        this.noteTap();
        this.endTurnCard = null;
        this.refresh();
    }

    endTurnProgress() {
        const fly = this.endTurnFly;
        if (!fly) return 1;
        if (fly.run && typeof fly.run.time === 'number' && fly.duration > 0) {
            return Math.max(0, Math.min(1, fly.run.time / fly.duration));
        }
        if (fly.duration > 0) return Math.max(0, Math.min(1, (fly.elapsed || 0) / fly.duration));
        return 1;
    }

    endTurnOpacity(progress) {
        if (progress <= 0.4) return 1;
        const u = (progress - 0.4) / 0.6;
        const eased = typeof heatEase === 'function' ? heatEase('sine', u) : u;
        return Math.max(0, 1 - eased);
    }

    ensureEndTurnFlyTokens() {
        const fly = this.endTurnFly;
        if (!fly || fly.tokens) return;
        const hex = fly.hex || this.hexDraw || {};
        const tiles = hex.tiles || [];
        const centers = hex.centers || [];
        const icon = Math.min(36, (hex.size || 48) * 0.8);
        const tokens = [];
        fly.items.forEach((item) => {
            const index = tiles.findIndex((tile) => tile && tile.q === item.q && tile.r === item.r);
            const center = index >= 0 ? centers[index] : null;
            if (!center) return;
            const token = {
                product: item.product,
                amount: item.amount,
                cx: center.x,
                cy: center.y,
                icon: icon,
                picture: null,
                label: null,
                word: null
            };
            if (typeof ResultResourcePicture === 'function' && ResultResourcePicture.supports(item.product)) {
                token.picture = new ResultResourcePicture(this, item.product, -1000, -1000, icon);
            } else {
                const word = typeof CampaignLabels !== 'undefined' ? CampaignLabels.word(item.product) : String(item.product);
                token.word = this.add.text(0, 0, word, {
                    font: '24px monospace',
                    fill: '#ffffff'
                }).setOrigin(0.5, 0.5);
            }
            token.label = this.add.text(0, 0, String(item.amount), {
                font: '28px monospace',
                fill: '#ffffff'
            }).setOrigin(0, 0.5);
            if (typeof token.label.setStroke === 'function') token.label.setStroke('#000000', 6);
            tokens.push(token);
        });
        fly.tokens = tokens;
    }

    drawEndTurnFly() {
        if (!this.endTurnFly) return;
        this.ensureEndTurnFlyTokens();
        this.placeEndTurnFly();
    }

    placeEndTurnFly() {
        const fly = this.endTurnFly;
        if (!fly || !fly.tokens) return;
        const progress = this.endTurnProgress();
        const opacity = this.endTurnOpacity(progress);
        const lift = (fly.rise || 0) * progress;
        fly.tokens.forEach((token) => {
            const y = token.cy - lift;
            const x = token.cx;
            if (token.picture && token.picture.place) {
                token.picture.place(x - token.icon / 2, y - token.icon / 2);
                if (token.picture.image && token.picture.image.setAlpha) {
                    token.picture.image.setAlpha(opacity);
                    this.children.bringToTop(token.picture.image);
                }
            }
            if (token.word) {
                token.word.setPosition(x, y);
                token.word.setAlpha(opacity);
                this.children.bringToTop(token.word);
            }
            if (token.label) {
                token.label.setPosition(x + token.icon / 2 + 4, y);
                token.label.setAlpha(opacity);
                this.children.bringToTop(token.label);
            }
        });
    }

    tickEndTurnFly(time, delta) {
        const fly = this.endTurnFly;
        if (!fly) return;
        if (!fly.run && typeof delta === 'number') {
            fly.elapsed = (fly.elapsed || 0) + Math.max(0, delta) / 1000;
            if (fly.elapsed >= fly.duration && typeof fly.done === 'function') {
                const done = fly.done;
                fly.done = null;
                done();
            }
        }
        this.ensureEndTurnFlyTokens();
        const tokens = fly.tokens || [];
        tokens.forEach((token) => {
            if (token.picture && token.picture.update) token.picture.update(time, delta);
        });
        this.placeEndTurnFly();
    }

    releaseEndTurnFly() {
        const fly = this.endTurnFly;
        this.endTurnFly = null;
        if (!fly) return;
        if (fly.run && typeof fly.run.cancel === 'function') fly.run.cancel();
        if (typeof fly.done === 'function') {
            const done = fly.done;
            fly.done = null;
            done();
        }
        (fly.tokens || []).forEach((token) => {
            if (token.picture && token.picture.destroy) token.picture.destroy();
            if (token.label && token.label.destroy) token.label.destroy();
            if (token.word && token.word.destroy) token.word.destroy();
        });
    }

    drawEndTurnSkip() {
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;
        const zone = this.add.rectangle(0, 0, width, height, 0x000000, 0);
        zone.setOrigin(0, 0);
        zone.setInteractive();
        zone.on('pointerup', () => this.skipEndTurnFly());
        this.track(zone);
    }

    drawNewTurnPanel() {
        this.paintingNewTurn = true;
        try {
            const receipt = this.endTurnCard || {};
            const copy = (typeof CampaignHudCopy !== 'undefined' && CampaignHudCopy.newTurn)
                ? CampaignHudCopy.newTurn(receipt)
                : { title: 'New turn', turn: receipt.turns, chips: [], empty: '', carry: '' };
            const chips = copy.chips || [];
            const pad = 16;
            const btnH = 44;
            const diskSize = typeof copy.turn === 'number' ? 48 : 0;
            const chipH = chips.length ? 72 : 0;
            const emptyH = copy.empty ? 28 : 0;
            const cardW = Math.min(340, this.cameras.main.width - 32);
            const wrap = Math.max(40, cardW - pad * 2);
            let carryH = 0;
            if (copy.carry) {
                const probe = this.add.text(-1000, -1000, copy.carry, {
                    font: `${UI.body}px monospace`,
                    wordWrap: { width: wrap }
                });
                probe.setVisible(false);
                carryH = probe.height + 8;
                probe.destroy();
            }
            const wanted = pad + 28 + (diskSize ? diskSize + 12 : 0) + emptyH + chipH + carryH + 12 + btnH + pad;
            const rect = this.newTurnRect(wanted);
            const cx = rect.x + rect.w / 2;
            this.drawDim(null);
            this.ensureNewTurnSkin(rect);
            this.newTurnDrawn = true;
            this.drawDigFrame(rect);
            let y = rect.y + pad;
            this.text(cx, y, copy.title, UI.heading, 0.5, 0);
            y += 28;
            if (diskSize) {
                const dx = Math.round(cx - diskSize / 2);
                if (this.placeNewTurnDisk(dx, y, diskSize, copy.turn)) {
                    this.hoverZone(dx, y, diskSize, diskSize, this.elementLine('turn'));
                } else {
                    this.text(cx, y + diskSize / 2, String(copy.turn), UI.heading, 0.5, 0.5);
                }
                y += diskSize + 12;
            }
            if (copy.empty) {
                this.text(cx, y, copy.empty, UI.body, 0.5, 0);
                y += 28;
            }
            if (chips.length) {
                const chipW = 70;
                const gap = 8;
                const total = chips.length * chipW + Math.max(0, chips.length - 1) * gap;
                let x = cx - total / 2;
                const icon = 32;
                chips.forEach((chip) => {
                    this.drawStackIcon(chip.key, x + (chipW - icon) / 2, y, icon);
                    this.text(x + chipW / 2, y + icon + 4, chip.gain, 16, 0.5, 0);
                    this.text(x + chipW / 2, y + icon + 22, chip.name, UI.small, 0.5, 0);
                    x += chipW + gap;
                });
                y += chipH;
            }
            if (copy.carry) {
                const made = this.text(cx, y, copy.carry, UI.body, 0.5, 0, wrap);
                y += made.height + 8;
            }
            this.button(
                rect.x + pad,
                rect.y + rect.h - pad - btnH,
                rect.w - pad * 2,
                btnH,
                'OK',
                () => this.closeNewTurn(),
                true,
                null,
                this.elementLine('newTurnOk')
            );
        } finally {
            this.paintingNewTurn = false;
        }
    }

    ensureNewTurnSkin(rect) {
        this.newTurnSkin = this.mountWindowHolder('newTurn', rect);
    }

    releaseNewTurnSkin() {
        this.releaseWindowHolder('newTurn');
        this.newTurnSkin = null;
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
            this.raisePicture(this.stackMarks[index]);
            return;
        }
        mark.place(x, y);
        this.raisePicture(mark);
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
        const light = this.hexInk ? this.hexInk === 'light' : this.lightInk();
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

    digCarryFull() {
        const tile = this.selectedTile();
        const view = this.view;
        if (!tile || !view || typeof CampaignOffers === 'undefined' || !CampaignOffers.roomFor) return false;
        const income = tile.income;
        const product = income && income.product;
        if (!product || product === 'copper') return false;
        const perTurn = income && typeof income.perTurn === 'number' ? income.perTurn : null;
        if (perTurn === null) return false;
        return CampaignOffers.roomFor(view, product) < 2 * perTurn;
    }

    reasonOverlay(reason) {
        if (reason === 'cannot_afford' || reason === 'need_kit' || reason === 'need_gesture' || reason === 'attack_spent') {
            return 'lack';
        }
        if (reason === 'already_used') return 'done';
        if (reason === 'inventory_full' || reason === 'no_room') return 'cap';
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
            this.button(rect.x + 12, rect.y + 148, btnW, 44, 'BACK', () => this.closeAttackConfirm(), true, null, this.elementLine('attackBack'));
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
        const light = this.hexInk ? this.hexInk === 'light' : this.lightInk();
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
        if ((this.paintingLeave || this.paintingDig || this.paintingAttack || this.paintingScore || this.paintingLog || this.paintingNewTurn || this.paintingShop) && typeof styleUiSkinMenuButton === 'function') {
            btn.buttonBg = bg;
            btn.buttonText = text;
            btn.buttonWidth = w;
            btn.buttonHeight = height;
            styleUiSkinMenuButton(this, btn, true);
            if (this.paintingLeave) this.placeLeaveHighlight(label, label, btn);
            else if (this.paintingDig) this.placeWindowHighlight('dig', label, label, btn);
            else if (this.paintingAttack) this.placeWindowHighlight('attack', label, label, btn);
            else if (this.paintingScore) this.placeScoreHighlight(label, label, btn);
            else if (this.paintingLog) this.placeLogHighlight(label, label, btn);
            else if (this.paintingNewTurn) this.placeWindowHighlight('newTurn', label, label, btn);
            else this.placeShopHighlight(label === 'CANCEL' ? 'cancel' : 'ok', label, btn);
        }
        return height;
    }

    pictureDepth() {
        return this.popupPaint ? CAMPAIGN_POPUP_DEPTH : 0;
    }

    raisePicture(mark) {
        const image = mark && mark.image ? mark.image : mark;
        if (image && typeof image.setDepth === 'function') {
            image.setDepth(this.pictureDepth());
        }
    }

    track(obj) {
        if (this.popupPaint && obj && typeof obj.setDepth === 'function') {
            obj.setDepth(CAMPAIGN_POPUP_DEPTH);
        }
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

const CAMPAIGN_POPUP_DEPTH = 100;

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

    place(x, y, faded) {
        const image = this.image;
        if (!image || !image.scene) return;
        image.setPosition(x, y);
        image.setDisplaySize(this.size, this.size);
        image.setAlpha(faded ? 0.55 : 1);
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
 * One win pip for a fight's best-of length.
 * A small hot disk, punched so it sits on the hex or the dock.
 */
let CAMPAIGN_WIN_PIP_SEQ = 0;

class CampaignWinPip {
    constructor(scene, size) {
        this.scene = scene;
        this.size = size;
        CAMPAIGN_WIN_PIP_SEQ += 1;
        this.key = `campaign-win-pip-${CAMPAIGN_WIN_PIP_SEQ}`;
        this.map = new UiHeatMap(scene, {
            x: 0,
            y: 0,
            width: size,
            height: size
        }, {
            interactive: false,
            cellPx: 1,
            present: false,
            minCols: 1,
            minRows: 1
        });
        const field = this.map.field;
        if (field.view) field.view.setVisible(false);
        const center = {
            col: (field.cols - 1) / 2,
            row: (field.rows - 1) / 2
        };
        this.round = typeof UiRound === 'function'
            ? new UiRound(this.map, {
                name: 'Win',
                center: center,
                cycling: true,
                from: { radius: Math.max(3, size * 0.34), heat: 0.95 },
                to: { radius: Math.max(4, size * 0.46), heat: 1.45 }
            })
            : null;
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
        this.round = null;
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
 * Turn count on the map.
 * A cycling hot disk on a black round, the same size as Leave,
 * with the turn number painted in the center.
 */
let CAMPAIGN_TURN_DISK_SEQ = 0;

class CampaignTurnDisk {
    constructor(scene, size) {
        this.scene = scene;
        this.size = size;
        this.turns = 0;
        CAMPAIGN_TURN_DISK_SEQ += 1;
        this.key = `campaign-turn-disk-${CAMPAIGN_TURN_DISK_SEQ}`;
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
        this.round = typeof UiRound === 'function'
            ? new UiRound(this.map, {
                name: 'Turn',
                center: center,
                cycling: true,
                from: { radius: 16, heat: 0.55 },
                to: { radius: 22, heat: 0.95 }
            })
            : null;
        if (this.round && this.round.emitter) {
            this.round.emitter.setCenter(center);
            this.round.emitter.center.col = center.col;
            this.round.emitter.center.row = center.row;
        }
        this.canvas = uiStageButtonFaceCanvas(scene, this.key, size, size);
        this.image = scene.add.image(0, 0, this.key).setOrigin(0, 0);
        this.image.setDisplaySize(size, size);
        this.paint(0, 16);
    }

    place(x, y, turns) {
        const image = this.image;
        if (!image || !image.scene) return;
        const next = typeof turns === 'number' ? turns : 0;
        if (this.turns !== next) {
            this.turns = next;
            this.paint(0, 16);
        }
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
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = '#000000';
        ctx.fill();
        const label = String(this.turns);
        const font = label.length > 1 ? Math.round(size * 0.42) : Math.round(size * 0.52);
        ctx.font = `bold ${font}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.lineWidth = Math.max(4, Math.round(size * 0.08));
        ctx.strokeStyle = '#000000';
        ctx.fillStyle = '#ffffff';
        ctx.strokeText(label, size / 2, size / 2 + 1);
        ctx.fillText(label, size / 2, size / 2 + 1);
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
        this.round = null;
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
