# Skin shift

A placed skin element can sit off its authored place. The offset is `shift_x` and `shift_y` in heat-map cells. It is decoration on the skin. The element's own center, orbit, start, end, and parts stay where they were authored.

Existing skins have no shift block. They draw exactly where they draw today. The editor can set a shift on the selected element. A shift can hold still, or ease from a start shift to an end shift and back.

This adds one block to the skin document and one block to the skin editor. It does not add a prop tab, a channel, or a control on the composite editor, the game boards, or the skinned buttons.

## Locked

1. **One shift per placed row.** An item or a composite root slides as a whole. Parts keep the gaps they already have. There is no per-part shift.
2. **The unit is a heat-map cell.** `shift_x` is columns, positive to the right. `shift_y` is rows, positive down. These are the same axes the stamp uses. One unit on a mounted skin is one cell of that heat map, which is one frame cell in the file. Cell size is 3px on the editor field and on the mounted field, so the stored delta is added as-is after the usual frame-to-field conversion. It is not run through the origin shift.
3. **Zero is the current look.** A missing shift, or all four numbers at 0, adds nothing. Files already on disk are not rewritten for this.
4. **The place and the shift are different.** Tap on the stage still moves the anchor (center, or the ball's orbit center). The shift is extra, on top of that place. Saving the element does not bake the shift into `data`.
5. **Start and end are both stored.** A still decoration sets them equal, including a still zero. A moving decoration sets them apart. The picture eases from the start shift to the end shift, then back, and repeats, for as long as that skin's field plays.
6. **Skin only.** The block sits on the skin node, beside `factory`, `type`, and `data`. It is not a row in `PROP_TABS`, not a field inside `serialize()`, and not applied to any object the skin did not mount.
7. **The file stays version 1.** Old files load. A shift is optional.

## What the designer sees

The tools column is unchanged above the name line. With an element selected, a **SHIFT** block sits under the name and above that element's own tabs.

```
NAME
  Coin

SHIFT
  START X    −   0   +
  START Y    −   0   +
  END X      −   0   +
  END Y      −   0   +

  (the element's own tabs, scrolling as they do now)
```

Each row is the same − / value / + stepper as the field rows. One click steps by 1 cell. The value is the stored number. With nothing selected, the name line and the shift block are hidden, as the props block is today.

The stage already plays. No new play control.

| Start and end | On the stage |
|---|---|
| All zero | The element sits on its anchor. Same picture as before this change. |
| Equal, not zero | The element sits that many cells off the anchor and does not travel. |
| Different | The element eases from the start shift to the end shift, then eases back, and repeats. |

The white cross stays on the unshifted anchor. It marks the place a tap will move. The heat stamp is what carries the shift, so a non-zero shift leaves a gap between the cross and the picture. That gap is the decoration.

The motion uses the pose-cycle ease (exponential, speed 1.2) and turns around when it arrives, the same arrival test a pose uses. There is no wait at either end, so a slide stays readable while the field plays. Speed is not a stepper. Time comes from the field tick. A stopped field holds the shift where it is.

## File

On the node, next to `data`. Names in the file are `x` and `y`. On screen they are **START X**, **START Y**, **END X**, **END Y**. `x` is `shift_x`. `y` is `shift_y`.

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

Omit `shift` when all four numbers are 0, so a save that never touched the block does not churn the file. Load treats a missing block, a missing side, or a non-finite number as 0. Do not use `col` and `row` here. The document walker already treats `start` and `end` as points when they have `col` and `row`, and those points get the frame origin. `x` and `y` are a delta, so that walker leaves them alone.

`data` is still `serialize()` in frame cells. The shift is not inside it.

## Apply

Both the editor and `mountSkin` add the current shift on top of the authored place, after behaviours have run, and they add it again each tick. A one-time nudge of `center` would be overwritten by the orbit or the pose cycle.

The amount this tick is the blend of start and end. It is added to the stamp and not written back into the element's fields, so the next tick does not stack. When start and end match, the blend is that constant.

The editor's frame-to-field copy converts `data` only. The shift is copied onto the live entry and applied in cell units.

## Editor behaviour

- Add creates the row at shift zero.
- The steppers read and write that row's shift and refresh the stamp on the same click.
- Changing the selection shows the newly selected row's four numbers.
- Delete removes the shift with the row.
- Rebuild of the field (frame mode, window size) keeps the shift by row index, the same way it keeps the selection.
- LOAD and SAVE round-trip the block. A file that is not a skin is still refused.

## Out of scope

- A shift on an inner part.
- A speed, wait, or ease stepper.
- Dragging the shift on the stage.
- Writing the shift into item fields, channels, or `PROP_TABS`.
- Changing stamp math, the composite editor, or objects that are not mounted from a skin file.
- Rewriting existing skin files. They already mean zero.

## Files

| Change | File |
|---|---|
| Parse, omit-when-zero, apply the delta each tick | `site/html5Simple/js/ui/SkinDocument.js` |
| Keep the shift on the live row across rebuild, save, and load | `site/html5Simple/js/scenes/SkinEditorScene.js` |
| The SHIFT steppers under the name | `site/html5Simple/js/scenes/SkinEditorToolsScene.js` |
| Missing shift is zero; a constant shift offsets the stamp and stays out of `data`; start and end differ across ticks | `tests/html5Simple/skin-document.test.js` |
