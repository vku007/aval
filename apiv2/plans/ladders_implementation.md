# Ladders — implementation plan

Status: implemented. The rulebook in [ladders.md](./ladders.md) still wins if this file drifts.

Rules live in [ladders.md](./ladders.md). This file is the build order. When the two disagree, the design wins and this plan is updated.

No new AWS resource. No Terraform. No scheduled Lambda. Period files use the existing API data bucket and the existing IAM prefix. The client learns about a closed week by reading, not by a login ceremony.

## Decisions locked here

1. **One period file is the fact store for that window.** Key `{prefix}ladders/periods/{periodKey}.json`. A published victory is appended to the day file, the week file, and the season file that are still open. Boards are derived from those facts on read. A board read does not scan user documents. The season file is the write hotspot: every published victory rewrites it under an ETag. The retry reloads and appends. It does not replace the file with a stale copy. A queue, a per-fact object, or a new table is out of this release.

2. **The user file gains `inventory` and `personalBests`.** It does not gain a copy of the boards. `GET /apiv2/external/me` stays `{ id, name, externalId }`. Inventory has its own route. Every user rebuild copies both fields: the constructor, `withCampaigns`, `withSettings`, `internalCreateFromBackingStore`, `fromUserProfile`, `fromJSON`, and both repositories' find and save. `updateName`, `merge`, and `UserService.updateUser` are the extra cases. Campaign saves go through `withCampaigns`. A save that drops either field is a data-loss bug. `Campaign.fromJSON`, `toJSON`, and `toCampaignView` round-trip `origin` and the finish notice.

3. **Game-outcome `Medal` stays as it is.** This release does not mint match medals, and game JSON keeps `issuerId`, `enemyId`, `createdTime`, `madeOf`, `gameLength`. Medals in the player inventory are a new `PlayerMedal` with a `source`. The inventory scene knows the match shape if a later grant stores one there. `PlayerInventory` ranks medals in the rulebook order and selects the most valuable one. `copy.js` turns that medal's source fields into the short name and the sentence.

4. **Write the open period files first, then the user.** Period append is idempotent on `instanceId`. Saves of period files, history files, and the user send `If-Match` on the put, the way `S3GameRepository` already does. `S3UserRepository` today checks the ETag and then puts with no condition; this release changes that put. On 412 the writer reloads and reapplies one append, one medal, or one history row onto the loaded document. It does not write the stale copy back. Period appends retry up to 3 times. The user finish save reloads and reapplies once, then surfaces 412. A retry after a failed user save does not add the victory twice. The coin credit is the gold and silver still on the run, then those two coins are set to 0 in the same user write. A second delivery, or a run that already holds 0 and 0, adds 0 coins. The campaign medal is keyed by the instance id and is granted once even when both coins are 0. The stored score keeps the silver `finishVictory` froze. Copper and items stay on the run.

5. **Close runs inside the ladder read, and the handler finishes it before responding.** There is no cron. API Gateway waits until the Lambda handler returns, so the caller's medal and the grant batch are part of that response. On any ladder read, for each clock, walk at most eight keys before the open key. A missing file is a gap, not a stop: an idle week creates no file, and an older week may still be open. Do not create a period file that has no facts. A file that is already closed, or whose `endAt` is still ahead, is skipped. Otherwise fold the rewarded boards only, store `results` with `granted: false`, set `closed`, and save. Then apply every ungranted result for the caller. Then apply up to 25 other ungranted results in that same request. Set `granted` only after that player's user save succeeds. Mark the period file once for the batch. A failed participant stays ungranted for the next read. If the grant batch is still running near the Lambda timeout, the read still returns and the next read continues the grants. A second close of the same key does not recompute results and does not grant a second medal. History reads `ladders/history/{playerId}.json`, not the user file. A history row is written for a null bracket too. The history idempotency key is `ladderId` plus `periodKey`.

6. **The server returns numbers. The client speaks.** Summary, board, chapter, and the finish notice carry ranks, gaps, `resetAt`, and `serverNow`. Sentence copy and the countdown live in `site/html5Simple/js/ladder/copy.js`. The client does not compute a period key. A wrong device clock cannot choose the day. Ladder GETs that can close a period send `Cache-Control: no-store` and ignore `If-None-Match`. Examples in this plan are illustrations. The rulebook tables are the contract.

7. **Mastery thresholds sit on `CampaignDefinition`**, the object Chapter I already ships, not in `Mastery.ts` and not on the stored run. `Mastery.ts` takes a definition, a fact, and the medals already held. A file run has `origin: "file"` and skips facts, mastery, and the finish medal. Coins still move. A stored run with no `origin` reads as `published`. That includes a file run already in progress on the day this ships. New starts write `origin` in the same release. There is no backfill.

8. **Catalog HTTP stays.** `CampaignCatalogScene` leaves navigation. `ChapterScene` reads the same catalog for one definition. Map Back, Leave, and victory OK return there.

9. **One settlement function finishes a run.** `CampaignService` calls it from leave, supersede, external finish, autobattle, `resolveFromGame`, and from repair when a started run becomes finished. A played citadel finishes in `resolveFromGame`, which `GameProcessorService` calls after the game save. That HTTP body stays the game. Settlement stores the finish notice on the campaign. `toCampaignView` includes it. The map passes `view.ladder` into `CampaignVictoryScene`. A game with no `campaignId` writes nothing. `Campaign` does not import ladders.

## What the code does today

| Fact | Where |
|---|---|
| User file is `{ name, externalId, campaigns, settings }`. `withCampaigns` rebuilds from campaigns and settings. Repositories load and save through the factory, then `withCampaigns`, then `withSettings`. | `User.ts`, `S3UserRepository`, `FileUserRepository` |
| `User.toJSON` is `{ id, name, externalId }`. Profile writes rebuild through `fromUserProfile`, which copies campaigns and settings. | `User.ts` |
| `Campaign.fromJSON`, `toJSON`, and `toCampaignView` list their fields. A field left off that list disappears on the next read. | `Campaign.ts`, `CampaignView.ts` |
| Finish freezes the score from the wallet, then stores the campaign. Gold and silver stay on the run. | `Campaign.finishVictory`, `CampaignService` |
| A played citadel finishes in `resolveFromGame`. The game response has no campaign body. The map GETs the campaign and opens the victory scene with `score` and `scoreWeights`. | `GameProcessorService`, `CampaignService.resolveFromGame`, `CampaignMapScene.openCampaignVictory` |
| Leave, supersede, and external finish store no score. | `Campaign.leave`, `supersede`, `finishExternal` |
| File start and catalog start both persist `definitionId: "chapter-i"`. Nothing records which path it was. | `CampaignService.start`, `startFromFile` |
| S3 user save checks the ETag, then `PutObject` with no `If-Match`. S3 game save sends `If-Match`. The file store checks inside its lock. | `S3UserRepository`, `S3GameRepository`, `LocalJsonStore` |
| Router parameters are one path segment, `[^/]+`. | `Router.pathToRegex` |
| Routes are wired in `createRouter`. Campaign routes sit under `/apiv2/external/campaigns`. Errors are RFC 7807. `If-Match` is the user ETag. | `app.ts`, `CampaignController` |
| Chapter I is the only published definition. Silver on a clear is the finds. Gold stays 0. | `chapter_i_gameplay.md` |
| `Medal` is the match shape inside game outcomes. Nothing grants one. | `rewards/Medal.ts` |
| Choose a game opens `CampaignCatalogScene`. The menu has no inventory button. | `GameSelectScene.js`, `MenuScene.js` |
| No date library. Clocks are epoch milliseconds. | `package.json` |

## Modules

```
apiv2/src/domain/ladder/
  Period.ts              day, ISO week, calendar quarter. Keys and resetAt.
  Rank.ts                competition rank, topPercent, bracket, neighbor window
  Boards.ts              the rewarded set, one exported table
  Board.ts               fold facts into rows. Score, silver, campaigns, records.
  Standing.ts            best standing and closest chase. Pure. Imports Boards.
  Mastery.ts             evaluates a definition. Does not hold the Chapter I numbers.

apiv2/src/domain/player/
  PlayerInventory.ts     coins, items, medals. add, melt.
  PlayerMedal.ts         source union, weight, id
  PersonalBests.ts       lifetime best per chapter per metric

apiv2/src/application/services/
  LadderService.ts       summary, board, records, history, project, close, melt
  CampaignService.ts     one settlement function. Origin, coins, notice, period append.

apiv2/src/infrastructure/persistence/
  LadderRepository.ts    period files and history files. File and S3.

apiv2/src/application/dto/ladder/
  ladderSchemas.ts       Zod for board query and melt body

apiv2/src/presentation/controllers/
  LadderController.ts

site/html5Simple/js/ladder/
  copy.js                sentences, countdown, short names
  copy.test.js
  ladderClient.js        GET summary, board, records, history, inventory. POST melt.
```

`Period`, `Rank`, `Board`, `Standing`, and `PlayerInventory` do not import the repositories. `Boards.ts` is the only copy of the rewarded set. Close, standing, and the victory projection import it. `LadderService` is the only place that sequences period files and the user file. `Campaign` does not import ladders. Settlement lives in `CampaignService`: it asks the campaign to finish, then asks `LadderService` to append, then stores the notice on the campaign it saves.

## Stored shapes

User file, added fields. Missing `inventory` reads as zeros and `medals: []`. Missing `personalBests` reads as `{}`. Missing campaign `origin` reads as `published`.

```json
{
  "name": "Ada",
  "externalId": 17,
  "campaigns": [],
  "settings": {},
  "inventory": {
    "gold": 0,
    "silver": 0,
    "copper": 0,
    "items": {
      "stones": 0,
      "scissors": 0,
      "papers": 0,
      "NA_effect_stone": 0,
      "NA_effect_scissors": 0,
      "NA_effect_papers": 0,
      "NT_effect": 0
    },
    "medals": []
  },
  "personalBests": {
    "chapter-i": {
      "time": { "value": 15, "instanceId": "run-1", "finishedAt": 1760000000000 }
    }
  }
}
```

Item keys are the existing `ITEM_KEYS` in `GamePlayerInventory`. There is no second list. Coin keys are `gold`, `silver`, `copper`. Unknown keys fail validation on write. Counts are non-negative integers. A missing key on read is 0.

A `PlayerMedal` always has `id`, `madeOf`, `weight`, `createdTime`, and `source`. `source.type` is `campaign`, `ladder`, `mastery`, or `match`. Match uses the existing field names inside `source`. Ids are `medal-` plus the same id helper campaigns use.

Period file:

```json
{
  "periodKey": "2026-W50",
  "clock": "week",
  "endAt": 1764547200000,
  "facts": [],
  "closed": false,
  "results": []
}
```

A fact is the victory fact from the rulebook, including `name`. `facts` rejects a second `instanceId`. After close, `results` is one object per player per rewarded board in that clock. Tracked boards are not in `results`. Each result adds `endedAt` (the period end) and `granted` (false until that player's user save succeeds). `closed: true` with `results` present is the idempotency mark. Further closes return the same results and do not clear `granted`.

```json
{
  "playerId": "user-1",
  "ladderId": "score/global/week",
  "periodKey": "2026-W50",
  "endedAt": 1764547200000,
  "rank": 4,
  "n": 40,
  "topPercent": 10,
  "bracket": "top10",
  "granted": false
}
```

`bracket` is null when no medal is minted. That row is still stored and still applied to history.

History file `ladders/history/{playerId}.json` is `{ "rows": [ PeriodResult, ... ] }`. Sort is `endedAt` descending, then `ladderId` ascending. A row is written when that player's result is applied, including a null bracket. The medal, when `bracket` is non-null, is written in the same user save. A second apply of the same `ladderId` and `periodKey` appends nothing.

The finish notice is stored on the campaign instance, not on the user root. `toCampaignView` returns it as `ladder`. It is absent before settlement.

```json
{
  "origin": "published",
  "ladder": {
    "coins": { "gold": 0, "silver": 5 },
    "medal": true,
    "mastery": [{ "metric": "time", "madeOf": "Gold", "threshold": 14 }],
    "records": [{ "metric": "time", "value": 15, "gap": 1, "madeOf": "Gold" }],
    "weekly": { "before": 31, "after": 18 },
    "skippedClocks": []
  }
}
```

`skippedClocks` lists clocks whose period was already closed, so no fact was written there. The client does not render it. `weekly.before` is absent when the player had no fact on that chapter's week board. `records` lists lifetime bests this run improved that did not just grant the mastery line. The client still applies the two-line cap. A file finish, leave, supersede, or external finish stores `coins` and omits the medal and the ladder lines (`medal: false`, empty `mastery` and `records`, no `weekly`).

Chapter I mastery numbers live on `CampaignDefinition`, not in `Mastery.ts` and not on the stored run:

| Metric | Silver | Gold | Compare |
|---|---|---|---|
| time | 16 | 14 | turns at or under |
| score | 500 | 1000 | total at or over |
| silver | 3 | 5 | silver kept at or over |
| copper | absent | absent | record only |

## Clocks

`Period.ts` uses UTC and integer arithmetic. No date library.

| Clock | Key | End |
|---|---|---|
| Day | `YYYY-MM-DD` | next 00:00 UTC |
| Week | ISO `YYYY-Www`, Monday start | next Monday 00:00 UTC |
| Season | `YYYY-Qn` | next 1 Jan, 1 Apr, 1 Jul, or 1 Oct UTC |

Week-year is the ISO week-year. `resetAt` on a response is the end of the period the line is about. `serverNow` is `Date.now()` at the read. The client stores `remaining = resetAt - serverNow` and ticks that. It does not call `new Date()` to pick a period.

Fixtures the clock tests lock:

| Instant (UTC) | Day | Week | Season |
|---|---|---|---|
| 2026-12-13 12:00 | `2026-12-13`, ends 14 Dec 00:00 | `2026-W50`, Monday 7 Dec, ends 14 Dec 00:00 | `2026-Q4`, ends 1 Jan 2027 |
| 2027-01-01 12:00 | `2027-01-01` | `2026-W53`, Monday 28 Dec 2026 | `2027-Q1` |
| 2020-12-31 12:00 | `2020-12-31` | `2020-W53` | `2020-Q4` |

1 Jan 2027 stays inside the ISO week that started 28 Dec 2026. The quarter key changes. The week key does not.

## How a fact becomes rows

Higher is better, except time. Equal values share the better rank. `topPercent = max(1, ceil(rank / N * 100))`.

| Board id inside a period | Value |
|---|---|
| `score/global`, `score/chapter/{id}` | sum of `total` |
| `silver/global`, `silver/chapter/{id}` | sum of `silver` |
| `campaigns/global`, `campaigns/chapter/{id}` | count of facts |
| `record/chapter/{id}/score` | max `total` |
| `record/chapter/{id}/time` | min `turns` |
| `record/chapter/{id}/silver` | max `silver` |
| `record/chapter/{id}/copper` | max `copper` |

An equal record keeps the earlier `finishedAt` on the row and still shares the rank. A total of 0 is still an entry. The row shown to neighbors is `{ playerId, name, value, rank }`. `name` is copied from the user at append time and is not refreshed. An empty name is stored empty. The client prints **Player**. Chase looks only at open rewarded score boards. A campaigns board is never the chase.

Rewarded boards, and the only ones that receive bracket medals:

| Clock | Boards |
|---|---|
| Day | `score/global`, `campaigns/global` |
| Week | `score/global`, `score/chapter/{id}`, `campaigns/global` |
| Season | `score/global`, `score/chapter/{id}` |

`ladder.minParticipants` is 10. At or under 10 percent is gold `top10`. At or under 50, and not already gold, is silver `top50`. Below 10 participants stores the rank and a null bracket. One result per player per board. The whole tie shares the rank and the bracket.

## Writes

### Published victory

One settlement function, on every transition from started to finished. For a published victory:

1. Freeze the score from the wallet. This already happens in `finishVictory`. The score record keeps its silver after the wallet is zeroed.
2. Read gold and silver off the campaign inventory. Read copper and items only to leave them in place.
3. Load the day, week, and season period files for `finishedAt`. Use one `finishedAt` for all three.
4. Append the fact to each file that is still open and does not already contain `instanceId`. Save each with `If-Match`. On 412, reload and reapply the append, up to 3 times. A file that is already closed is listed in `skippedClocks` and does not fail the finish. A missing file is created with this fact.
5. Save the user: campaign finished, the finish notice on that campaign, gold and silver on that run set to 0, player inventory credited with the amounts read in step 2, one silver `campaign` medal unless that instance id is already stored, any new mastery medals, `personalBests` updated. The put sends `If-Match`. On 412, reload and reapply this step once onto the loaded user. If that user already finished this instance, do not credit coins or medals again; keep the notice already stored.
6. `toCampaignView` includes `ladder`. Leave's action body includes the same object so the sheet can show the coins. The victory scene reads it from the view, not from a sibling of `campaign`.

`weekly` on the notice is this chapter's `score/chapter/{id}` board for the week that contains `finishedAt`. `before` is the player's `topPercent` before the append. Absent when they had no fact on that board. The client still applies the two-line cap. The JSON shape is the notice in [Stored shapes](#stored-shapes).

`resolveFromGame` and autobattle both call this function when the citadel falls. Repair calls it when a later campaign GET finds a started run whose battle already finished the chapter. `GameProcessorService` still returns the game payload. If settlement throws after the game is saved, the next repair retries it. Facts and the medal stay idempotent.

### File victory, leave, supersede, external finish

Steps 2 and 5 only: move gold and silver, zero them on the run, store the coin notice, no period append, no medal, no personal best. Supersede does this for the run being replaced before the file run is created. A wallet that is already 0 gold and 0 silver adds nothing. The campaign medal is not involved on these paths.

### Leave copy

The map sheet stays **Left. No score.** The action response includes `ladder.coins`, and the campaign view stores the same notice. When gold or silver is above 0, the sheet adds **5 silver added** or **2 gold added**.

### Close

On any ladder GET (`summary`, chapter, board, records, history), before building the response:

- For each clock, start at the key before the open one. Step backward at most eight keys. Skip a missing key and keep walking. Skip a file that is already closed or whose `endAt` is still ahead. Otherwise fold rewarded boards only, store `results` with `granted: false` and `endedAt`, set `closed`, save with `If-Match`. On 412, reload. If the reloaded file is closed, keep its results.
- Apply the caller's ungranted results across those files: append the history row if that `ladderId` and `periodKey` are absent, and if `bracket` is set and the user has no `PlayerMedal` with that `ladderId` and `periodKey`, add it. Save the history file and the user with `If-Match`. On 412, reload and reapply that one player once. Set `granted` on the period file only after the user save succeeds.
- Then do the same for up to 25 other ungranted results, counted across clocks, not 25 per file. A user save that still fails leaves `granted` false.

Silver boards, record boards, chapter-day score, and season campaigns are not in `results` and mint nothing. A board with N below 10 stores the rank, a null bracket, a history row, and no medal.

A fact append to a closed period is skipped for that clock. Medals already stored are not revoked. The victory path writes open clocks before it saves the user, so a finish and a close of the same key meet on the period ETag. The finish that loses the race records the clock in `skippedClocks` and still saves the user.

### Melt

`POST /apiv2/external/inventory/melt` with `If-Match`.

| Body | Effect |
|---|---|
| `{ "medalId": "medal-1" }` | Remove that medal. Add its `weight` of `madeOf`. |
| `{ "stack": "campaign:chapter-i", "count": 3 }` | Remove the 3 oldest medals in that stack. Add `3 × weight`. |

Stack keys the client may send:

| Key | Medals |
|---|---|
| `campaign:{definitionId}` | finish medals for that chapter |
| `match:copper` | copper match medals |

Any other stack key, an unknown id, or a count above the stack is 400. Ladder and mastery medals melt only by `medalId`. The response is the inventory and a new ETag.

## HTTP

All routes are authenticated the same way as campaigns. Errors are RFC 7807. Ladder GETs may write. They send `Cache-Control: no-store` and ignore `If-None-Match`. Inventory GET does not close a period.

| Method | Path | Body |
|---|---|---|
| GET | `/apiv2/external/ladders/summary` | Menu and Choose a game |
| GET | `/apiv2/external/ladders/chapters/:definitionId` | Chapter scene block |
| GET | `/apiv2/external/ladders/boards?id=score/global&period=week` | One board window. `period` is `day`, `week`, or `season`. Default `week`. |
| GET | `/apiv2/external/ladders/records/:definitionId` | Four records. Query `period`, default `season`. |
| GET | `/apiv2/external/ladders/history` | The caller's history rows |
| GET | `/apiv2/external/inventory` | Coins, items, medals |
| POST | `/apiv2/external/inventory/melt` | Melt. Requires `If-Match`. |

The board id is a query parameter because the router captures one path segment and board ids contain slashes. `id` is the board id without a clock, for example `score/global` or `record/chapter/chapter-i/time`. `period` selects the open file for that clock. An unknown board or definition is 404. History and inventory are the caller's. The path does not take a player id.

Summary:

```json
{
  "serverNow": 1760000000000,
  "standing": {
    "boardId": "score/global",
    "period": "season",
    "topPercent": 8,
    "definitionId": null
  },
  "closestChase": {
    "period": "week",
    "resetAt": 1764547200000,
    "kind": "bracket",
    "bracket": 10,
    "gap": 12
  },
  "weeklyChase": {
    "period": "week",
    "resetAt": 1764547200000,
    "kind": "bracket",
    "bracket": 10,
    "gap": 12
  },
  "activity": {
    "count": 3,
    "topPercent": 40,
    "tied": false,
    "resetAt": 1760000000000
  },
  "valuableMedal": {
    "type": "ladder",
    "madeOf": "Gold",
    "periodKey": "2026-W50",
    "boardId": "score/global",
    "definitionId": null,
    "metric": null,
    "threshold": null,
    "count": 1
  }
}
```

`standing` is null when the player has no rewarded entry. `closestChase` is still present then: `kind` `empty`, `period` `week`, and that week's `resetAt`. `closestChase.kind` is `bracket`, `lead`, `ahead`, `next`, or `empty`. `ahead` means the player is rank 1 and `gap` is the lead over second. `empty` means no victory in that window. `weeklyChase` is always the global score week board. `activity` is present when the count is 0, with `topPercent` null and the day's `resetAt`. `valuableMedal` is null when the inventory has no medal. Otherwise it is the medal `PlayerInventory` ranked first, with the source fields `copy.js` needs. A finish stack sets `type` `campaign`, `definitionId`, and `count`. The client builds the hub button name. It does not receive a prewritten short key.

Chapter:

```json
{
  "serverNow": 1760000000000,
  "records": [
    {
      "metric": "time",
      "you": 15,
      "seasonBest": 12,
      "tied": false,
      "goldAt": 14,
      "silverAt": 16,
      "held": null
    }
  ],
  "weekly": {
    "topPercent": 23,
    "rank": 4,
    "n": 40,
    "tied": false,
    "resetAt": 1764547200000,
    "chase": { "kind": "bracket", "bracket": 10, "gap": 12 }
  }
}
```

`you` and `seasonBest` are null when absent. `held` is `"Gold"`, `"Silver"`, or null. Copper on Chapter I has null thresholds. `weekly` is null when the player has no fact this week; the client then says **This week · no score yet** and still shows `resetAt` from a sibling field `weeklyResetAt`.

Board window: `resetAt`, `serverNow`, `rank`, `n`, `topPercent`, `tied`, `value`, `rewarded`, `chase` or null, and `neighbors` (at most five rows, the player in the middle). Empty facts return `n: 0` and no neighbors. The client prints **No finishes yet**.

Records response is the four metrics for the requested period, with `you` still the lifetime best.

History rows are the stored results for this player, `endedAt` descending, then `ladderId` ascending. String order of `periodKey` is not the order. A null bracket is included.

Inventory GET is the stored inventory plus nothing derived. The client groups, orders, and writes the sentences.

Update [apiv2/API_DOCUMENTATION.md](../API_DOCUMENTATION.md) in the same slice as the routes.

## Client

`ladder/copy.js` is pure and tested the way `campaign/hudCopy.js` is. It owns the countdown table, the standing sentences, the chase sentences, the victory lines, the record lines, and the medal sentences from the rulebook, including a match medal this release does not grant. It formats `2026-W50` as Week 50 2026, `2026-12-13` as 13 Dec 2026, and `2026-Q4` as Season 4 2026. It does not choose a period. `ladderClient.js` wraps `fetch` the way `campaignClient.js` does, including the user ETag on melt, and requests a board with `id` and `period` query parameters.

`CampaignMapScene.openCampaignVictory` passes `view.ladder` with the score. The victory scene reads that notice. A sibling `ladder` field beside `campaign` on an action body is not enough: `applyCommand` keeps the campaign view, and a played battle never returns one.

Navigation:

| From | To |
|---|---|
| Menu, either ladder line | `LadderScene` |
| Menu **INVENTORY** | `InventoryScene` |
| Choose a game **CHAPTER I** | `ChapterScene` |
| Chapter START, CONTINUE, history | map, as the catalog does now |
| Map Back, Leave, victory OK | `ChapterScene` |
| Hub **Medals** | `InventoryScene`, and Back returns to the hub |
| Hub **Global** or **Chapters** | `LadderBoardScene` |
| Hub **Records** | `LadderRecordsScene` |
| Hub **History** | `LadderHistoryScene` |

`CampaignCatalogScene` is no longer started. The catalog GET remains. Choose a game still has **CUSTOM CAMPAIGN** and **BLITZ GAME**, with no ladder lines. Battle result and battle loss scenes do not read ladders.

`ChapterScene` is a new scene that draws one catalog definition plus the chapter ladder payload. Skins are not part of this plan. Each new scene attaches a `SkinHolder` and ships with `skinned: false`.

Update [site/html5Simple/SCENES.md](../../site/html5Simple/SCENES.md) when the scenes land: menu button, the new scenes, and the catalog transition row.

## Agents

Copy and the pure rules can run together. Files, settlement, read, and HTTP share the user document or `CampaignService`, so those run one at a time. Two agents editing `User.ts` or `CampaignService.ts` will drop the fields the other added.

| Agent | Owns | Starts when | Must not touch |
|---|---|---|---|
| Clock and rank | `Period`, `Rank`, `Boards`, `Board`, `Standing`, `Mastery`, inventory types | Type names are frozen | Repositories, router, scenes |
| Sentences | `copy.js` and its tests, from the rulebook tables | Immediately | API routes, scene navigation |
| Files | User rebuild, both user repositories, campaign JSON, both ladder repositories | Pure types exist | `CampaignService`, scenes |
| Settlement | The one finish function | File tests are green | Game rules, board math |
| Read and close | `LadderService` | Settlement is green | A second copy of the rewarded table |
| HTTP | Controller, Zod, router, API doc | Read and close are green | Domain math |
| Scenes | Chapter, hub, inventory, menu lines, `SCENES.md` | Copy tests and the HTTP shapes are frozen | Score math, period keys |

`npm test` in `apiv2` is the API check. The client checks are the existing node tests under `site/html5Simple/js`.

## Slices

Each slice is done when its tests pass. The done-when list is the contract. Cases listed here are required even when a nearby example omits them.

### Slice 1 — Pure rules

`Period`, `Rank`, `Boards`, `Board`, `Standing`, `Mastery`, `PlayerInventory`, `PlayerMedal`, `PersonalBests`. Can run beside slice 6.

Done when:

- The three rows in [Clocks](#clocks) match, including 1 Jan 2027 as week `2026-W53` and season `2027-Q1`, and 31 Dec 2020 as `2020-W53`.
- 1 Oct 2026 is `2026-Q4` and ends 1 Jan 2027.
- Rank 1 of 100 is top 1%. Rank 1 of 4 is top 25%. Rank 10 of 100 is top 10%. Two equal scores are both 1st and the next is 3rd. The tie is entirely inside the bracket the shared rank earns.
- N of 9 stores a null bracket. N of 10 at top 10% is one gold medal and not also a silver medal.
- A second fact with the same `instanceId` does not change sums. A fact with `total` 0 still counts on the score board.
- An equal best time keeps the earlier finish and shares the rank.
- Standing prefers the smaller percent, then season over week over day, then global over chapter, then score over campaigns. With no rewarded entry, standing is absent.
- The closest chase looks only at rewarded score boards. A campaigns board with a smaller gap does not win. The order is the smaller gap, then week, then day, then season, then global. With no score entry the chase is the empty week and still has `resetAt`.
- `Mastery` reads thresholds from the definition it is given and contains no Chapter I literals. That definition grants gold and silver time mastery at 14 turns. A second gold does not grant. 15 turns grants silver only. Copper grants nothing.
- Medal rank is gold mastery, gold ladder, silver mastery, silver ladder, finish stacks, then the copper stack. Inside a group, newest first.
- Melt of one gold medal adds 1 gold and removes it. Melt of 3 finish medals adds 3 silver. A count above the stack throws. An unknown stack key throws. A match medal with no weight melts as weight 1.

### Slice 2 — Files

User repositories round-trip `inventory` and `personalBests`. A missing field loads empty. Campaign `origin` and the finish notice round-trip through `fromJSON`, `toJSON`, and `toCampaignView`. A missing origin loads as `published`. `FileLadderRepository` and `S3LadderRepository` save a period file under `{prefix}ladders/periods/` and a history file under `{prefix}ladders/history/`. `S3UserRepository.save` and the S3 ladder save send `If-Match` on `PutObject`.

Done when:

- A medal survives `withCampaigns`, a save, and a reload. A rename that drops inventory fails the same way.
- `Campaign.fromJSON` keeps `origin` and `ladder`.
- A period save that lost the race reloads and appends. It does not overwrite the other writer's fact. The S3 put command includes `If-Match`. The file-store test alone does not satisfy that assertion.

### Slice 3 — Finish

The one settlement function, called from leave, supersede, external finish, autobattle, `resolveFromGame`, and repair.

Done when:

- A published victory appends one fact to three period files, moves the silver still on the run and 0 gold, zeroes those coins on the run, leaves copper and items, keeps `score.silver` equal to that frozen silver, adds one campaign medal, and stores `ladder` on the campaign view with `weekly.before` absent and `after` set. The five-battle path (south, east, papers, gate, citadel, south stash not searched) banks 3 silver: gate 1 and citadel 2.
- A published victory with 0 gold and 0 silver still adds one campaign medal and a second delivery does not add another.
- The same victory delivered again does not add a second fact or a second silver credit.
- A file victory moves silver and writes no fact and no medal.
- Leave moves silver, stores no score, and writes no fact. The view's `ladder.coins` records the silver.
- Supersede moves the replaced run's silver before the file run exists.
- A citadel win applied through `resolveFromGame` writes one fact and stores the notice. The game HTTP body is unchanged.
- Repair of a started run whose battle already finished the chapter writes the same fact once.
- A game with no `campaignId` writes no fact, no medal, and no coin move.
- A finish whose day file is already closed still saves the user, lists `day` in `skippedClocks`, and appends the week and season when those are open.

### Slice 4 — Close, summary, chapter

`LadderService` summary, chapter block, board window, records, history, and close. The response is built after the caller's grant and the batch of 25.

Done when:

- The first read after `endAt` writes `results` once, with `granted` false until the user save succeeds.
- An idle week with no file does not hide an older open week. The walk steps across the gap, at most eight keys per clock.
- A summary read closes the previous day, week, and season, not only the board on screen.
- The caller with top 10% of 40 gains one gold ladder medal and one history row.
- A caller under 10 participants gains a history row and no medal.
- Silver, records, chapter-day score, and season campaigns mint nothing.
- The 26th other participant is not written in that request and is written on the next read. A participant whose user save failed stays `granted: false`.
- A second read does not add a second medal or a second history row.
- Summary standing and closest chase match the pure rules. `weeklyChase` is the global score week even when the closest chase is the day board. With no entry, `standing` is null and `closestChase` is the empty week. `activity.count` 0 is returned.
- `valuableMedal` carries the source fields of the highest-ranked medal.
- Neighbors are the player, two above, and two below. Rank 1 returns the player and two below. The name is the one stored on the fact.
- History comes back `endedAt` descending.

### Slice 5 — Routes

Controller, Zod, router, API doc. Board id is the `id` query parameter.

Done when an unauthenticated call is rejected, a bad melt body is 400, an unknown stack key is 400, a missing `If-Match` on melt is 428, a stale ETag is 412, `GET /apiv2/external/ladders/boards?id=score/global&period=week` returns the window, an unknown `id` is 404, and a summary GET returns the shape in [HTTP](#http) with `Cache-Control: no-store`.

### Slice 6 — Copy

Can start with slice 1. No scenes.

Done when `copy.test.js` locks the rulebook sentences used on the menu, Choose a game, the chapter scene, the victory screen, the leave sheet, and the inventory rows, including the copper match sentence. It locks Week 50 2026, 13 Dec 2026, and Season 4 2026. It builds the hub short name from medal source fields.

### Slice 7 — Scenes

After slices 5 and 6.

Done when `ChapterScene` is what **CHAPTER I** starts. The menu shows the two lines and **INVENTORY**. The chase line is present with no standing. The victory scene shows at most the two ladder lines plus the coin lines, read from `view.ladder`. Battle result does not. `SCENES.md` matches the navigation table.

## Out of this plan

Blitz and custom runs on a board. Per-battle medals. Spending the player inventory or copying it into a chapter. A ceremony modal. Backfill of old victories, including rewriting an in-progress file run that has no `origin`. A top-10 payload. Terraform. A date library. A queue in front of the season file. Skins for the new scenes.
