# Hex tile presentation

Status: implemented.

The campaign map hexes become solid plates with a gap between neighbors. Owned land is black inside with a bright red glow, a seen fight is black, and an unavailable hex is dark glowing red. Selection is a round highlight sized to the hex. Rules, commands, and the tile view stay as they are. Where this file and [campaign_map_hud.md](./campaign_map_hud.md) disagree about how a hex is drawn, this file wins. The HUD plan still owns the bands, the dock, and the pictures.

No new route, no new scene, no new AWS resource. The client still draws only from the campaign view.

## Why this change

The live map sits on the chapter heat field. Hexes are outlines, and most of them have no fill. Owned land is a white wash at alpha `0.14`. A seen fight has no fill. An unavailable hex is a black wash at alpha `0.35`. Neighbors share one edge. Selection is a 4px stroke, the same weight as an open battle.

On a bright heat band those states collapse into one another. On a dark band they read as gray plates on black. The product picture, the mine pips, the pawn, and the king then take their contrast from whatever heat happens to sit behind the hex. A player glancing at the map cannot reliably tell owned land from a fight, or a fight from a wall.

Solid plates fix that. The heat field stays the ground. Each hex becomes a piece on that ground.

## What the player sees

Nineteen hexes, same places, same marks.

- Every hex is opaque. The heat field does not show through the plate.
- Owned land is a black inner plate with a bright red outer glow. The product picture is twice the earlier hex size, and the mine pips sit under it in light ink.
- A seen fight is a black plate. The difficulty letter, the pawn, and the king sit on that plate and stay readable.
- An unavailable hex is a dark glowing red plate. No mark. The sheet still says **Unavailable**.
- A hidden hex is a black plate with a faint stroke and no mark, so fog stays quieter than a fight.
- Neighbors no longer share an edge. A small gap of the heat field shows between them.
- The selected hex sits on a round highlight. The highlight is the size of that hex. Tapping the same hex again clears the selection and the highlight.
- A seen neighbor that can be attacked keeps a heavier stroke. An open battle keeps its own heavy stroke. Selection is the round highlight, and it does not replace those strokes.

Tap, hover, the dock, the hint, and the message stay as they are. A tap in the gap still selects the nearer hex.

## Locked

1. **Plates are opaque.** Owned, seen, blocked, and hidden fills use alpha `1`. The current owned wash, blocked wash, and fog stroke-only look go away.
2. **Four visibilities, four looks.** Owned is black inside with a bright red glow. Seen is black with a light stroke and a mark. Blocked is dark glowing red. Hidden is black with a faint stroke and no mark.
3. **Owned is bicolored.** Outer fill `#FF5A18`, inner `#000000`, stroke `#FF8A3A`, plus a hotter outer glow at twice the unavailable glow width. Light ink on the black inner.
4. **Black means `#000000`.** Light ink on that plate. The pawn and the king currently knock near-black pixels out to transparent. On a black plate that knockout hides the piece. The piece stays visible: keep a light rim, or stop knocking those pixels out while the pict sits on a black hex.
5. **Unavailable means a dark glowing red plate.** Fill `#3A0A0A`, inner glow `#6B1414`, stroke `#E05050`, plus a soft red outer glow. Alpha `1`. No mark.
6. **Fog is a black plate.** Hidden hexes fill `#000000` at alpha `1` and keep the faint gray stroke. They draw no mark.
7. **Gap is 4px between neighboring flats.** Layout size stays the current `CampaignHex.layout` size. The drawn hex shrinks so the gap appears. Neighbor centers stay where they are. The hit polygon stays the layout hex, split at the midline of the gap, so the tap target does not shrink and stays at least 48px.
8. **Marks stay inside the drawn hex.** The king pict is currently fitted at `size * 1.08` and already spills the outline. After the gap it would spill into the neighbor. Fit every hex mark to the drawn hex.
9. **Selection is one `RoundHighlight`** on the map heat field, centered on the selected hex. Radius equals the drawn hex circumradius plus the 4px gap. The selected plate shrinks by 6px so the round disk reads around that hex. The disk sits behind the plates and in front of the heat field. Heat eases from `0` to `1` while that hex is selected, and back to `0` when the selection clears. Cycling stays off, the same as a stack at its cap. One highlight only. A second selection moves it. The hit polygon stays the layout hex.
10. **Selection no longer thickens the stroke.** Attackable stays a heavier stroke. An open battle stays a heavier stroke. Those two can share a hex with the round highlight.
11. **Stroke follows the plate.** Owned land takes a bright red stroke. A seen fight takes a light stroke. An unavailable hex takes a glowing red stroke. Fog keeps the faint gray stroke. Attackable and battle thicken that same stroke.
12. **No heat stamp from the hex itself.** The map heat field stays the scene skin. The only new heat object on the map is the selection `RoundHighlight`. Hex plates are Phaser fills.
13. **Skin off still works.** If the map heat field is missing, the plates, the gap, and the strokes still draw. Selection falls back to a drawn circle of the same radius behind the hex, in the plate's contrast color.

## Draw order

From back to front:

1. Map heat field
2. Selection `RoundHighlight`
3. Hex plates and strokes
4. Hex marks: product, pips, letter, pawn, king, objective
5. Turn plate, attack control, dock, and the rest of the HUD

The payday fly-up still starts at the hex center and still uses the layout size for its rise.

## Sizes

On the 390×844 frame the current layout size is about 48.75. Keep that layout size.

| Measure | Value |
|---|---|
| Gap between neighboring flats | 4px |
| Drawn circumradius | layout size − `4 / √3` (about 2.3px smaller) |
| Hit polygon | layout hex, unchanged |
| Selection highlight radius | drawn circumradius + 4px gap |
| Owned fill | `#FF5A18` outer, `#000000` inner, alpha 1, hotter glow |
| Seen fill | `#000000`, alpha 1 |
| Blocked fill | `#3A0A0A`, alpha 1, inner `#6B1414`, red glow stroke |
| Hidden fill | `#000000`, alpha 1 |

Leave in the gutter still uses the 12px clearance test. Run that test against the drawn hex, so a smaller plate does not keep Leave out of a corner it now clears.

## Contrast on the plate

| Hex | Plate | Marks |
|---|---|---|
| Owned | black inner, bright red outer | Product picture, mine pips, and the mine ratio in light ink. Objective mark in light ink. |
| Seen | black | Letter E or H, pawn, king, and objective in light ink. The pawn and the king stay visible on black. |
| Blocked | dark glowing red | No mark. |
| Hidden | black | No mark. Faint gray stroke. |

Hover still writes the same hint. The dock pictures stay as they are: they sit on the dock, not on the hex plate.

## What does not change

- Tile view fields, fog rules, attack legality, and the unavailable rules in [tile_unavailable.md](./tile_unavailable.md)
- Band layout, dock, hint, message, shop, log, payday
- Hex coordinates, neighbor math, and the 19-cell map
- Attackable as a heavier stroke
- Tap to select, tap again to clear

## Files

| Change | Where |
|---|---|
| Drawn size, gap, and hit polygon | `site/html5Simple/js/campaign/hex.js`, `site/html5Simple/js/scenes/CampaignMapScene.js` |
| Plate fills, strokes, mark ink, mark fit | `CampaignMapScene.drawHex`, `drawOwnedMark`, `drawSeenMark` |
| Selection `RoundHighlight` | `CampaignMapScene`, same map heat field the cap lights already use |
| Leave clearance against the drawn hex | `site/html5Simple/js/campaign/layout.js` |
| Gap and hit tests | `site/html5Simple/js/campaign/campaign.test.js`, `layout.test.js` |
| Player-facing map line | `site/html5Simple/SCENES.md` |
| Hex draw rules that this file replaces | [campaign_map_hud.md](./campaign_map_hud.md) locked item 11, and the U4 hex-mark paragraph |

Bump `?v=` on every script tag this work edits.

## Done when

On Chapter I, with the map skin on:

- Owned hexes are black inside with a bright red outer glow. Seen fights are black opaque plates. Unavailable hexes are dark glowing red opaque plates. Hidden hexes are black opaque plates with a faint stroke and no mark.
- A 4px gap of heat field shows between neighbors. A tap in that gap still selects a hex.
- Selecting a hex lights a round highlight the size of that hex. Clearing the selection puts the highlight out.
- The product, the pips, the pawn, and the king stay readable on their plates, and they stay inside the drawn hex.
- An attackable neighbor still has the heavier stroke. An open battle still has its heavier stroke.
- Hex hit targets stay at least 48px. The dock, the hint, and the commands behave as they do today.

## Out of this plan

New tile states, a second selection style, heat stamped by the hex plate, changing Chapter I walls, and restyling the campaign editor map.
