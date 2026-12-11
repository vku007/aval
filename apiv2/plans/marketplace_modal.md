# Marketplace window

The marketplace on `CampaignMapScene` becomes one visit. The player stages lines with **Buy**, then **OK** writes the inventory once. **CANCEL** writes nothing. The price of the current amount is a numeral and a row of copper coins, overlapped so every coin stays inside the slot. **Buy**, **OK**, and **CANCEL** are solid buttons on back highlights.

No change to what copper buys, to stack caps, or to the rule that the marketplace does not buy from the player. Chapter I prices stay 3 copper for stones and papers, and 8 copper for the two NA effects that are for sale.

## What the window does today

The shop is a dim sheet under the stock rail. A tap on the dim, or the close glyph, dismisses it. Each row is the item picture, the unit price as a 14px numeral, minus, an amount that starts at 1, plus, and **Buy**. **Buy** posts `{ type: 'buy', item, amount }` on that tap. Copper leaves the wallet and the items arrive before the player has confirmed the visit.

An enabled **Buy** is a stroked rectangle with no fill, so the heat field shows through it. A disabled **Buy** is a gray plate. The payable total, `price × amount`, appears only in the hint.

Title controls are drawn after the sheet, so Back and History can still take a tap while the shop is open.

## The visit

Opening Marketplace starts an empty basket. Amounts the player already set on the steppers stay. The basket is not kept across visits: it clears when the sheet opens, when **OK** succeeds, and when **CANCEL** closes the sheet.

| Control | Result |
|---|---|
| **Buy** on a row | Sets that item's staged amount to the stepper value. A second press with the same stepper keeps that amount. It does not add a second pile. |
| Stepper | Still starts at 1 and still stops at the room in the stack. It does not post. |
| Receipt clear, one line | Drops that item from the basket. The stepper stays. |
| **OK**, basket empty | Closes the sheet. No request. |
| **OK**, basket has lines | Sends the whole basket as one purchase. The sheet stays up and busy until the answer. On success it closes, and the stock rail and the wallet draw the returned view. |
| **CANCEL** | Drops the basket and closes. Copper, items, and action points stay as they were when the sheet opened. |
| Dim layer | Takes the tap and does not close the sheet. |
| Close glyph | Gone. |

The stock rail and the wallet keep drawing the server inventory for the whole visit. **Buy** does not paint a preview onto them. The receipt inside the window is how the player sees the pending deal. A preview that matched a real purchase would make **CANCEL** look like a refund, and the rail would no longer be a reliable reading of what the player holds.

While the sheet is open, the map, the dock, the session row, Back, and History do not take taps. The dim still covers the stock and the wallet. At 0.45 black they stay readable, which is why the sheet sits under the stock rail. There is no hole in the dim.

A battle still closes the sheet. A finished chapter still shows the price list and no **Buy**. **OK** and **CANCEL** both close that list. An empty basket and a finished chapter send nothing.

## The row

Left to right: item picture, the price numeral, a line of copper coins, then minus, the amount, plus, and **Buy**.

The numeral and the coins are the same price: `price × amount`, the copper this **Buy** would spend. One coin per copper. Hovering either says `{line} copper, {price} each`. The **Buy** hint stays `{line} copper`.

The coin slot is the gap between the numeral and the minus control. It is the same width on every row, so the steppers line up. Coin diameter is the row's icon size. The run is left-aligned in the slot.

| Room in the slot | Placement |
|---|---|
| The coins fit side by side | Centers are one diameter apart. Spare room stays empty on the right. Three coins do not stretch across a slot built for a longer bill. |
| The coins would run past the slot | Every coin is still drawn. The stride shrinks to `(slot − diameter) / (count − 1)`, so the coins overlap. The first coin's left edge and the last coin's right edge sit on the slot. |
| One coin is wider than the slot | That coin's diameter drops to the slot width. The count does not drop. |

Later coins paint on top of earlier ones, left to right, so the rightmost coin is whole and the ones under it show as crescents. A short bill is a short row of coins. A long bill fills the same slot and packs tighter. The numeral keeps the exact count when the crescents get thin.

The marks are the wallet's copper coin, filled `#B87333`. They are not heat coins. A full stack is dozens of coins on one row, and the shop field is already the frame and the highlights.

## Buttons

**Buy**, **OK**, and **CANCEL** use the main-menu button fill: a solid black plate with the word knocked out in white, and a back highlight on the shop window's heat field. An enabled **Buy** is not a transparent stroke.

A disabled **Buy** is an opaque gray plate. It has no highlight, so it does not invite a tap. The reasons stay the ones the hint already speaks: not enough copper, not enough room, chapter over, battle in progress.

**OK** and **CANCEL** sit on the bottom of the sheet, equal width, the same pair Leave uses. **OK** is the left button.

| Basket | **OK** hint | **CANCEL** hint |
|---|---|---|
| Empty | Close | Close |
| One or more lines | Pay {total} copper | Do not buy |

The label stays **OK** in both cases, matching Leave. The receipt and the hint carry the spend, so a player who only meant to close still sees the total on the button they are about to press.

## The receipt

One row is reserved above the buttons so the sheet does not jump when the first line is staged. Empty, the row is blank. With lines, each staged item is its picture and its staged count, in shop order, and the copper **OK** will spend is a numeral at the end of the row. Each staged item can be cleared on its own.

Affordability and room count the other staged lines. Staging stones for 6 copper leaves that 6 unavailable to papers. The stepper on a row stops at the room for that item and at the copper the other lines have not already reserved. Replacing a staged amount releases the previous reservation first, so lowering the stepper and pressing **Buy** again reduces the visit.

## One purchase

**OK** is one transaction. Every staged line is bought together, or none of them are. A failure leaves the sheet open, the basket as the player staged it, and the inventory as it was. The player can change the basket and press **OK** again, or press **CANCEL** and leave with the same inventory they opened with.

A visit spends at most one action point, and only when the chapter's `economyConsumesActionPoint` is on. Chapter I leaves that flag off, so a cart of several lines spends no point. It does not spend one point per line. The history log still gets one `purchase` row per item, with the same summary shape a single buy writes today (`2 stones`), so the log does not need a new picture.

## What stays

Prices, caps, and which keys are for sale still come from `rules.marketplace`. The client does not hardcode Chapter I's 3 and 8. No silver row, no gold row, no sell. The single buy command remains a legal action. This window does not send it one line at a time.

## Designer review

Reviewed against the visit, the row, and Chapter I's prices (3 and 8) on a 390-wide map.

**Unit coins versus the payable total.** Showing only the each-price hides the bill the player is about to stage. The numeral and the coins are `price × amount`. Overlap keeps that whole count in a fixed slot, so a longer bill packs tighter instead of growing the row or dropping coins. Side-by-side spacing stays when the count fits. The each-price stays in the hover (`{line} copper, {price} each`).

**Buy adds a second pile.** Rejected. The stock rail does not move when **Buy** is pressed, so a double tap would stage twice with no picture of the first pile except a number in the receipt. **Buy** replaces that item's staged amount. Clearing one receipt line, or **CANCEL**, is how a pile leaves the visit.

**OK on an empty basket.** It closes. Otherwise the player would be stuck in a modal with nothing to buy and no close glyph. The hint says Close when the basket is empty and Pay {total} copper when it is not, so the same label does not hide a spend.

**No preview on the stock rail.** The rail is visible through the dim and is the player's reading of what they hold. Painting the basket onto it would make **CANCEL** look like the game took the items back. The receipt is the pending deal. The rail changes only after **OK** returns a new view.

**Dim hole over the stock.** Rejected. A hole would let the stock take taps and the sheet would no longer be modal. The existing 0.45 dim leaves the pictures readable.

**Heat coins for the price.** The wallet's copper mark, repeated, is the coin the player already reads as copper. Overlap is a paint order on those marks. A glisten coin per copper would mount dozens of composites on the window field that already holds the frame and the highlights.

**Disabled Buy still highlighted.** Rejected. A pulsing highlight on a control that will not fire reads as pressable. The gray plate removes the transparent hole. Only an enabled **Buy** gets the menu fill and the highlight.

**One point per line.** Rejected. The player confirmed one visit. If a later chapter spends an action point on the economy, that visit spends one point, not one per item.

**Partial save.** Rejected. If the first line stuck and the second failed, **OK** would have changed the inventory on a visit the player believes failed, and **CANCEL** could no longer restore it. The purchase is all of the lines or none.

Locked for the build: replace-on-Buy, the bill as a numeral plus every copper drawn as an overlapped coin in a fixed slot, receipt instead of a stock preview, solid **Buy** with a highlight only when enabled, dim that does not dismiss, and one atomic purchase on **OK**.
