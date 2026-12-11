# Agentic implementation: skin shift

Status: ready to implement. One slice per agent session. Do not start the next slice until the current slice's exit checks pass.

Authority, in order:

1. [skin_shift.md](./skin_shift.md) — the design.
2. This file — the order, the files, the exit checks, and the resolutions below. Where it and the design differ, this file wins.

Do not reopen the design. Do not edit `PROP_TABS`, `js/heat/anim/channels.js`, `js/fx/*`, the composite editor, the game boards, the skinned buttons, or any file in `resources/skins/`.

## How an agent runs one slice

1. Read this file's resolutions and the slice you were assigned. Read the source files named in that slice. Do not re-decide the file format, the unit, or the apply mechanism.
2. Implement only that slice. Leave every existing scene playable.
3. Run the slice's tests from `tests/html5Simple` with `npm test`. Idle goldens must stay bit-identical. Do not run `npm run goldens`.
4. Slice 2 changes the tools canvas and the stage. Verify that flow in the browser. Follow [html5-scene-check](../../.cursor/skills/html5-scene-check/SKILL.md). The tools scene is the second canvas opened by `openEditorTools`. A screenshot of the first frame is not enough.
5. Stop. Report: what landed, which tests passed, what the browser showed, and anything that blocked the exit check. Do not begin the next slice in the same session unless the user asked for both.

Scripts stay classic globals. There is no new file. Bump `?v=` on every script this work edits: `SkinDocument.js` is `?v=2`, `SkinEditorScene.js` is `?v=5`, `SkinEditorToolsScene.js` is `?v=5`. Add any new global the tests call to `EXPORTED` in `tests/html5Simple/harness.js`, next to the other `skin*` names. `SkinDocument.js` does not reference Phaser.

## Resolutions (do not reopen)

| Topic | Implement this |
|---|---|
| Where the offset goes | On the placed root only, through the offset the stamp already adds. `node.channels.set('skin-shift', { offset: { col: x, row: y } })`. A composite's group offset moves its parts in `heatGroupPoint`. An item's own offset moves that item in `heatPlace`. Do not set it on parts. Do not write `center`, `orbitCenter`, `start`, or `end`. |
| Zero | `channels.clear('skin-shift')` when the current shift is exactly `0, 0`. A held `{ col: 0, row: 0 }` would still pass `heatRest`, but a cleared run leaves the object as it is today. |
| When it is written | `applySkinNodes` attaches the clock and writes the start shift before the first tick. Each playing update advances the clock, writes the channel, then calls `heatMap.update`. The field stamps after that write. A hidden or stopped field does not advance. |
| Clock | Speed `1.2`. `dt = min(max(0, delta) / 1000, 0.05)`, the same cap as `advancePoseCycle`. Ease `current += (target - current) * (1 - exp(-1.2 * dt))`. Phase starts at `toEnd`. Current starts at the start shift. |
| Arrival | Snap and reverse when both axes are within `0.05` cells of the target. Do not use `posesMatch`. Its tolerance is `1`, and a 1-cell slide would finish on the first tick. Treat start and end as equal, and hold the start value, when both axes already differ by at most `0.05`. |
| Still vs moving | Equal values hold. Unequal values ping-pong. No wait. Editing a value retargets the current leg. If the edit makes them equal, snap current to that value. |
| Unit | Add the stored `x` and `y` as cell deltas. Do not pass them through `skinFrameToField`. The scene row cell is `844/281`, so one file row is about `1.001` editor-field rows. That residual stays. |
| File keys | `shift.start.x`, `shift.start.y`, `shift.end.x`, `shift.end.y`. Never `col` or `row`. `skinShiftDocument` already ignores a point that lacks `col` and `row`. Do not add `x` or `y` to `SKIN_SHIFT_KEYS`. |
| Save | `serialize()` stays the element's own object. `skinShift` on the instance is not part of it. The skin node gains `shift` only when some number is not exactly `0`. |
| Anchor | `nodeAnchor` keeps reading `orbitCenter` or `center`. Do not add the shift to the cross. |
| Restart | Rebuilding the field builds new objects and starts each clock at its start shift. |

## Contracts

All of these live in `SkinDocument.js`.

```js
skinCopyShift(value)
// → { start: { x, y }, end: { x, y } }
```

A missing block, a missing side, or a non-finite component is `0`. This does not write the channel.

```js
skinShiftBlock(shift)
// → null when all four numbers are exactly 0
// → { start: { x, y }, end: { x, y } } otherwise
```

Use this on save. A still shift of `6, 0` is kept. A missing shift and an all-zero shift both save as no `shift` key.

```js
skinAttachShift(object, shift)
```

Sets `object.skinShift` to `{ start, end, phase: 'toEnd', x, y }` with `x, y` copied from `start`, then writes the channel. No `channels` means return. `applySkinNodes` calls this after `applySerialized`, with that node's `shift`.

```js
skinNudgeShift(object, key, dir)
```

`key` is `startX`, `startY`, `endX`, or `endY`. `dir` is `+1` or `-1`. Adds `dir` to that component. Then applies the still-vs-moving rule and writes the channel.

```js
skinAdvanceShifts(objects, delta)
```

Walks the array. Each object with `skinShift` eases, or holds if start and end match, then writes the channel. One call uses at most `0.05` s. A test that wants a long slide loops.

`mountSkin`'s `update` becomes: if the heat map is playing, `skinAdvanceShifts(nodes, delta)`, then `heatMap.update`. The order inside the `playing` branch is the only change. A stopped field still skips both.

## File

```json
{
  "factory": "item",
  "type": "back-highlight",
  "shift": {
    "start": { "x": 0, "y": 0 },
    "end": { "x": 8, "y": -4 }
  },
  "data": {}
}
```

`skinParseDocument` already deep-copies a known node, so `shift` survives without a new parser branch. Do not inject a zero block into the parsed node. Callers normalize with `skinCopyShift`.

## Slice 1 — document, clock, mount

Files: `site/html5Simple/js/ui/SkinDocument.js`, `tests/html5Simple/harness.js` (`EXPORTED` only), `tests/html5Simple/skin-document.test.js`, `site/html5Simple/index.html` (`SkinDocument.js` query only).

Implement the contracts. `applySkinNodes` attaches. `mountSkin` advances before the field tick.

Tests, in `skin-document.test.js`:

- `skinCopyShift(undefined)` and a shift with a non-finite `x` are zeros. `skinShiftBlock` of that is `null`. `skinShiftBlock` of start `6, 0` and end `6, 0` keeps both sides.
- `skinShiftDocument` converts a `center` and leaves `shift.start.x` and `shift.end.y` at the numbers in the file.
- A ball applied with no shift keeps `orbitCenter`, and `channels.combined().offset` is `{ col: 0, row: 0 }`. Its `serialize()` has no `shift` and no `skinShift`.
- A ball applied with start and end both `6, 2` keeps `orbitCenter`. After attach, the combined offset is `{ col: 6, row: 2 }`. After twenty advances of `16` ms it is still that offset.
- A ball with start `0, 0` and end `20, 0` keeps `orbitCenter` after a loop of `16` ms steps that totals about six seconds. The combined `offset.col` is greater than `15`. A further second of steps makes `offset.col` smaller than that peak. `serialize()` still has the original `orbitCenter` and no shift block.
- A coin with a constant shift keeps `center`. After one field tick, a part's placed stamp uses the group offset: read `coin.channels.combined().offset` and expect the shift. The part object has no `skinShift`.
- `mountSkin` on a document whose ball has start `4, 0` and end `4, 0` leaves `orbitCenter` at the file cell. `mounted.update(0, 16)` while playing leaves the combined offset at `4, 0`. `setVisible(false)` then `update` leaves that offset where it was (the clock does not run while stopped).

The existing mount test stubs `heatMap.update` and counts calls. An attached zero shift must not change that count.

Exit: `npm test` in `tests/html5Simple` passes. Idle goldens are unchanged. Do not open the editor in this slice.

## Slice 2 — editor

Files: `site/html5Simple/js/scenes/SkinEditorScene.js`, `site/html5Simple/js/scenes/SkinEditorToolsScene.js`, their `?v=` in `index.html`. No new document API.

### Stage

`update` calls `skinAdvanceShifts` on `this.nodes`' objects before `heatMap.update`.

`serializeDocument` adds `shift: skinShiftBlock(entry.object.skinShift)` on the node when the block is not `null`, then runs the usual `skinShiftDocument` field-to-frame conversion. The conversion must not move `x` or `y`.

Add, delete, tap, and the anchor cross stay as they are. `applySkinNodes` already attaches, so load and field rebuild start each clock from the shift stored on that node. A new row attaches with no shift and shows zeros.

`nudgeSkinShift(key, dir)` on the stage scene calls `skinNudgeShift` on the selected object.

### Tools

Under the name line, only while a placed row is selected, draw a **SHIFT** label and four steppers: **START X**, **START Y**, **END X**, **END Y**. One click is `±1`. Use a container whose children are positioned inside the block, then place the container under the name. The field steppers stay as they are.

The prop editor moves down by the block. Its scroll window is the space that remains above **BACK**. The shift block does not scroll with the tabs. With no selection, the block is hidden and the column below the field editor matches today.

`sync` refreshes the four values from the selected object's `skinShift`. `+` and `−` call `host.nudgeSkinShift` and then refresh. The status line stays **Tap the stage to move the selected element**.

### Browser

From Tests, open **SKIN EDITOR**. Add a Ball. Confirm the four values read `0` and the cross sits on the ball's anchor. Step **START X** to `4` and **END X** to `4`. The stamp moves right by four cells and the cross stays. Step **END X** to `16`. The stamp travels right, then back, while the cross stays. Select another row and confirm its values are its own. Delete the ball and confirm the block hides when nothing is selected.

Exit: `npm test` passes, goldens stay bit-identical, and the browser pass above was done on the live canvases.

## Out of scope

- Per-part shifts, a speed stepper, dragging the shift on the stage.
- A new channel, a change to stamp math, or a shift on an object that was not created by `applySkinNodes`.
- Rewriting `resources/skins/*.json`. A missing block is zero.
