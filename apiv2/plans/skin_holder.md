# Skin holder

Status: implemented. Scenes mount through `SkinHolder`. The files are in `site/html5Simple/resources/skins/`.

Every Phaser scene owns one `SkinHolder`. The holder is the scene's skin: the heat-field settings and the elements placed on that field. `scene.isSkinned` decides whether that skin is on the screen. A skinned scene loads its picture from a JSON file during `preload` and mounts it in `create`.

The file is the skin document the skin editor already writes (`kind: "skin"`, `version: 1`). `SkinHolder` does not invent a second format. It parses with `skinParseDocument` and mounts with `mountSkin`.

## Locked

1. **One holder, one rectangle.** `scene.skinHolder` is the full scene. An inner window is another `SkinHolder` on `scene.windowSkins`, keyed by the window name. A window that is its own Phaser scene (`AccountModalScene`, `ErrorModalScene`) uses `skinHolder` only.
2. **The field name is `isSkinned`.** The scene sets it. When it is true, `create` mounts `skinHolder` and `update` ticks it. When it is false, the holder may still be loaded, and nothing is mounted.
3. **The file name is the class name, the file version, and `skin`.** `MenuScene` version 1 is `resources/skins/MenuScene1skin.json`. The cache key is `MenuScene1skin`. A window file inserts the window name: `resources/skins/CampaignMapSceneShop1skin.json`.
4. **The number in the file name is the picture version.** The `version` inside the JSON stays `1`, the document format. Replacing a picture adds `MenuScene2skin.json` and the scene's holder points at `2`. The old file stays.
5. **A missing file does not block the scene.** `isSkinned` true and a failed load logs a warning, leaves the holder empty, and the scene continues unskinned.
6. **Button highlights stay in the scene.** The menu matches a highlight to a button by name. The campaign map builds a highlight on a button while the panel is open. Those links are not stored in the JSON. The holder exposes the mounted heat map so that code keeps working.
7. **The global SKIN switch stays a preference.** `localStorage` key `uiSkin` still means on or off. Menu, game select, and advanced results set `isSkinned` from that preference. Campaign scenes set `isSkinned` true and ignore the preference. The switch still calls `setUiSkinOn` and then sets `this.isSkinned`.

## What a holder keeps

```js
class SkinHolder {
  constructor(scene, config)
  // config: { name, version, kind: 'scene' | 'window', fitRods: false }
}
```

| Field | Meaning |
|---|---|
| `name` | Class name, or class name plus window name. Used in the file name. |
| `version` | Picture version. Starts at 1. |
| `kind` | `scene` or `window`. Copied into the document frame when a file has no frame. |
| `fitRods` | Window cards whose two rods are refit to the live rectangle. |
| `doc` | The parsed skin document. `null` until load succeeds. |
| `mounted` | `{ heatMap, nodes, setVisible, update }` from `mountSkin`, or `null`. |
| `path` | `resources/skins/${name}${version}skin.json` |

Methods:

| Method | Does |
|---|---|
| `preload(scene)` | `scene.load.json(cacheKey, path)` when the cache does not already have the key. |
| `read(scene)` | Reads the cache, `skinParseDocument`. On failure, `doc` stays `null` and a warning names the file. |
| `mount(scene, bounds)` | Requires `doc`. Calls `mountSkin`. Sets the heat image depth to `-1000`. With `fitRods`, refits each hot-rod with `fitUiSkinRodPath` after the nodes exist. Returns `mounted`. |
| `setVisible(on)` | Forwards to the mount. |
| `update(time, delta)` | Forwards only while mounted and visible. |
| `release()` | Destroys the mounted field and clears `mounted`. `doc` stays, so the next `mount` does not reload. |
| `nodesOf(type)` | Mounted nodes whose `kind` is `type`. The menu uses `back-highlight`. |

`SkinHolder.attach(scene, config)` constructs the holder, assigns `scene.skinHolder`, and sets `scene.isSkinned` from `config.skinned`. It also sets `scene.windowSkins` to `{}` when the scene has not set it. Every scene constructor calls `attach` immediately after `super`.

## Who is skinned

Scenes that are skinned today, and the file that replaces that path:

| Scene | `isSkinned` | File | Replaces |
|---|---|---|---|
| `MenuScene` | the `uiSkin` preference | `MenuScene1skin.json` | `mountUiSkin` of `ui-editor-init.json` |
| `GameSelectScene` | the same preference | `GameSelectScene1skin.json` | `mountGameSelectSkin` |
| `AdvancedGameResultsScene` | the same preference | `AdvancedGameResultsScene1skin.json` | `mountUiSkin` with highlighters omitted |
| `CampaignMapScene` | `true` | `CampaignMapScene1skin.json` | `mountUiSkin` with highlighters omitted |
| `CampaignBattleResultScene` | `true` | `CampaignBattleResultScene1skin.json` | `mountOutcomeSkin` |
| `CampaignVictoryScene` | `true` | `CampaignVictoryScene1skin.json` | `mountOutcomeSkin` |

`CampaignMapScene` also owns six window holders. Each is `fitRods: true`. They replace `mountUiSkinPanel` for that card. The card still computes its own pixel rectangle. The holder mounts onto that rectangle.

| Window key | File |
|---|---|
| `shop` | `CampaignMapSceneShop1skin.json` |
| `log` | `CampaignMapSceneLog1skin.json` |
| `leave` | `CampaignMapSceneLeave1skin.json` |
| `score` | `CampaignMapSceneScore1skin.json` |
| `dig` | `CampaignMapSceneDig1skin.json` |
| `attack` | `CampaignMapSceneAttack1skin.json` |

`AccountModalScene` still calls `attach` with `skinned: false`, so the full-scene holder loads no file. Log in and log out are window holders mounted on the card rectangle. Their rods stay where the file places them. Choice and create account stay the plain card.

| Window key | File |
|---|---|
| `login` | `AccountModalSceneLogin1skin.json` |
| `logout` | `AccountModalSceneLogout1skin.json` |

Every other scene, including `BootScene`, the editors, the sandboxes, and `ErrorModalScene`, calls `attach` with `skinned: false`. No file is loaded. `skinHolder.doc` stays `null`.

## Scene life

```
constructor
  SkinHolder.attach(this, { name, version, skinned })
  window holders, on the campaign map only

preload
  skinHolder.preload(this)
  each window holder preload

create
  skinHolder.read(this)
  if (this.isSkinned) skinHolder.mount(this, phone bounds)

update
  if (this.isSkinned) skinHolder.update(time, delta)
  each visible window holder update

shutdown
  skinHolder.release()
  each window holder release
```

Phone bounds are the scene camera, `{ x: 0, y: 0, width, height }`, the same rectangle `mountUiSkin` uses today.

Menu, game select, and results read the preference in `init`:

```js
this.isSkinned = isUiSkinOn()
```

`setMenuSkin`, `setSelectSkin`, and `setResultsSkin` assign `this.isSkinned` and then `setVisible` or `mount`. They stop calling `mountUiSkin` and `mountGameSelectSkin`. Text and button styling still use `styleUiSkinText` and `styleUiSkinMenuButton`, with `this.isSkinned` as the flag.

`linkMenuHighlights` looks up `this.skinHolder.nodesOf('back-highlight')` instead of `skinHost.highlighters`.

Campaign map `ensureMapSkin` becomes `skinHolder.mount` when the holder is not mounted. `ensureShopSkin` and the other five become `windowSkins[name].mount(this, rect)`. `placeHeatHighlight` receives the holder's `mounted` value where it now receives `mapSkin` or `shopSkin`. The highlight is still created in the scene, on the holder's heat map, at the button cell.

Outcome scenes mount in `create` and release on `shutdown`, as they do now, through the holder.

## Files to capture

The first JSON files are a snapshot of the skins that already ship. They are written once and committed. They are not hand-copied from the constructors.

| File | How it is captured |
|---|---|
| `MenuScene1skin.json` | `ui-editor-init.json`. Each ball, rod, and highlighter becomes a node: `factory: "item"`, `type` `hot-ball`, `hot-rod`, or `back-highlight`, `data` the object already stored. Heat is the five field numbers. Frame mode `scene`. |
| `AdvancedGameResultsScene1skin.json` | The same capture with the highlighter list left empty. |
| `CampaignMapScene1skin.json` | The same capture with the highlighter list left empty. Runtime highlights stay in `placeHeatHighlight`. |
| `GameSelectScene1skin.json` | Mount today's `mountGameSelectSkin` on a 390×844 field, then `serialize()` each rod, shard, and coin into nodes. Heat is the field that function applied. |
| `CampaignBattleResultScene1skin.json` and `CampaignVictoryScene1skin.json` | The same snapshot. Mount today's `mountOutcomeSkin` on 390×844 and serialize the heat map and each piece from `createOutcomeEditorPieces`. Both scenes share that picture, so the two files are the same snapshot. |
| The six window files | Heat from `ui-editor-init.json`. Nodes are the first two rods of that preset, with their angles and params. No fitted path. `fitRods` on the holder runs `fitUiSkinRodPath` at mount, because the card height follows the text. |

A node `data` payload is the object's own `serialize()` shape, which `applySerialized` already accepts. Centers are frame cells on a field whose origin is the rectangle, so the capture does not add the editor's 4× margin.

`ui-editor-init.json` and `hotmap-1.json` stay. The old UI editor and the composite editor still load them. Runtime scenes stop reading them for their background.

## What stays visible

- Menu, skin off: blank background, outline buttons. Skin on: the same balls, rods, and named highlights, and the same hover link.
- Game select, skin on: two rods, three shards, three coins, on the menu field settings.
- Advanced results, skin on: the menu field without those highlights.
- Campaign map: the menu field behind the map. Shop, log, leave, score, dig, and attack cards still show two rods that meet the card inset.
- Battle result and victory: the outcome pieces on the composite-editor field settings. OK still links its own highlight in the scene.

## Build order

1. **`SkinHolder.js`** after `SkinDocument.js` in `index.html` and in `HEAT_SCRIPTS`. `attach`, `preload`, `read`, `mount`, `release`, `nodesOf`. A unit test loads a tiny skin document through the harness and checks `mount` on `createHeatMap` bounds: heat keys applied, one ball center unchanged, a bad `kind` leaves `doc` null.
2. **Capture the JSON** into `site/html5Simple/resources/skins/`. The menu capture is a pure function of `ui-editor-init.json` and is tested: three balls, three rods, and the named highlights are nodes. Game-select and outcome captures run against a harness heat map and assert the node count. Commit the files.
3. **Wire the six skinned scenes** in the table. Each `update` ticks the holder. Shutdown releases it. Delete the scene's call to `mountUiSkin`, `mountGameSelectSkin`, `mountOutcomeSkin`, or `mountUiSkinPanel`.
4. **`attach` on every other scene** with `skinned: false`. Constructors only. No preload and no mount.
5. **Browser pass.** Menu SKIN off, then on, hover a button and see its highlight. Game select with the preference on. Campaign map, open shop and leave. Battle result and victory. Tests and the skin editor still open.

## Out of scope

- Pointing the skin editor's SAVE at these files. The editor still writes a chosen `skin.json`.
- New art for Account, Error, or any scene that is unskinned today.
- Removing `mountUiSkin`, `mountGameSelectSkin`, `mountOutcomeSkin`, or `mountUiSkinPanel` in the same step as the switch. They stay until step 3 has a scene on the holder, then the unused function goes. `fitUiSkinRodPath` stays.
- A second document format, or reading `ui-editor-preset` from a scene at runtime.
- Changing stamp math, highlight hover, or the SKIN preference key.
