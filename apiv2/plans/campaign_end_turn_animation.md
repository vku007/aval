# End turn animation

Status: implemented. The owned view carries `paysThisTurn`. `CampaignMapScene` locks the map, flies each paying hex's payday, then opens the **New turn** card.

The player presses **Next Turn**. The map locks. Each paying owned hex sends its payday up and fades. Then a card names the new turn, the resources that landed, and anything the purse could not hold. **OK** opens the new turn.

Rules stay in [campaigns.md](./campaigns.md). The map frame stays in [campaign_map_hud.md](./campaign_map_hud.md). Commands and the ETag stay in [campaigns_ui.md](./campaigns_ui.md). No new route, no new scene, no new AWS resource.

This plan replaces two older map rules: **Next turn shows no payout**, and **End turn shows no payout**. The log still keeps the server income summary.

## Review of the brief

The brief is the right beat. End Turn is the only command that pays the mines, refills the attack, and advances the counter, and today it happens with no picture of that pay. Several facts on the live map would make a literal reading of the brief show the wrong payday.

| Brief | Decision |
|---|---|
| Interface is blocked when the player presses end of turn. | Kept. Input locks on the press. The map stays readable during the fly-up. The dim arrives with the card. |
| End turn animation, then an info window **new turn**. | Kept. The card title is **New turn**. |
| Add collected resources and the current turn number. | Kept. The turn number is `campaign.turns` after the command, the same number the map plate already shows as `{n} Turns`. Collected means what entered the purse. |
| **OK** proceeds with the next turn. | Kept. The command has already succeeded before the card. **OK** only unlocks play. There is no Cancel. |
| From the center of every player hex, amount and animated pictogram of gained resources fly up about one hex height and fade. | Kept, with the payday rules below. A hex that did not pay stays quiet. |
| Every player hex. | Owned hexes only. Seen, hidden, and blocked hexes pay nothing. An owned hex with `mines` 0, or a hex taken this turn, pays nothing this End Turn. |
| Gained resources. | The fly-up shows what that mine produced. The card shows what the purse kept, and names overflow with the existing carry line. |

### Why the client cannot invent the fly-up from today's view

`income.perTurn` is on every owned tile, including a tile taken this turn. The server skips that tile until the following End Turn. `acquiredTurn` is not on the view. A fly-up that used `perTurn` on every owned hex would show pay the server did not grant. The older map plans refused to print a payday sum for that reason.

The view therefore needs one display fact on each owned tile: whether this End Turn will pay it.

### Why the fly-up and the card can disagree

The server sums every paying tile, then clamps each item stack to its cap. Copper is all kept. Two stone hexes can produce 5 while the purse takes 2. The mines still worked. The card is the receipt. The fly-up is the mines.

Do not split a clamped grant back onto hexes. The server does not pay tile by tile.

### Order of the command

Post first, then animate. A predicted fly-up that later fails the request would show pay that never landed. End Turn stays legal after a stale write, so a second send would pay income twice. The press locks the map before the request, and a failed request never starts the fly-up.

Hold the pre-command inventory and turn plate until the fly-up ends, so the wallet does not jump before the mines have spoken.

## Locked

1. **One scene owns the beat.** The animation and the card stay on `CampaignMapScene`. A second scene would drop the selection and hold a second ETag.
2. **The owned view gains `paysThisTurn`.** Boolean. True when this End Turn will add that tile's `income.perTurn`. False on a tile taken this turn, and false when `perTurn` is 0. Seen, hidden, and blocked tiles omit it. No other new field. `acquiredTurn` stays off the view.
3. **The fly-up reads the view from before the command.** After success the new view is stored, and the rails keep drawing the old inventory and the old `{n} Turns` until the fly-up ends.
4. **A paying tile flies one token.** Amount is `income.perTurn`. Picture is `income.product`. Tiles with `paysThisTurn` false spawn nothing.
5. **Tokens start together.** Chapter I has few owned hexes. A stagger is not required.
6. **Rise is one drawn hex height.** Flat-top hex height is `size * √3`, where `size` is the layout size already used to place the hex. About that distance, straight up, then fade.
7. **The pictogram is the outcome resource picture** already used on the stock rail, the owned hex, and the found card: `ResultResourcePicture`. The stroke glyph remains the fallback.
8. **The card is a blocking panel on the map**, on its own window heat field like the log. Title **New turn**. The layout is [campaign_new_turn_card.md](./campaign_new_turn_card.md): vertical center, turn disk, named `+N` chips. Carry line when item income was dropped. **OK** only.
9. **Collected amounts are the inventory delta** of the pre-command view and the returned view. Lost amounts are the sum of paying tiles' item `perTurn`, minus that delta, per item key. Copper has no lost amount.
10. **No paying tile still opens the card.** Skip the fly-up. The turn still advanced.
11. **A tap during the fly-up skips to the card.** The command has already landed. The skip does not send again.
12. **A failed command never animates and never opens the card.** Existing error, reload, and conflict handling stay. The map unlocks on the fresh or unchanged view.
13. **End Turn still needs no confirm.** Unused dig, search, upgrade, or attack stay the player's choice. The payday is not previewed on the **Next Turn** button.
14. **Heat motion waits on the map field.** Use `heatFieldWait` or a heat run. Do not use `scene.tweens` or `scene.time.delayedCall` for the fly-up or the skip wait. After every await, return if that visit's field is gone.

## Sequence

```
press Next Turn
  lock input
  snapshot view, hex centers, hex size
  POST { type: end_turn }
  fail → unlock, existing error path, stop
  success → store new view and ETag, keep drawing snapshot rails
  if any snapshot tile has paysThisTurn
    fly tokens from those hex centers
    tap skips the rest of the fly-up
  draw new inventory and new turn plate
  open New turn card
  OK → close card, unlock, new turn is playable
```

The snapshot is taken on the press, before the request. `paysThisTurn` and `income` on that snapshot are the payday. Hex centers are the centers already used to draw the map.

While the request is in flight, the map is the busy map it already uses for every command, plus the input lock. Do not start tokens until the response is a success.

## Input lock

From the press until **OK**:

| Control | During request and fly-up | While the card is open |
|---|---|---|
| Hexes, dock, Next Turn, Marketplace, History, Leave, Back | Dead | Dead |
| Map drawing | Live, snapshot rails | Live under the dim, new rails |
| Fly-up tap | Skips to the card | — |
| Dim | Off | On, takes taps, does not close the card |
| **OK** | — | Closes the card and unlocks |

A second **Next Turn** while locked does not post. Shop, log, leave, dig, and the fee card do not open on top of this beat.

Reload after a conflict follows the existing path. If a reload lands in the middle of the beat, drop the tokens, drop the card, and draw the fresh view.

## Fly-up

Each paying snapshot tile spawns one token at the hex center.

| Part | Spec |
|---|---|
| Picture | `ResultResourcePicture` for `income.product`, the same size as the owned-hex product picture: `min(36, hexSize * 0.8)` |
| Amount | The integer `income.perTurn`, beside the picture, 28px |
| Start | Hex center, full opacity |
| Path | Straight up, distance `hexSize * √3` |
| Duration | 1.6 seconds |
| Fade | Opacity holds for the first 40% of the rise, then eases to 0 |
| End | Token destroyed. Nothing remains on the hex |

The picture keeps its own idle animation while it rises. Amount and picture move as one token.

Zero paying tiles: no token, no wait, card immediately after the rails update.

If `ResultResourcePicture` cannot be built, draw the existing stroke glyph for that product, with the same amount, path, and fade.

Tokens sit above the hexes and below the later card. They do not cover the turn plate's job: the plate still shows the old turn until the fly-up ends.

## New turn card

Drawn on `CampaignMapScene`, over the map, after the fly-up or the skip.

Dim at 0.45 black. The card sits on its own window heat field, `CampaignMapSceneNewTurn1skin.json`, with a white frame. Type is light. **OK** is the only control, solid, on a back highlight. No close glyph. Dim does not dismiss.

The live layout is [campaign_new_turn_card.md](./campaign_new_turn_card.md). The card is centered on the frame. Contents, top to bottom:

1. **New turn**
2. A heat disk with the returned `campaign.turns`
3. Collected chips. One chip per mine product with a positive landed amount. Picture, `+N`, then the display word. Order: stones, scissors, papers, copper.
4. Carry line when any item income was dropped: `Could not carry {phrase}`, the same sentence the found card already uses.
5. **OK**

When every collected amount is 0, omit the chips and write **Nothing collected**.

The card does not repeat the log summary, the attack pip, or a per-hex list. The fly-up already named the hexes. The rails already show the new purse.

**OK** closes the card and unlocks. Selection may stay on the tile that was selected before the press. The dock, if that tile is still selectable, draws from the new view, so spent dig, search, and upgrade flags are clear.

## View change

Owned tile, added field:

```js
paysThisTurn: true  // or false
```

True only when all of these hold: `visibility` is `owned`, the tile is enabled, `income.perTurn` is greater than 0, and the tile was not acquired on the current `turnNumber`.

The client tests this field. It does not infer payday from `perTurn` alone.

`end_turn` still returns the campaign view and the ETag. The income log summary stays. The card does not parse that summary.

## Copy

| Place | Text |
|---|---|
| Card title | New turn |
| Turn disk | `{n}` |
| Gain | `+{n}` |
| Resource name | Stone, Scissors, Paper, Copper |
| Empty payday | Nothing collected |
| Overflow | Could not carry {phrase} |
| **OK** hint | Close this |
| Fly-up hover | none. The map is locked. |

`{n}` is `campaign.turns`. `{phrase}` is `CampaignLabels.stackPhrase` of the lost items.

## What stays

- **Next Turn** still posts `{ type: 'end_turn' }` with `If-Match`. The button still shows no amount.
- End Turn is still legal with the attack spent or unspent, and still illegal during a battle or after the chapter ends.
- Income math, caps, capture delay, and the log summary stay on the server.
- Dig still pays two turns of the mine on the current turn, with its own confirm card. That pay is not part of this fly-up.
- Search found card, battle result scenes, and the history log stay as they are.
- The client still does not hardcode Chapter I numbers.

## Files

| File | Job |
|---|---|
| `apiv2/src/domain/campaign/CampaignView.ts` | `paysThisTurn` on the owned tile view |
| `apiv2/src/domain/campaign/Campaign.test.ts` | Start tile pays. A tile taken this turn does not. A 0-mine owned tile does not. After End Turn the new tile pays. |
| `site/html5Simple/js/campaign/offers.js` or a small helper beside it | Snapshot payday list, landed delta, lost delta. No Phaser. |
| `site/html5Simple/js/campaign/hudCopy.js` | Card strings |
| `site/html5Simple/js/campaign/campaign.test.js` | Payday list, empty payday, overflow, captured tile omitted |
| `site/html5Simple/js/scenes/CampaignMapScene.js` | Lock, post, fly-up, card, skip, unlock |
| `site/html5Simple/SCENES.md` | Campaign map row names the beat |
| `apiv2/plans/campaigns_ui.md` | End Turn paragraph: the payday is shown by this beat |
| `apiv2/plans/campaign_map_hud.md` | Drop **Next turn shows no payout** |

Bump `?v=` on every html5Simple script this work edits.

## Checks

`node --test site/html5Simple/js/campaign/campaign.test.js`:

- Turn 1 start hex: one paying tile, copper, amount 2.
- After a capture on this turn: the new hex is owned, `paysThisTurn` is false, and it is absent from the fly-up list.
- Owned hex with `perTurn` 0: absent from the fly-up list.
- Landed delta: copper 10 → 12 yields collected copper 2.
- Overflow: paying stones 5, purse room 2, collected stones 2, lost stones 3.
- No paying tile: empty fly-up list, card still named.

API: owned start tile has `paysThisTurn` true. The same tile after capture this turn has `paysThisTurn` false. After End Turn that captured tile has `paysThisTurn` true.

Browser, page on port 8099, API on port 3000:

- Turn 1, **Next Turn**: map locks, 2 copper rises from the start hex and fades, card reads **New turn**, disk **2**, copper chip `+2` **Copper**. Wallet stays 10 until the fly-up ends, then 12. **OK** unlocks. Dig is available again.
- Capture a neighbor, then **Next Turn**: the new hex flies nothing. Older paying hexes still fly. Card copper matches the wallet change.
- Fill a gesture stack, then **Next Turn**: fly-up still shows the mine amounts. Card shows what landed and **Could not carry**.
- Tap during the fly-up: card opens, no second request.
- Failed End Turn: no fly-up, no card, map unlocks.

## Out of scope

Skip toggle in settings, a payday preview on **Next Turn**, putting `acquiredTurn` on the view, a new scene, sound, and changing income math.
