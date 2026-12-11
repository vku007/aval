# Marketplace window — the order is the stepper

Follow-up to [marketplace_modal.md](./marketplace_modal.md) and [marketplace_modal_ui.md](./marketplace_modal_ui.md). The visit stays: **OK** sends one `buy_cart`, **CANCEL** sends nothing, the stock rail and the wallet move only after **OK**. Two locks from the first note are replaced. **Buy** is gone. **+** and **−** write the order.

## What the window does today

Each catalog row is the item picture, a numeral, a run of the wallet's copper picture, **−**, an amount, **+**, and **Buy**. The numeral and the coins are `price × amount`, and that amount is a stepper that starts at 1. The stepper is remembered across visits. **Buy** copies it into the basket, replacing that item's line. The chosen goods sit in a band under the sentence and above the rows. A disabled **Buy** is the black plate, the word dimmed and struck, highlight off, and the tap fills the hint with the reason.

## The sheet

Top to bottom: the sentence, the price rows, the order band, **OK** and **CANCEL**.

The sentence stays **Buy with copper. OK keeps the choice.** It is still one line, ellipsized, and it is not a second hint.

The order band is the band that used to sit under the sentence. It moves under the price list, still one catalog-row tall, still reserved while the sheet is open. Empty, it is blank, so the buttons do not jump when the first **+** lands. With lines, each chosen item is that row's picture at the row icon size and its count in the stock size, in shop order. The trailing end is one copper picture and the total, at that same size. Tapping a chosen picture clears that line. Hover on it still says **Remove from this visit**. Items that do not fit are clipped, as they are today. The band does not wrap, and it does not shrink the pictures. The row amounts remain the full order when the band runs out of width.

## The row

Left to right: item picture, the price numeral, a line of overlapped copper coins, **−**, the amount, **+**.

The numeral and the coins are the unit price from `rules.marketplace`. One coin per copper. Hover on either says `{price} copper each`. The run is the same `coinRun` as today: side by side when the coins fit, otherwise the stride shrinks so the first coin's left edge and the last coin's right edge sit on the slot, later coins painted on top. A short price stays left-aligned. It does not stretch. The slot is the gap between the numeral and **−**, the same width on every row. The width **Buy** used (64px plus the 6px gap) goes into that slot. The numeral column is the widest unit price, so it does not change when amounts change and the steppers stay aligned.

On a 390-wide map the sheet is 370 wide and the row content is 354. After the picture, a one-digit numeral, and the stepper, the coin slot is about 190. Three coins at the row icon size sit apart. Eight still overlap, looser than they did beside **Buy**.

The amount is how many of that item are in this visit. It starts at 0. The slot stays wide enough for two digits, so **+** does not shift. **+** adds one. **−** removes one. At 0, **−** does nothing. There is no second pile: the number is the line.

The stepper that lived beside the basket is gone. Opening the sheet, a successful **OK**, and **CANCEL** all start from an empty order. A battle still closes the sheet and drops it.

## Eligibility

The rules are unchanged. A line can grow while the chapter is open, no battle is in progress, the stack has room, and the next unit is payable with the copper the other lines have not reserved. This line's current amount is released before that next unit is judged, so **−** frees copper for the other rows on the same refresh. The cap is the minimum of the room and how many of this item that copper can buy, and the cap may be 0.

**+** stops at the cap. The tap still focuses the row and fills the hint. The reasons stay in the same order: chapter over, battle in progress, not enough room, not enough copper. The copper hint names the unit price, **Need {price} copper**, because the blocked action is one more item. **OK** still says **Pay {total} copper** when the order is not empty, and **Close** when it is.

When **+** can add, its hover is **One more**. When it cannot, the hover is the reason. The glyph dims. It does not grow a plate, a strike, or a highlight.

When the amount is already 0 and **+** cannot add, the reason overlay stays on the picture, and a tap on the picture, the numeral, or the coins focuses the row and shows the reason. When the amount is already a legal line and only the next **+** is blocked, the picture stays clear. **−** still removes one. At 0, **−** dims and its hover stays **One fewer**. That tap does not show an error.

A finished chapter still shows the price list. **+** does not add. **OK** and **CANCEL** both close. An empty order sends nothing.

## What stays

**OK** and **CANCEL**, the dim that does not dismiss, no close glyph, no preview on the stock rail, one atomic purchase, and at most one action point for the visit when `economyConsumesActionPoint` is on. Prices, caps, and which keys are for sale still come from `rules.marketplace`. No silver row, no gold row, no sell. The coins are still copies of the one wallet copper picture.

## Build

No server change. `shopRows(campaign, basket)` drops the separate amount map. `row.amount` is the order count, 0 when the line is absent. `row.price` and `row.line` are the unit price, so the numeral and `drawShopCoins` share one number. `row.canAdd` and `row.addReason` carry **+**. `nudge` writes the basket: below 1 clears the line, above the cap leaves it and focuses the reason. `shopAmounts`, `stageShop`, and `drawBuy` go away. The scene header and `index.html` (`CampaignMapScene.js?v=`) follow the scene. Tests in `campaign.test.js` and `hudCopy.test.js` follow the unit price, the 0 start, and a cap of 0. `coinRun` stays.

## Designer review

Reviewed against the visit, the row, and a 390-wide map. Chapter prices in the client tests are 3, 4, 8, and 12. The short ones sit apart in the widened slot. The long ones still overlap, which is the rule, and the numeral keeps the exact price when the crescents get thin.

**The coins as the running bill.** The first note locked `price × amount` so the player could see the bill before **Buy**. **Buy** is gone, and the band under the list is the bill. A row that redrew `price × amount` would show 0 coins at the start, so the price of an available resource would be missing, and every **+** would restack the coins the player is trying to read. The row shows the unit price. The band shows what this **OK** will spend.

**A coin run for the total.** The total is one copper picture and the numeral, the same pair the wallet uses for a sum. A run of every copper in the visit would pack into the same band as the chosen pictures. On this sheet four chosen lines already fill a 354-wide band. The crescents would compete with those pictures, and the numeral would still be what the player trusts. The overlapped coins belong to the unit price, where the count is the price itself.

**The order above the list.** That placement made the receipt the first thing in the window, which matched a **Buy** that staged a hidden stepper. **+** now writes the order in place, so the catalog is the work and the summary belongs under it, next to **OK**. The sentence stays on top. It is far from the button on a seven-row sheet. That distance is accepted: moving it down would put a sentence, the order, and the buttons in one stack, and the **OK** hint still says **Pay {total} copper** at the moment of the spend. The sentence is what tells the player that **+** has not spent anything yet.

**+ spends immediately.** Rejected. The wallet and the stock rail stay on the server inventory for the whole visit. If they moved on **+**, **CANCEL** would look like a refund. The order band is the pending deal.

**A struck plus.** The strike and the black plate belonged to the word **Buy**. A line through a 32px plus reads as a damaged glyph, and a plate would make **+** a second commit button beside **OK**. A blocked **+** dims, takes the tap, and the hint says why. It does not highlight.

**An overlay on a line the player already holds.** Rejected. The overlay means the line cannot enter the order. Once the amount is a legal count, the picture stays bright and only **+** dims. **−** still works.

**Blank instead of 0.** A blank amount looks like a missing label. The empty band is the "nothing chosen" signal. The 0 is the control's value, in the same ink as the price. Only **−** dims at 0.

**Remembering the old stepper.** Rejected. That number used to be a draft **Buy** had not taken. It is the order now. Reopening the sheet on a remembered 2 would show two items the visit does not have. Open, **OK**, and **CANCEL** start empty.

**+ adds on top of the line.** Rejected, for the same reason as a second **Buy**. The stock does not move, so a second pile would have nowhere to be seen except a number that no longer matches either pile. The amount is the line. The band's clear, or **−** down to 0, removes it.

**Wrapping the order band.** Rejected. A second row would push **OK** when the fifth item lands. Clipping keeps the buttons still. The amounts on the price rows are the complete order.

**One point per line, a partial save, a dim hole, heat coins.** Unchanged from the first note, and still rejected for the same reasons.

Locked for the build: unit price as a numeral plus overlapped copper in the slot **Buy** leaves behind, **+** and **−** as the only way to change a line, eligibility on **+**, the order band under the price list with one copper and the total, and one atomic purchase on **OK**.
