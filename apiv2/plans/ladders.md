# Ladders

Status: design only. Not implemented. This file is the rulebook. Score math stays in [campaign_score_pace.md](./campaign_score_pace.md). How a Chapter I run plays stays in [chapter_i_gameplay.md](./chapter_i_gameplay.md). Build order: [ladders_implementation.md](./ladders_implementation.md).

The boast is a place in something: you are good at this, for this stretch of time. A finished chapter pays its score and a silver medal when the citadel falls. A ladder pays a bracket medal when its clock ends. A mastery medal pays when one finished chapter crosses a fixed line.

## Review of the brief

The brief describes the feature. A few rules a player will hit on the first session were still open. This spec keeps the intent and closes them.

| Brief | Decision |
|---|---|
| Blitz and custom campaign are out of scope and do not affect ladders. | A ladder fact is written only for a victory started from a published chapter definition. Blitz writes nothing. A run started from a campaign file writes nothing: no fact, no mastery, no finish medal. The instance stores `origin`: `published` or `file`. A run already stored with no `origin` reads as published, including a file run that was already in progress when this ships and later finishes. Starts after this release always store the origin. |
| Remove the score catalog. The chapter scene still has START and CONTINUE. | `CampaignCatalogScene` leaves navigation. Chapter I on Choose a game opens `ChapterScene`. That scene keeps the goal, START or CONTINUE, and the run history. The map's Back, Leave, and the victory OK return there. `GET /campaigns` stays the read for that block and its ETag. |
| Three clocks: season (about three months), week, day. Every season resets ladders. UTC, and a countdown ("resets in 5h 12m"). | Day, ISO week, and calendar quarter, all UTC. A season reset starts a new quarter key. The open week and the open day finish on their own clocks. A quarter boundary does not cut a week in half. |
| Common ladders: total score, total currency (gold and silver), medals (played campaigns). Per chapter as well. Only a finished campaign counts. The campaign-select line is "3 campaigns today, top 40%". | One victory with a stored score is the only entry. Score is the sum of frozen totals. Currency is silver kept above the start: Chapter I never banks gold, and silver is the coin the score already prices at 25. The activity board counts finished campaigns. The player-facing name is **campaigns**. |
| The period reward affects the ladder with the bigger interval. | A victory is added to the day, the week, and the season that contain its finish time. That is how today moves the week and the season. The bracket medal is the prize. Melting it adds coins to the player inventory. Neither writes a ladder. |
| Brackets are top 10% and top 50% of players with at least one entry. | Kept. Percent is of participants on that board and period. Idle accounts are outside the count. The medal is minted when the period ends. The percent on screen before that is provisional. Below 10 participants the board still shows rank, and it mints no bracket medal. |
| Many players can share a rank, for example the same best time. | Kept on every board. Equal values share the better rank. A tie sits entirely inside one bracket. |
| Records use absolute thresholds, not brackets. Example: Chapter II in 14 turns or fewer. | Kept. Thresholds live on the chapter definition. Chapter I ships with the tuning in [Mastery](#mastery). A mastery medal is granted once and stays after the season board clears. |
| A finished campaign pays score, silver, and a silver medal for taking part. | Kept for a published victory. The medal is source `campaign`. A battle pays no ladder medal and no match medal in this release. |
| Reward a small fixed set. Track the rest. Feature two or three lines on a surface. | The rewarded set is listed in [Tiers](#tiers). Everything else is tracked and opens from the ladder hub. |
| One Medal, with a source that is either a match or a ladder. | Match and ladder stay. A finish medal and a mastery medal are their own sources, so a chapter finish is not forced into `issuerId` / `enemyId` / `gameLength`. The sentence is generated. The period key is the date. There is no separate season field and no year-month field. |
| Melt to currency by weight. Rare bonus later. Copper piles into the thousands. | Melt adds that metal to the player inventory and destroys the medal. The inventory is not spent in this release, and its coins are not a ladder input. Rare bonus waits. Copper match medals, when any are stored, are one count. This release does not mint one per battle. |
| Main scene shows the most valuable medal, and also at most two items: best standing and closest chase. | The two lines are the standing and the chase. The inventory holds the medals. The hub's Medals button carries the short name of the most valuable one and opens the inventory. |
| The feeling belongs on `CampaignBattleResultScene` and `CampaignVictoryScene`. | The board moves when the chapter is finished, so the change lines are on `CampaignVictoryScene`. The battle-result screen stays the fight (spent, gained). A citadel win already continues into the victory screen, and the ladder line is shown once, there. |
| End-of-period ceremony is out of scope. | Kept. A closed week is a row in ladder history and a medal in the inventory. Login does not grow a modal. |
| After a campaign finishes, move its gold and silver into the player inventory. | Every finish does this: victory, leave, a file replacing a started run, and an external finish. Published and file runs both move the coins. The score is frozen from the wallet first. Then the campaign's gold and silver are added to the player and set to 0 on the run. Copper and items stay on the run. A finish writes the move once. |

## Player fantasy

You finish a published chapter. The victory screen tells you the board moved: weekly score went from top 31% to top 18%, or the run was one turn from a gold line you can still see. That same finish is already inside this week and this season. Tomorrow the day board is empty and the week still holds the run. When the week ends, a gold or silver medal is waiting in the inventory if the crowd was large enough and your place was inside a bracket. The menu shows the single best place you hold right now, and the nearest gap worth playing for. The gold and silver from the run are already in the inventory.

Blitz and a campaign started from a file play as they do now. They do not move a board.

## Scope

In this release:

- Day, week, and season boards for every published chapter, plus the same boards across all published chapters.
- Score, silver, and finished-campaign counts on those clocks. Records per chapter: best score, best time, best silver, best copper.
- Bracket medals for the rewarded set. Mastery medals from the chapter definition.
- A silver medal for each published victory.
- Menu, Choose a game, the chapter scene, the victory screen, a ladder hub, one board scene, records, history, and the inventory scene.
- A player inventory on the user: gold, silver, copper, items, and medals. A finish moves the run's gold and silver in. Melting adds coins. This release does not grant items.
- `origin` on a campaign instance, so a file run can be excluded.

Out of this release:

- Blitz, classic, and extended matches played from the lobby. They write no facts and no medals.
- Custom campaign, including a Chapter I file. The setup screen stays. A file run writes no facts, no mastery, and no finish medal.
- A ceremony on the first login after a clock ends.
- Streaks, close wins, and other match bonuses.
- A medal for a single battle, won or lost.
- A rare-melt bonus.
- Spending the player inventory. Chapter I still starts from the chapter definition, and the marketplace still spends the campaign wallet. The player inventory is not copied into a run.
- A top-10 list.
- Gold as a ladder. Chapter I does not bank it.
- Backfill. Boards start from finishes after this feature. Older victories stay in run history.

## Language

**Published run.** Started from a chapter definition (`start` with a definition id). `origin` is `published`. A run already stored with no `origin` is read as published.

**File run.** Started from a campaign file after this release. `origin` is `file`. Invisible to ladders. A file run already in progress on the day this ships has no stored origin, so a later finish of that run counts as published. There is no backfill that rewrites it.

**Fact.** One published victory that stored a score. Facts are kept. A new period is a new key, not a deletion.

**Board.** A ranking derived from facts for one metric, one scope, and one period. The same fact feeds every board whose window contains it.

**Scope.** `global` is every published chapter. `chapter` is one definition id.

**Period.** A UTC day, ISO week, or calendar quarter. The key is the id of that window.

**Participant.** A player with at least one fact on that board. An account with no fact is not in N. A guest with a user id and a fact is.

**Entry.** One fact. A victory with total 0 is still an entry on the score board. Leave and an external finish are not entries. A battle is not an entry.

**Bracket.** `top10` or `top50`, decided at the end of the period.

**Provisional percent.** The percent computed from the facts so far. It moves when someone else finishes. It is not a medal.

**Mastery.** A personal medal for crossing a threshold on one published victory. It does not use N, and it does not reset.

**Player inventory.** Composite of the user. Gold, silver, copper, items, and medals. It is not the campaign wallet and not a match inventory. Ladder totals do not read it.

**Standing.** The line on the menu: the most flattering open rewarded board.

**Chase.** The line that names the points between you and the next target.

## Player inventory

The player inventory is a field on the user, beside `campaigns` and `settings`. A new user starts empty. A stored user with no `inventory` is read as empty.

```json
{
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
}
```

Gold, silver, and medals are what this feature stores. Copper is the third coin, so a copper medal melts into the same object. Items use the same keys as a campaign inventory and as `GamePlayerInventory`. Every coin and every item key is a non-negative integer. A missing key on read is 0. An unknown key is rejected.

The inventory can add coins, add an item stack, and add a medal. This release adds medals when a published chapter is won, when a mastery is crossed, and when a bracket pays. Coins arrive two ways. A campaign finish adds that run's gold and silver. Melt adds `count × weight` of the medal's metal and removes those medals. No screen in this release adds items. The operation is there so a later grant does not need a second bag.

Chapter start does not read this inventory. The marketplace does not spend it. A lobby match does not read it. The silver ladder sums silver on victory facts, not the silver sitting here. A mastery check looks for a mastery medal in `medals` with the same chapter, metric, and metal.

### Coins on finish

The move is part of the same user write as the finish, and only when the run changes from started to finished.

1. On a victory, freeze the score from the wallet, including silver and copper kept above the start. Leave and an external finish still store no score.
2. Add the campaign inventory's gold to the player inventory's gold, and the same for silver. The whole counts move, including a start that was already above zero.
3. Set gold and silver on that campaign inventory to 0. Copper and items stay. The score record does not change.

A history map opened later shows 0 gold and 0 silver. The score lines still name what the victory kept. Opening a finished run does not pay the coins again.

Leave still stores no score, and the gold and silver already in the wallet still move. Replacing a started run with a campaign file finishes that run the same way, so its coins move before the file run begins. Blitz has no campaign inventory and moves nothing.

## Calendars

All boundaries are UTC. The client shows a countdown from the server's `resetAt`. A wrong device clock does not choose the period.

| Clock | Window | Key | Example label |
|---|---|---|---|
| Day | 00:00 inclusive to the next 00:00 exclusive | `YYYY-MM-DD` | 13 Dec 2026 |
| Week | ISO week, Monday 00:00 inclusive to the next Monday exclusive | `YYYY-Www` | Week 50 2026 |
| Season | Calendar quarter | `YYYY-Qn` | Season 4 2026 |

Quarters are Q1 Jan 1, Q2 Apr 1, Q3 Jul 1, Q4 Oct 1, each running to the next boundary. The ISO week-year owns the week key when the week crosses 1 January.

Countdown copy, from the remaining time:

| Remaining | Copy |
|---|---|
| Under an hour | resets in 42m |
| Under a day | resets in 5h 12m |
| A day or more | resets in 12d 4h |

Zero units are omitted. Seconds are omitted.

## Facts

A published victory writes one fact into every clock whose period is still open. The id is the instance id, so a retry cannot write it twice. A clock whose period has already closed does not take the fact, and the chapter finish still completes: the score, the coins, the campaign medal, mastery, and any clock that is still open. That missed clock is not backfilled, and a medal already minted for it is not revoked. Leave, an external finish, a file run, and a lobby match write none. A lobby match is a game with no campaign. A battle inside a campaign that takes the citadel is this victory, including when the game request is what finishes the run.

```json
{
  "instanceId": "run-1",
  "playerId": "user-1",
  "name": "Ada",
  "definitionId": "chapter-i",
  "finishedAt": 1760000000000,
  "total": 840,
  "turns": 15,
  "victories": 8,
  "silver": 5,
  "copper": 0
}
```

The numbers are the frozen score. Copper already sits inside `total` at 1 point each. The score board adds `total` only. `name` is the player's name at finish time. An empty name is stored empty. A later rename does not rewrite the fact.

Facts for one period live in one store. Boards are derived from those facts. A board read does not scan user documents. The user document holds the player inventory. A mastery already granted is a mastery medal in that inventory.

## Boards

Higher is better, except time, where fewer turns is better.

| Metric | Value on the board | From each fact |
|---|---|---|
| Score | Sum of `total` | Add it |
| Silver | Sum of `silver` | Add it |
| Campaigns | Count of facts | Add 1 |
| Best score | Max `total` | Keep the better run |
| Best time | Min `turns` | Keep the better run |
| Best silver | Max `silver` | Keep the better run |
| Best copper | Max `copper` | Keep the better run |

A player has one row per board. An equal record keeps the earlier finish, and the rank is still shared.

Global score, silver, and campaigns include every published definition. Chapter boards filter on `definitionId`. Record boards are chapter boards.

Lifetime personal bests are the best fact the player has ever written for that chapter and metric. They survive the quarter. The season record board does not: it is the facts inside the current quarter. File runs are absent from both.

## Tiers

Tracked means the board exists and can be opened. Rewarded means a bracket medal can be minted. Featured means a line on a surface in [Scenes](#scenes).

Rewarded:

| Board | Periods |
|---|---|
| Score, global | day, week, season |
| Score, each chapter | week, season |
| Campaigns, global | day, week |

Tracked, and not rewarded:

| Board | Why it is quiet |
|---|---|
| Score, each chapter, day | The global day board already pays the visit. A single chapter will not fill a day. |
| Campaigns, global, season | A three-month attendance crown fights the score boast. |
| Campaigns, each chapter, any period | The global campaigns line is the activity boast. |
| Silver, global and per chapter, any period | Silver is already inside the score at 25 points. The board is there to open. |
| Records, each chapter, day, week, and season | The prize is the mastery medal. |

`ladder.minParticipants` is **10**. `ladder.topGold` is **10**. `ladder.topSilver` is **50**. They are tuning constants for the whole game, not per chapter.

## Rank, ties, and brackets

Sort the rows. Equal values share the better rank: two players on the best score are both 1st, and the next player is 3rd. Time uses the same rule on the lowest turn count.

```
topPercent = max(1, ceil(rank / N * 100))
```

Rank 1 of 100 is top 1%. Rank 1 of 4 is top 25%. Rank 10 of 100 is top 10%. Everyone in a tie shares the rank and the percent.

While the period is open, show rank, "of N", and the provisional percent. Copy for a tie adds **tied**: "4th of 40, tied".

At the close, for each rewarded board:

| Condition | Medal |
|---|---|
| N < 10 | None. Rank is stored for history. |
| topPercent ≤ 10 | Gold, bracket `top10` |
| topPercent ≤ 50 | Silver, bracket `top50` |
| Otherwise | None |

One bracket medal per player per board per period. The whole tie receives it. A player who is top 10% does not also receive the top 50% medal for that board.

The close runs for every participant, including players who are offline. Any ladder read after the boundary does the work for elapsed periods, in that same request, and a later read continues whatever is still unapplied. A second close of the same key writes nothing. The chapter finish is not refused because a clock already closed. Results are stored:

```json
{
  "playerId": "user-1",
  "ladderId": "score/global/week",
  "periodKey": "2026-W50",
  "rank": 4,
  "n": 40,
  "topPercent": 10,
  "bracket": "top10"
}
```

`bracket` is null when no medal is minted. History reads these rows.

## Standing and chase

The menu's standing looks at open rewarded boards where this player has an entry. It keeps the smallest `topPercent`. A tie prefers the longer period (season, then week, then day), then global over chapter, then score over campaigns. With no rewarded entry the standing line is absent, and the chase line is still there: the empty week, **Play a chapter · week resets…**. The activity line is present at **0 campaigns today** when the day has no finish.

| Situation | Copy |
|---|---|
| Season score, all chapters | Top 8% · season score |
| Season score, one chapter | Top 8% · season score · Chapter I |
| Day campaigns | Top 40% · today · campaigns |
| No rewarded entry | The standing line is absent |

The chase looks only at open rewarded **score** boards. The target is the next line worth crossing:

| Place | Target |
|---|---|
| Outside the top 50%, and N ≥ 10 | The worst score still inside the top 50% |
| Inside the top 50% and outside the top 10% | The worst score still inside the top 10% |
| Inside the top 10% and not 1st | The leader's score |
| 1st, with a second place | The gap down to 2nd |
| N < 10, not 1st | The next player above |
| No victory in that window | No point gap |

The gap to a score above you is `theirScore - yourScore`. Equaling a boundary score joins that tie, so the gap to the boundary is enough. The menu keeps the smallest gap. A tie prefers week, then day, then season, then global over chapter.

| Situation | Copy |
|---|---|
| 12 points short of the bracket | 12 points to top 10% this week · resets in 2d 4h |
| Inside the bracket, short of the lead | 40 points to 1st this week · resets in 2d 4h |
| Leading | Leading this week by 40 · resets in 2d 4h |
| Alone on the board | Leading this week · resets in 5h 12m |
| Crowd still under 10 | 20 points to 1st this week · resets in 2d 4h |
| No victory this week | Play a chapter · week resets in 2d 4h |

Choose a game does not use this picker. Its chase is the global weekly score board, the same sentences with **this week**.

A board scene shows the window around the player: two rows above, the player's row, two rows below. Fewer rows at an end. Each row is the name stored on the fact at finish time, or **Player** when that name is empty, plus the value and the rank. A later rename does not change the row. The rest of the board is not sent.

## Mastery

Thresholds are fields on the chapter definition. A published victory that crosses one grants that medal if the player does not already hold it for that chapter and metric and metal. One run can grant silver and gold for the same metric. A later run can grant gold after silver. A second gold is not granted. A file run grants nothing.

The season record clears when the quarter key changes. The medal stays. The chapter scene shows the lifetime personal best beside the current season's best value.

Chapter I tuning, justified by the pace anchor (8 victories in 16 turns score 1000) and the silver on the map (south 2, gate 1, citadel 2, east shoulder 1):

| Metric | Silver | Gold |
|---|---|---|
| Time, turns or fewer | 16 | 14 |
| Score, total or more | 500 | 1000 |
| Silver kept, or more | 3 | 5 |
| Copper kept | none | none |

Copper is still a season record, with a personal best and a season best. Chapter I has no copper mastery, because a scored clear often finishes at or under the starting copper. A later chapter can set the numbers.

The gap copy uses the next metal the player does not hold. Time: "1 turn from gold" means `yourBestTurns - goldTurns`. Score: "160 points from gold". Silver: "2 silver from gold". Held gold reads **gold held**.

## Medals

One medal type. `madeOf` is `Copper`, `Silver`, or `Gold`. `weight` is a positive integer. `createdTime` is the grant time in milliseconds. `source` is one of four shapes.

Match, the existing shape. This release does not create these. The inventory scene still knows how to show them:

```json
{
  "type": "match",
  "issuerId": 1001,
  "enemyId": 0,
  "gameLength": "BO5"
}
```

Campaign, one per published victory:

```json
{
  "type": "campaign",
  "definitionId": "chapter-i",
  "instanceId": "run-1"
}
```

Ladder:

```json
{
  "type": "ladder",
  "ladderId": "score/chapter/chapter-i/week",
  "periodKey": "2026-W50",
  "rank": 4,
  "topPercent": 10,
  "bracket": "top10"
}
```

Mastery:

```json
{
  "type": "mastery",
  "definitionId": "chapter-i",
  "metric": "time",
  "threshold": 14
}
```

`threshold` is the bar on the definition, not the turns the player happened to take.

Weights for medals this release grants:

| Medal | madeOf | weight | Added on melt |
|---|---|---|---|
| Chapter finished | Silver | 1 | 1 silver |
| Bracket top 50% | Silver | 1 | 1 silver |
| Bracket top 10% | Gold | 1 | 1 gold |
| Mastery silver | Silver | 1 | 1 silver |
| Mastery gold | Gold | 1 | 1 gold |

A stored match medal melts to `weight` of its own metal. Copper match weight is 1 when a future grant forgets to set it.

The sentence is generated when shown.

| Source | Sentence |
|---|---|
| Global score week, gold | Gold: Top 10% Weekly Score, Week 50 2026 |
| Chapter score week, gold | Gold: Top 10% Weekly Score, Chapter I, Week 50 2026 |
| Global campaigns day, silver | Silver: Top 50% Daily Campaigns, 13 Dec 2026 |
| Time mastery | Gold: Chapter I in 14 turns or fewer |
| Score mastery | Gold: Chapter I score 1000 or more |
| Chapter finished | Silver: finished Chapter I |
| Copper match | Copper: played a battle |

The example "Top 1%" in the brief is the rank percent of a leader. The brackets this release pays are top 10% and top 50%. The sentence uses the bracket that was paid.

Short names, for stacks and the hub button:

| Source | Short name |
|---|---|
| Ladder gold | Gold · Week 50 · Score |
| Chapter ladder | Gold · Week 50 · Chapter I |
| Mastery | Gold · Chapter I · 14 turns |
| Finish stack | Silver · Chapter I × 12 |
| Copper match stack | Copper · played × 248 |

Each published victory stores its own finish medal. The inventory groups them by `definitionId` and shows the count. Copper match medals group into one count. Ladder medals and mastery medals stay one row each.

Medal order: gold mastery, gold ladder, silver mastery, silver ladder, silver finish stacks, the copper stack. Inside a group, newest first. The first row is the most valuable medal. The server selects that medal and returns its source fields. The client builds the short name and the sentence from those fields: metal, source, period, board, chapter, metric, threshold, and the stack count. An empty medal list leaves the hub button as **Medals**.

Melt asks **Melt this medal for 1 gold?** A stack asks for a count, defaulting to all, and names the sum. Confirming adds `count × weight` of that metal to the player inventory, then destroys those medals. Coins start at zero. The inventory scene shows them. No other screen spends them.

## Scenes

Phone layout stays 390×844. New scenes use the same fade as the menu. Each new scene owns a `SkinHolder`. Skins can arrive after the copy is right.

### MenuScene

The main scene. Two lines under the player name.

1. Standing, when the player has a rewarded entry.
2. Chase.

A tap on either line opens the ladder hub. **INVENTORY** sits with the menu buttons and opens `InventoryScene`.

### GameSelectScene

The campaign select. **CHAPTER I** opens `ChapterScene`. **CUSTOM CAMPAIGN** and **BLITZ GAME** stay as they are and show no ladder line.

Two lines above the buttons:

1. Activity, published finishes only: **3 campaigns today · top 40%**. With none today: **0 campaigns today**. With a tie: **3 campaigns today · top 40%, tied**.
2. The global weekly score chase, including its countdown.

### ChapterScene

Replaces the catalog screen for one definition. Title and goal. Then:

- **START** or **CONTINUE**, as the catalog row does today. CONTINUE opens the started run, including a file run that replaced it. Finishing that file run still writes no fact.
- Run history, the same rows as today, opening that map. A file run's row does not change the record lines.
- Four record lines, season scope, published facts only. **Time · you 15 · season best 12 · gold at 14**. Held gold ends the line with **gold held**. A missing personal best omits **you**. A missing season best omits **season best**. Copper on Chapter I ends at the season best, with no gold phrase.
- This chapter's weekly score: **This week · top 23% · 4th of 40 · resets in 2d 4h**, plus that board's chase sentence. With no published victory this week: **This week · no score yet · resets in 2d 4h**.

**BACK** returns to Choose a game. START, CONTINUE, and a history row open the map. The map's Back, a confirmed Leave, and victory **OK** return here. A loss still returns to the map.

### Result screens

`CampaignBattleResultScene` and `CampaignBattleLooseScene` keep the fight lines they have. They do not show a percent, a record, or a medal. A battle has not finished the chapter.

`CampaignVictoryScene` shows the stored score lines, then the coins that moved, then **Silver medal** on a published victory, then at most two ladder lines. Those lines come from the finish notice stored on the campaign when it finished. The map reads the notice off the campaign view, including after a reload, and passes it in. A played citadel finishes on the game request; that response stays the game, and the notice is what the victory scene reads. A moved coin is **5 silver added** or **2 gold added**. A coin that moved 0 is omitted. The coin lines do not count toward the two ladder lines. Those two, stopping early, are:

1. The best new mastery: **Gold mastery · 14 turns**. Metal order is gold then silver. Metric order is time, score, silver, copper.
2. A new lifetime record that did not just grant that line: **New personal best: 15 turns, 1 turn from gold**.
3. This chapter's weekly score: **Weekly score: top 31% → top 18%**. The first published victory of the week is **Weekly score: top 18%**.

A percent line appears only when the integer changed. A file-run victory shows the score lines and the coins that moved, and omits the medal and the ladder lines. Leave stays **Left. No score.** When that leave moved a coin, the same sheet adds **5 silver added** or **2 gold added**.

**OK** opens `ChapterScene`.

### LadderScene

The hub.

- Weekly global score: percent, rank of N, countdown, and the five-row window.
- Season global score: percent, rank of N, and countdown. No window.
- Buttons: **Global**, **Chapters**, **Records**, **History**, **Medals** with the most valuable short name when a medal exists. **Medals** opens `InventoryScene`.

**BACK** returns to the menu.

### LadderBoardScene

Opened from **Global** and from **Chapters**. Global offers score, silver, and campaigns. Chapters offers those three for the selected chapter, and Chapter I is the only chapter until another definition exists. A period switch offers day, week, and season. The default is week and score.

The scene shows the countdown, **4th of 40 · top 10%**, the value, and the five-row window. A rewarded open board also shows its chase sentence. A tracked board shows the window and no chase. Copy for an empty board: **No finishes yet**.

### LadderRecordsScene

One chapter, default Chapter I. Period switch day, week, season, default season. Four blocks, each with the player's value, the best value on that board, **tied** when the best rank is shared, and the mastery phrase when the definition has a threshold. Lifetime best is marked **you**. The board value is marked **this season** (or **today**, **this week**).

### LadderHistoryScene

Closed periods in which this player has a stored result, newest by the period's end. Results that share an end stay in a stable board order. One row: **Week 50 · score · 4th of 40 · top 10%**, and **Gold medal** or **Silver medal** when a bracket was paid. A close below 10 participants shows the rank and omits the medal phrase. Rows are results, including a result with no medal. A tap opens nothing.

### InventoryScene

The player inventory. Opened from the menu's **INVENTORY**, and from the hub's **Medals**. There is no second medal screen.

Coins first, always, including zeros: gold, silver, copper. Then each item key whose count is above zero. When every item is 0, the line is **No items**. Then the medal rows, in the medal order above. A row shows the short name, the count when stacked, and the generated sentence for a single medal. Melt is on the row, with the confirm above.

**BACK** returns to the scene that opened it.

## Grant times

| Event | What is written |
|---|---|
| Published victory, including a citadel taken by a campaign battle | Score frozen first. The finish notice stored on the campaign. Victory fact, added to every still-open day, week, and season that contains the finish time. Mastery medals the run newly crosses. One silver `campaign` medal, including when the run banks no gold and no silver. Gold and silver moved to the player inventory and cleared on the run. Copper and items stay. The stored score keeps the silver it froze. |
| File victory, leave, supersede, external finish | No ladder fact and no medal. Gold and silver still move, then those two coins on the run are 0. The same notice records the coins that moved. |
| Lobby match, a game with no campaign | Nothing on a ladder, no medal, and no coin move. |
| Period close | One result per participant per rewarded board, including a rank with no medal. A gold or silver ladder medal when the bracket rule pays. A later read continues participants the first read did not apply. |
| Melt | That metal added to the player inventory. Those medals removed. |

The live percent updates as soon as the fact is stored, which is what the victory screen compares.

## Out of scope, restated

Login after a close does not present the medal. The player finds it in the inventory and in history. Blitz, custom campaigns, per-battle medals, match bonuses, a rare bonus on melt, spending the player inventory, and a published top 10 are not part of this rulebook.
