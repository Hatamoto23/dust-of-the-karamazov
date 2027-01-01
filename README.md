# Dust of the Karamazovs

A lightweight top-down Western browser prototype. Milestone 2 adds a single outlaw encounter to the Dry Springs field test.

## Run

1. Open `index.html` in a current desktop browser.
2. An internet connection is required to load Phaser 3.90.0 from jsDelivr.
3. Click the field to focus it. Use **W A S D** to move, the **mouse** to aim, **left click** to fire one shot, and **R** to reload.
4. Select **Restart** at any time to reset the encounter. The game-over screen also offers a restart button.

The page uses classic scripts and generates its artwork locally. No Node.js, build step or local server is required. If the CDN is unavailable, the page displays a loading error. For offline use, obtain the matching Phaser distribution separately and replace the CDN script URL in `index.html` with its local path.

## Encounter

The outlaw patrols a short stretch of road and warns before attacking. Move away from the marked shot or use solid scenery for cover. Shots stop at solid scenery. The HUD shows health, loaded rounds and reserve rounds. Reloading takes time and transfers only the rounds available in reserve. Defeat the outlaw or restart to replay.

## Files

- `index.html` contains the page, HUD and game-over screen.
- `style.css` styles the field display and controls.
- `src/game.js` contains the map, artwork, movement and scene integration.
- `src/combat.js` contains combat rules, feedback and the `BALANCE` settings for capacity, ammunition, reload time, range, health and attack timing.
- `tests/combat.html` and `tests/combat-tests.js` provide standalone simulated logic checks.
- `DESIGN.md` records the design and roadmap.

## Testing

Open `tests/combat.html` to run the deterministic logic checks without a CDN. These use a simulated scene and do not verify Phaser rendering, real input or physics.

For a browser playtest, open `index.html` and check the following.

- Move in all directions and diagonally. Confirm the camera follows and solid scenery blocks movement.
- Aim around the cowboy while moving. Click once per shot and confirm the reticle, facing, tracer and ammunition agree.
- Fire at the outlaw and at scenery. Confirm cover stops shots, hits reduce the outlaw's health, and the defeated outlaw stops attacking.
- Empty the cylinder, press R and confirm firing is blocked until reload completes. Check the reserve count after a partial reload.
- Let the outlaw attack. Confirm the warning precedes damage, attacks are spaced apart, and reaching zero health opens the game-over screen.
- Restart from both buttons. Confirm health, ammunition and the outlaw reset. Inspect the browser console for errors.

## Scope

All artwork is original procedural placeholder art. Combat uses instant, range-limited shot traces and short-lived visual effects. The map remains a single scene without survival, inventory, dialogue or an overworld. Keyboard and mouse play is intended for desktop browsers. No progress is saved.
