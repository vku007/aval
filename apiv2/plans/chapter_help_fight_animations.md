# Chapter I help fight animations

Status: implemented on `ChapterHelpScene`.

The help page is the five fight lessons. The old rule sheet is gone. Each lesson stage uses the play-scene **390×844** ratio and the Blitz panel shares. A short description sits under the stage. The player presses **Play**, then **Next**.

The live match stays [`BlitzGameScene`](../../site/html5Simple/js/scenes/BlitzGameScene.js). Help does not open a match, spend copper, or show inventory tables, health bars, GO, or effects.

## Layout

Phone 390×844. BACK stays pinned at the bottom.

- Title **Help**.
- The fight stage keeps the play-scene ratio **390×844**, scaled to fit above the description and buttons. Enemy and player bands use the same Blitz shares.
- Under the stage: `1 / 5`, the two throws, and a short lesson description.
- **Play** runs the current lesson. **Next** moves on and resets the stage. After lesson 5, **Next** returns to lesson 1.
- Play and Next stay disabled while a lesson is running. BACK leaves at any time.

The help scene stays unskinned. The fight stage mounts its own heat field so the play-scene pictures can draw.

## Lessons

Size 1 is used when only the gesture was named. Chapter I throw cap is 4.

| # | Player | Enemy | Result | Rule |
|---|---|---|---|---|
| 1 | 2 Stone | 1 Stone | Player wins | Same gesture: the higher size wins. |
| 2 | 1 Stone | 1 Paper | Enemy wins | Paper beats Stone. Size is ignored when the gestures differ. |
| 3 | 3 Stone | 3 Stone | Draw | Same gesture and the same size. |
| 4 | 2 Scissors | 1 Stone | Enemy wins | Stone beats Scissors. A bigger losing stack still loses. |
| 5 | 1 Scissors | 3 Paper | Player wins | Scissors beats Paper, even when the enemy throws more. |

## Beat

1. Clear both stacks.
2. Player items fly in one by one with `addItem`.
3. Wait 0.8 s.
4. Enemy `reveal(count)`.
5. Wait 1.2 s.
6. Horizontal clash pulse and the player fight pulse, together.
7. Wait 0.6 s.
8. Dramatic clear: the loser leaves; on a same-gesture win the winner leaves with the loser. A draw clears both stacks.
9. Win pulse or loss pulse. A draw skips those pulses.
10. Show the rule caption.

Blitz waits 5 s after the enemy reveal and 2 s after the clash. Help uses the shorter waits above.

Time comes from the heat field tick. Waits are `heatFieldWait`. After every await, stop if the field is gone or BACK has left.

## Files

| Change | File |
|---|---|
| Pinned stage, caption, Play, Next | `site/html5Simple/js/scenes/ChapterHelpScene.js` |
| Lesson scripts and the shortened beat | `site/html5Simple/js/scenes/chapterHelpFight.js` |
| Rules scroll stops above the stage | `site/html5Simple/js/ladder/page.js` |
| Script tags and `?v=` | `site/html5Simple/index.html` |
| Scene copy | `site/html5Simple/SCENES.md` |

## Out of scope

Map rules, score, shop, NA / Core effects, autobattle, and a playable match on the help page.
