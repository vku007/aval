# New turn card, centered receipt

Status: implemented. Variant A of the New turn window. The card stays on its own heat field. The payday facts stay the same. The card sits in the vertical center, names each landed resource, and shows the gain as `+N`.

The beat stays in [campaign_end_turn_animation.md](./campaign_end_turn_animation.md). This note replaces that plan's card layout and copy. Commands stay in [campaigns_ui.md](./campaigns_ui.md).

## Why

The live card sits at `y = 46`, almost the full map width. Leave and Dig already sit in the vertical center, at most 340 px wide. The turn line `{n} Turns` repeats the map disk. Each payday is a picture and a bare number, so Stone 2 can be read as the purse.

## Locked

1. **The card stays skinned.** Own window heat field, `CampaignMapSceneNewTurn1skin.json`, white frame, light type, **OK** solid on a back highlight. No close glyph. Dim does not dismiss.
2. **The card sits in the vertical center**, the same way Leave and Dig do. Width `min(340, frame − 32)`. Height follows the content. Horizontal center of the 390×844 frame.
3. **Title stays New turn**, centered.
4. **The turn number is a heat disk**, the same `CampaignTurnDisk` as the map plate, 48 px, centered under the title. The old `{n} Turns` line goes away. Hover stays **Current turn**.
5. **Collected gains are a centered row of chips.** One chip per landed product, order stones, scissors, papers, copper, zeros omitted. Picture, then `+N`, then the display word (`Stone`, `Scissors`, `Paper`, `Copper`).
6. **Empty payday** still writes **Nothing collected**, centered, and omits the chips.
7. **Overflow** still writes `Could not carry {phrase}`, centered under the chips.
8. **OK** stays the only control.
9. The card still does not repeat the log summary, the attack pip, the purse after the grant, or a per-hex list.

## Copy

| Place | Text |
|---|---|
| Card title | New turn |
| Turn disk | `{n}` |
| Gain | `+{n}` |
| Resource name | `CampaignLabels.word` |
| Empty payday | Nothing collected |
| Overflow | Could not carry {phrase} |
| Turn disk hover | Current turn |
| **OK** hint | Close this |

`{n}` on the disk is `campaign.turns`. `{n}` on a chip is the landed count.

## Files

| File | Job |
|---|---|
| `site/html5Simple/js/campaign/hudCopy.js` | Card strings: title, turn number, `+N`, resource word, empty, overflow |
| `site/html5Simple/js/campaign/hudCopy.test.js` | Those strings |
| `site/html5Simple/js/campaign/campaign.test.js` | Receipt copy after an empty payday |
| `site/html5Simple/js/scenes/CampaignMapScene.js` | Centered rect, disk, chips, skin mount on the new rect |
| `site/html5Simple/index.html` | Bump `?v=` on `hudCopy.js` and `CampaignMapScene.js` |
| `site/html5Simple/SCENES.md` | Campaign map row names the centered card |
| `apiv2/plans/campaign_end_turn_animation.md` | Card section points here |

## Checks

`node --test site/html5Simple/js/campaign/hudCopy.test.js site/html5Simple/js/campaign/campaign.test.js`

Browser, page on port 8099, API on port 3000, skin on:

- **Next Turn**: fly-up, then a centered skinned card. Title **New turn**. Turn disk. Named `+N` chips. **OK** unlocks.
- Empty payday, if the run can reach it: **Nothing collected**, no chips.
- Overflow, if a gesture stack is full: chips for what landed, then **Could not carry**.
