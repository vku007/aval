# Campaign map popups sit above heat pictograms

Status: implemented. Heat pictograms on the campaign map were painting over popup windows. The New turn card showed the map turn disk and the attack prime on its corners. Pawn faces sit at depth 20, above the default popup depth 0.

The map stays in [campaign_map_hud.md](./campaign_map_hud.md). The New turn card stays in [campaign_new_turn_card.md](./campaign_new_turn_card.md).

## Cause

Map pictures (`CampaignTurnDisk`, attack prime, resource pictures, pawn faces) keep their display objects across `draw()`. Popup chrome is rebuilt each draw. Pawn faces use depth 20. Window skins and card chrome used depth 0. A 60 px turn disk at the left of the map and the attack prime at the right overlap the centered New turn card.

## Locked

1. Popup chrome draws at depth **100**: dim, window heat field, frame, type, buttons, and pictures that belong to the popup.
2. Map pictograms keep their current depths: default 0, pawn faces 20.
3. The same popup depth covers New turn, found, log, leave, dig, attack fee, score, and the shop visit.
4. A picture reused later on the map returns to map depth.

## Files

| File | Job |
|---|---|
| `site/html5Simple/js/scenes/CampaignMapScene.js` | Popup depth while a panel or the shop is painted |
| `site/html5Simple/index.html` | Bump `CampaignMapScene.js` `?v=` |
| `site/html5Simple/SCENES.md` | Note that map pictograms stay under the cards |

## Checks

Browser, skin on, campaign map:

- **Next Turn**: New turn card covers the map turn disk and the attack prime. Card disk and chips stay on the card.
- History log: map pictograms stay under the log.
- Dig confirm, if an owned tile can open it: dock and hex pictures stay under the card.
