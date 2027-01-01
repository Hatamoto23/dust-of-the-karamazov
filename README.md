# Dust of the Karamazovs

A lightweight top-down Western browser prototype. Milestone 3 adds a five-outlaw encounter to the Dry Springs field test.

## Run

1. Open `index.html` in a current desktop browser.
2. An internet connection is required to load Phaser 3.90.0 from jsDelivr.
3. Click the field to focus it. Use **W A S D** to move, the **mouse** to aim, **left click** to fire one shot, and **R** to reload.
4. Select **Restart** at any time to reset the encounter. The game-over screen offers a restart button and the victory screen offers **Play Again**.

The page uses classic scripts and generates its artwork locally. No Node.js, build step or local server is required. If the CDN is unavailable, the page displays a loading error. For offline use, obtain the matching Phaser distribution separately and replace the CDN script URL in `index.html` with its local path.

## Encounter

One outlaw appears at the start. Another arrives every 10 seconds until five have spawned. The HUD tracks defeats and arrivals. Victory requires all five defeats. Outlaws wander near their arrival points, turning when the next step is blocked. They retain the existing attack behavior. They do not deliberately choose cover. Solid scenery still blocks shots.

The HUD shows health, loaded rounds and reserve rounds. Reloading takes time and transfers only the rounds available in reserve. Player death ends the encounter immediately.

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
- `src/game.js` contains the map, artwork, movement and scene integration.
- `src/combat.js` contains combat rules, per-outlaw state, feedback and the `BALANCE` settings.
- `src/impacts.js` contains impact weights, validation and timed status effects.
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

For a browser playtest, open `index.html` and check the following.

- Move in all directions and diagonally. Confirm the camera follows and solid scenery blocks movement.
- Aim around the cowboy while moving. Click once per shot and confirm the reticle, facing, tracer and ammunition agree.
- Confirm one outlaw appears immediately and another appears about every 10 seconds. Check the HUD and wait past 40 seconds to confirm no sixth outlaw appears.
- Observe outlaws wandering near their arrival points. Check that they turn near scenery and do not pass through solid objects.
- Defeat the first four outlaws and confirm no victory screen appears. Defeat the fifth after all have spawned and confirm **VICTORY** appears.
- Select **Play Again**. Confirm health, ammunition and counts reset, with only one initial outlaw. Repeat and check that arrivals remain 10 seconds apart.
- Empty the cylinder, press R and confirm firing is blocked until reload completes. Check the reserve count after a partial reload.
- Let the outlaws attack until health reaches zero. Confirm the game-over screen appears without victory and arrivals stop.
- Restart from both buttons. Confirm health, ammunition and the outlaw reset. Inspect the browser console for errors.

## Scope

All artwork is original procedural placeholder art. Combat uses instant, range-limited shot traces and short-lived visual effects. The map remains a single scene without survival, inventory, dialogue or an overworld. Keyboard and mouse play is intended for desktop browsers. No progress is saved.
