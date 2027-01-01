# Dry Springs story missions

The story uses the existing map, civilian interactions, combat entities, dialogue
panel and manual save slots. Coordinates are world pixels. The wagon and bridge
already exist in the map.

## Story sequence

### `late_wagon` — The Late Wagon

1. Talk to Miriam Vale and accept the job. Declining leaves it available.
2. Follow the road to the stopped wagon near (1175, 610).
3. Press **E** near the marked tracks to examine them.
4. Defeat the two outlaws associated with the wagon.
5. Return to Miriam to report. This unlocks `two_sacks`.

### `two_sacks` — Two Sacks of Flour

Talk to farmer Ruth Calder. She explains the missing flour and her family's
need. Choose to keep her confidence or tell Deputy Bell.

- **Protect** sets `protected_gardener` and `authority_not_informed`. Ruth gains
  4 relationship points. Return to Miriam to close the matter.
- **Report** sets `reported_gardener` and reduces Ruth's relationship by 4.
  Speak to Ada Bell to set `authority_informed` and `watch_posted`. Ada gains
  2 relationship points.

The relationship changes are bounded and applied once. The watch is a story
consequence only. Closing the choice panel without choosing leaves the decision
open. Either completed branch unlocks `dust_on_bridge`.

### `dust_on_bridge` — Dust on the Bridge

1. Ask Ada about the bridge road.
2. Reach the western crossing near (1700, 912).
3. Defeat the mission outlaws. The reported branch has three, and the protected
   branch has five.
4. Return to Ruth for the branch-specific conclusion. This sets
   `bridge_resolved` and completes the story.

Ruth's later greeting also reflects the choice. The story flags are local to
this playthrough and do not assign a universal morality score.

## Implementation

`src/missions.js` contains definitions, conditional steps, stable IDs, progression,
flags and the serializable tracker. Add a mission to `MISSIONS`, give it a
unique ID and steps, and extend `FLAGS` for any new persistent flags. Add any
new step behavior to the scene integration and validation as needed.

`src/game.js` connects the tracker to existing interaction prompts, the
dialogue panel, the objective bar and world markers. The normal territory
trigger and its timer are suspended after accepting the first job and enabled
again after the final mission. An already active territory encounter must
be resolved before accepting the job.

`src/combat.js` creates mission outlaws using the same entities and behavior
as normal outlaws. Their IDs have the form `mission:<mission-id>:<number>`.
Only those IDs count toward the current fight. Positions are checked against
map solids, navigation and actors before the whole group is created. If no
complete placement is available, the scene retries shortly. Normal territory
counts and limits remain separate. The existing music controller sees living
mission outlaws as an active duel.

Version 3 saves include mission progress and separate mission outlaw snapshots.
Versions 1 and 2 migrate to a fresh story when loaded. Loading an active fight
restores its existing entities and defeated IDs. Restarting after game over
keeps story progress and relationships, restores player resources, and
restarts the current unfinished mission fight when its site is reached again.
**New Game** starts the story over. Saving remains manual through the pause menu.

## Testing

Open `tests/missions.html` for deterministic tracker and map-placement checks.
The combat, dialogue and menu test pages cover integration and save migration
with simulated objects.

For a browser playtest, start a new game and talk to Miriam near the store.
Accept the job, follow the marker, examine the tracks, finish the encounter and
report back. Visit Ruth in the residential gardens and choose one branch.
Complete its follow-up conversation, talk to Ada, and visit the bridge.
Save during the bridge encounter, reload, and confirm the remaining opponents
and objective are unchanged. Finish and speak to Ruth. Start a new game and
repeat with the other choice. Check the different enemy counts and dialogue.

The watch has no allied characters in combat. The story uses the existing
single map and has no separate quest journal or automatic saves.
