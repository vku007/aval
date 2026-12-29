# Campaign map HUD

Status: implemented. The map scene draws the bands, the pictures, the hint, and the message. Shop, history, leave, the fee card, the found card, and the score stay on `CampaignMapScene`.

This is the build order for the campaign map screen. Command rules, the ETag, and navigation stay in [campaigns_ui.md](./campaigns_ui.md). Where that file and this one disagree about what the map draws, this file wins. Rules live in [campaigns.md](./campaigns.md). No new route, no new scene, no new AWS resource.

The map scene already posts every command and already receives `campaign.log`. This plan changes the frame around that scene: pictures instead of sentences, two one-line fields, a tile dock, and a session band. Panels that confirm or record stay panels on `CampaignMapScene`.

## Locked

1. **One scene owns the document.** Marketplace, history, leave, the fee card, the found card, and the score stay on `CampaignMapScene`. A second scene would drop the selection and hold a second ETag. End Turn and Buy must not be posted twice.
2. **The action pip is unspent or spent.** Dig, search, upgrade, and buy leave it full. A full pip does not mean the attack will be accepted. `economyConsumesActionPoint` is not on the view and the client does not invent it.
3. **Attack is shown on a seen neighbor, including when it cannot fire.** It stays hidden on owned, hidden, blocked, and seen tiles that do not share a side with owned land. It fires only with a full pip, the fee or the battle kit, and at least one Stone, Scissors, or Paper. NA effects and Core do not count.
4. **Dig is once per owned tile per turn**, and only when that tile has a mine. The picture shows the yield, `2 × income.perTurn`. A second dig is refused even when the wallet could pay. A gesture yield that does not fit the stack cap is inactive. A copper dig is not refused for the cap.
5. **Search does not draw the stash.** Shown when a stash remains, or when this tile was already searched this turn. Hidden when nothing is left to find. The found card is one-shot, as it is today.
6. **Upgrade stays on every owned tile**, including a mine at max. Already improved, mine full, and short of copper are three marks. On the turn the mine hits max, the mark is already improved.
7. **Hint and message have different jobs.** The hint describes the focused control. The message describes the mode and is empty during an ordinary selection. The message does not name a hex to attack. Next turn shows no amount on the button. The payday beat is [campaign_end_turn_animation.md](./campaign_end_turn_animation.md).
8. **Disabled tap focuses and does not send.** Hover is optional. The phone frame is 390×844.
9. **Leave may sit in the map gutter** only when a 44×44 rect stays at least 12px off every hex. Otherwise it is the trailing control in the session band, with a gap before it. The confirm sentence stays. Next turn, the market, and tile actions never sit in a gutter.
10. **History reads `campaign.log`.** Newest first, 20 entries, each with `turn`, `type`, and `summary`. No new action. The summary is shown unchanged.
11. **Pictures are strokes in the hex outline language.** Stone, Scissors, and Paper match the battle silhouettes. E, N, H, and the match length stay letters and numerals. Hex plates, the gap, and the selection highlight are [hex_tile_presentation.md](./hex_tile_presentation.md). The attackable outline stays a heavier stroke on the hex.
12. **A missing picture draws its short word.** UI tasks are not blocked on a picture that is not in the registry yet.

## Frame

Targets for 390×844. The map takes what remains.

| Band | Target | Contents |
|---|---|---|
| Title | 36px | Back, `campaign.title`, History |
| Status | 48px | Turn numeral in the turn ring, action pip, gold, silver, copper |
| Stock | 48px | Stone, Scissors, Paper, a gap, then the three NA marks and Core |
| Map | flex | 19 hexes, at least 48px across. Leave in the top-trailing gutter only when the clearance test passes |
| Tile dock | 0 or 64px | Collapsed with no selection. A second row, about 40px, only when the selected tile has `garrison` |
| Hint | 22px | One line. Blank still occupies the band |
| Message | 22px | One line. Blank still occupies the band |
| Session | 56px | Next turn, Marketplace, and Leave when Leave is not in the gutter |

Hex hit targets stay at least 48px. A control that posts is 48px. History, Back, and Close may be 44px. Zeros stay visible on both rails and on a garrison row.

## Files

| File | Global | Job |
|---|---|---|
| `site/html5Simple/js/campaign/glyphs.js` | `CampaignGlyphs` | Picture paths. No Phaser |
| `site/html5Simple/js/campaign/hudCopy.js` | `CampaignHudCopy` | Hint and message strings. No Phaser |
| `site/html5Simple/js/campaign/layout.js` | `CampaignLayout` | Band rects and the Leave clearance test. No Phaser |
| `site/html5Simple/js/campaign/offers.js` | `CampaignOffers` | Disabled actions stay in the list and carry `reason` |
| `site/html5Simple/js/scenes/CampaignMapScene.js` | scene | Draws the bands, the dock, and the panels |
| `site/html5Simple/js/campaign/campaign.test.js` | tests | Loads the new files in `loadCampaign` |

Script order in `index.html`, after `offers.js`: `glyphs.js`, `hudCopy.js`, `layout.js`. The test loader uses that same order. Bump `?v=` on every script tag a task adds or edits.

`CampaignGlyphs.paths(name)` returns stroke polylines in a 24×24 box, origin top-left, y downward. `CampaignGlyphs.has(name)` is false until that task lands. The scene scales a path to the slot. Coin metal and badge color are arguments at draw time, not extra pictures. `CampaignGlyphs.NAMES` is the list of names that exist so far.

`button()` stays for text buttons inside panels. A picture control is a new hit target: enabled runs the offer, disabled runs focus only. `button()` swallows a disabled click, so the dock must not use it for an inactive action.

## Offer shape

An action that is on screen:

```js
{
  id, glyph, label, enabled, send, reason, body, subscript
}
```

`reason` is null when `enabled` is true. `subscript` is a number or null. Hidden actions are absent, not disabled.

| `reason` | Hint |
|---|---|
| `attack_spent` | Attack already used |
| `cannot_afford` | Need {n} copper |
| `need_kit` | Need the battle kit |
| `need_gesture` | Need a Stone, Scissors, or Paper |
| `already_used` | Already dug, Already searched, or Already improved, from the action id |
| `inventory_full` | Inventory full |
| `mine_full` | Mine is full |
| `no_room` | Not enough room |
| `finished` | Chapter over |
| `battle_in_progress` | Battle in progress |

One reason, first match:

| Action | Order |
|---|---|
| Attack | `attack_spent`, then `cannot_afford` or `need_kit` from `rules.battleEntry`, then `need_gesture` |
| Dig | `already_used`, then `inventory_full`, then `cannot_afford` |
| Search | `already_used`, then `cannot_afford` |
| Upgrade | `already_used`, then `mine_full`, then `cannot_afford` |
| Market row | `finished`, then `battle_in_progress`, then `no_room`, then `cannot_afford` |

Shown and hidden:

| Action | In the list | Fires |
|---|---|---|
| Attack | Seen, beside owned land, chapter started, no battle | Full pip, fee or kit, and a gesture |
| Dig | Owned, and `mines >= 1` or `dugThisTurn` | Not dug, wallet covers `digCost.copper`, yield fits |
| Search | Owned, and `searchAvailable` or `searchedThisTurn` | Not searched, wallet covers `searchCost.copper` |
| Upgrade | Owned, chapter started, no battle | `mines < maxMines`, not `increasedThisTurn`, wallet covers `increaseMinesCost.copper` |
| Next turn | Started, no battle | Whenever it is shown. `subscript` stays null |
| Leave | Started, no battle | After the confirm sentence |

Costs and the fee are read from the view. A missing copper number is not filled in with the Chapter I default.

## Hint and message

`CampaignHudCopy.lines(campaign, tile, action, mode)` returns `{ hint, message }`. `mode` is `play`, `battle`, `battle-moved`, `finishing`, `finished`, or `error`. An empty string still occupies its band.

Hint, when an action is focused:

| Focus | Able to fire | Unable |
|---|---|---|
| Attack | `{length} · {fee} copper`, or `Wagers the kit` | The one reason |
| Dig | `{cost} copper, yields {n} {product}` | The one reason |
| Search | `{cost} copper` | The one reason |
| Upgrade | `{cost} copper, {mines} to {mines + 1}` | The one reason |
| Next turn | End the turn | The control is hidden. The message speaks |
| Seen tile, no action | Not beside your land | |
| Hidden tile | Hidden | |
| Blocked tile | Unavailable | |

`{length}` is the existing Best of 5 / Best of 7 word. `{product}` is `CampaignLabels.word`. `{n}` on Dig is `2 × income.perTurn`.

Message, first match:

| Condition | Line |
|---|---|
| `mode` `error` | The server detail already stored on the scene, until the next tap |
| `mode` `finishing` | Finishing the battle |
| `mode` `battle-moved` | Play the battle |
| `mode` `battle` | Fight this battle |
| `mode` `finished` and `finishReason` `abandoned` | Left. No score. |
| `mode` `finished` and `finishReason` `external` | Ended. No score. |
| `mode` `play` and no selected tile | Select a tile |
| Anything else | Empty |

The found card, the fee card, the leave confirm, and the score sheet keep their own copy. They do not also write the message line.

Default focus when the selection changes: Attack if it is in the list, even when disabled; otherwise Dig, then Upgrade, then Search. A tile with no action leaves focus empty and the hint is the tile line above.

## Pictures

Thirty-one names. Overlays are drawn on top of a silhouette by the scene. Upgrade is Mine plus Plus. There is no Upgrade silhouette.

| Task | Names |
|---|---|
| P1 | `coin`, `stone`, `scissors`, `paper`, `core` |
| P2 | `na` |
| P3 | `turnRing`, `actionPip` |
| P4 | `nextTurn`, `market`, `history`, `leave`, `back`, `close` |
| P5 | `mine`, `attack`, `dig`, `search`, `fog`, `objective`, `plus` |
| P6 | `play`, `autobattle`, `cancelAttack` |
| P7 | `minus`, `lack`, `done`, `cap`, `lock`, `break`, `return` |

Coin is one shape. Gold, silver, and copper are three fills passed by the caller. `actionPip` has no numeral. `turnRing` is drawn around the turn numeral, which the scene sets from `campaign.turns`.

These pairs have to read apart at 48px: Back / Leave / Cancel attack / Close, and Next turn / Play / Autobattle / Attack. The action pip must not look like Attack. Core must not look like the objective star. Search is a probe, with no loot in the picture. NA sits on Stone, Scissors, or Paper and is not a fourth gesture.

Log rows reuse those names:

| `type` | Picture |
|---|---|
| `income` | `nextTurn` |
| `dig` | `dig` |
| `search` | `search` |
| `purchase` | `market` |
| `attack` | `attack` |
| `battle_won` | `attack` plus `done` |
| `battle_lost` | `attack` plus `break` |
| `battle_refunded` | `attack` plus `return` |
| `mines_increased` | `mine` plus `plus` |
| `left` | `leave` |
| `victory` | `objective` |

The summary string stays beside the picture, including a place name or a raw item key. Cleaning those strings is a later copy pass on the log writer. This plan does not wait for it and does not raise the 20-entry cap.

Word fallback when `has(name)` is false: Coin, Stone, Scissors, Paper, Core, Attack, Dig, Search, Upgrade, End turn, Shop, Log, Leave, Back, Play, Autobattle, Close. The rails use `CampaignLabels.word` for stacks and metals.

## Tasks

Foundation first. Pictogram tasks share `glyphs.js`, so they land one at a time, in order, each as its own change. After F2, the hint task can start while pictures are still missing. A UI task that needs a picture uses the word fallback until that picture's task has landed.

### F1 — Glyph registry

Depends on: nothing.

Add `glyphs.js` with `NAMES`, `has`, and `paths`. `paths` of an unknown name returns `null`. `has` is false for every name in the P tables. No strokes yet.

Done when `node --test site/html5Simple/js/campaign/campaign.test.js` loads the file and asserts `paths('stone')` is null.

### F2 — Offer reasons

Depends on: nothing. Can land beside F1.

`CampaignOffers` keeps disabled Attack, Dig, Search, and Upgrade in the list, with `reason`, `glyph`, and `subscript`, using the tables above. Hidden cases still return no action. `tileSheet` and `shopRows` pass those fields through. An affordable action has `reason: null` and `send: true`. A disabled action has `send: false` and `body: null`.

The current cell sheet may show a gray Attack as soon as this lands. Its label is the short reason, so the gray control is explained before the hint line exists. The dock task replaces that label with the picture.

Done when tests cover the camp on turn 1 and a neighboring seen tile:

- Attack is in the list with `need_gesture` or `cannot_afford` when that gate fails, and absent on an owned tile, a hidden tile, and a seen tile that is not adjacent.
- Dig subscript is `2 × perTurn`. A second-dig view is `already_used`. A full gesture stack is `inventory_full`. A copper dig with a full wallet is still enabled.
- Upgrade at `mines === maxMines` is `mine_full`. The turn that set `increasedThisTurn` is `already_used` even if the mine is now full.
- Search is absent when `searchAvailable` is false and `searchedThisTurn` is false.
- End turn's offer has no subscript.

### P1 — Inventory silhouettes

Depends on: F1.

Paths for `coin`, `stone`, `scissors`, `paper`, `core`. Stone, Scissors, and Paper follow the battle silhouettes. Core is its own shape.

Done when each name is in `NAMES`, `paths` returns at least one stroke, and every point lies in the 24×24 box.

### P2 — NA mark

Depends on: P1.

Path for `na`, sized to sit in a corner of a 24×24 gesture. It must still read when the scene draws it on a 24px Stone.

Done when `na` passes the same bounds test.

### P3 — Turn ring and action pip

Depends on: F1.

`turnRing` is a ring the scene centers the turn numeral in. `actionPip` is a filled or empty mark with no numeral slot. The two must not be the same circle. Empty and full are a draw flag, `filled`, passed by the caller. Both flags use the same path.

Done when both names pass the bounds test, and the test draws nothing that encodes a digit.

### P4 — Wayfinding and session silhouettes

Depends on: F1.

Paths for `nextTurn`, `market`, `history`, `leave`, `back`, `close`.

Done when all six pass the bounds test. `nextTurn` shares no path array with `back` or `close`.

### P5 — Tile silhouettes

Depends on: F1.

Paths for `mine`, `attack`, `dig`, `search`, `fog`, `objective`, `plus`. `plus` is the upgrade overlay and the market stepper's add. Search contains no stack or coin. `objective` is a star. `mine` is a slot that can be drawn filled or empty with the same `filled` flag as the action pip.

Done when all seven pass the bounds test.

### P6 — Battle silhouettes

Depends on: P4.

Paths for `play`, `autobattle`, `cancelAttack`. `play` is one triangle. `autobattle` is two. `cancelAttack` must not reuse the `leave`, `back`, or `close` paths.

Done when all three pass the bounds test.

### P7 — State overlays

Depends on: P5.

Paths for `minus`, `lack`, `done`, `cap`, `lock`, `break`, `return`. `minus` is the market stepper's other half and must not reuse `plus`.

Done when all seven pass the bounds test.

### P8 — Registry complete

Depends on: P1 through P7.

One test lists the 31 names and asserts `has` for each. This is the gate that says the picture track is finished.

Done when that test passes and `NAMES` has no extra name.

### U1 — Hint line and message line

Depends on: F2.

Add `hudCopy.js` with `lines`, using the hint and message tables. Tests cover every reason code, the Dig yield sentence, a fee attack, a wager attack, an out-of-reach seen tile, Hidden, Unavailable, each message mode, and an empty message while a tile is selected.

On the scene, draw both bands at 22px under the map and above the current sheet. Remove the stall lines and the **Attack ready** / **Attack spent** sentence. The pip does not exist yet, so the turn line may stay until U3, without the attack word. A disabled sheet button keeps the short reason as its label until U5.

The message band shows `lines().message`. The hint band shows `lines().hint` for the focused action. Until U2, focus is the default from the selection rules, updated whenever the view or the selection changes.

Done when the node tests pass and a started map shows the two bands. Selecting the camp fills the hint with the Dig price and yield when Dig can fire. Selecting nothing sets the message to **Select a tile**.

### U2 — Focus and the disabled tap

Depends on: U1.

The scene stores `focusId` for the selected tile. Changing the selected hex resets it to the default. Tapping a disabled action sets `focusId` and does not call `post`. Tapping an enabled action posts, and a fee Attack still opens the cost card first. A redraw keeps `focusId` when that action is still in the list, and resets it when it is not.

Done when a short-copper Dig on the current sheet can be tapped, the hint becomes **Need {n} copper**, and the test client records no dig request. An affordable Dig still posts.

### U3 — Status rail and stock rail

Depends on: U1, P1, P2, P3.

Replace the turn sentence and `CampaignLabels.inventoryLines` on the map with the two rails. Status: turn ring plus `campaign.turns`, action pip filled when `actionPoints >= 1`, then gold, silver, copper with their counts. Stock: three gestures, a 12px gap, three NA composites (gesture path plus `na`), Core. Each stack shows its count, including 0. A count at `inventoryCaps` also draws `cap`.

Chapter I's market does not sell every stack. The stock rail still shows all seven.

Done when the map no longer draws the three inventory sentences, a zero Stone is visible, and digging or ending the turn does not change the pip. Ending the turn after an attack refills the pip on the next view.

### U4 — Hex marks

Depends on: P1, P5.

On an owned hex, draw the product picture and mine pips: `mines` filled, `maxMines - mines` empty, up to five. Past five, draw the numeral ratio and no pips. A seen hex keeps E, N, or H, and the length stays off the hex. An objective draws `objective`. A hidden hex is a black plate with the gray stroke and draws no fog picture. The fog picture is for the dock. A seen neighbor keeps the attackable outline even when Attack is disabled. Hex fills, the gap, and selection follow [hex_tile_presentation.md](./hex_tile_presentation.md).

Done when the camp shows a copper coin and its pips, a seen neighbor shows its difficulty letter and the outline, and a hidden rim cell has no label.

### U5 — Tile dock

Depends on: U2, U4, P5, P7.

Replace the cell sheet with the dock. No selection, height 0. A selection opens one row: the info cluster, then that tile's actions at 48px. Info is the product, the pips or the ratio, the income numeral, and the objective mark on owned land. On a seen tile it is the difficulty letter, the length numeral, and the objective mark. Garrison, when `tile.garrison` is present, is a second row of the same inventory pictures and counts, zeros included. Hidden shows `fog`. Blocked shows no picture. The hint carries Hidden or Unavailable.

Attack, Dig, Search, and Upgrade use their glyphs. Dig draws `subscript`. A disabled glyph draws the overlay for its reason: `lack`, `done`, `cap`, or `lock`. Tap uses the U2 rules. There is no select control.

The shop, log, battle, leave confirm, and score still use the sheet until their own tasks.

Done when tap selects, tap again clears and the message returns to **Select a tile**, a maxed mine shows Upgrade with `cap` and the hint **Mine is full**, and a disabled tap sends nothing.

### U6 — Title band, session band, Leave gutter

Depends on: U3, P4. Add `layout.js` in this task.

`CampaignLayout.bands(width, height, flags)` returns the band rects. `flags.dock` and `flags.garrison` change the map's height. `CampaignLayout.leaveSlot(mapRect, hexes, hexSize)` returns `{ place: 'gutter', rect }` or `{ place: 'session' }`. Gutter requires a 44×44 rect in the top-trailing corner of the map band whose distance to every hex polygon is at least 12px. The scene places Leave from that result and does not hardcode the corner. The test runs the fitter at the 390 frame. It expects `gutter` when the clearance holds and `session` when a fixture hex is moved into that corner. The threshold stays 12.

Title band: `back` leading, the chapter title, `history` trailing. Both call the same handlers as today's **BACK** and **LOG**. Session band: `nextTurn` wide, then `market`. Leave sits there only for `place: 'session'`, separated by a gap. Next turn posts `end_turn` and shows no amount.

Done when the node test covers both leave results, and the map's bottom row is no longer the equal-width END TURN / SHOP / LOG / LEAVE / BACK strip.

### U7 — History rows

Depends on: U6. Pictures appear as P4, P6, and P7 land. A missing picture omits the icon and still shows the summary.

The log panel lists `campaign.log` newest first. Each row is the turn numeral, the picture from the log table, and `summary` unchanged. The panel is still opened from History. It is a dim-layer panel, and the map underneath does not take taps.

Done when an income row shows the server summary, a `battle_lost` row can draw `break` once P7 has landed, and closing the panel returns to the same selected tile.

### U8 — Battle dock

Depends on: U5, U6, P6.

When `activeBattle` is set, hide the session band, the tile actions, Leave, and the title Back. The bottom band becomes the battle actions from `CampaignOffers.battle`: Play, Autobattle, and Cancel attack, with their glyphs. After a move has been played, only Play remains. A null `gameId` shows no battle buttons. The message uses `finishing`, `battle-moved`, or `battle`. Cancel attack posts `{ type: 'cancel_attack' }` and is not the catalog Back. Play still starts `BlitzGameScene` with the existing `gameId`. Autobattle still posts `{ type: 'autobattle' }`.

Done when an open battle offers no End turn, Dig, Buy, or Leave, and cancel returns the fee, the items, and a full pip on the following view.

### U9 — Panels that stay

Depends on: U6, P1, P7.

These stay on the map, on a dim layer, and keep today's copy except where a picture replaces a word in a list:

| Panel | Change |
|---|---|
| Market | One row per key in `rules.marketplace`. Picture, unit-price numeral, overlapped coins, amount, `plus`, `minus`. Amount starts at 0. **+** and **−** write the order. **+** stops at the room and at the copper the other lines have reserved, and the hint names the reason. A line at 0 that cannot grow keeps its overlay. The shop is a modal visit: **OK** sends `buy_cart`, **CANCEL** sends nothing. Chosen goods and the total sit under the price list. A finished chapter shows the prices and a **+** that does not add. |
| Fee card | Unchanged sentence and checkbox. Attack still waits for **ATTACK**. |
| Found | Icons and counts for keys above zero, once. Dismiss clears `notice`. The next GET already drops `found`. |
| Leave confirm | The sentence **Leave this chapter? It will not be scored.** stays. Confirm posts `{ type: 'leave' }`. |
| Score | Unchanged lines from `CampaignScoreLines`. No pictures. |

Done when buying two stones still spends `price × amount` copper, the fee card still names `rules.attackFee.copper`, and a found card does not remain after the next read.

### U10 — Finished chapter

Depends on: U6, U7, U9.

A finished run keeps History, Back, the rails, the hexes, and the dock as descriptions. Next turn, Leave, and tile actions that send are absent. The market is the price list from U9. `finishReason` `abandoned` and `external` use the message lines. A victory with `score` opens the score sheet, and the message stays empty.

Done when an abandoned id shows **Left. No score.** and posts nothing, and a victory id shows the stored total from the score sheet.

### U11 — Browser pass

Depends on: U5 through U10, and P8.

Phone width, local API, the acceptance list in [campaigns_ui.md](./campaigns_ui.md) still holds. Walk these in addition:

- Turn 1 camp: copper picture and pips, Dig hint names 4 copper and the yield, the pip stays full after Dig.
- A seen neighbor with no gesture: Attack is visible, the hint names Stone, Scissors, or Paper, and no request is sent.
- A seen tile that is not adjacent: no Attack, hint **Not beside your land**.
- End turn shows no amount on the button. After it succeeds, paying hexes fly their payday and the **New turn** card opens. The log row shows the server income summary. The pip refills.
- Leave asks the question before it posts. Back does not ask, and the run is still started.
- Open battle: Play, Autobattle, Cancel attack. No End turn. After a move, Play only.
- Shop buys only keys on `rules.marketplace`. The stock rail still shows a zero for a key the shop does not sell.

Fix what the pass finds before calling the plan done. A picture that fails the distinctness list in the Pictures section is redrawn in its P task, not patched with a text label.

### U12 — Docs

Depends on: U11.

Update the map section of [campaigns_ui.md](./campaigns_ui.md) and the `CampaignMapScene` row in `site/html5Simple/SCENES.md` to the bands, the two lines, and the dock. Leave the command and ETag sections as they are.

## Order

```mermaid
flowchart TD
  F1[F1 registry]
  F2[F2 offer reasons]
  P1[P1 inventory]
  P2[P2 NA]
  P3[P3 turn and pip]
  P4[P4 session]
  P5[P5 tile]
  P6[P6 battle]
  P7[P7 overlays]
  P8[P8 registry complete]
  U1[U1 hint and message]
  U2[U2 focus]
  U3[U3 rails]
  U4[U4 hex marks]
  U5[U5 tile dock]
  U6[U6 bands and Leave]
  U7[U7 history]
  U8[U8 battle dock]
  U9[U9 panels]
  U10[U10 finished]
  U11[U11 browser pass]
  U12[U12 docs]
  F1 --> P1 --> P2
  F1 --> P3
  F1 --> P4 --> P6
  F1 --> P5 --> P7 --> P8
  F2 --> U1 --> U2
  U1 --> U3
  P1 --> U3
  P2 --> U3
  P3 --> U3
  P1 --> U4
  P5 --> U4
  U2 --> U5
  U4 --> U5
  P5 --> U5
  P7 --> U5
  U3 --> U6
  P4 --> U6
  U6 --> U7
  U5 --> U8
  U6 --> U8
  P6 --> U8
  U6 --> U9
  P1 --> U9
  U6 --> U10
  U7 --> U10
  U9 --> U10
  U8 --> U11
  U10 --> U11
  P8 --> U11
  U11 --> U12
```

P3, P4, and P5 can be written in any order after F1, as long as each change to `glyphs.js` lands by itself. U1 can start as soon as F2 has landed.

## Out of this plan

A new history route, a larger log cap, rewriting log summaries, a marketplace scene, a select control, a payout on End turn, heat on the hexes, pictures for E / N / H, and an advisor that names a hex.
