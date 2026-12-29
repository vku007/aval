# html5Simple scenes

Phaser scenes in [`js/game.js`](js/game.js). Layout (`?layout=`) and FX (`?fx=`) are independent. Canvas size and other debug labels show only with `?debug=1`.

```mermaid
flowchart TD
  Boot[BootScene] -->|start after auth| Menu[MenuScene]
  Menu -->|launch overlay| Account[AccountModalScene]
  Account -->|stop| Menu
  Menu -->|START GAME| Select[GameSelectScene]
  Menu -->|ladder line| Ladder[LadderScene]
  Menu -->|INVENTORY| Inventory[InventoryScene]
  Inventory -->|BACK| Menu
  Ladder -->|BACK| Menu
  Ladder -->|Global or Chapters| Board[LadderBoardScene]
  Ladder -->|Records| Records[LadderRecordsScene]
  Ladder -->|History| History[LadderHistoryScene]
  Ladder -->|Inventory| Inventory
  Board -->|BACK| Ladder
  Records -->|BACK| Ladder
  History -->|BACK| Ladder
  Select -->|CHAPTER I| Chapter[ChapterScene]
  Select -->|CUSTOM CAMPAIGN| Setup[CampaignSetupScene]
  Setup -->|FROM CAMPAIGN FILE| Map[CampaignMapScene]
  Setup -->|BACK| Select
  Chapter -->|BACK| Select
  Chapter -->|Help| Help[ChapterHelpScene]
  Help -->|BACK| Chapter
  Chapter -->|START or CONTINUE or history| Map
  Map -->|BACK| Chapter
  Map -->|PLAY| Blitz
  Select -->|BLITZ GAME| Blitz[BlitzGameScene]
  Blitz -->|win| Result[CampaignBattleResultScene]
  Blitz -->|loss| Loose[CampaignBattleLooseScene]
  Result -->|OK| Map
  Loose -->|OK| Map
  Map -->|chapter score| Victory[CampaignVictoryScene]
  Victory -->|OK| Chapter
  Blitz -->|broken| Map
  Blitz -->|Leave| Select
  Menu -->|UI TESTS| Tests[TestsScene]
  Select -->|BACK| Menu
  Tests -->|BACK| Menu
  Tests -->|OLD UI TESTS| OldUi[OldUiScenes]
  Tests -->|COMPOSITE UI EDITOR| CompositeEditor[CompositeUIEditorScene]
  Tests -->|TEST INVENTORIES| Inventories[TestInventoriesScene]
  Inventories -->|BACK| Tests
  Tests -->|MOVE HOT ROD| HotRod[MoveHotRodScene]
  Tests -->|BACK HIGHLIGHT| BackHighlight[BackHighlightScene]
  Tests -->|SHARD| Shard[ShardScene]
  Tests -->|MOVE HOT CIRCLE| HotCircle[MoveHotCircleScene]
  OldUi -->|BACK| Tests
  OldUi -->|UI EDITOR| Editor[UIEditorScene]
  OldUi -->|UI PLAZMA BALL| UITest[UITestScene]
  OldUi -->|HOT MAP BALL| HotMap[HotMapBallScene]
  OldUi -->|ROTATED HOT MAP BALL| RotatedHotMap[RotatedHotMapBallScene]
  OldUi -->|SHEET| Sheet[SheetScene]
  Editor -->|BACK| OldUi
  CompositeEditor -->|BACK| Tests
  UITest -->|BACK| OldUi
  HotMap -->|BACK| OldUi
  RotatedHotMap -->|BACK| OldUi
  HotRod -->|BACK| Tests
  BackHighlight -->|BACK| Tests
  Shard -->|BACK| Tests
  Sheet -->|BACK| OldUi
  HotCircle -->|BACK| Tests
  Tests -->|SIMPLE GAME| Classic[ClassicGameScene]
  Tests -->|EXTENDED GAME| Extended[ExtendedGameScene]
  Tests -->|RESULTS| Results[AdvancedGameResultsScene]
  Classic -->|BACK| Tests
  Extended -->|BACK| Tests
  Results -->|OK| Tests
  Classic -->|launch overlay| Error[ErrorModalScene]
  Extended -->|launch overlay| Error
  Tests -->|launch overlay| Error
  Error -->|stop| Classic
  Error -->|stop| Extended
  Error -->|stop| Tests
  Account -->|log out reload| Boot
```

ClassicGameScene and ExtendedGameScene extend [`GamePlayScene`](js/scenes/GamePlayScene.js), which owns layout, HUD, Stage, scores, and GO. Subclasses only set move size and cancel rules.

## Scene list

| Scene | File | Kind | Player copy |
|-------|------|------|-------------|
| BootScene | [`js/scenes/BootScene.js`](js/scenes/BootScene.js) | Full screen | Title **Warm Adventure**. Subtitle **Getting ready...**, then **Tap to continue** after auth. |
| MenuScene | [`js/scenes/MenuScene.js`](js/scenes/MenuScene.js) | Full screen | Title **Warm Adventure**. Subtitle **Pick a match**. Player name in the corner. Under the caption, **MainLadderComponent** sits at the top of the button block: an orange **Ladder** panel, wider than the menu buttons. The standing line and the chase line are half-transparent fields. The countdown is a solid bright chip. The panel itself is one quarter transparent, with a back highlight behind it when the skin is on, the same way as the menu buttons. A press anywhere on the panel opens the ladder hub. Buttons: **SIGN IN** or **LOG OUT** (from the token role), START GAME, INVENTORY, UI TESTS, EXIT (stub). **INVENTORY** opens the player inventory. Bottom **SKIN IN/OFF**: **IN** fills the menu background with the heat-map preset ([`resources/ui-editor-init.json`](resources/ui-editor-init.json)), including a highlight named **Account** on the first button plus **Start Game**, **UI Tests**, and **Exit**, and cuts the button labels out of a black fill so the heat map shows through the letters; **OFF** keeps the blank background and outline buttons. Under the switch, a small line shows the build version and deploy date from [`resources/build.json`](resources/build.json). [`scripts/stamp-html5-build.sh`](../../scripts/stamp-html5-build.sh) writes that file at site deploy: short git hash, with `+` when the tree is dirty, and the UTC stamp shown in local time. |
| GameSelectScene | [`js/scenes/GameSelectScene.js`](js/scenes/GameSelectScene.js) | Full screen | Title **Warm Adventure**. Subtitle **Choose a game**. Above the buttons, a **LadderComponent** named **Ladder**. Campaigns today and the global weekly score chase are half-transparent fields. The countdown is a solid chip. The panel is one quarter transparent, with a back highlight behind it when the skin is on. Buttons: CHAPTER I, CUSTOM CAMPAIGN, BLITZ GAME, BACK. **CHAPTER I** opens the chapter. **CUSTOM CAMPAIGN** and **BLITZ GAME** show no ladder line. **CUSTOM CAMPAIGN** opens Setup campaign. |
| CampaignSetupScene | [`js/scenes/CampaignSetupScene.js`](js/scenes/CampaignSetupScene.js) | Full screen, **390×844** | Title **Warm Adventure**. Subtitle **Setup campaign**. **FROM CAMPAIGN FILE** reads an editor `chapter-i.json` and starts Chapter I from that file. A Chapter I run that is already going is left with no score, and the file becomes the run. The map opens on success. A failure shows the detail. **Reload** appears when the catalog cannot be read. BACK stays active after a failure and returns to Choose a game. |
| CampaignCatalogScene | [`js/scenes/CampaignCatalogScene.js`](js/scenes/CampaignCatalogScene.js) | Full screen, **390×844** | No longer opened from navigation. The catalog GET remains. Chapter I reads that same catalog for the goal, **START** or **CONTINUE**, and the run history. |
| ChapterScene | [`js/scenes/ChapterScene.js`](js/scenes/ChapterScene.js) | Full screen, **390×844** | Opened from Choose a game **CHAPTER I**. Title, goal, a gap, two **LadderComponent** panels in **LadderComponentSwitcher**, a gap, **START** or **CONTINUE**, a gap, then **Records**, **History**, and **Help**. **Help** opens the Chapter I help scene. **Weekly score** is this chapter's week board as the table: rank, name, and score, or **No finishes yet**. **Season score** is the short mode: rank of N and the percent. A press on the short panel makes that ladder the table and the other one short. A press on the table does nothing. Both keep the countdown in a solid chip. The panel is one quarter transparent and the info fields are half transparent, with a back highlight behind each one when the skin is on. **Records** opens a window. The line at the top reads **Your best, then the season best. Yellow is the gold line: that many turns or fewer, or that much score and silver or more. Held means you already have it.** Then **RecordsComponent**. One row per record, with no column titles. The name is **Turns** or **Score**, or the outcome picture for silver and copper. The you column is cream and the gold column is yellow, both across every row. The season number sits on the orange plate, with **tied** when the best is shared. **held** fills the gold cell when gold is already held. The plate is one quarter transparent, the you column is half transparent, and a back highlight sits behind the component. **OK** closes it, and a tap on the dim closes it. The window uses [`resources/skins/ChapterSceneRecords1skin.json`](resources/skins/ChapterSceneRecords1skin.json). **History** opens a window of played runs. The date is the smaller line, then the score. Coins and medal metals are the outcome pictures, with the count, **medal**, or **mastery** beside each one. The list scrolls. **OK** closes the window, and a tap on the dim closes it. A run row opens the map. The window uses [`resources/skins/ChapterSceneHistory1skin.json`](resources/skins/ChapterSceneHistory1skin.json), the same kind of heat card as the campaign log. BACK returns to Choose a game. START and CONTINUE open the map. When the menu skin is on, the chapter uses [`resources/skins/ChapterScene1skin.json`](resources/skins/ChapterScene1skin.json): the chapter map heat field, white type, and knockout buttons with a back highlight behind each one. |
| ChapterHelpScene | [`js/scenes/ChapterHelpScene.js`](js/scenes/ChapterHelpScene.js) | Full screen, **390×844** | Opened from Chapter I **Help**. Title **Help**, then a fight stage with the same **390×844** ratio and panel shares as Blitz. Five throws use the same stone, scissors, and paper pictures as the play scene. **Play** runs the current lesson. **Next** moves on, and after the fifth lesson returns to the first. Each lesson has a short description: same gesture, higher size wins; Paper beats Stone; same size is a draw; Stone beats Scissors; Scissors beats Paper. BACK returns to Chapter I. The scene stays unskinned: black type and outline **BACK**, **Play**, and **Next**. The fight stage mounts its own heat field so the play-scene pictures can draw. |
| LadderScene | [`js/scenes/LadderScene.js`](js/scenes/LadderScene.js) | Full screen, **390×844** | The ladder hub. Under **Ladders**, two **LadderComponent** panels sit above the buttons. **Weekly score** is the table: rank, name, and score, or **No finishes yet**. **Season score** is the short mode: rank of N and the percent. Both name the ladder and keep the countdown in a solid chip. Both panels sit in **LadderComponentSwitcher**, which draws nothing of its own. Only one panel is the table. A press on the short panel makes that ladder the table and the other one short. A press on the table does nothing. The panel is one quarter transparent and the info fields are half transparent, with a back highlight behind each one when the skin is on. Buttons: Global, Chapters, Records, History, and Inventory. Inventory opens the inventory and Back there returns here. BACK returns to the menu. When the menu skin is on, the hub uses [`resources/skins/LadderScene1skin.json`](resources/skins/LadderScene1skin.json): the menu heat field, white type, and knockout buttons with a back highlight behind each one. |
| LadderBoardScene | [`js/scenes/LadderBoardScene.js`](js/scenes/LadderBoardScene.js) | Full screen, **390×844** | Opened from Global and from Chapters. Period switch day, week, season, default week. **Score**, **Silver**, and **Campaigns** are three **LadderComponent** panels in **LadderComponentSwitcher**. Score starts as the table: rank, name, and value, or **No finishes yet**. Silver and Campaigns start short: rank of N and the percent. A press on a short panel makes that ladder the table and the others short. A press on the table does nothing. Each panel keeps the countdown in a solid chip. The panel is one quarter transparent and the info fields are half transparent, with a back highlight behind each one when the skin is on. Chapters uses those three for Chapter I. BACK returns to the hub. When the menu skin is on, Global and Chapters use [`resources/skins/LadderBoardScene1skin.json`](resources/skins/LadderBoardScene1skin.json): the menu heat field, white type, and knockout buttons with a back highlight behind each one. The chosen period keeps a second white stroke. |
| LadderRecordsScene | [`js/scenes/LadderRecordsScene.js`](js/scenes/LadderRecordsScene.js) | Full screen, **390×844** | Chapter I records. Period switch day, week, season, default season. Under the title, the description names the period: **Your best, then this season.** Day says **today** and week says **this week**. It continues **Yellow is the gold line: that many turns or fewer, or that much score and silver or more. Held means you already have it.** Then **RecordsComponent**, the same plate as the chapter records window. One row per record, with no column titles. The name is **Turns** or **Score**, or the coin picture for silver and copper. The you column is cream and the period number sits on the plate, with **tied** when the best is shared. **held** fills the gold cell when gold is already held. The plate is one quarter transparent, the you column is half transparent, and a back highlight sits behind the component when the skin is on. BACK returns to the hub. When the menu skin is on, the scene uses [`resources/skins/LadderRecordsScene1skin.json`](resources/skins/LadderRecordsScene1skin.json): the menu heat field, white type, and knockout buttons. The chosen period keeps a second white stroke. |
| LadderHistoryScene | [`js/scenes/LadderHistoryScene.js`](js/scenes/LadderHistoryScene.js) | Full screen, **390×844** | Closed results, newest first. Under **History**, the description reads **Closed ladders, newest first. The small line is the period. Your place is beside it. A gold picture is the top 10% medal. A silver picture is the top 50% medal. No picture means that close paid no medal.** Each row uses **HistoryComponent**, the same list as the chapter history window. The period is the smaller line. The place and percent sit beside it. Score and campaigns stay words. Silver is the coin picture. A bracket medal is the gold or silver picture with **medal** beside it. Global or Chapter I is a word on that line. Under the pictures, a sentence names the ladder, the place, and the medal: a gold medal is for the top 10%, a silver medal is for the top 50%, fewer than 10 players pays no medal, and a place outside the top 50% pays no medal. The list scrolls. A tap opens nothing. BACK returns to the hub. When the menu skin is on, the scene uses [`resources/skins/LadderHistoryScene1skin.json`](resources/skins/LadderHistoryScene1skin.json): the menu heat field, white type, and a knockout **BACK** with a back highlight. |
| InventoryScene | [`js/scenes/InventoryScene.js`](js/scenes/InventoryScene.js) | Full screen, **390×844** | Opened from the menu **INVENTORY** button and from the hub Inventory button. Three regions: **Currencies**, **Medals**, and **Detail**. Currencies is one row on a black plate at half transparency, the same picture-then-count run as the map status: the hot-map coin, then the number, for gold, silver, and copper, including zeros. Items above zero are a line under that row. Medals has no plate. The page size is columns times rows, default 6 columns and 3 rows. Scene init `medalColumns` and `medalRows` replace either number. Each medal is a button: the ribbon glyph for gold and silver, the barred disc for copper, and a tiny caption with the metal. The selected tile is yellow. **<** and **>** change the page, and the yellow chip shows which page. Detail is a fixed black plate. Its title and sentence are cut out of that black, so the back highlight held behind the plate shows through the letters. The plate does not change size. **MELT** opens a window. The window asks **Melt this medal for 1 gold?** or a stack count that starts at all, with **−** and **+**. **MELT** confirms and **CANCEL** closes the window. A back highlight the size of each medal tile sits behind that tile, and behind the word buttons, BACK returns to the scene that opened it. The scene always uses [`resources/skins/InventoryScene1skin.json`](resources/skins/InventoryScene1skin.json): the heat field, white type, and knockout word buttons. |
| CampaignMapScene | [`js/scenes/CampaignMapScene.js`](js/scenes/CampaignMapScene.js) | Full screen, **390×844** | The chapter map. The title band shows back, the chapter name, and HistoryPict, the three-bar spline drawn square with no black round. Owned hexes and the dock mine readout use MinePict, the rounded-square spline in that same heat style. The turn count is a heat disk on a black round the same size as Leave, with a white number on a black well in the center. Inventory counts are pictures. A stack at its cap lights a RoundHighlight disk behind its picture: heat stays 0 until the count is full, then eases to 1, and eases back to 0 when the count drops. Hexes are opaque plates with a 4px gap: owned land is black inside with a bright red glow, a seen fight is black, an unavailable hex is dark glowing red, and fog is a black plate with a faint stroke. A seen fight shows PawnPict, with heat pips for the wins needed: 3 for best of 5, 4 for best of 7. The citadel shows KingPict. The selected hex lights a HexHighlight fitted to that hex. A hint line and a message line sit under the hexes, and selecting a tile opens the tile dock. Attack on that dock is the Go pictogram on a black round the same size as Leave. Upgrade on that dock is the animated Cross from [`resources/Plus_composite.json`](resources/Plus_composite.json), on a black round the same way as Leave. Dig on that dock is the skin editor's Disk, a round with four balls. Search on that dock is SearchPict, the magnifier spline in the same heat style as the chess pictograms, on a black round the same way as Leave. A spent dock action overlays DonePict, the checkmark spline in that same heat style. A dock action the wallet cannot pay overlays LackPict, the slash spline in that same heat style. The shop is a modal visit with OK and CANCEL. Log, leave, and the fee card are panels on this scene. **Next Turn** locks the map, flies each paying hex's payday, then opens **New turn** on its own heat field, centered on the frame. The card names the new turn on a heat disk and each landed resource as `+N` with its word. **OK** starts the new turn, with no close glyph, and OK has a back highlight on the card. Map heat pictograms stay under the cards and the shop. Each log row names the action. Resource names in that line are the outcome pictures. A finished run that has a score opens the victory scene instead of a score card. **PLAY** opens the existing Blitz match. On a fee chapter, Attack opens a card that names the copper cost; **ATTACK** sends the command and **BACK** closes the card. Those buttons are solid, and each sits on a back highlight. Back on the map returns to the chapter. Confirming leave finishes the run with no score. The sheet stays **Left. No score.** and adds a coin line when gold or silver moved. OK on that sheet opens the chapter. A loss still returns to the map. Autobattle opens the battle result scene on a win and the battle loss scene on a loss. |
| CampaignBattleResultScene | [`js/scenes/CampaignBattleResultScene.js`](js/scenes/CampaignBattleResultScene.js) | Full screen, **390×844** | After a campaign win. Skin `CampaignBattleResultScene1skin.json`. **Victory**, **Spent** when items were thrown, and **Gained** for the reward. **OK** returns to the map. A citadel win then opens the victory scene, because the map read includes `campaign.score`. |
| CampaignBattleLooseScene | [`js/scenes/CampaignBattleResultScene.js`](js/scenes/CampaignBattleResultScene.js) | Full screen, **390×844** | After a campaign loss, including surrender. Same lines and **OK** as the battle result, on skin `CampaignBattleLooseScene1skin.json`. **Defeat** and **Spent**. **OK** returns to the map. |
| CampaignVictoryScene | [`js/scenes/CampaignVictoryScene.js`](js/scenes/CampaignVictoryScene.js) | Full screen, **390×844** | After the chapter is won. The same outcome heat field as the battle result. **Victory**, then the stored score lines, then the coins that moved, then **Silver medal** on a published victory, then at most two ladder lines from the finish notice. A file run shows the score and the coins. **OK** returns to the chapter. Battle result and battle loss do not read ladders. |
| BlitzGameScene | [`js/scenes/BlitzGameScene.js`](js/scenes/BlitzGameScene.js) | Full screen | Opened from Choose a game **BLITZ GAME**, and from the campaign map **PLAY**. A full-scene heat map. The player builds a stack and sends it as the move. The enemy stock is the same storage tables as the player inventory. Each table is a grid. The default is 4 by 6 item slots, 2 by 4 NA dots, and 2 by 3 Core dots. Scene init `inventoryGrids.player` and `inventoryGrids.enemy` can replace any of those tables. The slot cap is columns times rows, and each mark fills that table's frame. One info row sits under the current-turn band and prints the match status. Lobby play creates an extended best-of-5 match. A finished lobby match opens the results scene; OK there returns to the menu. Leave is the cancel cross, the same size as Cancel, in the upper-right corner, and returns to Choose a game. Campaign play loads the existing match, including a best-of-7 citadel. Leave surrenders and opens the battle loss scene. A finished campaign win opens the battle result scene, and a loss opens the battle loss scene. A broken campaign match returns to the map. |
| TestsScene | [`js/scenes/TestsScene.js`](js/scenes/TestsScene.js) | Full screen, **780×844** (2× game width) | Title **Tests**. Subtitle **Pick a sandbox**. Buttons in two columns: left SIMPLE GAME, EXTENDED GAME, RESULTS, OLD UI TESTS, BUTTONS, SKINNED BUTTON, COMPOSITE UI EDITOR; right TEST INVENTORIES, MOVE HOT ROD, BACK HIGHLIGHT, SHARD, ALTER SHEET, MOVE HOT CIRCLE, BACK. Entering this hub widens the Phaser canvas. SIMPLE GAME and EXTENDED GAME shrink it back to **390×844** before the match. RESULTS opens a finished-match preview and OK returns here. BACK to Menu restores **390×844**. |
| OldUiScenes | [`js/scenes/OldUiScenes.js`](js/scenes/OldUiScenes.js) | Full screen, **780×844** | Title **Old UI tests**. Subtitle **Pick a sandbox**. Buttons in two columns: left UI EDITOR, UI PLAZMA BALL, HOT MAP BALL; right ROTATED HOT MAP BALL, SHEET, BACK. BACK returns to Tests. |
| CompositeUIEditorScene | [`js/scenes/CompositeUIEditorScene.js`](js/scenes/CompositeUIEditorScene.js) | Stage **390×844**, tools canvas beside it | Copy of UIEditorScene. Same stage and tools layout. The stage includes a Cross (two highlights and two shards). Tools canvas is [`CompositeUIEditorToolsScene`](js/scenes/CompositeUIEditorToolsScene.js). BACK returns to Tests. |
| SkinEditorScene | [`js/scenes/SkinEditorScene.js`](js/scenes/SkinEditorScene.js) | Phone stage **390×844**, tools canvas beside it | Opened from Tests **SKIN EDITOR**. Tools canvas is [`SkinEditorToolsScene`](js/scenes/SkinEditorToolsScene.js). BACK returns to Tests. |
| TestInventoriesScene | [`js/scenes/TestInventoriesScene.js`](js/scenes/TestInventoriesScene.js) | Stage **390×844**, tools canvas beside it | Opened from Tests **TEST INVENTORIES**. The stage is the Blitz panel at the match size: the same bands and the same storage tables, filled with the extended start (21 stones, 12 scissors, 12 papers, and the effect stacks). The tools canvas edits columns and rows for Items, NA, and Core, separately for **PLAYER** and **ENEMY**. The cap is columns times rows. Each column or row below the default opens the gap by 1.33 heat cells. Two rows use bars 5 cells tall, and three rows use bars 3 cells tall. A step past 12 on a side, or past a cap of 64, stays put. BACK on the tools canvas returns to Tests. |
| UIEditorScene | [`js/scenes/UIEditorScene.js`](js/scenes/UIEditorScene.js) | Stage **390×844**, tools canvas beside it | Two canvases. The stage canvas is the main game frame, same size and scale as the main screen. **STAGE** hosts one [`UiHeatMap`](js/ui/UiHeatMap.js) with three [`UiHotBall`](js/ui/UiHotBall.js), three [`UiHotRod`](js/ui/UiHotRod.js), and two [`UiBackHighlighter`](js/ui/UiBackHighlighter.js) emitters. Green frames ([`UiStageMarkup`](js/ui/UiStageMarkup.js)) sit on top of that field in the same places as the main-scene panels and buttons for the active layout, including the extended Effects row. They are transparent, non-interactive markup; taps pass through to the heat field. **EFFECTS** **HEAT** **FRAMES** (ON/OFF) shows or hides them. **MENU** (ON/OFF, starts OFF) shows the same kind of frames for the menu: SIGN IN, START GAME, UI TESTS, EXIT, and SKIN. The second canvas ([`UIEditorToolsScene`](js/scenes/UIEditorToolsScene.js)) holds **EFFECTS** (FRAMES, MENU, DIFFUSE, COOL, VIEW, PLAY / STEP / STOP) above **PROPS**, with **OBJECTS** on its right. Title **UI Editor** sits on that canvas. The page scrolls sideways when both canvases do not fit. **OBJECTS** is a scrollable name-and-type list with **COPY** and **DEL** on each row. A click selects that object and updates **PROPS**. **COPY** duplicates the type and props, shifts rod **START X/Y** or ball/highlight **CENTER X/Y**, and adds the suffix **copy**. **SAVE** / **LOAD** a local JSON preset. **PROPS** edits that object: balls (VISIBLE, DOT SIZE/HEAT, GEO including PHASE and live CENTER X/Y), rods (VISIBLE, LINE HEAT, GEO, MOVE with START/END X% Y% from −200 to 200, START/END ANG, DELAY at end, GAP at start), or back highlights (FIELD VISIBLE, CYCLING, SPEED, DELAY, GAP, CENTER X% Y%; FROM/TO WIDTH, HEIGHT, ANGLE, HEAT). A highlight eases FROM → TO, pauses DELAY, eases back when CYCLING is on, pauses GAP, then repeats. Tap Stage to move the selected object. BACK on the tools canvas returns to Old UI tests and restores the Tests width. |
| AccountModalScene | [`js/scenes/AccountModalScene.js`](js/scenes/AccountModalScene.js) | Overlay | **SIGN IN** opens one card. Choice title **Sign in**. **LOG IN** and **CREATE ACCOUNT** (when this session has a token) open HTML fields on that card. **BACK** returns to the choice and clears the fields. **CANCEL** closes the card. The log-in card uses `AccountModalSceneLogin1skin.json` as saved: white type and knockout buttons on that heat field. **LOG OUT** opens a short card on `AccountModalSceneLogout1skin.json`. **STAY** closes it. **LOG OUT** on that card clears the game token and reloads. Choice and create account stay the plain white card. The dim layer does not close the card. |
| ErrorModalScene | [`js/scenes/ErrorModalScene.js`](js/scenes/ErrorModalScene.js) | Overlay | Caller title and message (for example **Move Failed**). OK closes. |
| ClassicGameScene | [`js/scenes/ClassicGameScene.js`](js/scenes/ClassicGameScene.js) | Full screen | Status: **Loading match...** · **Pick Stone, Scissors, or Paper** · **{move} ready — tap GO** · **Sending {move}...** · **Match over**. BACK returns to Tests. GO sends `size: 0`. |
| ExtendedGameScene | [`js/scenes/ExtendedGameScene.js`](js/scenes/ExtendedGameScene.js) | Full screen | Same layout as classic, plus **EffectsPanel** (buttons **NEG**, **OVER**, **PROT**, **SIZE**) under the current-move status. First tap on a type selects it at size 1 (`STONE 1`). Same tap increments (max 10). Status: **{move} {size} ready — tap GO**. GO sends that size and the selected effects (`effects[]`). At most one size effect and one type effect; tapping a second in the same category replaces the first. Round tiles show the player's used size. Cancel is inactive until a type is selected; at size 1 it clears the type; at size 2+ it shows **MINUS** and decrements size. Opened from Tests, BACK returns to Tests and a finished match stays here. Started with a `campaignId`, BACK surrenders and opens the battle loss scene. A finished win opens the battle result scene, and a loss opens the battle loss scene. A broken match returns to the map. The campaign map opens Blitz instead. |
| UITestScene | [`js/scenes/UITestScene.js`](js/scenes/UITestScene.js) | Full screen | Title **UI plazma ball**. Subtitle **Yellow ball test**. **TestPanel** plays a yellow plasma ball on a deep blue field ([`PlasmaBallFx`](js/fx/PlasmaBallFx.js)). Tap the panel and the ball orbits that point at **3 ball sizes**; the orbit center eases to each new tap. BACK returns to Old UI tests. |
| HotMapBallScene | [`js/scenes/HotMapBallScene.js`](js/scenes/HotMapBallScene.js) | Full screen | Title **Hot map ball**. Subtitle **Heat map test**. **TestPanel** starts black. Tap drops a hot dot; heat diffuses into neighboring pixels and brightness follows temperature ([`HeatMapFx`](js/fx/HeatMapFx.js)). **SettingsPanel** has **− / +** steppers for **DIFFUSE**, **COOL**, **DOT SIZE**, **DOT HEAT**. BACK returns to Old UI tests. |
| RotatedHotMapBallScene | [`js/scenes/RotatedHotMapBallScene.js`](js/scenes/RotatedHotMapBallScene.js) | Full screen | Title **Rotated hot map ball**. Subtitle **Orbiting heat test**. A hot ball wanders, then orbits a tap in a tilted plane (ellipse path) ([`RotatedHeatMapFx`](js/fx/RotatedHeatMapFx.js)). **SettingsPanel** has tabs **HEAT** (DIFFUSE, COOL, DOT SIZE, DOT HEAT) and **GEO** (ANG SPEED, RADIUS, TILT X/Y/Z). BACK returns to Old UI tests. |
| MoveHotRodScene | [`js/scenes/MoveHotRodScene.js`](js/scenes/MoveHotRodScene.js) | Full screen | Title **Move hot rod**. Subtitle **Tap to move the line**. A hot line spans the panel (looks infinite); a tap eases it along the direction orthogonal to **ANGLE**. GEO **ANGLE** rotates it in 2D. Emission is noisy ([`HotRodFx`](js/fx/HotRodFx.js)). **SettingsPanel** has tabs **HEAT** (DIFFUSE, COOL, LINE HEAT) and **GEO** (THICKNESS, ANGLE, SPEED, NOISE, GRAIN, FLICKER). BACK returns to Tests. |
| BackHighlightScene | [`js/scenes/BackHighlightScene.js`](js/scenes/BackHighlightScene.js) | Full screen | Title **Back highlight**. Subtitle **Filled rectangle, tap to move**. A filled hot rectangle stamps into the heat field ([`BackHighlightFx`](js/fx/BackHighlightFx.js)). **WIDTH**, **HEIGHT**, **ANGLE**, and **HEAT** ease from **FROM** to **TO**, pause **DELAY**, then either ease back (**CYCLING** on) or snap to **FROM** (**CYCLING** off). **GAP** pauses at **FROM** before the next pass. A tap eases the rectangle center to that point. BACK returns to Tests. |
| ShardScene | [`js/scenes/ShardScene.js`](js/scenes/ShardScene.js) | Full screen | Title **Shard**. Subtitle **Glisten sweeps left to right**. **SKEW** 0 is a rectangle; other values lean it into a parallelogram. **GLISTEN** is on **FROM** and **TO**: **0** is the left edge, **100** is the right, and it eases with the pose. **COOL** sets how fast the trail fades. BACK returns to Tests. |
| SheetScene | [`js/scenes/SheetScene.js`](js/scenes/SheetScene.js) | Full screen | Title **Sheet**. Subtitle **Cosine sheet. Glisten repeats**. The ribbon centerline is cos from 0 to 2π. **WIDTH** is one turn, **HEIGHT** the thickness, **BEND** the wave height, **PHASE** shifts the cosine (degrees, eased FROM → TO), and **SKEW** leans the cross-section. The wave stays horizontal. Heat eases **FROM** to **TO**. **GLISTEN** on **FIELD** turns a bright band on or off. When on, a hot band sweeps along the curve on **GL SPEED**, pauses **GL DELAY**, and repeats. **GL POWER** is how much heat that band stamps into the field. **BALL** is two hot dots (**DOT SIZE**, **DOT HEAT**). One runs the centerline start to end, **DELTA** cells below it. The other runs end to start, **DELTA** cells above it. Both repeat ([`SheetFx`](js/fx/SheetFx.js)). BACK returns to Old UI tests. |
| MoveHotCircleScene | [`js/scenes/MoveHotCircleScene.js`](js/scenes/MoveHotCircleScene.js) | Full screen | Title **Move hot circle**. Subtitle **Tap to move the circle**. A hot ring sits on the heat field; a tap eases its center to the tap. GEO **RADIUS**, **THICKNESS**, and **TILT X/Y/Z**. **WIND** blows the heat and **X SPEED** scrolls every cell horizontally ([`HotCircleFx`](js/fx/HotCircleFx.js)). **SettingsPanel** tabs **HEAT**, **GEO**, **WIND**. BACK returns to Tests. |

Exit is still a stub (no scene). Approving **LOG OUT** reloads the page so Boot can mint a new guest token. Local play signs the admin back in.

## Transitions

Helpers in [`js/uiFx.js`](js/uiFx.js). Duration comes from the active FX preset in [`js/frameSize.js`](js/frameSize.js) (`?fx=quiet|casual|arcade`). No separate transition switcher.

| From | To | Motion |
|------|----|--------|
| Boot | Menu | Fade. Auth, then min hold ~800ms, tap to skip after auth. Arcade also flashes. |
| Menu | Game select | Fade. Arcade also flashes. |
| Menu | Tests | Fade (UI TESTS). |
| Tests | Menu | Fade (BACK). |
| Tests | Old UI tests | Fade (OLD UI TESTS). |
| Old UI tests | UI editor | Fade (UI EDITOR). |
| Old UI tests | UI test | Fade (UI PLAZMA BALL). |
| Old UI tests | Hot map | Fade (HOT MAP BALL). |
| Old UI tests | Rotated hot map | Fade (ROTATED HOT MAP BALL). |
| Old UI tests | Sheet | Fade (SHEET). |
| Old UI tests | Tests | Fade (BACK). |
| Tests | Move hot rod | Fade (MOVE HOT ROD). |
| Tests | Back highlight | Fade (BACK HIGHLIGHT). |
| Tests | Move hot circle | Fade (MOVE HOT CIRCLE). |
| Game select | Menu | Fade (BACK). |
| Game select | Chapter | Fade (CHAPTER I). Arcade also flashes. |
| Game select | Setup campaign | Fade (CUSTOM CAMPAIGN). Arcade also flashes. |
| Setup campaign | Game select | Fade (BACK). |
| Setup campaign | Campaign map | Fade (FROM CAMPAIGN FILE). |
| Chapter | Game select | Fade (BACK). |
| Chapter | Campaign map | Fade (START, CONTINUE, or a history row). |
| Campaign map | Chapter | Fade (BACK, or OK after confirmed leave). |
| Campaign victory | Chapter | Fade (OK). |
| Menu | Ladder hub | Fade (standing line or chase line). |
| Menu | Inventory | Fade (INVENTORY). |
| Ladder hub | Menu | Fade (BACK). |
| Ladder hub | Board | Fade (Global or Chapters). |
| Ladder hub | Records | Fade (Records). |
| Ladder hub | History | Fade (History). |
| Ladder hub | Inventory | Fade (Inventory). |
| Inventory | Menu or ladder hub | Fade (BACK), to the scene that opened it. |
| Campaign map | Extended | Fade (PLAY). The match already exists. |
| Extended | Campaign map | Fade (BACK while the campaign match is open, or as soon as that match is finished or broken). |
| UI editor | Old UI tests | Fade (BACK). |
| UI test | Old UI tests | Fade (BACK). |
| Hot map | Old UI tests | Fade (BACK). |
| Rotated hot map | Old UI tests | Fade (BACK). |
| Sheet | Old UI tests | Fade (BACK). |
| Move hot rod | Tests | Fade (BACK). |
| Back highlight | Tests | Fade (BACK). |
| Move hot circle | Tests | Fade (BACK). |
| Tests | Classic / Extended | Fade after create-game succeeds. Chosen button shows **STARTING...**. Arcade also flashes. |
| Tests | Results | Fade (RESULTS). Arcade also flashes. |
| Classic / Extended | Tests | Fade (BACK). |
| Results | Tests | Fade (OK), when opened from Tests. |
| Results | Menu | Fade (OK), when a match finishes. |
| Menu | Account | Overlay fade + card pop. Parent scene input is paused. |
| Account | Menu | Card pop-out, then stop. |
| Classic / Extended / Tests | Error | Overlay fade + card pop. Parent scene input is paused. |
| Error | Classic / Extended / Tests | Card pop-out, then stop. |

| FX preset | Fade | Modal pop | Flash on Boot→Menu, Menu→Game select, and Tests→play |
|-----------|------|-----------|----------------------------------|
| Quiet (`?fx=quiet`) | 80ms | Opacity only | No |
| Casual (`?fx=casual`) | 180ms | Pop | No |
| Arcade (`?fx=arcade`) | 280ms | Pop | Yes |
