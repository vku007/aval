# Marketplace window look — implementation

Build [marketplace_modal_ui.md](./marketplace_modal_ui.md) in `CampaignMapScene.js`. No server change, no new script, no new heat composite. The visit (`buy_cart`, basket, **OK**, **CANCEL**) stays.

## Coins

`prepareShopCopper(size)` keeps one `ResultResourcePicture` for `copper`, the picture the status row uses. Its own image stays hidden. `placeShopCopperCopy(x, y, size)` adds a Phaser image on that picture's texture, so every coin in the line is the same face and only one heat field is painted. `update` ticks that one picture. Copies past the cursor are hidden. Closing the sheet releases the picture and the copies.

`drawShopCoins` still calls `coinRun`. It places a copy at each stride and brings each later copy to the top. The glyph coin is not used.

## Disabled Buy

`drawBuy` for an enabled row is unchanged: menu fill, knocked-out word, highlight on.

A disabled row fills the same black plate, strokes the white edge, and draws **Buy** on the plate at 0.55 alpha with one line through the word. It does not call `styleUiSkinMenuButton`. `hideShopHighlight('buy-' + item)` still runs. The tap still focuses the row and fills the hint.

## Sheet

`drawShopPanel` reserves a 22px sentence and one band the same height as a catalog row, both above the rows. The sentence is **Buy with copper. OK keeps the choice.**, one line, ellipsized to the sheet width.

The band is blank when the basket is empty. With lines, each chosen item is `placeShopReceipt` at the row icon size, count at 19.5 (11 when the icon is 16 or under), shop order. The trailing end is one shared copper copy plus the total at that same size. Tapping the picture and count still calls `clearShopLine`. The old 36px receipt under the rows is removed, so the sheet does not keep two bands.

## Check

Reload `CampaignMapScene.js` (`?v=` bumped). On a started Chapter I:

- The price coins match the wallet copper picture. A price of 8 overlaps. A price of 3 does not stretch.
- Staging until an 8-copper row cannot be paid leaves that **Buy** on a black plate, word struck and dim, highlight off. Copper and stones on the map stay put.
- The sentence is on top. The chosen stone, its count, and the copper total sit under the sentence.
- **CANCEL** closes with the wallet unchanged. **OK** spends the copper once.
