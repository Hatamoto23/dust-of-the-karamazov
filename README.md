# Dust of the Karamazovs

A lightweight top-down Western browser prototype set in the Dry Springs field test.

## Run

1. Open `index.html` in a current desktop browser.
2. An internet connection is required to load Phaser 3.90.0 from jsDelivr.
3. Choose **New Game**, or load a manual save. Use **W A S D** to move, the **mouse** to aim, **left click** to fire one shot, and **R** to reload.
4. Approach a civilian and press **E** to talk. Use **Space**, **E**, or click to reveal or advance a line. Choose a response with the mouse, arrow keys and **Enter**, or **1–3**. Press **Esc** to close.
5. Press **Esc** or **P** to pause. The game-over screen offers a restart button.

The page uses classic scripts and generates its artwork locally. No Node.js, build step or local server is required. If the CDN is unavailable, the page displays a loading error. For offline use, obtain the matching Phaser distribution separately and replace the CDN script URL in `index.html` with its local path.

## Audio

Five local MP3s are bundled under `assets/audio/music/`. The mapping in
`src/audio/manifest.js` assigns town, residential, outskirts, river crossing
and duel music. Edit its `music` entries to change tracks. All five loop.
Missing or failed themes use their configured fallback or retain the current track.

The **Settings** menu controls master, music, SFX and ambient levels and
music mute. Press **M** during play to toggle music mute. Preferences use a dedicated local-storage key and fall back to
defaults when storage is unavailable. Settings opened during play pause the
game. Browsers unlock playback on the first interaction.

The title uses the starting town theme. Map regions in `src/world.js` select
town, residential or outskirts music. The bridge vicinity selects the river
theme with a wider exit boundary. Normal changes settle for 350 ms and
crossfade over 2 seconds. Activating the outlaw marker fades into duel music
over 4 seconds. Once all ten outlaws have spawned and none remain alive, the
current region returns over 3 seconds. Player death also ends the duel music.
The encounter remains in free play afterward. Music timing and duck gain are
configurable in the manifest. Pause and dialogue duck to 55% over 400 ms.
Default music volume is 40% before the master volume is applied, in
`src/audio/settings.js`. Playback survives scene restarts without a second manager.
Ambient and SFX are separate channels, available through
`audio.channels.setAmbient(id)` and `audio.channels.playSfx(id)` in the scene
integration. No ambient or SFX files are assigned by default.

For development, open `index.html?audioDebug=1`. Hold **Alt+Shift** and press
**1** through **5** to request town, residential, outskirts, river or duel.
**0** restores automatic selection, **X** cycles configured tracks to test
crossfades, **M** toggles music mute and **I** prints audio state to the console.
Crossfade testing needs two configured tracks. These shortcuts are disabled
without the query parameter.

## Menus and saves

The title uses the existing scene with a fixed town view. **New Game** starts a
fresh session without deleting saves. **Continue** opens the most recent valid
save, and **Load Game** lists all three slots. From the pause menu, choose
**Save Game**, **Load Game**, **Settings**, or **Return to Title**. Returning to
the title and loading over a running session ask for confirmation. Overwriting
a populated slot also asks for confirmation.

Use the mouse or **Up/Down** and **Enter** to navigate. **Esc** goes back,
and **P** or **Esc** resumes from the pause menu. Use **Left/Right** on a
volume slider. **Tab** also moves between controls.

The scene continues rendering in menus, while physics and the gameplay clock
are stopped. Encounter, reload, pickup and status timers therefore retain
their remaining time. Audio is softly reduced while paused and restored on
resume without restarting the current track.

Three manual slots use separate browser local-storage keys under
`dust-of-the-karamazovs.save.v1.`. Each version 3 JSON record contains a
timestamp, slot name, player position and facing, zone, combat stats,
encounter progress, outlaw state and remaining effects, pickups, and civilian
patrol, dialogue memory and mission progress. Version 1 records receive default
NPC memories, and versions 1 and 2 receive a fresh mission state when loaded.
The original slot is preserved until explicitly overwritten.
Loading validates the record before replacing the scene with
one restored instance. Invalid slots are disabled for loading. Audio
preferences use their existing separate key. There is no autosave or
cross-device synchronization. Storage availability for local files varies
by browser, and private browsing may not retain saves.

## Exploring Dry Springs

The connected world is 2560 × 1600 world pixels. The town center occupies
roughly (100, 100)–(790, 640), with residential yards to its south
(100, 640)–(790, 1150). The prairie and outskirts extend eastward. The
meandering river is near x = 1830, with a crossing at y = 864–960.
The player starts at (610, 420). The marked outlaw trigger remains at
(850, 405), with size 90 × 90.

Edit `src/world.js` for terrain bounds, roads, object positions, separate
collision footprints, civilian stops and music zones. Six civilians patrol
short routes near the saloon, sheriff, store and residential area. They pause
and turn near gunfire, then resume their routes. Their conversations are
paused while menus or dialogue are open. Conversation choices affect local
relationships and knowledge without changing combat or encounter counts.

Ground and water are drawn below the world. Characters and props use their
ground-contact Y coordinate for depth, with building roofs and tree canopies
drawn as separate pieces. Solid footprints and river water are independent of
the artwork. The bridge has solid rails and a walkable deck.

## Conversations

Approach a civilian to see the nearest available target. A highlighted target
is retained slightly beyond the normal interaction radius to reduce flicker.
Solid scenery blocks interaction. Press **E** to open dialogue. **Space**,
**E**, or clicking the panel reveals or advances text. Use **1–3**, arrow
keys with **Enter**, or click a response. **Esc** closes immediately.
Gameplay, patrols and encounter timers pause during conversation.

The six residents have fixed identities, roles, temperaments and speech
styles in `src/npc-profiles.js`. This file also manages bounded relationship
scores, mood, flags, recent template IDs and topics. `src/dialogue-data.js`
contains role, style, temperament and context templates, response definitions
and structured rumors. `src/dialogue.js` selects compatible templates, manages
conversation progression and renders the existing page panel. Choices can
change relationships and unlock personal information. Repeated courtesy
does not repeatedly award friendship. Rumors are shared only by residents
who know them, and do not propagate between residents automatically.

The world has no advancing clock or weather system. Dialogue currently uses
a fixed morning context and actual map zones and nearby landmarks. The
context interface accepts time and weather if those systems are added later.
The typewriter can be disabled or adjusted through `UI_CONFIG` in
`src/dialogue.js`. Dialogue itself needs no network service. The existing
Phaser CDN requirement still applies when starting the game.

## Story missions

Talk to Miriam Vale near the store to begin **The Late Wagon**. Follow the
objective bar and marked locations through **Two Sacks of Flour** and
**Dust on the Bridge**. The choice about Ruth Calder changes the bridge
encounter and later dialogue. See [MISSIONS.md](MISSIONS.md) for the full
sequence, flags, save behavior and branch-testing steps.

Press **J** or select **Journal** to open the quest journal. Press **J** or
**Esc** to close it. Gameplay pauses while it is open. The field objective
bar shows the current step. Select **Objectives** to expand the mission steps.
The field map in the upper-right shows the player as a white arrow and the
current known destination as a gold diamond. NPC markers follow the intended
resident's actual position. A step without a known destination has no marker.
The journal and map read the same mission state used by saves and gameplay.

The map uses world bounds and geometry from `src/world.js`, scaled to the
320 × 200 map canvas. Its static background is drawn once and the markers
refresh ten times per second during movement, with immediate updates when the
objective changes. There is no expanded map or fog of war.

## Encounter

Walk into the gold **OUTLAW TERRITORY** rectangle on the eastern road to activate the encounter. Its world bounds are configured by `TRIGGER_ZONE` in `src/encounter.js`. The first outlaw arrives five seconds after entry, followed by one every five seconds until ten have spawned. Spawn locations are separate from the trigger and checked against scenery and actors. Defeating outlaws never ends play. After the tenth arrival, you can defeat the remaining outlaws or keep exploring. Restart resets the trigger and counter.

Each outlaw targets the player when it spawns. Outlaws pursue through a shared 32-pixel navigation grid, routing around solid scenery and stopping nearby when the route is clear. Existing attack behavior and status effects remain in place.

The HUD shows health, loaded rounds and reserve rounds. Reloading takes time and transfers only the rounds available in reserve. Player death ends the encounter immediately.

## Ammo pickups

Every 10 seconds of active play, a gold pickup appears at a reachable ground position away from the player. Walk over it to add up to 12 rounds to the reserve, capped at 24. A full reserve leaves the pickup uncollected. The timer runs independently of the outlaw territory and stops on game over or pause.

To keep long sessions lightweight, at most six pickups remain on the ground. A new drop replaces the oldest if the limit is reached. Timing and placement settings are in `src/pickups.js`, the shared grid is in `src/navigation.js`, and the pixel artwork and glint are in `src/pickup-visuals.js`. The reserve cap and pursuit speed are in `src/combat.js`.

## Combat impacts

Each confirmed hit selects one abstract gameplay outcome. Misses select none. Edit `IMPACT_CONFIG` in `src/impacts.js` to adjust the relative weights and modifiers. The defaults are

| Outcome | Chance | Damage multiplier | Effect |
| --- | ---: | ---: | --- |
| Normal Hit | 65% | 1× | None |
| Critical Hit | 5% | 1.75× | None |
| Heavy Hit | 8% | 1.35× | Stagger for 550 ms |
| Stagger | 8% | 1× | Stagger for 450 ms |
| Slowed | 8% | 1× | 60% movement speed for 2,000 ms |
| Accuracy Disrupted | 6% | 1× | 1.6× aiming delay for 2,200 ms |

Weights are normalized at startup. Effects use the scene clock, refresh without multiplying when reapplied, and are cleared on defeat or encounter shutdown. The aiming delay applies to new enemy attack warnings. The latest impact replaces the previous HUD notice. These outcomes are gameplay abstractions.

## Files

- `index.html` contains the page, HUD and game-over screen.
- `style.css` styles the field display and controls.
- `src/game.js` contains movement and scene integration.
- `src/world.js` contains the map, footprints, roads and civilian routes.
- `src/world-art.js` generates terrain and layered scenery.
- `src/civilians.js` manages civilian patrols and interaction targeting.
- `src/npc-profiles.js`, `src/dialogue-data.js` and `src/dialogue.js` manage
  persistent identities, dialogue content, selection and conversation UI.
- `src/navigation.js` supplies shared obstacle-aware routes.
- `src/combat.js` contains combat rules, per-outlaw state, feedback and the `BALANCE` settings.
- `src/impacts.js` contains impact weights, validation and timed status effects.
- `src/audio/` contains the audio manifest, playback channels, settings and panel.
- `src/menus.js` owns menu states and keyboard navigation.
- `src/missions.js` contains the story definitions and mission tracker.
- `src/quest-ui.js` renders the objective tracker, journal and field map.
- `src/saves.js` validates and stores the three manual save slots.
- `src/encounter.js` tracks arrivals, unique defeats and the end state. Its `RULES` settings control the encounter count and timing.
- `tests/combat.html` and `tests/combat-tests.js` provide standalone simulated logic checks.
- `DESIGN.md` records the design and roadmap.

## Player artwork

The player uses the eight idle rotations and eight-frame Running sequences from the supplied Pixel Lab AI export. Running plays at 10 FPS for normal WASD movement. Movement determines the facing direction while moving. When standing, moving the cursor turns the idle pose. Aiming and firing continue to use the cursor.

The atlas aligns the idle and running images to a common bottom-center foot anchor. The visual sprite follows the existing physics body, which retains its original collision dimensions and position. The separate `running/rotations/` export is unused. See `ASSETS_CREDITS.md` for the attribution placeholder.

The original selected PNGs and packed atlas are in `assets/player/cowboy/`. If those source PNGs change, Windows users can optionally run `tools/pack-cowboy.ps1` to regenerate the atlas and its embedded script. Playing the game requires no packing step.

## Testing

Open `tests/combat.html` to run the deterministic logic checks without a CDN. These use a simulated scene and do not verify Phaser rendering, real input or physics.

Open `tests/cowboy.html` for simulated direction, frame layout, timing and foot-anchor checks.
Open `tests/audio.html` for simulated audio, storage and transition checks.
Open `tests/menu.html` for simulated save validation, slot and menu-state checks.
Open `tests/dialogue.html` for deterministic profile, selection, choice,
memory and conversation progression checks.
Open `tests/missions.html` for story progression and map-placement checks.
Open `tests/quest-ui.html` for world projection, map drawing and mission
destination checks. The menu checks also cover the journal key and state.

Open `tests/world.html` for simulated map, bridge, civilian and rendering-layer
checks. These do not replace a visual playtest in Phaser.

For a browser playtest, open `index.html` and check the following.

- Check that Continue is disabled with no saves. Start a game, pause with Esc
  or P, and wait. Resume and confirm the world and timers did not advance.
- Open Settings from both the title and pause menus. Change volumes, reload
  the page, and check that preferences persist.
- Save to all three slots at different positions. Check overwrite confirmation,
  cancel it, then load a slot and check player, encounter and pickup state.
- Open Load Game and check that an empty or invalid slot cannot be loaded.
  Return to the title and use Continue to load the most recent valid slot.
- Move in all directions and diagonally. Confirm the camera follows and solid scenery blocks movement.
- Press J while moving. Confirm movement and combat stop, then close with J
  or Esc. Open **Objectives** and follow the current mission. Compare the
  white arrow and gold marker with your position and the intended destination
  as you approach the wagon, residents and bridge. Check both choices in
  Two Sacks of Flour and save/load during a mission.
- Walk around buildings from the north and south to check depth ordering. Explore
  the residential yards and cross the river on the bridge. Try walking into the
  water away from the bridge and verify it blocks movement.
- Approach each civilian, press E, advance lines and select responses, then
  close with Esc. Save, reload and revisit to check remembered choices. Watch patrols
  resume after nearby shots and check that civilians do not activate the encounter.
- Aim around the cowboy while moving. Click once per shot and confirm the reticle, facing, tracer and ammunition agree.
- Confirm no outlaws appear before entering the marked territory. Enter it and check the activation message, then confirm one outlaw appears every five seconds, up to ten total.
- Move away from arriving outlaws and check that they follow around solid scenery.
- Wait 10 seconds outside the territory. Check for a small gold pickup away from the player. Spend and reload some ammunition, then walk over it and verify the reserve increases by up to 12. Check that a full reserve leaves it on the ground.
- Enter the territory and check that pickups continue on the same schedule. Return to the title and start a new game to confirm the pickup timer and ground items reset.
- Defeat each outlaw as it arrives. Confirm the next still spawns, and no victory screen appears after any defeat. After the tenth arrival, wait and confirm no further arrivals while movement remains available.
- Return to the title and select **New Game**. Confirm health, ammunition, counts and the territory trigger reset.
- Empty the cylinder, press R and confirm firing is blocked until reload completes. Check the reserve count after a partial reload.
- Let the outlaws attack until health reaches zero. Confirm the game-over screen appears and arrivals stop.
- Restart from the game-over button. Confirm the encounter resets. Inspect the browser console for errors.

## Scope

Scenery and civilians use procedural placeholder art. The player uses the
supplied artwork described above. Combat uses instant, range-limited shot
traces and short-lived visual effects. The map remains a single scene with
procedural civilian conversations and three story missions. Interiors, survival
and inventory are not implemented.
Keyboard and mouse play is intended for desktop browsers. Progress is saved
only when a manual slot is selected.
