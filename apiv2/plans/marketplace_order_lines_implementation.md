# Marketplace order lines — implementation

Build [marketplace_order_lines.md](./marketplace_order_lines.md) as locked after the designer review. **+** and **−** write `shopBasket`. **Buy** is not drawn. The price numeral and the copper run are the unit price. The order band sits under the price rows.

No Terraform. No server change. No new script. No new heat composite. `buy_cart` stays the commit. The basket math stays in `site/html5Simple/js/campaign/offers.js`.

## Rows

`CampaignOffers.shopRows(campaign, basket)` drops the amount map. The second argument is the basket. A missing basket is an empty order. Every current caller passes that basket and nothing else:

| Call | Now |
|---|---|
| `CampaignMapScene` `nudge`, `freshShopFocus`, `hudLines`, `drawShopPanel` | `shopRows(this.view, this.shopBasket)` |
| `campaign.test.js` | The object that used to be the stepper is the order. `shopRows(view, { stones: 2 }, {})` goes away. |

For each key in `SHOP_ORDER` that `rules.marketplace` prices:

| Field | Value |
|---|---|
| `amount` | The basket count when it is an integer ≥ 1. Otherwise 0. |
| `price`, `line`, `cost` | The unit price. The numeral, the coin count, and **Need {price} copper** share this number. |
| `cap` | 0 when the chapter is not playable, the room is under 1, or `floor(remainingCopper / price)` is under 1. Otherwise `min(room, that floor)`. |
| `canAdd` | Playable and `amount < cap`. |
| `addReason`, `reason` | Null when `canAdd`. Otherwise `finished`, then `battle_in_progress`, then `no_room` when `room < 1` or `amount >= room`, else `cannot_afford`. |
| `enabled` | Same as `canAdd`. The standing hint already reads `enabled` and `reason`. |
| `send`, `body` | `false`, `null`. |

`remainingCopper` stays `wallet − reserved + own`. `reserved` is `shopBasket.total` of the whole basket. `own` is this line's `price × amount`, so judging the next unit ignores copper this line already holds. **−** therefore frees copper for the other rows on the next `shopRows` call. Do not floor `cap` at 1. Do not clamp a stored amount down: a line already above the cap stays, `canAdd` is false, and **−** can reduce it. **OK** still posts that amount and the server still refuses a line that does not fit.

`shopBasket.stage`, `clearLine`, `total`, `commitBody`, and `coinRun` stay. `stage` with an amount under 1 still deletes the key.

## Scene

Delete `this.shopAmounts`. Delete `stageShop`. Delete `drawBuy`.

`nudge(item, delta)` reads the row from `shopRows(view, shopBasket)`, sets `shopFocus` to that row, and refreshes once.

| Tap | Result |
|---|---|
| **+** and `canAdd` | `stage(basket, item, amount + 1)` |
| **+** and not `canAdd` | Basket unchanged. The focused row fills the hint. |
| **−** and `amount >= 1` | `amount === 1` calls `clearLine`. A larger amount calls `stage` with `amount − 1`. |
| **−** at 0 | Basket unchanged. No reason is focused beyond the row already being focused. |

`openSheet('shop')`, `closeShopVisit`, and a battle clearing the sheet already set `shopBasket` to `{}`. They do not gain a second store to clear.

`drawShopPanel` keeps the 22px sentence, one reserved band the height of a catalog row, and the 44px **OK** / **CANCEL** row. `slots` stays `rows.length + 1`. Draw order inside the rect:

1. Sentence.
2. Each price row.
3. `drawShopChosen`.
4. `hideShopCopperTail`, then `raiseShopChosen`, so the receipt pictures and the total coin paint after the price coins.
5. **OK** and **CANCEL**.

`drawShopRow` no longer takes `showBuy`. From the right edge: **+**, the 24px amount, **−**. No 64px button and no 6px gap before it. The numeral is `String(row.line)` at 14px. `shopBillColumn` still measures `row.line`, which is now the unit price, so the column width does not change when the order changes. `drawShopCoins(row.line, …)` is unchanged and still calls `coinRun`.

`drawGlyph` already returns the graphics. **+** at `!canAdd`, and **−** at `amount < 1`, get `setAlpha(0.55)`. The amount text stays at full ink, including 0. No plate, no strike, no `styleUiSkinMenuButton`, no highlight on either glyph. For each row, `hideShopHighlight('buy-' + item)` runs so a holder that already has that mark does not keep a highlight with no button.

Hits:

| Target | Hover | Tap |
|---|---|---|
| **+** | **One more** when `canAdd`. Otherwise `buyLine(row)`. | `nudge(item, 1)` |
| **−** | **One fewer**, including at 0. | `nudge(item, -1)` |
| Amount | **Amount to buy** | None |
| Picture, numeral, coins, when `amount < 1` and `!canAdd` | Picture keeps the stack line. Numeral and coins keep the price line. | `focusShop(row)` |
| Picture, numeral, coins, otherwise | Stack line, or `{price} copper each` | None |

The price hover is `elementLine('price', { copper: row.price })`. Do not pass `line` and `each`. The reason overlay is `reasonOverlay(row.reason)` only when `amount < 1` and `reason` is set. A line that already holds a legal count draws no overlay.

`buyLine` stays. It still builds `{ id: 'buy', enabled, reason, cost: row.line, line: row.line }`. With `cost` equal to the unit price, a blocked **+** says **Need {price} copper**, **Not enough room**, **Chapter over**, or **Battle in progress**.

`drawShopChosen` is the same function, called after the rows. Empty basket returns immediately and the reserved band stays blank. Pictures, counts, the clear hit, and the trailing copper-plus-total stay.

The file comment at the top of `CampaignMapScene.js` describes the shop as a modal visit whose **+** and **−** write the order, with no **Buy**, the unit price as the numeral and the copper run, and the chosen goods under the price list. Bump `CampaignMapScene.js?v=60` to `?v=61` in `site/html5Simple/index.html`.

## Copy

`hudCopy.js` does not change. `{price} copper each` is already `element('price', { copper })`. The blocked reasons are already the `id: 'buy'` disabled hints. **OK** and **CANCEL** hints stay **Pay {total} copper**, **Do not buy**, and **Close**.

## Tests

`node --test site/html5Simple/js/campaign/campaign.test.js site/html5Simple/js/campaign/hudCopy.test.js`

In `campaign.test.js`, the shop test follows the new fields. The chapter fixture is unchanged: stones and papers are 3, the wallet starts at 16, stones held are 14, and an empty order still caps stones at 5.

- `shopRows(view)` gives stones `amount` 0, `line` 3, `price` 3, `canAdd` true, `cap` 5, `reason` null, `body` null.
- `shopRows(view, stage({}, 'stones', 2))` gives stones `amount` 2 and `line` 3. Papers see 6 copper reserved, so papers `cap` is 3 and `canAdd` is true.
- Staging 2 then staging 1 still replaces. `total` is 3. `commitBody` is one `buy_cart` line. Staging 0 still removes the key.
- Wallet copper 5, order `{ stones: 1 }`: `canAdd` false, `reason` `cannot_afford`, `cap` 1, `cost` 3. The empty order at that wallet still has `canAdd` true and `cap` 1.
- Stones held 23, empty order: `cap` 1, `canAdd` true. Order `{ stones: 1 }`: `canAdd` false, `reason` `no_room`.
- Stones held 24: `amount` 0, `cap` 0, `canAdd` false, `reason` `no_room`.
- Finished and battle rows: `canAdd` false, `enabled` false, reasons `finished` and `battle_in_progress`, `body` null.
- `coinRun` assertions stay, including the 3-wide run that does not stretch and the 8-coin overlap.

`hudCopy.test.js` stays. It already covers `{ copper: 6 }` → `6 copper each`, the buy disabled reasons, and the **OK** / **CANCEL** totals. No apiv2 test. No golden frames.

## Docs

- `apiv2/plans/campaigns_ui.md` shop paragraph. **+** and **−** write the order, one at a time, starting at 0. **OK** sends `buy_cart`. **CANCEL** sends nothing. The row shows the unit price as the numeral and the overlapped coins. The chosen goods and the total sit under the list. No **Buy**.
- `apiv2/plans/campaign_map_hud.md` market row. Same visit. Amount starts at 0. **+** stops at the room and at the copper the other lines have reserved, and the hint names the reason. A line at 0 that cannot grow keeps its overlay. A finished chapter shows the prices and a **+** that does not add.
- `site/html5Simple/SCENES.md` `CampaignMapScene` row. The shop sentence stays a modal visit with **OK** and **CANCEL**.

`API_DOCUMENTATION.md` stays. The cart body does not change.

## Browser

Page on port 8099, API on port 3000, a started Chapter I with copper enough for one stone and not for an 8-copper line stacked without limit.

- Open Marketplace. The sentence is on top. There is no **Buy**. Every row shows its unit price as a numeral and as copper coins. Amounts read 0. The band under the list is blank. The wallet numeral does not change.
- A price of 3 sits in a short run and does not stretch. A price of 8 overlaps inside the same slot.
- **+** on stones makes the amount 1, puts the stone and its count in the band, and shows the total. The stock rail does not change. **−** returns the amount to 0 and clears the band.
- **+** on a line the remaining copper cannot cover dims that **+**, leaves the amount, and the hint names the unit price. **−** on a line already in the order still removes one, and another row's **+** can use the freed copper.
- A full stack shows the overlay on the picture, amount 0, and **+** does not add.
- **CANCEL** closes. Stock and copper match the values from before the sheet opened.
- Open again, add two stones, press **OK**. One request, type `buy_cart`, lines `[{ item: 'stones', amount: 2 }]`. Copper drops by 6. Stones increase by 2. The sheet closes.
- Open on a finished chapter. The prices are visible. **+** does not add. **OK** closes without a request.
