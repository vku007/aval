# Campaign inventory caps

Status: implemented.

The player's campaign purse accepts every stone, scissors, paper, NA effect, and NT effect it is given. Income, a dig, a search, a purchase, and a victory reward all add without a ceiling. Battle storage tables already stop at 24 items, 8 NA, and 6 NT. A fee attack moves the whole purse into that match, so a purse above those tables does not fit the grids.

This plan stores a cap for each item stack on the chapter rules, copies it onto the run at start, and enforces it when items are gained. The campaign editor shows the seven numbers. Chapter I writes the defaults below, so a new Chapter I run plays as it does until a stack fills. Coins stay uncapped. Garrison stock stays uncapped.

## Defaults

Each NA stack has its own cap of 8. Stone NA, scissors NA, and paper NA are separate items, and each battle NA table holds 8. The 8 is not one shared pool.

| Stack | Default | Battle table |
|---|---|---|
| `stones` | 24 | items 4×6 |
| `scissors` | 24 | items 4×6 |
| `papers` | 24 | items 4×6 |
| `NA_effect_stone` | 8 | NA 2×4 |
| `NA_effect_scissors` | 8 | NA 2×4 |
| `NA_effect_papers` | 8 | NA 2×4 |
| `NT_effect` | 6 | NT 2×3 |

## Decisions

1. **Only the player's campaign item stacks are capped.** Gold, silver, and copper are not. A garrison, a defender kit, and a battle row are not. The match grids stay a scene setting. This plan does not change `BlitzGameScene`.

2. **The seven numbers live in one rules object, `inventoryCaps`.** Keys are the item keys. A chapter can raise stone NA without raising paper NA. A missing object, or a missing key, uses the default for that stack. That covers a run saved before this change, and a chapter file that omits the object.

3. **Each stored value is an integer >= 0.** No upper bound. `0` means the purse cannot hold that stack. A fraction, a negative number, or a key that is not an item key fails the schema.

4. **A stack already above its cap is left alone.** An older save can hold 30 stones. Load does not throw the extra away. Further credits add nothing to that stack until it is spent down to the cap. Returns of items that just left the purse are not credits. See below.

5. **Chapter I writes these defaults and stays on ruleset 2.** The start stack is 6 stones and 1 stone NA, under the caps. The pace score does not read item counts. Editing a cap later is a rules change. The editor's existing warning still fires when `rulesetVersion` stays put.

6. **A run keeps the copy it started with.** Editing `chapter-i.json` does not change an open instance.

7. **The battle simulator does not track the purse.** No simulation input change.

## What is kept, what is refused, what is lost

`room` for a stack is `max(0, cap - current)`. Stock already above the cap has room 0.

**Returns are not capped.** They put back items that just left this purse. A fee attack empties the item stacks. A wager attack removes the kit. A refund or the leftovers of that stake must be able to restore an old save that was already over the cap. Currencies on those returns are unchanged.

- Battle leftovers use the uncapped add.
- A refund of an open attack, and a refund of a broken battle, use the uncapped add.

**New items follow the cap.**

| Source | When it does not fit |
|---|---|
| Buy | Refuse the whole purchase. The player named a count. Nothing is spent, and no action point is spent. `400` with `Not enough room for <item>`. |
| Dig of stones, scissors, or papers | Refuse when `room` is below the yield. The yield is on the button, so a partial dig would charge for stones the purse will not take. Nothing is spent. `400` with `Inventory full`. A copper dig is never refused for this. |
| End turn income | Take `min(yield, room)` of each item product. Copper income is a currency and is all kept. The turn always ends. |
| Search | Take what fits of each item. Coins are all kept. The stash is still found. The player could not see the pile before paying. |
| Victory reward | Leftovers return first, uncapped. The reward is then capped. A win still captures the tile. |

Lost items are discarded. They are not stored on the tile and they are not paid back. The log and the action result name them.

A credit of several stacks clamps each stack on its own. One full stack does not block another stack in the same grant.

## Where the numbers live

| Place | Shape |
|---|---|
| `chapter-i.json` `rules.inventoryCaps` | The seven defaults |
| Stored instance `rules` | The same object, copied at start. Absent on an older save. |
| Instance view `campaign.rules` | The seven integers, filled from the defaults when the stored rules omit any of them |
| Player inventory | Unchanged shape. Counts may sit above a cap only on a save that already did. |

`economyConsumesActionPoint` and `actionPointsPerTurn` stay off the view, as they do now.

## Server

`StoredRules` in `Tile.ts` gains an optional `inventoryCaps`. Each field is optional.

`rulesSchema` in `ChapterSettingsSchema.ts` accepts `inventoryCaps` as an optional strict object. Each item key is an optional integer >= 0. A file that omits the object still parses.

One reader, used by the view, the purse, and the chapter check:

```ts
inventoryCapsOf(rules) -> {
  stones: 24,
  scissors: 24,
  papers: 24,
  NA_effect_stone: 8,
  NA_effect_scissors: 8,
  NA_effect_papers: 8,
  NT_effect: 6
}
```

A present integer >= 0 is kept. Anything else uses the default for that stack. Put it next to `turnCapsOf`.

`publishedRules` adds the resolved object.

`CampaignInventory` gains a capped credit that returns the next purse, what was kept, and what was lost. The existing `creditItems` and `addStack` stay uncapped and remain the path for leftovers and refunds. `buy` checks room before it spends. `dig` checks room for an item product before it spends. `endTurn`, `search`, and the victory reward use the capped credit. Copper, silver, and gold never pass through it.

Search already returns `found` as the stash. That stays the pile that was discovered. Add `lost` when any item did not fit: `{ items: { stones: 2 } }`. Omit `lost` when nothing was lost. The purse on the campaign view is what was kept.

Battle `reward` on the outcome becomes what landed in the purse, not the tile's full grant. Add `lost.items` when the grant was cut. A victory that fits omits `lost`. A defeat has no reward and no `lost`. Leftovers are not listed as lost.

Log summaries keep today's phrase and append the loss when there is one: `3 stones (2 lost)`. A search log stays the discovered pile, plus the same tail when items were dropped.

Chapter check, error `inventory-over-cap`: each starting stack must be <= `inventoryCapsOf` for that key. The path is `startingInventory.items.<key>`. A start at 30 stones does not load. Rewards, stashes, and defender kits may be larger than the cap. A single reward or stash line larger than that stack's cap is a warning `reward-over-cap` or `stash-over-cap`, because an empty purse still cannot hold it. A smaller line is quiet: it fits when there is room.

`ChapterDefinitionBuilder` clones `settings.rules`, so the definition picks the object up. Refresh `chapter-i.definition.json` so `CHAPTER_I` still deep-equals that fixture.

## Map

The instance view is enough for the client. No new command field.

Inventory lines show the cap: `Stone 6/24`. A surplus from an old save shows `Stone 30/24`. Coins stay a bare count.

Shop amounts stop at the remaining room. A row with room 0, or a price the purse cannot pay, stays disabled. The server still refuses a buy past the cap.

A dig of stones, scissors, or papers is disabled when room is below the yield. The label is `Dig · inventory full`. The server still refuses that dig. A copper dig is unchanged.

Search stays available whenever the player can pay. The found notice keeps the discovered pile. When `lost` is present it adds a line `Could not carry 2 Stone`.

The victory notice uses the landed reward. When `lost` is present it adds `Could not carry …`.

## Editor

`RulesPanel` gets an **Inventory caps** group under the turn caps:

| Label | Key | Start |
|---|---|---|
| Stones | `stones` | 24 |
| Scissors | `scissors` | 24 |
| Papers | `papers` | 24 |
| Stone NA | `NA_effect_stone` | 8 |
| Scissors NA | `NA_effect_scissors` | 8 |
| Paper NA | `NA_effect_papers` | 8 |
| NT effect | `NT_effect` | 6 |

Each control is an `IntField` with `min` 0. Commit sends `setRules` with `inventoryCaps` set to the resolved seven numbers and that one key changed. No new action type. Starting amounts stay on the Inventory panel. A start stack over the cap shows up in the problems list.

`writeRules` appends `inventoryCaps` after `maxPaperPerTurn`, using `inventoryCapsOf`, so an imported file that omitted it exports the seven defaults. Key order inside the object is `ITEM_KEYS` order. Key order of the existing rules stays. A load of today's `chapter-i.json` after this change, exported with no edits, matches the file bytes.

## Docs

Update when the code lands:

- `campaigns.md` — Chapter I rules list `inventoryCaps` and say a stored run without them plays at 24, 24, 24, 8, 8, 8, and 6. Income, dig, search, buy, and the victory reward follow the room rule. Leftovers and refunds do not.
- `campaigns_api.md` — the published `rules` list includes `inventoryCaps`. Buy and dig name the two `400` messages. Search may include `lost`. A victory `reward` is what landed.
- `API_DOCUMENTATION.md` — the campaign instance view lists `inventoryCaps` beside the turn caps. Same `400`, `lost`, and `reward` notes.

## Tests

- Schema: bundled `chapter-i.json` still parses equal to itself. `inventoryCaps.stones: -1` fails at `rules.inventoryCaps.stones`. A file with the object removed still parses.
- `inventoryCapsOf`: a missing object is the seven defaults. A stored `stones: 0` is kept. A missing key inside a partial object uses that key's default.
- Purse: crediting 5 stones at 22 with cap 24 keeps 2 and loses 3. Crediting at 30 with cap 24 keeps 0. Coins in the same stack are all kept. Uncapped `addStack` can pass the cap.
- Buy: 3 stones at 22 with cap 24 is `Not enough room for stones`, and copper and action points stay. 2 stones at 22 succeeds.
- Dig: yield 2 at room 1 is `Inventory full`, and copper stays. Yield 2 at room 2 adds 2. A copper tile at a full stone purse still digs.
- End turn: income 5 at room 2 adds 2. The log ends with `(3 lost)`. The turn number still advances.
- Search: a stash of 4 scissors at room 1 adds 1, marks the stash found, returns `found` as 4 and `lost` as 3, and keeps every coin.
- Battle: leftovers of 6 return onto a full purse and the stack goes up by 6. A reward of 4 on a full purse adds 0, the tile is captured, `reward` is empty, and `lost` is 4. A refund of a broken battle restores the stake even when that passes the cap.
- View: a new start publishes the seven defaults. An instance loaded without `inventoryCaps` still publishes them.
- Chapter check: starting stones 25 is `inventory-over-cap`. A reward of 30 stones is a warning `reward-over-cap`. Chapter I has neither.
- Editor: changing Stones dispatches `setRules` with all seven caps and stones 10. Serialize key order ends with `inventoryCaps` in `ITEM_KEYS` order.
- Map: an inventory line reads `Stone 6/24`. A shop row for stones at room 1 will not offer 2. A dig whose yield is above room is not sendable.

`npm test` in `apiv2`, the campaign-editor test script, and `tests/html5Simple`. No Terraform, no Lambda deploy, no static-site publish in this change.
