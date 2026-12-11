# Skin editor

Status: implemented. The scene is `SkinEditorScene`. Build notes are in [skin_editor_agent_implementation.md](./skin_editor_agent_implementation.md). Scenes consume a skin through [skin_holder.md](./skin_holder.md).

A skin is a heat field plus an ordered list of items and composites, placed on one rectangle. That rectangle is either the phone scene or an inner window. The skin editor authors this document. Later, a scene or a window mounts the same JSON. This plan is the editor. Mounting the menu, the account card, or any other live screen is a follow-on that consumes the file defined here.

The editor is a third scene. It does not replace `UIEditorScene` or `CompositeUIEditorScene`, and it does not read or write their files. `ui-editor-init.json` stays the menu preset. `hotmap-1.json` stays the composite-editor field default.

## Locked

1. **One document, one frame.** A file skins either the phone or one window. It does not hold both.
2. **Coordinates are frame cells.** Column 0, row 0 is the top-left of the frame being skinned. A value outside `0 .. cols-1` or `0 .. rows-1` is legal and is stored as written. The view scale never changes stored numbers.
3. **The phone grid matches a mounted scene.** Cell size is `ROTATED_HEAT_CELL_PX` (3). The scene frame is 390×844. Its grid is `round(390 / 3)` by `round(844 / 3)`, which is 130×281, the same grid `attachRotatedHeatField` builds for that rectangle.
4. **A window frame is sized in cells.** Pixels are `cols * 3` by `rows * 3`. Default 80×48 (240×144). Minimum 8 on each axis. Maximum 130×281.
5. **1×, 2×, and 4× are how much world is on screen.** 1× fits the frame to the stage canvas. 2× shows a world twice the frame, frame centered. 4× shows a world four times the frame. This is how a center past the edge stays visible. It is not a zoom-in.
6. **A composite is one row.** Its parts stay inside it. Add and delete act on the root. Part count stays on that composite's existing prop tabs.
7. **The palette is the registry.** Elements come from one table beside `createItem`. Composites come from `HEAT_COMPOSITE_SPECS`. A new composite with a `label` and `tabs` appears without an edit to the scene.
8. **Props stay the props that exist.** `PROP_TABS`, `params`, `nudgeParam`, `setParam`, `serialize`, `applySerialized`. No transitions panel, no new channel, no new behaviour.
9. **The stage stays the phone canvas.** `exitTestsCanvas` on enter, `openEditorTools` for the panels, `closeEditorTools` on shutdown. BACK returns to `TestsScene`.

## How to open it

`TestsScene` gains a button **SKIN EDITOR**, directly after **COMPOSITE UI EDITOR**. It calls `fxGoTo(this, 'SkinEditorScene')`.

`SkinEditorScene` is the workspace. `SkinEditorToolsScene` is the second canvas, started with `openEditorTools(this, SkinEditorToolsScene)` and `editorHost` set to the stage, the same way the composite editor does it.

The stage starts empty: a heat field, a frame stroke, no nodes. Diffusion, cooling, and view angles start at the `UiHeatMap` defaults.

## Screen

```
Stage (390×844)                         Tools canvas
┌──────────────────────────┐            ┌────────────────────┬──────────────────┐
│ SKIN              2×     │            │ SKIN EDITOR        │ PLACED           │
│ ┌──────────────────────┐ │            │ SCENE    WINDOW    │  Coin          × │
│ │                      │ │            │ VIEW  1×  2×  4×   │  Highlight     × │
│ │   frame stroke       │ │            │                    │                  │
│ │        +             │ │            │ FIELD              │ ADD              │
│ │                      │ │            │  diffuse, cool     │ ELEMENTS         │
│ └──────────────────────┘ │            │  view X Y Z        │  Ball            │
│                          │            │                    │  Rod             │
│  margin, visible at 2×   │            │ PROPS              │  …               │
│  and 4×                  │            │  name              │ COMPOSITES       │
│                          │            │  kind tabs         │  Stone           │
└──────────────────────────┘            │                    │  Coin            │
                                        │ BACK               │  …               │
                                        │                    │ SAVE      LOAD   │
                                        └────────────────────┴──────────────────┘
```

The stage draws three things over the heat image, and nothing else:

- A 2px stroke on the frame rectangle. Scene and window use the same stroke. The stroke is the edge the coordinates are measured from.
- A cross of two 8px arms at the selected node's anchor (its center, or the ball's orbit center). The cross marks the anchor, so an orbiting ball does not drag the mark around the circle.
- Two labels fixed to the canvas corner, not to the world: **SKIN** or **WINDOW**, and the current view (**1×**, **2×**, or **4×**).

The view buttons live on the tools canvas. The stage label only reports the mode.

Tap on the stage calls `retarget` on the selected node with the tapped cell, including a tap in the margin. Tap does not change which node is selected. Heat stamps have no hit targets. The status line reads **Tap the stage to move the selected element**. With nothing selected it reads **Select an element**.

## Tools

Left column, top to bottom:

| Block | Contents |
|---|---|
| Title | **SKIN EDITOR** |
| Frame | **SCENE** and **WINDOW**. One is active. |
| Window size | **COLS** and **ROWS** steppers, step 1. Shown only while WINDOW is active. |
| View | **1×**, **2×**, **4×**. One is active. Default **1×**. |
| Field | Diffusion, cooling, view X, view Y, view Z. The heat map's own steppers. Frames and menu frames are not on this panel. |
| Props | Name line, then one `UiPropEditor` for the selected node. |
| Back | Returns to Tests. |

Right column, top to bottom:

| Block | Contents |
|---|---|
| Placed | One row per root, in add order. The row shows the palette label and the name. The selected row is the filled one. A row click selects. **×** on the row deletes that root. |
| Add | Creates one node of the palette row that is selected. Disabled until a palette row is selected. |
| Elements | The element table. One selected row for the whole palette, shared with Composites. |
| Composites | `HEAT_COMPOSITE_SPECS`, in registration order. |
| File | **SAVE** and **LOAD**. |

Palette selection and placed selection are different. Choosing Ball in the palette does not deselect the Coin on the stage. ADD uses the palette. Props, the cross, and tap-to-move use the placed selection.

Both lists scroll inside their blocks. The tools scene rebuilds rows when the document changes. It does not keep a prop editor per kind.

## Frame and view

The heat field is always the 4× world, so switching 1× / 2× / 4× only moves the camera. The field is rebuilt when the frame mode changes or when the window cols or rows change. Rebuild detaches every node, makes the new field, and applies the current document again. The placed selection is kept by index. The view scale is kept.

Pixel size of the field is four times the frame on each axis. The frame is centered, so its top-left sits at `1.5 * framePx` from the field image's top-left.

| View | World visible | Frame on the canvas |
|---|---|---|
| 1× | the frame | fitted to 390×844, aspect kept |
| 2× | 2× the frame, centered | half of that fitted size |
| 4× | the whole field | a quarter of that fitted size |

For the scene frame, 1× is zoom 1: 390×844 fills the canvas. 2× is zoom 0.5. 4× is zoom 0.25. A window is smaller than the canvas, so 1× zoom is `min(390 / framePxW, 844 / framePxH)`, and 2× and 4× divide that by 2 and 4. The camera scrolls so the frame center stays in the canvas center. The letterbox is the canvas background.

Live objects are stored in field cells, because that is what they stamp. The file is stored in frame cells. Conversion happens in one place, `SkinDocument`, on save, load, add, and tap:

```
framePxW, framePxH   frame rectangle in pixels
fieldPxW = 4 * framePxW
fieldPxH = 4 * framePxH
originPx = (1.5 * framePxW, 1.5 * framePxH)

frame → field:
  px = originPxX + col * (framePxW / frameCols)
  py = originPxY + row * (framePxH / frameRows)
  fieldCol = px / (fieldPxW / fieldCols)
  fieldRow = py / (fieldPxH / fieldRows)
```

The reverse is the same formula solved for `col` and `row`. Every `{col, row}` pair in a node's `serialize()` output is a position and is converted. Widths, heights, angles, and heat are not. On save, convert field to frame. On load and on add, convert frame to field, then `applySerialized` or `retarget`.

A node placed at the frame center uses frame cell `(frameCols / 2, frameRows / 2)`.

`mountSkin` (below) does not use this margin. A host field's cell `(0, 0)` is the frame's cell `(0, 0)`. The editor is the only caller that shifts.

## Palette

Elements, in this order. Aliases are not separate rows. `prime` is a composite, so it is not in this list.

| type | Label | Built with | Tabs |
|---|---|---|---|
| `hot-ball` | Ball | `createItem` | `UiHotBall.PROP_TABS` |
| `hot-rod` | Rod | `createItem` | `UiHotRod.PROP_TABS` |
| `back-highlight` | Highlight | `createItem` | `UiBackHighlighter.PROP_TABS` |
| `shard` | Shard | `createItem` | `UiShard.PROP_TABS` |
| `pointer` | Pointer | `createItem` | `UiPointer.PROP_TABS` |
| `round` | Round | `createItem` | `UiRound.PROP_TABS` |
| `circle` | Circle | `createItem` | `UiCircle.PROP_TABS` |
| `core` | Core | `createItem` | `UiCore.PROP_TABS` |
| `sheet` | Sheet | `createItem` | `UiSheet.PROP_TABS` |
| `disk` | Disk | `createItem` | `UiNewSheet.PROP_TABS` |

Each `heatRegisterComposite` spec gains `label` and `tabs`. `create` is unchanged. `createComposite` ignores the extra fields.

| type | Label | Tabs |
|---|---|---|
| `stone` | Stone | `HotMapUiStone.PROP_TABS` |
| `scissor` | Scissor | `HotMapUiScissor.PROP_TABS` |
| `paper` | Paper | `HotMapUiPaper.PROP_TABS` |
| `diskStack` | Disk Stack | `HotMapUiNewPaper.PROP_TABS` |
| `cross` | Cross | `HotMapUiCross.PROP_TABS` |
| `prime` | Prime | `UiPrime.PROP_TABS` |
| `stonePrime` | Stone Prime | `HotMapUiStonePrime.PROP_TABS` |
| `scissorsPrime` | Scissors Prime | `HotMapUiScissorsPrime.PROP_TABS` |
| `paperPrime` | Paper Prime | `HotMapUiPaperPrime.PROP_TABS` |
| `amountIndicator` | Amount | `HmHorisontalAmountIndicator.PROP_TABS` |
| `verticalAmountIndicator` | Amount V | `HmVerticalAmountIndicator.PROP_TABS` |
| `verticalTableAmountIndicator` | Amount Table | `HmVerticalTableAmountIndicator.PROP_TABS` |
| `coin` | Coin | `HmCoin.PROP_TABS` |
| `coin1` | Coin 1 | `HmCoin1.PROP_TABS` |
| `coin3` | Coin 3 | `HmCoin3.PROP_TABS` |

ADD builds the node with `createItem(type, heatMap)` or `createComposite(type, heatMap)`, passing the field-space center so it does not flash at the field origin. The name is the label plus a number that makes it unique in the document (`Coin`, then `Coin 2`). The new node is appended and selected.

Delete calls `detach()` on that root and drops it from the document. Inner parts are not deleted one by one. After delete, the selection moves to the previous row, or to none when the list is empty.

The name line sits above `UiPropEditor` and is not a new row type inside it. Click the line to focus it. Typing appends, Backspace deletes, Enter or a click elsewhere writes `node.name` and the object's `name`. The placed row updates. Prop tabs are rebuilt only when the selected kind changes: destroy the previous `UiPropEditor`, construct one with that type's tabs, `getTarget` returns the selected node. An empty selection hides the tabs. A type whose spec has no tabs still moves and still saves; the props block reads **No props**.

## File

Kind `skin`, version `1`. Suggested file name `skin.json`. SAVE and LOAD use `saveNamedPresetFile` and `loadUiEditorPresetFile`. Those helpers do not check kind. The skin apply path does.

```json
{
  "kind": "skin",
  "version": 1,
  "frame": { "mode": "scene" },
  "heatMap": {
    "diffusion": 9,
    "cooling": 0.08,
    "viewX": 30,
    "viewY": 35,
    "viewZ": 0
  },
  "nodes": [
    {
      "factory": "composite",
      "type": "coin",
      "data": { "name": "Coin" }
    }
  ]
}
```

A window frame is `{ "mode": "window", "cols": 80, "rows": 48 }`. A scene frame omits `cols` and `rows`. `heatMap` is the five numbers above and nothing else. `data` is `serialize()` after every `{col, row}` has been converted to frame cells. `factory` is `item` or `composite`. `type` is the `createItem` or `createComposite` name.

LOAD replaces the document: frame, heat, and nodes. It does not change the view scale. A node whose `factory` or `type` is unknown is skipped. The status line reports the skip count. The rest of the file still applies.

Refuse, and change nothing, when:

| File | Status |
|---|---|
| `kind` is missing or not `skin` | Not a skin file |
| `version` is not `1` | Unsupported skin version |
| JSON does not parse | the parser message |

An empty `nodes` array is a valid skin.

## Mount contract

Implemented beside the editor so there is one applier. Not wired to any live scene in this work.

`applySkinNodes(heatMap, nodes)` creates each node in order and calls `applySerialized` with the data unchanged. The heat map's cell `(0, 0)` must already be the frame's cell `(0, 0)`.

`mountSkin(scene, bounds, doc)` builds a non-interactive `UiHeatMap` on `bounds`, applies `doc.heatMap`, calls `applySkinNodes`, and returns `{ heatMap, nodes, setVisible, update }` in the same shape as `mountUiSkin`. For a scene document, `bounds` is the phone rectangle. For a window document, `bounds` is `cols * 3` by `rows * 3` in the host's chosen position. Stamps outside that field clip, which is the runtime behaviour of an element authored in the margin.

The editor does not call `mountSkin`. It builds the 4× field, shifts a copy of each node into field cells, and then calls `applySkinNodes`.

## Out of scope

- Pointing the menu, game select, account card, error modal, or campaign windows at a skin file.
- Importing `ui-editor-preset`, the composite-editor save, or `ui-editor-init.json`.
- Merging or restyling the two existing editors.
- Dragging a node, undo, reordering rows, listing parts, a transitions panel.
- Stop / step transport. The field plays.
- Any change to stamp math, channels, or the contents of a `PROP_TABS` list.

## Files

| Change | File |
|---|---|
| Document, palette, conversion, apply | `site/html5Simple/js/ui/SkinDocument.js` |
| Workspace, camera, frame stroke, cross | `site/html5Simple/js/scenes/SkinEditorScene.js` |
| Panels | `site/html5Simple/js/scenes/SkinEditorToolsScene.js` |
| `label` and `tabs` on each spec | the `heatRegisterComposite(...)` call at the bottom of each composite's UI file |
| Button | `site/html5Simple/js/scenes/TestsScene.js` |
| Scene list | `site/html5Simple/js/game.js` |
| Script tags and `?v=` | `site/html5Simple/index.html`. `SkinDocument.js` after the last composite file and before the scenes. The two scene scripts next to the other editor scenes. |
| Scene list | `site/html5Simple/SCENES.md` |
| Round trip of the conversion and the kind check | `tests/html5Simple/skin-document.test.js`, loaded through `harness.js` |

`SkinDocument.js` is a classic global. The test covers four facts with no Phaser scene: frame cell `(0, 0)` maps to pixel `(1.5 * framePxW, 1.5 * framePxH)`; the far corner `(cols, rows)` maps to pixel `(2.5 * framePxW, 2.5 * framePxH)`; a position round-trips; a document saved from field cells stores frame cells, and a file with `kind: "ui-editor-preset"` is refused. Goldens stay as they are. Stamp math does not change.
