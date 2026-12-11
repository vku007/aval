# Agentic implementation: skin editor

Status: ready to implement. One slice per agent session. Do not start the next slice until the current slice's exit checks pass.

Authority, in order:

1. [skin_editor.md](./skin_editor.md) — the design.
2. This file — the order, the files, the exit checks, and the two corrections in [Resolutions](#resolutions-do-not-reopen). Where it and the design differ, this file wins.

Do not reopen the design. Do not mount a skin on the menu, game select, account card, error modal, or campaign windows. Do not edit `UIEditorScene`, `CompositeUIEditorScene`, their tools scenes, `ui-editor-init.json`, or `hotmap-1.json`.

## How an agent runs one slice

1. Read this file's resolutions and the slice you were assigned. Read the source files named in that slice. Do not re-decide the layout, the file format, or the coordinate system.
2. Implement only that slice. Leave every existing scene playable.
3. Run the slice's tests from `tests/html5Simple` with `npm test`. Idle goldens must stay bit-identical. Do not run `npm run goldens`.
4. For a slice that changes what a scene draws or how a control behaves, verify that flow in the browser. Follow [html5-scene-check](../../.cursor/skills/html5-scene-check/SKILL.md) for canvas clicks. A screenshot of the first frame is not enough.
5. Stop. Report: what landed, which tests passed, what the browser showed, and anything that blocked the exit check. Do not begin the next slice in the same session unless the user asked for several slices.

Scripts stay classic globals. There is no bundler. A new file is a `<script>` in `site/html5Simple/index.html` in the order in [File order](#file-order). Bump each touched file's `?v=`. The harness loads the same files through `HEAT_SCRIPTS` in `tests/html5Simple/harness.js`. Add a new heat or UI script there in the same order, and add any name the test calls to `EXPORTED`.

`SkinDocument.js` does not reference Phaser. The stage scene and the tools scene do.

## Resolutions (do not reopen)

| Topic | Implement this |
|---|---|
| Part positions | A composite `serialize()` stores `center` and `spawn` as absolute cells. Points inside `parts[].object` are deltas from the center (`hotMapStoneWithLocalPoints` in `HotMapUiComposite.js`). Shift absolute points only. Leave `parts` alone. Also leave `params` and `itemSpec` alone. |
| Which keys move | Outside `parts`, shift a value only when its key is `center`, `target`, `spawn`, `orbitCenter`, `orbitTarget`, `start`, or `end`, and the value has numeric `col` and `row`. Nested `circle`, `round`, and `item` are absolute. Walk into them. |
| Tap cells | Do not call `pointerToRotatedHeatCell`. That maps the right edge to `cols - 1`. Skin cells map the frame edge to `cols` and `rows`, which is what the stamps use (`center.col` is a continuous cell index). Convert the pointer yourself. Use `pointer.worldX` and `pointer.worldY`. |
| Field grid minimum | Pass `minCols: 1` and `minRows: 1` into `UiHeatMap`. The default minimum (48×64) would change a small window's grid and break the conversion. |
| Placement | `createComposite(type, heatMap, { name, center, animate: false })`. `createItem`, then `retarget` to the field cell in the same turn. `animate: false` so the node appears at the center instead of flying in from a spawn. |
| Delete | `clear({ instant: true })` when the node has `clear`, then `detach()`. An item with no `clear` only `detach()`s. The stamp is gone on the next frame. Do not remove inner parts one by one. |
| Prop editor lifetime | `UiPropEditor` has no `destroy`. Add one that `destroy()`s the tab buttons and tab bodies it created. Call it before building the next editor. Do not change row types, steppers, or `PROP_TABS`. |
| Tools scene registration | Load `SkinEditorToolsScene` with a script tag. Do not add it to the scene array in `game.js`. `openEditorTools` starts it on the second canvas. |
| Letterbox | The camera viewport is the fitted rectangle, centered in the 390×844 canvas. Unused canvas stays the white background. View 2× and 4× keep that viewport and divide the zoom by 2 and 4, so the frame draws at half and quarter size inside the same bars. |
| Heat save shape | Write `diffusion`, `cooling`, `viewX`, `viewY`, `viewZ` only. `UiHeatMap.serialize()` also returns `showFrames` and `showMenuFrames`. Drop those. |

## Contracts

### Frame geometry

```js
skinFrameGeometry(frame)
```

`frame` is `{ mode: 'scene' }` or `{ mode: 'window', cols, rows }`.

| Mode | Pixels | Cells |
|---|---|---|
| `scene` | 390×844 | `cols = round(390 / 3)`, `rows = round(844 / 3)` → 130×281 |
| `window` | `cols * 3` by `rows * 3` | the given cols and rows, clamped to 8..130 and 8..281 |

Cell size for the scene row axis is `844 / 281`, not 3. Use the returned pixel size. Do not assume every axis is exactly 3px.

The editor field is always four times the frame in pixels, frame centered:

```js
skinFieldGeometry(frame)
// framePx, frameCols, frameRows
// fieldPx = 4 * framePx
// fieldCols = round(fieldPxW / 3), fieldRows = round(fieldPxH / 3)
// originPx = (1.5 * framePxW, 1.5 * framePxH)
```

`UiHeatMap` bounds for that field are `{ x: 0, y: 0, width: fieldPxW, height: fieldPxH }` plus `{ minCols: 1, minRows: 1 }`.

### Cell conversion

```js
skinFrameToField(frameGeom, fieldGeom, col, row) → { col, row }
skinFieldToFrame(frameGeom, fieldGeom, col, row) → { col, row }
```

```
px = originPxX + col * (framePxW / frameCols)
py = originPxY + row * (framePxH / frameRows)
fieldCol = px * fieldCols / fieldPxW
fieldRow = py * fieldRows / fieldPxH
```

The inverse solves for `col` and `row`. Frame cell `(0, 0)` is pixel `(1.5 * framePxW, 1.5 * framePxH)`. Frame cell `(cols, rows)` is pixel `(2.5 * framePxW, 2.5 * framePxH)`. A new node is placed at frame cell `(frameCols / 2, frameRows / 2)`.

```js
skinShiftDocument(data, shiftPoint)
```

Deep-copies `data` and runs [Which keys move](#resolutions-do-not-reopen). `shiftPoint(col, row)` is `skinFrameToField` on load and on add, and `skinFieldToFrame` on save. `mountSkin` does not shift.

### Document

```js
skinEmptyDocument()
// { kind: 'skin', version: 1, frame: { mode: 'scene' }, heatMap: {...}, nodes: [] }

skinParseDocument(data) → { ok: true, doc } | { ok: false, status }
```

| Input | Result |
|---|---|
| `kind` missing or not `skin` | `{ ok: false, status: 'Not a skin file' }` |
| `version` not `1` | `{ ok: false, status: 'Unsupported skin version' }` |
| valid, including `nodes: []` | `{ ok: true, doc }` |

A node missing `factory` or `type`, or naming a type the palette does not have, is omitted. `doc.skipped` is the count. The caller writes the status. Parse does not throw for those nodes.

`heatMap` on an empty document is the `UiHeatMap` defaults: diffusion `9`, cooling `0.08`, viewX `30`, viewY `35`, viewZ `0`.

Scene save omits `cols` and `rows`. Window save writes them. Suggested file name `skin.json`.

### Palette

```js
skinElementTypes()
skinCompositeTypes()
skinPaletteEntry(factory, type)
skinUniqueName(nodes, label)
```

Elements, in order: `hot-ball` Ball, `hot-rod` Rod, `back-highlight` Highlight, `shard` Shard, `pointer` Pointer, `round` Round, `circle` Circle, `core` Core, `sheet` Sheet, `disk` Disk. No aliases. No `prime`.

Composites are `Object.keys(HEAT_COMPOSITE_SPECS)` in registration order. Each spec's `label` and `tabs` are the palette label and the prop tabs. `tabs` may be a function that returns the array, called at palette-read time, so the script does not touch `PROP_TABS` before the class exists. `create` is unchanged.

`skinUniqueName` returns `label` when that name is free, otherwise `label 2`, `label 3`, and so on.

### Apply and mount

```js
applySkinNodes(heatMap, nodes) → nodes created, in order
mountSkin(scene, bounds, doc) → { heatMap, nodes, setVisible, update }
```

`applySkinNodes` calls `createItem(type, heatMap)` or `createComposite(type, heatMap, { animate: false })`, then `applySerialized(data)` when `data` is present. Cell numbers in `data` are already in that heat map's space. Unknown types are skipped. The return list matches the created nodes only.

`mountSkin` builds `new UiHeatMap(scene, bounds, { interactive: false, minCols: 1, minRows: 1 })`, applies the five heat keys, calls `applySkinNodes`, and returns the same shape as `mountUiSkin`: `setVisible` toggles `playing` and the field view, `update` calls `heatMap.update` only while playing. The editor does not call `mountSkin`.

### Stage host

`SkinEditorScene` owns the document and the field. The tools scene calls the host. It does not keep a second copy of the nodes.

| Method | Does |
|---|---|
| `setView(scale)` | `scale` is `1`, `2`, or `4`. Moves the camera only. |
| `setFrameMode(mode)` | `'scene'` or `'window'`. Rebuilds the field. Restores the last window cols and rows. Default window is 80×48. |
| `setWindowSize(cols, rows)` | Clamps, rebuilds. Ignored while mode is `scene`. |
| `addNode(factory, type)` | Unique name, center of the frame, append, select it. |
| `deleteNode(index)` | Clear and detach, select the previous row, or none. |
| `selectPlaced(index)` | Selection for the cross, the tap, and the props. |
| `setNodeName(name)` | Writes the object `name` and the document. |
| `serializeDocument()` | Frame cells. |
| `applyDocument(doc)` | Replaces frame, heat, and nodes. Does not change the view scale. |

Rebuild: commit any focused name, `serializeDocument()`, `field.destroy()`, build the new field, shift the copy into field cells, `applySkinNodes`, keep the selected index, keep the view scale.

### Camera

The game canvas stays 390×844 (`exitTestsCanvas`). The field image is larger than the canvas. The main camera shows a window of it.

Fitted size at 1×, aspect kept:

```
fit = min(390 / framePxW, 844 / framePxH)
viewW = framePxW * fit
viewH = framePxH * fit
```

Viewport is `viewW` by `viewH`, centered in the canvas. Zoom is `fit / scale` where `scale` is 1, 2, or 4. Scroll so the frame center, world pixel `(2 * framePxW, 2 * framePxH)`, is the center of the viewport.

For the scene frame, `fit` is 1. Zoom is 1, 0.5, or 0.25. Scroll at 1× is `(1.5 * 390, 1.5 * 844)`.

### What the stage draws

- Heat image from `UiHeatMap`.
- A stroke on the frame rectangle. Width is `2 / camera.zoom` so it stays 2 screen pixels.
- A cross at the selected anchor, each arm `8 / camera.zoom` world pixels, so 8 screen pixels. Anchor is `motion.orbitCenter` for a ball, otherwise `center`. No anchor, no cross. Redraw in `update`. The cross does not follow an orbiting ball around the circle.
- Two labels, `scrollFactor(0)`, top-left: **SKIN** when the frame is the scene, **WINDOW** when it is a window, and **1×**, **2×**, or **4×**.

No stage markup, no menu frames, no object names on the heat image.

Tap: the field's hit zone already covers the whole field, including the margin. On `heatMap.onTap`, ignore the cell it computed. Read the pointer's world position and convert with `skinFieldToFrame`'s field-cell step (`(worldX - fieldX) * fieldCols / fieldPxW`). Pass that field cell to `selected.retarget`. Do not change the selection.

### Tools

Left column, top to bottom: title **SKIN EDITOR**, status line, **SCENE** / **WINDOW**, **COLS** / **ROWS** (window only), **1×** / **2×** / **4×**, field steppers, name line, one `UiPropEditor`, **BACK**.

Right column, top to bottom: **PLACED** list, **ADD**, **ELEMENTS**, **COMPOSITES**, **SAVE** / **LOAD**.

Status line: **Tap the stage to move the selected element**, or **Select an element** when nothing is selected. Save and load replace that text with their own message until the next selection change.

Field steppers are one `UiPropEditor` whose tabs are only diffusion, cooling, and view X Y Z. `getTarget` returns the heat map. Do not pass `UiHeatMap.PROP_TABS`.

Name line: click to focus. Characters append, Backspace deletes, Enter or a click elsewhere calls `setNodeName`. While focused, those keys do not nudge a stepper.

Palette selection and placed selection are independent. **ADD** is disabled until a palette row is selected. Choosing Ball does not deselect the placed Coin.

Placed row text is the palette label, then the name. **×** deletes that index. The selected row is filled. Lists scroll inside their blocks (mask, wheel, drag). Rebuild the rows when the document changes. Keep one prop editor, and replace it only when the selected `factory` and `type` change.

Active frame button and active view button are filled black with white text. Other buttons are a black outline, the same shape as `createFileButton` in `CompositeUIEditorToolsScene.js`.

SAVE and LOAD use `saveNamedPresetFile` and `loadUiEditorPresetFile`. Remember the last file name on the host. A refused parse changes nothing. A load with skips sets the status to `Loaded <name>, skipped N`. Zero skips: `Loaded <name>`.

If `SkinEditorToolsScene.js` passes about 400 lines, move the two lists into `js/ui/SkinEditorLists.js` and load that script immediately before the tools scene. Do not split earlier.

## File order

In `index.html`, after `js/ui/HmCoin3.js` and before `js/ui/UiSkin.js`:

```
js/ui/SkinDocument.js
```

Scene scripts, after `js/scenes/CompositeUIEditorToolsScene.js`:

```
js/scenes/SkinEditorScene.js
js/scenes/SkinEditorToolsScene.js
```

`SkinEditorLists.js`, when it exists, goes between those two scene scripts.

In `harness.js`, `SkinDocument.js` goes after `HmCoin3.js` in `HEAT_SCRIPTS`.

## Slices

### S1 — Document math

Read: the conversion and file sections of [skin_editor.md](./skin_editor.md), `pointerToRotatedHeatCell` and `HOT_MAP_STONE_POINT_KEYS` in the files named above, `UiHeatMap` constructor defaults.

Add `SkinDocument.js` with geometry, both conversions, `skinShiftDocument`, `skinParseDocument`, `skinEmptyDocument`, `skinElementTypes`, `skinUniqueName`. `skinCompositeTypes` may return `[]` until S2 registers labels. No Phaser.

Add `tests/html5Simple/skin-document.test.js`. Cases:

- Scene geometry is 390×844 and 130×281. Window 80×48 is 240×144.
- Frame cell `(0, 0)` maps to pixel `(1.5 * framePxW, 1.5 * framePxH)`. `(cols, rows)` maps to `(2.5 * framePxW, 2.5 * framePxH)`.
- A field cell round-trips to the same frame cell.
- A payload with `center` and `parts[0].object.center` shifts `center` and leaves the part delta unchanged. `params` is unchanged.
- `kind: "ui-editor-preset"` returns `Not a skin file`. `version: 2` returns `Unsupported skin version`. `nodes: []` is ok.
- Names: first `Coin`, second `Coin 2`.

Wire the script into `index.html` and `HEAT_SCRIPTS`. Export the names the test calls.

Exit: `npm test` passes, goldens included. No scene change. The menu and both existing editors still open.

### S2 — Registry labels, apply, mount

Read: each `heatRegisterComposite(...)` call, `createItem`, `createComposite`, `mountUiSkin`'s return shape, `HmCoin.applySerialized`, `HotMapUiComposite.applySerialized`.

Add `label` and `tabs` to every spec in the design's composite table. `tabs` is `() => Class.PROP_TABS`. Do not change `create`.

Finish `skinCompositeTypes` and `skinPaletteEntry`. Implement `applySkinNodes` and `mountSkin`.

Extend the test, using `createHeatMap` from the harness:

- Palette lists the ten elements and every registered composite, each with a non-empty label.
- `applySkinNodes` of one `hot-ball` and one `coin` on a normal 390×844 map leaves the ball's `orbitCenter` and the coin's `center` on the cells in the file. A `parts` delta is still the delta after a shift into that map and a shift back.
- A node `{ factory: 'item', type: 'nope' }` increments the skip and creates nothing.

Exit: `npm test` passes, goldens unchanged. Composite editor still adds a stone and a coin. No new scene.

### S3 — Stage and view

Read: `CompositeUIEditorScene.js` (`exitTestsCanvas`, `openEditorTools`, `leave`), `attachRotatedHeatField` bounds and `destroy`, `frameSize.js` `exitTestsCanvas`.

Add `SkinEditorScene`. Empty document, 4× field, camera, stroke, labels. No nodes yet, so the cross has nothing to mark. `setView`, `setFrameMode`, and `setWindowSize` work.

Add `SkinEditorToolsScene` with title, status, **SCENE** / **WINDOW**, cols and rows, **1×** / **2×** / **4×**, and **BACK**. No palette yet.

Register `SkinEditorScene` in `game.js` (both the log list and the `scene` array). Script tags as in [File order](#file-order). **SKIN EDITOR** on `TestsScene`, directly after **COMPOSITE UI EDITOR**.

Exit: from Tests, the stage shows a frame that fills the phone at 1×. At 2× the frame is half of that fitted size and centered, and the margin around it is visible. At 4× the frame is a quarter. **WINDOW** shows a smaller frame, letterboxed, default 80×48. Changing cols rebuilds without losing the view scale. **BACK** returns to Tests and hides the tools canvas. `npm test` still passes.

### S4 — Palette, nodes, props

Read: `UiPropEditor.js`, `CompositeUIEditorToolsScene.createObjectsList` and `createFileButton` for row metrics and button shape only. Do not copy its per-kind lists.

Add, delete, placed list, element list, composite list, field steppers, name line, and one prop editor. `UiPropEditor.destroy`. Cross follows the selected anchor. Tap moves the selected node, including a tap in the margin at 2×. Palette selection stays put when the placed selection changes.

Exit: browser checklist below for S4. Add a ball, move it past the frame at 2×, delete it, add a coin, change a prop, rename it. The composite editor's own object list is unchanged. `npm test` still passes.

### S5 — Save and load

Read: `saveNamedPresetFile` and `loadUiEditorPresetFile` in `UiEditorPreset.js`.

Wire **SAVE** and **LOAD** to `serializeDocument` and `skinParseDocument` / `applyDocument`. Status strings from the contract. Update `SCENES.md` with one row: stage is the phone, tools canvas beside it, **SKIN EDITOR** from Tests, BACK to Tests.

Exit: browser checklist for S5. `npm test` passes. Goldens unchanged.

## Browser checks

Serve `site/html5Simple` the way this repo already does. Open Tests, then **SKIN EDITOR**.

| Slice | Do this | See this |
|---|---|---|
| S3 | 1×, 2×, 4×, then WINDOW, then BACK | Frame fills the phone, then shows a margin, then shows a larger margin. Window is letterboxed. Tools canvas closes and Tests is back. |
| S4 | ADD a Ball. Switch to 2×. Tap outside the frame. ADD a Coin. Change one stepper. Rename the coin. Press × on the ball. | The ball sits on the tapped cell outside the stroke. The coin stays selected while Ball is still the palette row. The name on the row matches. The ball's stamp is gone. The coin remains. |
| S5 | SAVE. Reload the page, open the editor, LOAD that file. LOAD `resources/ui-editor-init.json`. | The loaded skin shows the same nodes inside the same frame. The view scale you had before LOAD is unchanged. The menu preset is refused, the status says `Not a skin file`, and the nodes stay. |

## Out of this implementation

- Mounting a skin on any live scene or window. `mountSkin` exists so the file has one applier. No caller outside `SkinDocument.js` and the tests.
- Importing `ui-editor-preset`, the composite-editor save, or `ui-editor-init.json` into a skin.
- Dragging, undo, row reordering, listing parts, a transitions panel, stop/step transport.
- Changes to stamp math, channels, behaviours, or the contents of any `PROP_TABS` list.
- Merging or restyling the two existing editors.

## Done when

- Tests → **SKIN EDITOR** opens a phone stage and a tools canvas. BACK returns to Tests.
- 1×, 2×, and 4× show one, two, and four frame-widths, frame centered, stored cells unchanged.
- SCENE is 130×281 on 390×844. WINDOW defaults to 80×48 and letterboxes.
- Every element and composite in the palette can be added and deleted as one row.
- Props are that type's existing tabs. The name line renames the row.
- SAVE writes kind `skin` version 1 in frame cells. LOAD restores them. A foreign kind is refused.
- `npm test` passes, idle goldens unchanged.
