# Marketplace window — look

Follow-up to [marketplace_modal.md](./marketplace_modal.md). The visit stays: **Buy** stages, **OK** sends one `buy_cart`, **CANCEL** sends nothing. Four changes to the sheet.

## Coins

The price line uses the copper picture from the campaign wallet, the same face `ResultResourcePicture` draws for `copper` on the status row. That face is the copper coin from the outcome scene, clipped to a circle. The flat glyph coin goes away.

One picture is painted. Each coin in the line is that picture placed again. They glisten together because they share the face. A bill of dozens of coins does not start dozens of heat fields.

Overlap is unchanged. The slot stays fixed. Centers are one diameter apart when the coins fit. Otherwise the stride is `(slot − diameter) / (count − 1)`. Later coins paint on top, left to right. The numeral is still `price × amount`. Hover stays `{line} copper, {price} each`.

## Disabled Buy

A disabled **Buy** is the same button as an enabled one: the black plate and the white edge. It does not become a gray rectangle.

The back highlight under it is off. The word **Buy** stays, drawn on the plate, dimmer than an enabled **Buy**, with a single line through the word. The letters are not knocked out, so a dark field does not swallow them. The button still takes the tap and fills the hint with the reason. It does not stage.

An enabled **Buy** is unchanged: menu fill, knocked-out word, highlight on.

## The top line

One sentence sits on the top of the sheet, above the rows, in the same light text as the rest of the map:

**Buy with copper. OK keeps the choice.**

It is one line. A narrow window ellipsizes it. It does not scroll, and it is not a second hint. The hint line still names the control under the pointer.

## What was chosen

The chosen goods sit in a band directly under that sentence, above the catalog rows, so they are the first thing in the window after the sentence. The band is one stock-row tall and is reserved while the sheet is open, so the catalog does not jump when the first **Buy** lands.

Empty, the band is blank.

With lines, each chosen item is the same picture the row uses, at that row's icon size, with its count in the stock size (the size the wallet uses for a count), in shop order. The copper this **OK** will spend is the wallet's copper picture and the total, at that same size, on the trailing end of the band. Tapping a chosen picture still removes that line. Hover on it still says **Remove from this visit**.

A chosen line is not also badged on its catalog row. The band is the stress. The catalog row keeps the amount the next **Buy** would set.

## What stays

Prices, the stepper, the receipt's clear, **OK** and **CANCEL**, the dim that does not dismiss, and the rule that the stock rail changes only after **OK**.
