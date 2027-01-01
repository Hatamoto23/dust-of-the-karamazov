# Dust of the Karamazovs

A lightweight top-down Western browser prototype set in the Dry Springs field test.

## Run

1. Open `index.html` in a current desktop browser.
2. An internet connection is required to load Phaser 3.90.0 from jsDelivr.
3. Click the field to focus it. Use **W A S D** to move, the **mouse** to aim, **left click** to fire one shot, and **R** to reload.
4. Approach a civilian and press **E** to talk. Press **E** or **Esc** to close the conversation.
5. Select **Restart** at any time to reset the encounter. The game-over screen offers a restart button.

The page uses classic scripts and generates its artwork locally. No Node.js, build step or local server is required. If the CDN is unavailable, the page displays a loading error. For offline use, obtain the matching Phaser distribution separately and replace the CDN script URL in `index.html` with its local path.

## Audio

The project ships without audio files. Add permitted local files under
`assets/audio/` and edit `src/audio/manifest.js` to assign them to music states,
ambient IDs or SFX IDs. See `assets/audio/README.md`. Null music entries stay
silent. Missing or failed themes retain the current track or use the zone fallback.

The **Audio settings** panel controls master, music, SFX and ambient levels and
music mute. Preferences use a dedicated local-storage key and fall back to
defaults when storage is unavailable. The game remains playable while the panel
is open. Browsers unlock playback on the first interaction.

The single field scene assigns `town_day` and `town_outskirts` to map regions
in `src/world.js`. An active outlaw encounter requests `tense` and restores the
current zone when it ends. There is no duel scene yet; `duel` is available for
future use. Music crossfades over 1.8 seconds and survives scene restarts.
Ambient and SFX are separate channels, available through
`audio.channels.setAmbient(id)` and `audio.channels.playSfx(id)` in the scene
integration. No ambient or SFX files are assigned by default.

For development, open `index.html?audioDebug=1`. Hold **Alt+Shift** and press
**1**, **2**, **3** or **4** to request town, outskirts, tense or duel.
**0** restores automatic selection, **X** cycles configured tracks to test
crossfades, **M** toggles music mute and **I** prints audio state to the console.
Crossfade testing needs two configured tracks. These shortcuts are disabled
without the query parameter.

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
placeholder lines and do not affect combat or encounter counts.

Ground and water are drawn below the world. Characters and props use their
ground-contact Y coordinate for depth, with building roofs and tree canopies
drawn as separate pieces. Solid footprints and river water are independent of
the artwork. The bridge has solid rails and a walkable deck.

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
- `src/civilians.js` manages civilian patrols and conversations.
- `src/navigation.js` supplies shared obstacle-aware routes.
- `src/combat.js` contains combat rules, per-outlaw state, feedback and the `BALANCE` settings.
- `src/impacts.js` contains impact weights, validation and timed status effects.
- `src/audio/` contains the audio manifest, playback channels, settings and panel.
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

Open `tests/world.html` for simulated map, bridge, civilian and rendering-layer
checks. These do not replace a visual playtest in Phaser.

For a browser playtest, open `index.html` and check the following.

- Move in all directions and diagonally. Confirm the camera follows and solid scenery blocks movement.
- Walk around buildings from the north and south to check depth ordering. Explore
  the residential yards and cross the river on the bridge. Try walking into the
  water away from the bridge and verify it blocks movement.
- Approach each civilian, press E, then close with E or Esc. Watch patrols
  resume after nearby shots and check that civilians do not activate the encounter.
- Aim around the cowboy while moving. Click once per shot and confirm the reticle, facing, tracer and ammunition agree.
- Confirm no outlaws appear before entering the marked territory. Enter it and check the activation message, then confirm one outlaw appears every five seconds, up to ten total.
- Move away from arriving outlaws and check that they follow around solid scenery.
- Wait 10 seconds outside the territory. Check for a small gold pickup away from the player. Spend and reload some ammunition, then walk over it and verify the reserve increases by up to 12. Check that a full reserve leaves it on the ground.
- Enter the territory and check that pickups continue on the same schedule. Restart and confirm the pickup timer and ground items reset.
- Defeat each outlaw as it arrives. Confirm the next still spawns, and no victory screen appears after any defeat. After the tenth arrival, wait and confirm no further arrivals while movement remains available.
- Select **Restart**. Confirm health, ammunition, counts and the territory trigger reset.
- Empty the cylinder, press R and confirm firing is blocked until reload completes. Check the reserve count after a partial reload.
- Let the outlaws attack until health reaches zero. Confirm the game-over screen appears and arrivals stop.
- Restart from the game-over button. Confirm the encounter resets. Inspect the browser console for errors.

## Scope

Scenery and civilians use procedural placeholder art. The player uses the
supplied artwork described above. Combat uses instant, range-limited shot
traces and short-lived visual effects. The map remains a single scene with
simple civilian conversations and no interiors, quests, survival or inventory.
Keyboard and mouse play is intended for desktop browsers. No progress is saved.
