# Marketplace window — implementation

Build [marketplace_modal.md](./marketplace_modal.md) as locked after the designer review. The shop on `CampaignMapScene` stages a basket locally. **OK** sends one `buy_cart` action. **CANCEL** sends nothing. The bill is a numeral and one copper glyph per copper, overlapped into a fixed slot. **Buy**, **OK**, and **CANCEL** reuse the menu-button fill and `UiBackHighlighter` on the shop window field.

No Terraform. No new heat composite. No new script tag. The basket math stays in `site/html5Simple/js/campaign/offers.js`, which the page already loads. The server gains one action and applies it in the existing `act` save.

## Command

Keep `{ type: 'buy', item, amount }`. The window does not send it.

Add `{ type: 'buy_cart', lines: [{ item, amount }, ...] }` to the campaign action union in `apiv2/src/application/dto/campaign/campaignSchemas.ts`.

| Rule | Refusal |
|---|---|
| `lines` length 1 through the shop-order length (7) | `400` |
| `amount` positive integer | `400` |
| Duplicate `item` | `400` |
| Key absent from `rules.marketplace`, or not an item key | `400`, same words as buy |
| Any line's amount above that item's room | `400`, `Not enough room for <item>` |
| Sum of `price × amount` above the wallet, or not a safe integer | `400` |
| `economyConsumesActionPoint` and no action point | `400`, `No action point` |
| Battle open, or the run not started | The same conflicts buy already throws |

`Campaign.buyCart(lines, now)` checks every line against the current inventory before it branches. It then spends one economy point when the flag is on, debits the total copper once, credits every line, and appends one `purchase` log row per line in shop order. The summary stays `${amount} ${item}`. A thrown check writes nothing.

`CampaignService.act` handles `buy_cart` beside `buy`. One `users.save`, one new ETag.

Do not loop `Campaign.buy`. Each call spends an economy point and writes its own log inside a state the service would have to save between calls. A failure on the second line would leave the first line committed.

## Client basket

`CampaignOffers.shopRows(campaign, amounts, basket)` gains the basket. Absent basket behaves as today, except a row no longer carries a post body. **Buy** is a local stage.

For each row, other lines reserve their copper and their own room. This row's previous staged amount is released before the new amount is judged, so a smaller **Buy** fits. The stepper caps at the remaining room and at `floor(remainingCopper / price)`. `enabled` is false when the run is finished, a battle is open, the room is under 1, or the line costs more than the copper left. Those reasons stay `finished`, `battle_in_progress`, `no_room`, and `cannot_afford`.

`CampaignOffers.shopBasket` is the pure edit surface the scene calls:

| Call | Result |
|---|---|
| `stage(basket, item, amount)` | Copies the basket with that item set to `amount`. Amount under 1 removes the item. |
| `clearLine(basket, item)` | Copies the basket without that item. |
| `total(campaign, basket)` | Sum of `price × amount` for keys in the basket that are for sale. |
| `commitBody(campaign, basket)` | `null` when nothing is staged. Otherwise `{ type: 'buy_cart', lines }` in `SHOP_ORDER`, one line per staged item. |
| `coinRun(count, slot, diameter)` | `{ diameter, stride, count }`. `count` is the full bill. Every coin is drawn. `diameter` is the requested size, or `slot` when one coin is wider than the slot. `stride` is `diameter` when `count × diameter` fits. Otherwise `stride` is `(slot − diameter) / (count − 1)`, which is the overlap. `count` under 1 returns a zero run. |

The scene holds `this.shopBasket`. `openSheet('shop')` from a closed sheet clears it and opens. `openSheet('shop')` while it is open does nothing, so the session button cannot toggle the visit away once the dim covers it. **CANCEL** and a successful **OK** clear it and set `sheet` to null. A failed **OK** keeps it.

`drawStock` and `drawStatus` keep reading `view.inventory` only.

## Sheet

`drawShopPanel` runs after title controls, so the dim is the top interactive layer. `drawDim(null)` swallows the tap and does not call `closePanel`. The close glyph is removed.

The rect grows by a 36px receipt row and a 44px button row. `shopClearance` is unchanged, so the sheet still opens under the stock.

`drawShopRow` places the bill numeral (`row.line`), then `coinRun(row.line, slot, icon)` copper glyphs (`drawGlyph('coin', …, { filled: true, fillColor: 0xB87333 })`). The slot is the gap from the end of the numeral to the minus control, and it is measured the same way on every row. Coin `i` is drawn at `x + i × stride`, and each coin is brought to the top as it is drawn so the rightmost coin stays whole. Hover on the numeral and the coins says `{line} copper, {price} each`.

`drawBuy` builds the same container shape `button()` builds (`buttonBg`, `buttonText`, `buttonWidth`, `buttonHeight`). When the row is enabled and `paintingShop` is set, `styleUiSkinMenuButton` fills it and `placeWindowHighlight('shop', 'buy-' + item, 'Buy ' + item, btn)` arms the highlight. When the row is disabled, the gray plate from `button()` stays, and an existing `buy-<item>` highlight is hidden. A finished chapter draws no **Buy** and hides those highlights.

The receipt walks the basket in `SHOP_ORDER`: picture, staged count, a clear hit. The total numeral sits at the trailing end. An empty basket leaves the row blank.

**OK** and **CANCEL** go through `button()` while `paintingShop` is set, with highlight keys `ok` and `cancel`, the same way Leave places `placeLeaveHighlight`. Hints come from `CampaignHudCopy`: Pay {total} copper, Do not buy, or Close, as the design table says.

`commitShop` posts `commitBody` once through the existing `campaignClient.act` path and `applyCommand`. It does not call `post` in a loop. Busy blocks a second **OK**. Success closes the sheet. A `400` sets `errorText` and leaves the sheet and the basket. A `412` reloads and drops the basket with the sheet, because the wallet underneath may have changed. Other errors use `onCommandError`.

## Tests

`site/html5Simple/js/campaign/campaign.test.js`

- A basket of 2 stones at 3 copper makes papers see 6 fewer copper.
- Staging 2 then staging 1 replaces. The total is one line, not 3.
- `commitBody` is `{ type: 'buy_cart', lines: […] }` in shop order, and `null` for an empty basket.
- `coinRun(3, 120, 22)` returns count 3 and stride 22. The run is 66 wide and does not stretch.
- `coinRun(8, 120, 22)` returns count 8 and stride `(120 − 22) / 7`. No coin is dropped.
- `coinRun(72, 80, 22)` returns count 72 and stride `(80 − 22) / 71`.
- `coinRun(4, 10, 22)` drops the diameter to 10 and still returns count 4.
- A finished row still has no **Buy** enable and no commit line of its own.

`site/html5Simple/js/campaign/hudCopy.test.js`

- Enabled **Buy** hint stays `{line} copper`.
- The price hover is `9 copper, 3 each` when the line is 9 and the each-price is 3.
- **OK** hint is `Pay 9 copper` when the total is 9, and `Close` when the basket is empty.
- **CANCEL** hint is `Do not buy` when the basket has a line.

`apiv2/src/domain/campaign/Campaign.test.ts`

- Two lines, one branch: copper debited once, both items credited, two `purchase` rows, one action point spent when the flag is on, zero points when it is off.
- The second line overdraws copper: throw, and the campaign object is unchanged.
- Duplicate item throws.
- A room failure on the second line throws before either credit.

`apiv2/src/application/services/CampaignService.test.ts`

- `buy_cart` returns one new ETag and the bought view.
- A refused cart returns `400` and the stored campaign still matches the ETag that was sent.

`node --test site/html5Simple/js/campaign/campaign.test.js site/html5Simple/js/campaign/hudCopy.test.js` and the apiv2 campaign tests. No golden frames: stamp math does not change.

## Docs

When the code lands:

- `apiv2/API_DOCUMENTATION.md` — the `buy_cart` body next to the existing buy example, and the refusal that writes nothing.
- `apiv2/plans/campaigns_ui.md` shop paragraph — **Buy** stages, **OK** sends `buy_cart`, **CANCEL** sends nothing, the price is the numeral plus the coin line.
- `apiv2/plans/campaign_map_hud.md` U9 market row — the same visit. Drop "Buy posts `{ type: 'buy', item, amount }`".
- `site/html5Simple/SCENES.md` `CampaignMapScene` row — the shop is a modal visit with **OK** and **CANCEL**.
- The file comment at the top of `CampaignMapScene.js` — the shop clause says modal, **OK** / **CANCEL**, no close glyph, basket until **OK**.

## Browser

Page on port 8099, API on port 3000, a started Chapter I with copper enough for one stone line and not for an unbounded stack.

- Open Marketplace. The dim covers Back and the map. Tapping the dim leaves the sheet up. The wallet numeral does not change.
- Amount 1 shows the numeral 3 or 8 and that many coins. Raising the amount keeps every coin inside the same slot, overlapped, and the numeral matches `price × amount`.
- **Buy** is a solid plate with a back highlight. Pressing it does not change the stock rail. The receipt shows the picture, the count, and the copper total.
- **CANCEL** closes. Stock and copper match the values from before the sheet opened.
- Open again, stage two stones, press **OK**. One request, type `buy_cart`. Copper drops by 6. Stones increase by 2. The sheet closes.
- Stage a line the wallet cannot cover. **Buy** is the gray plate, with no highlight, and the hint names the missing copper.

## Architect review

Reviewed against the locked design, the current `post` / ETag path, and `Campaign.buy`.

**Sequential `buy` calls.** Rejected, including a client loop that stops on the first error. `post` saves on each success. A `400` on the second line would leave the first line in the stored campaign, and **CANCEL** could no longer restore the opening inventory. One `buy_cart` in one `users.save` is the visit. The old `buy` action stays for the tests and the service path that already ship. The window does not call it.

**Reusing `Campaign.buy` inside `buyCart`.** Rejected. `buy` calls `spendEconomyPoint` and appends a log row on every invocation. Folding three buys would spend three points on a chapter that enables the flag, which the design forbids. `buyCart` checks the whole cart, then branches once. The log still has one `purchase` row per item so the history panel needs no new picture map.

**Optimistic stock.** Rejected again at the code boundary. `drawStock` and `drawStatus` take counts from `view.inventory`. The basket is an argument to `shopRows`, the receipt, and `commitBody` only. A redraw cannot leak staged counts into the rail.

**Dropping coins to fit.** Withdrawn. `coinRun` returns the full count. Overlap is the stride, and the diameter shrinks only when a single coin is wider than the slot. The marks stay the copper glyph. One `HmCoin` per copper would put a full stack of composites on the window field that already hosts the frame and the highlights, and stamp math would move. Glyphs overlap by paint order and stay out of the golden frames.

**Highlight lifetime.** `placeHeatHighlight` already reuses `marks[key]` across redraws. Keys are `buy-<item>`, `ok`, and `cancel`. A disabled **Buy** must hide `buy-<item>` rather than leave the previous visit's highlight under a gray plate. Hiding is part of the task, not a follow-up.

**Draw order.** Today `drawPanels` runs before `drawTitleControls`, so Back sits above the dim and the sheet is not modal. Drawing the shop after the title controls is required. Other sheets stay where they are.

**Toggle close.** `openSheet` toggles. Once the dim covers the Marketplace button the toggle is unreachable, but a second `openSheet('shop')` would still drop the basket if some other caller fired it. While the sheet is open, that call does nothing. Only **OK** and **CANCEL** close it.

**Empty `buy_cart`.** The schema refuses an empty `lines` array. The client sends `commitBody`, which is `null` when the basket is empty, and **OK** closes locally. The server never sees an empty cart.

**412.** Reloading onto a view the basket was not priced against, then leaving the basket in place, would let **OK** send a cart the player priced on stale copper. Drop the basket and the sheet on `412`. A `400` is the opposite: the server wrote nothing, so the basket is still the right cart to edit.

Locked for the build: one `buy_cart` save, `buyCart` does not call `buy`, basket math in `offers.js`, every copper of the bill drawn as an overlapped glyph in a fixed slot, shop drawn last, and no stock preview.
