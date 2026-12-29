# VKP REST API Documentation

## Overview

The VKP REST API is a comprehensive file, user, and game management system built with AWS Lambda, providing CRUD operations for JSON documents, user entities, and game entities. The API follows RESTful principles with proper HTTP status codes, ETag-based concurrency control, and RFC 7807 problem+json error responses.

## Base URL

**Production (via CloudFront)**:
```
https://vkp-consulting.fr
```

**Direct API Gateway** (for testing):
```
https://wmrksdxxml.execute-api.eu-north-1.amazonaws.com
```

## Authentication

Cognito ID token in `Authorization: Bearer <token>`. Layers: [AUTH.md](../AUTH.md).

| Prefix | API Gateway JWT | Lambda |
|--------|-----------------|--------|
| `/apiv2/public/*` | off | none |
| `/apiv2/external/*` | on | any authenticated role |
| `/apiv2/internal/*` | on | `admin` (`requireRole`) |

Missing/invalid token on protected routes: **401** (Gateway or RFC 7807). Wrong role: **403**. Simple API `/api/*` has no Cognito.

## Content Types

- **Request Content-Type**: `application/json` (required for POST, PUT, PATCH)
- **Response Content-Type**: `application/json`
- **Error Content-Type**: `application/problem+json` (RFC 7807)

## CORS

The API supports CORS with the following configuration:
- **Allowed Origin**: `https://vkp-consulting.fr` (configurable)
- **Allowed Methods**: `GET, POST, PUT, PATCH, DELETE, OPTIONS`
- **Allowed Headers**: `Content-Type, Authorization, If-Match, If-None-Match`

---

## API Endpoints Summary

| Resource | Endpoint | Methods | Who |
|----------|----------|---------|-----|
| Create guest | `/apiv2/public/create-guest` | POST | open |
| Login | `/apiv2/public/login` | POST | open |
| Current user | `/apiv2/external/me` | GET | any JWT |
| Promote guest | `/apiv2/external/promote` | POST | JWT guest |
| Player games | `/apiv2/external/games`, `/apiv2/external/games/{gameId}` | POST, GET, PUT, PATCH | any JWT |
| Campaigns | `/apiv2/external/campaigns` | GET, POST | any JWT |
| Campaign | `/apiv2/external/campaigns/{id}` | GET | any JWT |
| Campaign actions | `/apiv2/external/campaigns/{id}/actions` | POST | any JWT |
| Ladder summary | `/apiv2/external/ladders/summary` | GET | any JWT |
| Ladder chapter | `/apiv2/external/ladders/chapters/{definitionId}` | GET | any JWT |
| Ladder board | `/apiv2/external/ladders/boards` | GET | any JWT |
| Ladder records | `/apiv2/external/ladders/records/{definitionId}` | GET | any JWT |
| Ladder history | `/apiv2/external/ladders/history` | GET | any JWT |
| Inventory | `/apiv2/external/inventory` | GET | any JWT |
| Melt | `/apiv2/external/inventory/melt` | POST | any JWT |
| Finish campaign | `/apiv2/internal/users/{userId}/campaigns/{id}/finish` | POST | admin |
| **Files** | `/apiv2/internal/files` | GET, POST | admin |
| **File** | `/apiv2/internal/files/{id}` | GET, PUT, PATCH, DELETE | admin |
| **File Meta** | `/apiv2/internal/files/{id}/meta` | GET | admin |
| **Users** | `/apiv2/internal/users` | GET, POST | admin |
| **User** | `/apiv2/internal/users/{id}` | GET, PUT, PATCH, DELETE | admin |
| **User Meta** | `/apiv2/internal/users/{id}/meta` | GET | admin |
| **Cognito users** | `/apiv2/internal/cognito-users` | GET, POST | admin |
| **Cognito user** | `/apiv2/internal/cognito-users/{username}` | GET, PATCH, DELETE | admin |
| **Game profile** | `/apiv2/internal/cognito-users/{username}/game-profile` | PUT, PATCH | admin |
| **User games** | `/apiv2/internal/cognito-users/{username}/games` | GET | admin |
| **Audit logs** | `/apiv2/internal/audit-logs` | GET | admin |
| **Editor session** | `/apiv2/internal/editor-session` | POST | admin |
| **Games** | `/apiv2/internal/games` | GET, POST | admin |
| **Game** | `/apiv2/internal/games/{id}` | GET, PUT, PATCH, DELETE | admin |
| **Game Meta** | `/apiv2/internal/games/{id}/meta` | GET | admin |
| **Game Rounds** | `/apiv2/internal/games/{id}/rounds` | POST | admin |
| **Round Moves** | `/apiv2/internal/games/{gameId}/rounds/{roundId}/moves` | POST | admin |
| **Finish Round** | `/apiv2/internal/games/{gameId}/rounds/{roundId}/finish` | PATCH | admin |
| **Finish Game** | `/apiv2/internal/games/{id}/finish` | PATCH | admin |

There are no `/apiv2/files` or `/apiv2/games` routes (those 401 at the JWT authorizer).

---

## Domain model

Layered DDD: presentation → application (services + DTOs) → domain → S3 repositories. Full class diagrams: [src/domain/CLASS_DIAGRAM.md](src/domain/CLASS_DIAGRAM.md). Create/play/surrender flow: [src/domain/GAME_FLOW.md](src/domain/GAME_FLOW.md). Rewards: [src/domain/value-object/GameOutcome-diagram.md](src/domain/value-object/GameOutcome-diagram.md).

```mermaid
classDiagram
    class Game {
        +id: string
        +usersIds: string[]
        +status: GameStatus
        +rounds: Round[]
        +outcome: GameOutcome
        +inventories: GamePlayerInventory[]
        +createContext?: GameCreateContext
        +endTime?: number
    }

    class GamePlayerInventory {
        +userId: string
        +items: InventoryItems
        +currencies: InventoryCurrencies
        +time: number
    }

    class Round {
        +id: string
        +status: RoundStatus
        +startTime: number
        +winnerId?: string
        +endTime?: number
        +subRounds: SubRound[]
    }

    class SubRound {
        +idNum: number
        +status: SubRoundStatus
        +startAt: number
        +finishedAt: number
        +updatedAt: number
        +winnerId?: string
        +moves: Move[]
    }

    class Move {
        +userId: string
        +context: MoveContext
        +time: number
    }

    class MoveContext {
        +moveType: MoveType
        +size: number
        +decorId: number
        +effects: MoveEffect[]
    }

    class MoveEffect {
        +kind: MoveEffectKind
    }

    class GameEntity {
        +toGame() Game
    }

    class JsonEntity
    class GameOutcome

    Game "1" *-- "*" GamePlayerInventory
    Game "1" *-- "*" Round
    Round "1" *-- "*" SubRound
    SubRound "1" *-- "*" Move
    Move "1" *-- "1" MoveContext
    MoveContext "1" *-- "*" MoveEffect
    Game "1" *-- "1" GameOutcome
    GameEntity ..> Game
    GameEntity o-- JsonEntity
```

`GameEntity` / `UserEntity` wrap `JsonEntity` (S3 JSON + ETag) and delegate rules to `Game` / `UserProfile`. Moves live on `SubRound`, not `Round`.

| Enum | Values |
|------|--------|
| `GameStatus` | `created`, `started`, `finished`, `broken` |
| `GameTypeLength` (`Medal.gameLength`) | `BO1`, `BO3`, `BO5`, `BO7`, `BO9`, `BO11`, `BO19` |
| `RoundStatus` | `pending`, `current`, `finished` |
| `SubRoundStatus` | `init`, `wait_player`, `done`, `surrendered` |
| `MoveType` | `Stone`, `Paper`, `Scissors` |
| `MoveEffectKind` | `NegateSize`, `Overpower`, `Protection`, `SizeOnly` |
| `ActionType` (player update) | `Move`, `Surrender` |
| `GameType` (create context) | `PVP`, `PVE` |
| `RoundsLength` (create context) | `BO1`, `BO3`, `BO5`, `BO7` |
| `KindOfGame` | `classic` (same `MoveType` is always a draw; `size` and `effects` unused), `extended` (same `MoveType`: higher `size` wins, equal `size` is a draw; different types ignore `size`; optional `effects` on one throw can alter type and size comparison) |

Two HTTP shapes for the same aggregate:

| Surface | Path | Game body |
|---------|------|-----------|
| Player processor | `/apiv2/external/games` | `GameCreateContext` in; `payload` with `roundStates` / `subRoundStates` out |
| Admin CRUD | `/apiv2/internal/games` | Legacy DTO: rounds still send `moves` + `isFinished`; responses flatten all sub-round moves onto the round |

---

## Public API (`/apiv2/public`)

No JWT. CORS + JSON body.

### Create guest

**POST** `/apiv2/public/create-guest`

Empty body. Cognito `AdminCreateUser` with a `@vkp.local` email, then `USER_PASSWORD_AUTH`. Returns `guestEmail` and `tokens` (`idToken`, `accessToken`, `refreshToken`, `expiresIn`).

### Login

**POST** `/apiv2/public/login`

```json
{ "email": "user@example.com", "password": "..." }
```

Returns the same `tokens` object. Bad credentials: `401` `INVALID_CREDENTIALS`.

---

## External API (`/apiv2/external`)

JWT, any role. Header: `Authorization: Bearer <idToken>`.

### Current user

**GET** `/apiv2/external/me` — user profile for the token `sub` (creates the User entity if missing). The body stays `{ id, name, externalId }`, and includes `settings` (`{}` when none are stored). Ladder coins, medals, and standings are read from the ladder and inventory routes.

**PATCH** `/apiv2/external/me` — merge one player setting. Header `If-Match` is the user-document ETag (the same value campaign GET returns). A missing or stale `If-Match` is `412`. The body may contain only `settings`, and `settings` may contain only `hideAttackFeeNotice` as a boolean. Any other key is `400`. The server writes that one key and leaves every other stored setting. The response is the profile plus the new `ETag`.

```json
{ "settings": { "hideAttackFeeNotice": true } }
```

### Promote guest

**POST** `/apiv2/external/promote`

```json
{ "email": "real@example.com", "password": "...", "displayName": "Optional" }
```

Caller must be a guest (`@vkp.local` or group `guest`).

### Player games

Processor API (`GameProcessorService`). Not the admin CRUD body. Opponent is `NPC_1`. Created games persist `type: "BO7"` today even when `rounds` in the create context is `BO1` or `BO3`.

#### Create game

**POST** `/apiv2/external/games`

```json
{
  "gameType": "PVE",
  "rounds": "BO7",
  "kind": "classic",
  "level": { "name": "1" },
  "campaign": { "name": "intro" }
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `gameType` | string | Yes | `PVP`, `PVE` |
| `rounds` | string | Yes | `BO1`, `BO3`, `BO5`, `BO7` |
| `kind` | string | Yes | `classic` (same type is a draw; `size` and `effects` unused), `extended` (same type compares `size`; different types ignore `size`; optional `effects` on one throw) |
| `level.name` | string | Yes | non-empty |
| `campaign.name` | string | Yes | non-empty. A body that sends only `episode` is `400`. A stored game that still has `episode` loads as `campaign`, and `campaign` wins when both keys are present. Responses write `campaign` only |
| `inventories` | object[] | No | One row per player. Omit on classic and both players get 1000 of every amount. Omit on extended and both get the advanced start: 21 stones, 12 scissors, 12 papers, 3 `NA_effect_stone`, 2 `NA_effect_scissors`, 5 `NA_effect_papers`, 3 `NT_effect`, and 1000 of each coin. `time` = now |
| `max_stone_per_turn` | number | No | Extended only. Largest Stone `size` in one throw. Omit for `9`. Integer >= 1 |
| `max_scissors_per_turn` | number | No | Extended only. Largest Scissors `size` in one throw. Omit for `4`. Integer >= 1 |
| `max_paper_per_turn` | number | No | Extended only. Largest Paper `size` in one throw. Omit for `7`. Integer >= 1 |

Each inventory row:

```json
{
  "userId": "<jwt-sub or NPC_1>",
  "items": {
    "stones": 1000,
    "scissors": 1000,
    "papers": 1000,
    "NA_effect_stone": 1000,
    "NA_effect_scissors": 1000,
    "NA_effect_papers": 1000,
    "NT_effect": 1000
  },
  "currencies": { "gold": 1000, "silver": 1000, "copper": 1000 },
  "time": 1697123456789
}
```

Every count and `time` is a non-negative integer, and a provided row must include every item and currency key. `userId` must be the caller or `NPC_1`. A missing player gets the same fill as an omitted list: 1000 of every amount on classic, the advanced start on extended. Unknown or duplicate ids are `400`. `campaignId`, `campaignTile`, `campaignAttackId`, `campaignBattleSeed`, and `campaignNpcAlgorithmId` are rejected with `400`. Only a campaign Attack writes those fields onto the game.

**Success (200)**:

```json
{ "status": "created", "gameId": "game-1697123456789-abc1234" }
```

#### Get game

**GET** `/apiv2/external/games/{gameId}`

```json
{
  "status": "ok",
  "payload": {
    "gameContext": {
      "status": "created",
      "initGameContext": {
        "gameType": "PVE",
        "rounds": "BO7",
        "kind": "classic",
        "level": { "name": "1" },
        "campaign": { "name": "intro" }
      }
    },
    "playerContext": {
      "inventory": {
        "userId": "<jwt-sub>",
        "items": {
          "stones": 1000,
          "scissors": 1000,
          "papers": 1000,
          "NA_effect_stone": 1000,
          "NA_effect_scissors": 1000,
          "NA_effect_papers": 1000,
          "NT_effect": 1000
        },
        "currencies": { "gold": 1000, "silver": 1000, "copper": 1000 },
        "time": 1697123456789
      },
      "roundStates": [
        {
          "status": "current",
          "started": "2026-09-02T20:00:00.000Z",
          "finished": null,
          "roundId": "round-1",
          "winnerId": null,
          "subRoundStates": [
            {
              "idNum": 1,
              "status": "wait_player",
              "started": "2026-09-02T20:00:00.000Z",
              "finished": null,
              "updated": "2026-09-02T20:00:00.000Z",
              "winnerId": null,
              "moves": []
            }
          ]
        }
      ]
    },
    "enemyContext": {}
  }
}
```

`playerContext.inventory` is only the caller's `GamePlayerInventory`. On an extended game, `enemyContext.inventory` is the seated NPC's row in that same shape, when the other participant id starts with `NPC_`. A person's inventory is still withheld. A classic game leaves `enemyContext` as `{}`, which is what the example above shows.

```json
"enemyContext": {
  "inventory": {
    "userId": "NPC_1",
    "items": {
      "stones": 21,
      "scissors": 12,
      "papers": 12,
      "NA_effect_stone": 3,
      "NA_effect_scissors": 2,
      "NA_effect_papers": 5,
      "NT_effect": 3
    },
    "currencies": { "gold": 1000, "silver": 1000, "copper": 1000 },
    "time": 1697123456789
  }
}
```

An extended game adds the turn caps on `payload.gameContext`: `max_stone_per_turn` (default 9), `max_scissors_per_turn` (default 4), and `max_paper_per_turn` (default 7). Classic games omit them.

`roundStates` / `subRoundStates` are presentation objects (`RoundState`, `SubRoundState`). Move objects use `userId`, `context.moveType` (`Stone` \| `Paper` \| `Scissors`), `context.size`, `context.decorId`, `context.effects` (`{ kind }` objects; omitted is `[]`), `time`.

#### Update game (action)

**PUT** or **PATCH** `/apiv2/external/games/{gameId}`

```json
{
  "type": "Move",
  "context": {
    "move": {
      "userId": "<jwt-sub>",
      "context": { "moveType": "Stone", "size": 0, "decorId": 0, "effects": [] },
      "time": 1697123456789
    }
  }
}
```

`type` is `Move` or `Surrender`. Response is `status`, `gameId`, `payload` (same shape as GET, including the caller's current `inventory`), and `message`.

Classic moves and surrender do not change inventories. An extended move (`kind: extended`) spends the thrower's inventory, then the response shows that caller's updated row:

- `size` of the thrown type is removed: Stone → `stones`, Scissors → `scissors`, Paper → `papers`.
- A size effect (`NegateSize` or `Overpower`) removes one NA effect of the thrown type: Stone → `NA_effect_stone`, Scissors → `NA_effect_scissors`, Paper → `NA_effect_papers`.
- A type effect (`Protection` or `SizeOnly`) removes one `NT_effect` for that move's type.
- `time` becomes the time of the spend.

If any of those counts is too small, the move is `400` (`Not enough <item> in inventory`) and nothing is saved. A throw whose `size` is above that type's turn cap is also `400` (`exceeds max_*_per_turn`) and nothing is saved. `NPC_1` throws no effects. On an extended game its size is `1` through `min(turn cap, stock)` of a type that still has items. A playable gesture has stock of at least 1 and a turn cap of at least 1. Effects and coins do not count. When the player has no playable gesture, the player surrenders and loses. When the opponent has no playable gesture, the opponent surrenders and the player wins. That check runs before an opening move is charged, so a move against an already-empty opponent is not spent, and again after the exchange. If both sides have no playable gesture, the player surrenders. Classic play does not surrender for an empty inventory.

---

### Campaigns

Chapter I (`chapter-i`) is the only definition. Instances are stored on the user document (`users/{id}.json`) in `campaigns`. There is no `campaigns/` prefix. The ETag is that user document. Catalog `GET` creates the user row when it is missing, the same way `GET /apiv2/external/me` does, and returns that ETag so Start can send it as `If-Match`.

A missing `If-Match` on Start, on an action, or on internal finish is `428`. A mismatch is `412`. Success responses send the user ETag. CloudFront may weaken that ETag to `W/"…"` when it compresses the body. The server treats the weak tag as the same user document and writes with the strong S3 ETag.

**GET** `/apiv2/external/campaigns` — catalog. One row per definition: `id`, `title`, `goal`, `currentStatus` (`not_started` or `started`), `instanceId` when a run is started, `bestScore` (highest victory `total`, or null), and `history` of finished runs newest first (`instanceId`, `finishedAt`, `finishReason`, `score` or null).

**POST** `/apiv2/external/campaigns`

```json
{ "definitionId": "chapter-i" }
```

```json
{ "settings": { "id": "chapter-i", "title": "Chapter I" } }
```

`definitionId` starts the bundled chapter. `settings` is a campaign-editor export and starts Chapter I from that file: the map, the rules, and the inventory, kits, rounds, and rewards in the file. `settings.id` must be `chapter-i`. An export that still writes `scoreWeights.base` and `scoreWeights.perTurn` starts, and that run keeps the linear score. A body with both keys, or with neither, is `400`. A chapter check error is `400`. A settings object over 65536 bytes after parse is `400`. Warnings in the file do not block. A file start while Chapter I is already `started` finishes that run as `abandoned` (an open battle is dropped) and starts the file. A second bundled start while Chapter I is already `started` is `409`. An unknown `definitionId` is `404`. The bundled `chapter-i.json` is not modified.

**GET** `/apiv2/external/campaigns/{id}` — the instance view. An id that is not in the caller's user file is `404`. This read repairs a battle whose game already finished, or refunds an attack whose `gameId` was never stored.

**POST** `/apiv2/external/campaigns/{id}/actions`

```json
{ "type": "end_turn" }
{ "type": "attack", "q": 0, "r": -1, "from": { "q": 0, "r": 0 } }
{ "type": "autobattle" }
{ "type": "cancel_attack" }
{ "type": "dig", "q": 0, "r": 0 }
{ "type": "search", "q": 0, "r": 1 }
{ "type": "increase_mines", "q": 0, "r": 0 }
{ "type": "buy", "item": "stones", "amount": 2 }
{ "type": "buy_cart", "lines": [{ "item": "stones", "amount": 2 }, { "item": "papers", "amount": 1 }] }
{ "type": "leave" }
```

`from` on attack is optional. `sell` and any other `type` are `400`. Buying silver, gold, or an unpriced key is `400`. A buy whose count does not fit the purse is `400` (`Not enough room for <item>`). A dig of stones, scissors, or papers whose yield does not fit is `400` (`Inventory full`). Nothing is spent on either refusal. A copper dig is not refused for room. `buy_cart` buys every line in that same save. `lines` has 1 to 7 entries, and each `amount` is a positive integer. A duplicate item, an item that is not for sale, a line that does not fit (`Not enough room for <item>`), a bill above the wallet, or no action point is `400`. A refused cart writes nothing.

Success body:

```json
{
  "campaign": { "id": "campaign-1730000000000-ab12cd", "status": "started", "turns": 1 },
  "gameId": "game-1730000000000-abc",
  "battleOutcome": { "result": "victory", "q": 0, "r": -1, "captured": true },
  "found": { "items": { "scissors": 4 }, "currencies": { "silver": 2, "copper": 6 } }
}
```

`gameId` is present on Attack. `battleOutcome` is present on Autobattle when the match finished as a win or a loss, and on `GET /apiv2/external/campaigns/{id}` while that result is still stored. The next accepted command clears it. A defeat adds `battleOutcome.garrison` as `{ npcAlgorithmId, inventory }`, the NPC stock left on that tile. `npcAlgorithmId` is `npc-v1` (throw size 1 through the turn cap) or `npc-greed-v1` (throw size 1). A victory omits it. `reward` is the victory reward, or null on a defeat. `spent.items` is the items thrown in the match. `found` is present on Search and is not repeated on later reads. It is the stash. `lost` is present on that same response when an item did not fit, and on a victory `battleOutcome` when the reward did not fit. A victory `reward` is what landed in the purse. `campaign` is the instance view: rules (`digCost`, `searchCost`, `increaseMinesCost`, `battleEntry`, `attackFee` on a fee chapter, `battleKit` on a wager chapter, `marketplace`, `scoreWeights`, `maxStonePerTurn`, `maxScissorsPerTurn`, `maxPaperPerTurn`, `inventoryCaps`; a stored run that omits a turn cap publishes 9, 4, or 7, and a stored run that omits an inventory cap publishes 24, 24, 24, 8, 8, 8, or 6), inventory, 19 tile views, `activeBattle` as `{ gameId, q, r }` or null, `blockedReasons`, the last 20 log entries newest first, and `score` only after victory. Chapter I is `battleEntry` `fee` with `attackFee` 10 copper. Attack moves every campaign item into the match and the tile garrison onto the NPC. Cancel before a throw returns those items, the fee, and the action point. BACK inside the match surrenders: the items still in the game return, and the fee stays spent. A finished extended match where neither side reached the best-of wins is a defeat: the items still in the game return, and the fee stays spent. A seen tile includes `garrison` only after a lost battle there; that object is the stock the next attack uses. `turns` is `turnNumber + 1`. An owned tile includes `paysThisTurn`: true when this End Turn will add that tile's `income.perTurn`, false when the tile was taken this turn or `perTurn` is 0.

Map commands, Buy, buy_cart, and Leave during an open battle are `409` and include `gameId` when the linked game id is known. A command on a finished instance is `409`. Autobattle with no open battle, or after a throw exists, is `409`.

**POST** `/apiv2/internal/users/{userId}/campaigns/{id}/finish` — admin. Body `{ "reason": "external" }`. Any other reason is `400`. Rejected while a battle is open (`409`) and when the instance is already finished (`409`). No score is stored.

### Ladders

The caller is the token subject (`request.user.userId`). Paths do not take a player id. **GET** `/apiv2/external/me` stays `{ id, name, externalId }`.

Ladder GETs may close an elapsed period before the body is built. Summary, chapter, board, records, and history send `Cache-Control: no-store`. They ignore `If-None-Match` and do not answer `304`. Errors are RFC 7807. An unknown `period` is `400`. An unknown board id or chapter definition is `404`. A request with no caller is `404`.

`period` is `day`, `week`, or `season`.

**GET** `/apiv2/external/ladders/summary` — menu and Choose a game. `standing` is null when the player has no rewarded entry. `closestChase.kind` is `bracket`, `lead`, `ahead`, `next`, or `empty`. With no score entry, `closestChase` is `empty` on the week clock and still has `resetAt`. `weeklyChase` is the global score week board. `activity` is the day campaigns board and is present when `count` is 0. `valuableMedal` is the highest-ranked medal, or null.

```json
{
  "serverNow": 1760000000000,
  "standing": {
    "boardId": "score/global",
    "period": "season",
    "topPercent": 8,
    "definitionId": null,
    "rank": 4,
    "n": 40,
    "tied": false
  },
  "closestChase": {
    "kind": "bracket",
    "period": "week",
    "resetAt": 1764547200000,
    "gap": 12,
    "boardId": "score/global",
    "bracket": 10
  },
  "weeklyChase": {
    "kind": "bracket",
    "period": "week",
    "resetAt": 1764547200000,
    "gap": 12,
    "boardId": "score/global",
    "bracket": 10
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

**GET** `/apiv2/external/ladders/chapters/{definitionId}` — one chapter block. `records` has one row per metric (`time`, `score`, `silver`, `copper`). `you` is the lifetime best, or null. `seasonBest` is this player's value on the open season record board, or null. `held` is `Gold`, `Silver`, or null. `weekly` is the chapter score week board, or null when the player has no fact this week. When `weekly` is null the body also has `weeklyResetAt`. An unknown definition is `404`.

**GET** `/apiv2/external/ladders/boards?id=score/global&period=week` — one open board window. `id` is a query parameter because board ids contain slashes (`score/global`, `record/chapter/chapter-i/time`) and the router captures one path segment. There is no `/boards/{boardId}` route. `id` is the board id without a clock. Omit `period` for `week`. The body is `resetAt`, `serverNow`, `rank`, `n`, `topPercent`, `tied`, `value`, `rewarded`, `chase` or null, and `neighbors` (at most five rows: `playerId`, `name`, `value`, `rank`, with the player in the middle). No facts returns `n: 0` and `neighbors: []`. An unknown `id` is `404`.

**GET** `/apiv2/external/ladders/records/{definitionId}` — the four record metrics for the requested period. Query `period`, same enum. Omit it for `season`. `you` stays the lifetime best. `seasonBest` is the value on the requested period's record board. An unknown definition is `404`.

**GET** `/apiv2/external/ladders/history` — the caller's stored result rows, `endedAt` descending, then `ladderId` ascending. A null `bracket` is included. Each row has `playerId`, `ladderId`, `periodKey`, `endedAt`, `rank`, `n`, `topPercent`, `bracket` (`top10`, `top50`, or null), and `granted`.

**GET** `/apiv2/external/inventory` — the stored inventory and nothing derived: `gold`, `silver`, `copper`, `items`, and `medals`. This read does not close a period and does not send `Cache-Control: no-store`. The user-document `ETag` is on the response so melt can send it as `If-Match`. A missing user document is `404`.

**POST** `/apiv2/external/inventory/melt` — requires `If-Match` (the user-document ETag). A missing `If-Match` is `428`. A stale ETag is `412`. The body is exactly one of these. Unknown keys are `400`.

```json
{ "medalId": "medal-1" }
{ "stack": "campaign:chapter-i", "count": 3 }
```

`medalId` and `stack` are non-empty strings. `count` is a positive integer. `{ "medalId" }` removes that medal and adds its `weight` of `madeOf`. `{ "stack", "count" }` removes the oldest medals in that stack. Stack keys are `campaign:{definitionId}` and `match:copper`. An unknown stack key, an unknown medal id, or a count above the stack is `400`. Ladder and mastery medals melt only by `medalId`. The response body is the inventory. The new user-document ETag is the `ETag` header.

## Files API (`/apiv2/internal/files`)

The Files API provides unified management for JSON documents, user entity files, and game files. It can read from `json/`, `json/users/`, and `json/games/` folders, providing a single interface for all file types.

### List Files

**GET** `/apiv2/internal/files`

Retrieve a paginated list of all files (including both regular JSON files and user files).

#### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `limit` | number | 100 | Maximum number of files to return (1-1000) |
| `cursor` | string | - | Base64-encoded cursor for pagination |
| `prefix` | string | - | Filter files by prefix |

#### Response

```json
{
  "names": ["file1", "file2", "user-123"],
  "nextCursor": "eyJuZXh0VG9rZW4iOiIxMjMifQ=="
}
```

#### Example

```bash
curl -X GET "https://vkp-consulting.fr/apiv2/internal/files?limit=10"
```

---

### Get File

**GET** `/apiv2/internal/files/{id}`

Retrieve a specific file by its ID. Works for both regular JSON files and user files.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | File identifier (alphanumeric, dots, hyphens, underscores, 1-128 chars) |

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `If-None-Match` | string | No | ETag to check if file has been modified |

#### Response

**Success (200)**:
```json
{
  "id": "file-123",
  "data": {
    "key": "value",
    "nested": {
      "property": "data"
    }
  }
}
```

**Not Modified (304)**: When `If-None-Match` matches current ETag

#### Response Headers

| Header | Description |
|--------|-------------|
| `ETag` | Entity tag for concurrency control |
| `Cache-Control` | `private, must-revalidate` |

#### Example

```bash
curl -X GET "https://vkp-consulting.fr/apiv2/internal/files/config" \
  -H "If-None-Match: \"abc123\""
```

---

### Get File Metadata

**GET** `/apiv2/internal/files/{id}/meta`

Retrieve metadata for a specific file without downloading the content.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | File identifier |

#### Response

```json
{
  "etag": "\"abc123def456\"",
  "size": 1024,
  "lastModified": "2023-10-12T18:30:00.000Z"
}
```

#### Example

```bash
curl -X GET "https://vkp-consulting.fr/apiv2/internal/files/config/meta"
```

---

### Create File

**POST** `/apiv2/internal/files`

Create a new file with the specified ID and data.

#### Request Body

```json
{
  "id": "new-file",
  "data": {
    "content": "any valid JSON structure",
    "metadata": {
      "version": "1.0"
    }
  }
}
```

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-None-Match` | string | No | Set to `*` to ensure file doesn't exist |

#### Response

**Success (201)**:
```json
{
  "id": "new-file",
  "data": {
    "content": "any valid JSON structure",
    "metadata": {
      "version": "1.0"
    }
  }
}
```

#### Response Headers

| Header | Description |
|--------|-------------|
| `Location` | URL of the created file |
| `ETag` | Entity tag for the created file |

#### Example

```bash
curl -X POST "https://vkp-consulting.fr/apiv2/internal/files" \
  -H "Content-Type: application/json" \
  -H "If-None-Match: *" \
  -d '{
    "id": "config",
    "data": {
      "database": {
        "host": "localhost",
        "port": 5432
      },
      "features": ["auth", "logging"]
    }
  }'
```

---

### Update File (Replace)

**PUT** `/apiv2/internal/files/{id}`

Replace the entire content of a file.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | File identifier |

#### Request Body

```json
{
  "key": "new value",
  "completely": "new structure"
}
```

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-Match` | string | No | ETag to ensure file hasn't been modified |

#### Response

**Success (200)**:
```json
{
  "id": "file-123",
  "data": {
    "key": "new value",
    "completely": "new structure"
  }
}
```

#### Example

```bash
curl -X PUT "https://vkp-consulting.fr/apiv2/internal/files/config" \
  -H "Content-Type: application/json" \
  -H "If-Match: \"abc123\"" \
  -d '{
    "database": {
      "host": "production-db",
      "port": 5432
    },
    "features": ["auth", "logging", "monitoring"]
  }'
```

---

### Update File (Merge)

**PATCH** `/apiv2/internal/files/{id}`

Partially update a file by merging new data with existing content.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | File identifier |

#### Request Body

```json
{
  "merge": true,
  "data": {
    "newField": "value",
    "existingField": "updated value"
  }
}
```

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-Match` | string | No | ETag to ensure file hasn't been modified |

#### Response

**Success (200)**:
```json
{
  "id": "file-123",
  "data": {
    "existingField": "updated value",
    "newField": "value",
    "otherExistingField": "preserved"
  }
}
```

#### Example

```bash
curl -X PATCH "https://vkp-consulting.fr/apiv2/internal/files/config" \
  -H "Content-Type: application/json" \
  -H "If-Match: \"abc123\"" \
  -d '{
    "merge": true,
    "data": {
      "database": {
        "host": "new-host"
      },
      "newFeature": "enabled"
    }
  }'
```

---

### Delete File

**DELETE** `/apiv2/internal/files/{id}`

Delete a file permanently.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | File identifier |

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `If-Match` | string | No | ETag to ensure file hasn't been modified |

#### Response

**Success (204)**: No content

#### Example

```bash
curl -X DELETE "https://vkp-consulting.fr/apiv2/internal/files/old-config" \
  -H "If-Match: \"abc123\""
```

---

## Users API (`/apiv2/internal/users`)

The Users API provides specialized management for user entities with structured data validation.

### List Users

**GET** `/apiv2/internal/users`

Retrieve a paginated list of all users.

#### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `limit` | number | 100 | Maximum number of users to return (1-1000) |
| `cursor` | string | - | Base64-encoded cursor for pagination |
| `prefix` | string | - | Filter users by ID prefix |

#### Response

```json
{
  "names": ["user-001", "user-002", "admin-123"],
  "nextCursor": "eyJuZXh0VG9rZW4iOiIxMjMifQ=="
}
```

#### Example

```bash
curl -X GET "https://vkp-consulting.fr/apiv2/internal/users?limit=20"
```

---

### Get User

**GET** `/apiv2/internal/users/{id}`

Retrieve a specific user by ID.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | User identifier (alphanumeric, dots, hyphens, underscores, 1-128 chars) |

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `If-None-Match` | string | No | ETag to check if user has been modified |

#### Response

**Success (200)**:
```json
{
  "id": "user-123",
  "name": "John Doe",
  "externalId": 1001
}
```

**Not Modified (304)**: When `If-None-Match` matches current ETag

#### Response Headers

| Header | Description |
|--------|-------------|
| `ETag` | Entity tag for concurrency control |
| `Cache-Control` | `private, max-age=300` |

#### Example

```bash
curl -X GET "https://vkp-consulting.fr/apiv2/internal/users/user-123" \
  -H "If-None-Match: \"abc123\""
```

---

### Get User Metadata

**GET** `/apiv2/internal/users/{id}/meta`

Retrieve metadata for a specific user without downloading the content.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | User identifier |

#### Response

```json
{
  "etag": "\"abc123def456\"",
  "size": 45,
  "lastModified": "2023-10-12T18:30:00.000Z"
}
```

#### Example

```bash
curl -X GET "https://vkp-consulting.fr/apiv2/internal/users/user-123/meta"
```

---

### Create User

**POST** `/apiv2/internal/users`

Create a new user with the specified ID, name, and external ID.

#### Request Body

```json
{
  "id": "user-123",
  "name": "John Doe",
  "externalId": 1001
}
```

#### Field Validation

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `id` | string | Yes | 1-128 chars, alphanumeric + dots, hyphens, underscores |
| `name` | string | Yes | 2-100 characters |
| `externalId` | number | Yes | Positive integer |

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-None-Match` | string | No | Set to `*` to ensure user doesn't exist |

#### Response

**Success (201)**:
```json
{
  "id": "user-123",
  "name": "John Doe",
  "externalId": 1001
}
```

#### Response Headers

| Header | Description |
|--------|-------------|
| `Location` | URL of the created user |
| `ETag` | Entity tag for the created user |

#### Example

```bash
curl -X POST "https://vkp-consulting.fr/apiv2/internal/users" \
  -H "Content-Type: application/json" \
  -H "If-None-Match: *" \
  -d '{
    "id": "user-456",
    "name": "Jane Smith",
    "externalId": 2002
  }'
```

---

### Update User (Replace)

**PUT** `/apiv2/internal/users/{id}`

Replace the entire user data.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | User identifier |

#### Request Body

```json
{
  "name": "John Smith",
  "externalId": 1002
}
```

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-Match` | string | No | ETag to ensure user hasn't been modified |

#### Response

**Success (200)**:
```json
{
  "id": "user-123",
  "name": "John Smith",
  "externalId": 1002
}
```

#### Example

```bash
curl -X PUT "https://vkp-consulting.fr/apiv2/internal/users/user-123" \
  -H "Content-Type: application/json" \
  -H "If-Match: \"abc123\"" \
  -d '{
    "name": "John Smith",
    "externalId": 1002
  }'
```

---

### Update User (Merge)

**PATCH** `/apiv2/internal/users/{id}`

Partially update a user by merging new data with existing content.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | User identifier |

#### Request Body

```json
{
  "merge": true,
  "data": {
    "name": "John Smith"
  }
}
```

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-Match` | string | No | ETag to ensure user hasn't been modified |

#### Response

**Success (200)**:
```json
{
  "id": "user-123",
  "name": "John Smith",
  "externalId": 1001
}
```

#### Example

```bash
curl -X PATCH "https://vkp-consulting.fr/apiv2/internal/users/user-123" \
  -H "Content-Type: application/json" \
  -H "If-Match: \"abc123\"" \
  -d '{
    "merge": true,
    "data": {
      "name": "John Smith"
    }
  }'
```

---

### Delete User

**DELETE** `/apiv2/internal/users/{id}`

Delete a user permanently.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | User identifier |

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `If-Match` | string | No | ETag to ensure user hasn't been modified |

#### Response

**Success (204)**: No content

#### Example

```bash
curl -X DELETE "https://vkp-consulting.fr/apiv2/internal/users/user-123" \
  -H "If-Match: \"abc123\""
```

---

## Cognito Users Admin API (`/apiv2/internal/cognito-users`)

Admin-only management of Cognito pool users, joined to S3 game profiles (`id` = Cognito `sub`). `username` is the Cognito username (email), URL-encoded. Delete is Cognito-only: the S3 profile and games are left in place. Admins cannot delete, disable, or demote themselves.

UI: https://vkp-consulting.fr/users/

### List Cognito users

**GET** `/apiv2/internal/cognito-users`

| Parameter | Type | Description |
|-----------|------|-------------|
| `limit` | number | Page size, max 60 (default 20) |
| `cursor` | string | Cognito pagination token |
| `emailPrefix` | string | Filter `email ^= "..."` |
| `group` | string | `admin`, `user`, or `guest` |

```json
{
  "users": [
    {
      "username": "ada@vkp-test.local",
      "sub": "…",
      "email": "ada@vkp-test.local",
      "displayName": "Ada",
      "group": "user",
      "enabled": true,
      "status": "CONFIRMED",
      "createdAt": "2026-01-01T00:00:00.000Z",
      "updatedAt": "2026-01-02T00:00:00.000Z",
      "gameProfile": { "id": "…", "name": "Ada", "externalId": 123 }
    }
  ],
  "nextCursor": "…"
}
```

`gameProfile` is `null` when there is no S3 object.

```bash
curl -X GET "https://vkp-consulting.fr/apiv2/internal/cognito-users?limit=20" \
  -H "Authorization: Bearer $ID_TOKEN"
```

### Create Cognito user

**POST** `/apiv2/internal/cognito-users`

```json
{
  "email": "ada@vkp-test.local",
  "password": "SecurePass12",
  "displayName": "Ada",
  "group": "user",
  "createGameProfile": true
}
```

Password: min 12 characters, at least one letter and one number. Optional `gameName` / `externalId` when creating a profile (otherwise name = displayName and `externalId` is hashed from `sub`).

**201** with the same shape as GET (includes `recentAudit`).

### Get Cognito user

**GET** `/apiv2/internal/cognito-users/{username}`

Same list item plus `recentAudit` (up to 20 events for that `sub`).

### Update Cognito user

**PATCH** `/apiv2/internal/cognito-users/{username}`

Any of `displayName`, `group`, `password`, `enabled`. Group change removes the user from `admin`/`user`/`guest` then adds the chosen group.

### Delete Cognito user

**DELETE** `/apiv2/internal/cognito-users/{username}`

**204**. Does not delete `/apiv2/internal/users/{sub}` or games.

### Game profile

**PUT** `/apiv2/internal/cognito-users/{username}/game-profile` — create or replace `{ "name", "externalId?" }` with `id = sub`.

**PATCH** `/apiv2/internal/cognito-users/{username}/game-profile` — merge `name` / `externalId` (404 if no profile).

### Games for a user

**GET** `/apiv2/internal/cognito-users/{username}/games`

Scans up to 100 game objects and returns those whose `usersIds` include the user's `sub`.

```json
{
  "games": [{ "id": "g1", "status": "created", "isFinished": false, "usersIds": ["sub", "NPC_1"] }],
  "truncated": false
}
```

### Audit logs

**GET** `/apiv2/internal/audit-logs`

| Parameter | Type | Description |
|-----------|------|-------------|
| `targetSub` | string | Limit to one user’s folder |
| `limit` | number | Default 50, max 200 |
| `cursor` | string | S3 continuation token |

Actions: `create`, `update`, `delete`, `set-group`, `set-password`, `enable`, `disable`, `upsert-game-profile`.

### Editor session

**POST** `/apiv2/internal/editor-session`

Admin only. Body is `{}`. Response is **204** with three `Set-Cookie` headers (`CloudFront-Policy`, `CloudFront-Signature`, `CloudFront-Key-Pair-Id`) scoped to `/editor/` for one hour. The browser then loads `https://vkp-consulting.fr/editor/`. This route does not accept or store a chapter file. **503** when the signing key is not configured.

---

## Games API (`/apiv2/internal/games`)

Admin CRUD for the same `Game` aggregate. Zod still accepts a **legacy round DTO** (`moves` on the round, `isFinished`, numeric `winnerId`). On write, those moves are wrapped in one `SubRound`. On read, `GameResponseDto` flattens every sub-round's moves back onto the round and maps `GameStatus` / `RoundStatus` to `isFinished`. Match length lives on `createContext.rounds` (`RoundsLength`), not on the admin DTO.

`inventories` is the full list, one `GamePlayerInventory` per `usersIds` entry (same object as the player API). Create and replace/merge accept it as optional. Omit it on create and both players get 1000 of every amount with `time` = now. Omit it on PUT or PATCH and stored rows stay; users removed from `usersIds` lose their row, and a new user gets defaults at `time` = now. A provided array replaces the collection, and any participant missing from that array still gets defaults. Moves stay `userId`, `context`, and `time`. Extended play spends a row in place; this admin API does not apply that spend itself.

### List Games

**GET** `/apiv2/internal/games`

Retrieve a paginated list of all games.

#### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `limit` | number | 100 | Maximum number of games to return (1-1000) |
| `cursor` | string | - | Base64-encoded cursor for pagination |
| `prefix` | string | - | Filter games by ID prefix |

#### Response

```json
{
  "names": ["game-001", "game-002", "game-123"],
  "nextCursor": "eyJuZXh0VG9rZW4iOiIxMjMifQ=="
}
```

#### Example

```bash
curl -X GET "https://vkp-consulting.fr/apiv2/internal/games?limit=20"
```

---

### Get Game

**GET** `/apiv2/internal/games/{id}`

Retrieve a specific game by ID. Response is the flattened admin DTO (`isFinished`, moves on the round).

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | Game identifier (alphanumeric, dots, hyphens, underscores, 1-128 chars) |

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `If-None-Match` | string | No | ETag to check if game has been modified |

#### Response

**Success (200)**:
```json
{
  "id": "game-123",
  "usersIds": ["user-001", "user-002"],
  "rounds": [
    {
      "id": "round-1",
      "moves": [
        {
          "userId": "user-001",
          "context": { "moveType": "Stone", "size": 0, "decorId": 0, "effects": [] },
          "time": 1697123456789
        }
      ],
      "isFinished": false
    }
  ],
  "isFinished": false,
  "inventories": [
    {
      "userId": "user-001",
      "items": {
        "stones": 1000, "scissors": 1000, "papers": 1000,
        "NA_effect_stone": 1000, "NA_effect_scissors": 1000, "NA_effect_papers": 1000,
        "NT_effect": 1000
      },
      "currencies": { "gold": 1000, "silver": 1000, "copper": 1000 },
      "time": 1697123456789
    }
  ],
  "etag": "\"abc123\"",
  "metadata": { "etag": "\"abc123\"", "size": 512, "lastModified": "2026-09-02T18:30:00.000Z" }
}
```

**Not Modified (304)**: When `If-None-Match` matches current ETag

#### Response Headers

| Header | Description |
|--------|-------------|
| `ETag` | Entity tag for concurrency control |
| `Cache-Control` | `private, must-revalidate` |

#### Example

```bash
curl -X GET "https://vkp-consulting.fr/apiv2/internal/games/game-123" \
  -H "If-None-Match: \"abc123\""
```

---

### Get Game Metadata

**GET** `/apiv2/internal/games/{id}/meta`

Retrieve metadata for a specific game without downloading the content.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | Game identifier |

#### Response

```json
{
  "etag": "\"abc123def456\"",
  "size": 512,
  "lastModified": "2023-10-12T18:30:00.000Z"
}
```

#### Example

```bash
curl -X GET "https://vkp-consulting.fr/apiv2/internal/games/game-123/meta"
```

---

### Create Game

**POST** `/apiv2/internal/games`

Create a new game with the specified ID, users, rounds, and finished flag.

#### Request Body

```json
{
  "id": "game-123",
  "usersIds": ["user-001", "user-002"],
  "rounds": [],
  "isFinished": false
}
```

#### Field Validation

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `id` | string | Yes | 1-128 chars, alphanumeric + dots, hyphens, underscores |
| `usersIds` | string[] | Yes | 1-10 unique user IDs |
| `rounds` | Round[] | No | Array of legacy round objects (default: []) |
| `inventories` | object[] | No | Same row as the player API. Omit to default every `usersIds` entry to 1000 at `time` = now |
| `isFinished` | boolean | No | Default: false. Mapped to `GameStatus.finished` or `created` |

**Round Object** (write DTO; stored as one `SubRound` containing `moves`):
| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `id` | string | Yes | 1-128 chars, alphanumeric + dots, hyphens, underscores |
| `moves` | Move[] | No | Array of move objects (default: []) |
| `isFinished` | boolean | No | Default: false. Mapped to `RoundStatus.finished` or `pending` |
| `startTime` | number | No | Unix timestamp in milliseconds (default: now) |
| `endTime` | number | No | Unix timestamp in milliseconds |
| `winnerId` | number | No | Coerced to string on persist (`Round.winnerId` is a user id string) |

**Move Object**:
| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `userId` | string | Yes | Valid user ID pattern |
| `context.moveType` | string | Yes | `Stone`, `Paper`, `Scissors` |
| `context.size` | number | Yes | Non-negative integer |
| `context.decorId` | number | Yes | Non-negative integer |
| `context.effects` | object[] | No | `{ kind }` values: `NegateSize`, `Overpower`, `Protection`, `SizeOnly`. Default `[]`. At most one size kind and one type kind |
| `time` | number | No | Unix timestamp in milliseconds (default: now) |

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-None-Match` | string | No | Set to `*` to ensure game doesn't exist |

#### Response

**Success (201)**:
```json
{
  "id": "game-123",
  "usersIds": ["user-001", "user-002"],
  "rounds": [],
  "isFinished": false
}
```

#### Response Headers

| Header | Description |
|--------|-------------|
| `Location` | URL of the created game |
| `ETag` | Entity tag for the created game |

#### Example

```bash
curl -X POST "https://vkp-consulting.fr/apiv2/internal/games" \
  -H "Content-Type: application/json" \
  -H "If-None-Match: *" \
  -d '{
    "id": "game-123",
    "usersIds": ["player1", "player2"],
    "rounds": [],
    "isFinished": false
  }'
```

---

### Update Game (Replace)

**PUT** `/apiv2/internal/games/{id}`

Replace the entire game data. Replace requires `usersIds`, `rounds`, and `isFinished`.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | Game identifier |

#### Request Body

```json
{
  "usersIds": ["user-001", "user-002", "user-003"],
  "rounds": [
    {
      "id": "round-1",
      "moves": [],
      "isFinished": false,
      "startTime": 1697123456789
    }
  ],
  "isFinished": false
}
```

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-Match` | string | No | ETag to ensure game hasn't been modified |

#### Response

**Success (200)**:
```json
{
  "id": "game-123",
  "usersIds": ["user-001", "user-002", "user-003"],
  "rounds": [
    {
      "id": "round-1",
      "moves": [],
      "isFinished": false
    }
  ],
  "isFinished": false
}
```

#### Example

```bash
curl -X PUT "https://vkp-consulting.fr/apiv2/internal/games/game-123" \
  -H "Content-Type: application/json" \
  -H "If-Match: \"abc123\"" \
  -d '{
    "usersIds": ["user-001", "user-002", "user-003"],
    "rounds": [],
    "isFinished": false
  }'
```

---

### Update Game (Merge)

**PATCH** `/apiv2/internal/games/{id}`

Partially update a game. Body is the same fields as PUT, all optional (`UpdateGameDto`). There is no `{ "merge": true, "data": ... }` wrapper.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | Game identifier |

#### Request Body

```json
{
  "isFinished": true
}
```

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-Match` | string | No | ETag to ensure game hasn't been modified |

#### Response

**Success (200)**:
```json
{
  "id": "game-123",
  "usersIds": ["user-001", "user-002"],
  "rounds": [
    {
      "id": "round-1",
      "moves": [],
      "isFinished": false
    }
  ],
  "isFinished": true
}
```

#### Example

```bash
curl -X PATCH "https://vkp-consulting.fr/apiv2/internal/games/game-123" \
  -H "Content-Type: application/json" \
  -H "If-Match: \"abc123\"" \
  -d '{
    "isFinished": true
  }'
```

---

### Delete Game

**DELETE** `/apiv2/internal/games/{id}`

Delete a game permanently.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | Game identifier |

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `If-Match` | string | No | ETag to ensure game hasn't been modified |

#### Response

**Success (204)**: No content

#### Example

```bash
curl -X DELETE "https://vkp-consulting.fr/apiv2/internal/games/old-game" \
  -H "If-Match: \"abc123\""
```

---

### Add Round to Game

**POST** `/apiv2/internal/games/{id}/rounds`

Add a new round. Body is the legacy round DTO; moves are stored in a single `SubRound`.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | Game identifier |

#### Request Body

```json
{
  "id": "round-2",
  "moves": [],
  "isFinished": false,
  "startTime": 1697123456789
}
```

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-Match` | string | No | ETag to ensure game hasn't been modified |

#### Response

**Success (200)**:
```json
{
  "id": "game-123",
  "usersIds": ["user-001", "user-002"],
  "rounds": [
    {
      "id": "round-1",
      "moves": [],
      "isFinished": true
    },
    {
      "id": "round-2",
      "moves": [],
      "isFinished": false
    }
  ],
  "isFinished": false
}
```

#### Example

```bash
curl -X POST "https://vkp-consulting.fr/apiv2/internal/games/game-123/rounds" \
  -H "Content-Type: application/json" \
  -H "If-Match: \"abc123\"" \
  -d '{
    "id": "round-2",
    "moves": [],
    "isFinished": false,
    "startTime": 1697123456789
  }'
```

---

### Add Move to Round

**POST** `/apiv2/internal/games/{gameId}/rounds/{roundId}/moves`

This route still exists, but `Game.addMoveToRound` throws: moves must be added on a `SubRound`. Use PUT/PATCH of the game, or the player processor (`POST`/`PUT` `/apiv2/external/games`), until this admin path is rewired.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `gameId` | string | Yes | Game identifier |
| `roundId` | string | Yes | Round identifier |

#### Request Body

```json
{
  "userId": "user-001",
  "context": { "moveType": "Stone", "size": 0, "decorId": 0, "effects": [] },
  "time": 1697123456789
}
```

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `Content-Type` | string | Yes | Must be `application/json` |
| `If-Match` | string | No | ETag to ensure game hasn't been modified |

#### Response

**Success (200)**: flattened admin game DTO (not currently reachable; domain throws `addMoveToRound is no longer supported`).

#### Example

```bash
curl -X POST "https://vkp-consulting.fr/apiv2/internal/games/game-123/rounds/round-1/moves" \
  -H "Content-Type: application/json" \
  -H "If-Match: \"abc123\"" \
  -d '{
    "userId": "user-001",
    "context": { "moveType": "Stone", "size": 0, "decorId": 0, "effects": [] }
  }'
```

---

### Finish Round

**PATCH** `/apiv2/internal/games/{gameId}/rounds/{roundId}/finish`

Mark a specific round as finished (`RoundStatus.finished`).

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `gameId` | string | Yes | Game identifier |
| `roundId` | string | Yes | Round identifier |

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `If-Match` | string | No | ETag to ensure game hasn't been modified |

#### Response

**Success (200)**:
```json
{
  "id": "game-123",
  "usersIds": ["user-001", "user-002"],
  "rounds": [
    {
      "id": "round-1",
      "moves": [
        {
          "userId": "user-001",
          "context": { "moveType": "Stone", "size": 0, "decorId": 0, "effects": [] },
          "time": 1697123456789
        }
      ],
      "isFinished": true
    }
  ],
  "isFinished": false
}
```

#### Example

```bash
curl -X PATCH "https://vkp-consulting.fr/apiv2/internal/games/game-123/rounds/round-1/finish" \
  -H "If-Match: \"abc123\""
```

---

### Finish Game

**PATCH** `/apiv2/internal/games/{id}/finish`

Mark a game as finished (`GameStatus.finished`).

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | string | Yes | Game identifier |

#### Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| `If-Match` | string | No | ETag to ensure game hasn't been modified |

#### Response

**Success (200)**:
```json
{
  "id": "game-123",
  "usersIds": ["user-001", "user-002"],
  "rounds": [
    {
      "id": "round-1",
      "moves": [],
      "isFinished": true
    }
  ],
  "isFinished": true
}
```

#### Example

```bash
curl -X PATCH "https://vkp-consulting.fr/apiv2/internal/games/game-123/finish" \
  -H "If-Match: \"abc123\""
```

---

## Error Responses

All errors follow the RFC 7807 problem+json format.

### Error Response Format

```json
{
  "type": "about:blank",
  "title": "Error Title",
  "status": 400,
  "detail": "Detailed error description",
  "instance": "/apiv2/internal/files/invalid-id"
}
```

### HTTP Status Codes

| Status | Description | When Used |
|--------|-------------|-----------|
| 200 | OK | Successful GET, PUT, PATCH |
| 201 | Created | Successful POST |
| 204 | No Content | Successful DELETE |
| 304 | Not Modified | GET with matching If-None-Match |
| 400 | Bad Request | Invalid request body or parameters |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Resource already exists (POST with If-None-Match: *) |
| 412 | Precondition Failed | ETag mismatch (If-Match) |
| 428 | Precondition Required | If-Match missing on a campaign write |
| 413 | Payload Too Large | Request body exceeds size limit |
| 415 | Unsupported Media Type | Missing or invalid Content-Type |
| 500 | Internal Server Error | Unexpected server error |

### Common Error Examples

#### Validation Error (400)

```json
{
  "type": "about:blank",
  "title": "Validation Error",
  "status": 400,
  "detail": "ID must contain only alphanumeric characters, dots, hyphens, and underscores",
  "instance": "/apiv2/internal/files/invalid-id!"
}
```

#### Not Found Error (404)

```json
{
  "type": "about:blank",
  "title": "File Not Found",
  "status": 404,
  "detail": "Entity 'nonexistent-file' not found",
  "instance": "/apiv2/internal/files/nonexistent-file"
}
```

#### Conflict Error (409)

```json
{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "Entity 'existing-file' already exists",
  "instance": "/apiv2/internal/files/existing-file"
}
```

#### Precondition Failed (412)

```json
{
  "type": "about:blank",
  "title": "Precondition Failed",
  "status": 412,
  "detail": "Entity 'file-123' ETag mismatch",
  "instance": "/apiv2/internal/files/file-123"
}
```

---

## Concurrency Control

The API uses ETags for optimistic concurrency control:

### Reading with ETags

```bash
# Get file and capture ETag
curl -X GET "https://vkp-consulting.fr/apiv2/internal/files/config" \
  -i | grep ETag
# ETag: "abc123def456"

# Use ETag to avoid unnecessary downloads
curl -X GET "https://vkp-consulting.fr/apiv2/internal/files/config" \
  -H "If-None-Match: \"abc123def456\""
# Returns 304 Not Modified if unchanged
```

### Updating with ETags

```bash
# Update only if file hasn't changed
curl -X PUT "https://vkp-consulting.fr/apiv2/internal/files/config" \
  -H "Content-Type: application/json" \
  -H "If-Match: \"abc123def456\"" \
  -d '{"new": "data"}'
# Returns 412 Precondition Failed if ETag doesn't match
```

### Creating with ETags

```bash
# Ensure file doesn't exist before creating
curl -X POST "https://vkp-consulting.fr/apiv2/internal/files/new-config" \
  -H "Content-Type: application/json" \
  -H "If-None-Match: *" \
  -d '{"initial": "data"}'
# Returns 409 Conflict if file already exists
```

---

## Pagination

List endpoints support cursor-based pagination:

### Using Pagination

```bash
# Get first page
curl -X GET "https://vkp-consulting.fr/apiv2/internal/files?limit=10"
# Response: {"names": [...], "nextCursor": "eyJuZXh0VG9rZW4iOiIxMjMifQ=="}

# Get next page using cursor
curl -X GET "https://vkp-consulting.fr/apiv2/internal/files?limit=10&cursor=eyJuZXh0VG9rZW4iOiIxMjMifQ=="
# Response: {"names": [...], "nextCursor": "..."}

# No nextCursor means you've reached the end
curl -X GET "https://vkp-consulting.fr/apiv2/internal/files?limit=10&cursor=finalCursor"
# Response: {"names": [...]} // No nextCursor field
```

---

## Rate Limiting

Currently, no rate limiting is implemented. All requests are processed immediately.

---

## File Storage Details

### File Locations

- **Regular JSON files**: Stored in `json/{id}.json`
- **User files**: Stored in `json/users/{id}.json`. Campaign instances are the `campaigns` array on this file, not a separate prefix
- **Game files**: Stored in `json/games/{id}.json`
- **Files API**: Can read from all locations automatically

### File Size Limits

- **Maximum file size**: 1MB (1,048,576 bytes)
- **Request body limit**: 1MB for POST, PUT, PATCH operations

### Supported Characters

- **File IDs**: Alphanumeric characters, dots (.), hyphens (-), underscores (_)
- **User names**: Any UTF-8 characters (2-100 length)
- **External IDs**: Positive integers

---

## SDK Examples

### JavaScript/Node.js

```javascript
// Using fetch API
const response = await fetch('https://vkp-consulting.fr/apiv2/internal/files/config', {
  headers: {
    'If-None-Match': '"abc123"'
  }
});

if (response.status === 304) {
  console.log('File not modified');
} else {
  const data = await response.json();
  console.log('File data:', data.data);
}

// Creating a user
const userResponse = await fetch('https://vkp-consulting.fr/apiv2/internal/users', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'If-None-Match': '*'
  },
  body: JSON.stringify({
    id: 'user-123',
    name: 'John Doe',
    externalId: 1001
  })
});

const user = await userResponse.json();
console.log('Created user:', user);

// Creating a game
const gameResponse = await fetch('https://vkp-consulting.fr/apiv2/internal/games', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'If-None-Match': '*'
  },
  body: JSON.stringify({
    id: 'game-123',
    type: 'BO3',
    usersIds: ['user-123', 'user-456'],
    rounds: [],
    isFinished: false
  })
});

const game = await gameResponse.json();
console.log('Created game:', game);
```

### Python

```python
import requests
import json

# Get file with ETag check
headers = {'If-None-Match': '"abc123"'}
response = requests.get('https://vkp-consulting.fr/apiv2/internal/files/config', headers=headers)

if response.status_code == 304:
    print('File not modified')
else:
    data = response.json()
    print('File data:', data['data'])

# Create user
user_data = {
    'id': 'user-123',
    'name': 'John Doe',
    'externalId': 1001
}

response = requests.post(
    'https://vkp-consulting.fr/apiv2/internal/users',
    headers={
        'Content-Type': 'application/json',
        'If-None-Match': '*'
    },
    data=json.dumps(user_data)
)

user = response.json()
print('Created user:', user)

# Create game
game_data = {
    'id': 'game-123',
    'type': 'BO3',
    'usersIds': ['user-123', 'user-456'],
    'rounds': [],
    'isFinished': False
}

response = requests.post(
    'https://vkp-consulting.fr/apiv2/internal/games',
    headers={
        'Content-Type': 'application/json',
        'If-None-Match': '*'
    },
    data=json.dumps(game_data)
)

game = response.json()
print('Created game:', game)
```

### cURL Examples

```bash
# List all files
curl -X GET "https://vkp-consulting.fr/apiv2/internal/files"

# Get specific file
curl -X GET "https://vkp-consulting.fr/apiv2/internal/files/config"

# Create new file
curl -X POST "https://vkp-consulting.fr/apiv2/internal/files" \
  -H "Content-Type: application/json" \
  -d '{"id": "config", "data": {"setting": "value"}}'

# Update file with ETag
curl -X PUT "https://vkp-consulting.fr/apiv2/internal/files/config" \
  -H "Content-Type: application/json" \
  -H "If-Match: \"abc123\"" \
  -d '{"setting": "new-value"}'

# Create user
curl -X POST "https://vkp-consulting.fr/apiv2/internal/users" \
  -H "Content-Type: application/json" \
  -d '{"id": "user-123", "name": "John Doe", "externalId": 1001}'

# Create game
curl -X POST "https://vkp-consulting.fr/apiv2/internal/games" \
  -H "Content-Type: application/json" \
  -d '{"id": "game-123", "usersIds": ["user-123", "user-456"], "rounds": [], "isFinished": false}'

# Add round to game
curl -X POST "https://vkp-consulting.fr/apiv2/internal/games/game-123/rounds" \
  -H "Content-Type: application/json" \
  -d '{"id": "round-1", "moves": [], "isFinished": false}'

# Delete file
curl -X DELETE "https://vkp-consulting.fr/apiv2/internal/files/config" \
  -H "If-Match: \"abc123\""
```

---

## Changelog

### Version 2.2 (Current)

- ✅ **Domain class diagrams**: `Game` → `Round` → `SubRound` → `Move`; backing-store `GameEntity` / `UserEntity`
- ✅ **Player processor docs**: `/apiv2/external/games` create context, `Action` update, `roundStates` / `subRoundStates`
- ✅ **Admin game DTO**: Stone/Paper/Scissors `MoveContext`; legacy flattened `moves` + `isFinished` on responses
- ✅ **Round.winnerId**: string user id in domain (admin write still accepts a number and stringifies it)
- ✅ **Admin add-move**: route present; domain rejects moves on `Round` (use `SubRound` / processor)
- ✅ **Move effects**: `MoveContext.effects` is a list of `{ kind }` value objects; Extended resolver applies size/type mechanics from one throw

### Version 2.1

- ✅ **Games API**: Complete game management with rounds and moves
- ✅ **Game Operations**: Add rounds, add moves, finish rounds, finish games
- ✅ **Game Validation**: Structured validation for games, rounds, and moves
- ✅ **Multi-User Games**: Support for 1-10 users per game
- ✅ **Immutable Game Entities**: Functional approach with immutable operations

### Version 2.0

- ✅ **Unified Files API**: Files API can now read regular JSON files, user files, and game files
- ✅ **Enhanced User Management**: Dedicated Users API with structured validation
- ✅ **Domain Architecture**: Clean separation of concerns with layered architecture
- ✅ **ETag Concurrency Control**: Full optimistic concurrency control support
- ✅ **RFC 7807 Error Format**: Standardized problem+json error responses
- ✅ **Comprehensive Testing**: 109+ tests covering all functionality
- ✅ **CORS Support**: Cross-origin request handling
- ✅ **Pagination**: Cursor-based pagination for list endpoints

### Version 1.0

- ✅ Basic file CRUD operations
- ✅ JSON document storage
- ✅ S3 integration
- ✅ API Gateway deployment

---

## Support

For API support and questions, please refer to the project documentation or contact the development team.

---

*Last updated: September 2026*
