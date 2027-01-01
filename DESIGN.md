# DUST OF THE KARAMAZOV
## Game Design Document

**Genre:** Narrative-driven Western RPG, top-down shooter, survival RPG  
**Platform:** Web browser (HTML5)  
**Engine:** Phaser 3  
**Language:** JavaScript  
**Visual style:** 2D top-down pixel art  
**Development philosophy:** Story-first, consequence-driven, lightweight and modular  
**Project status:** Early development / playable prototype

---

## 1. HIGH CONCEPT

*Dust of the Karamazovs* is a story-driven, top-down Western RPG set in the American frontier during a period of political instability, economic expansion, violence, and social transformation.

The player inhabits a morally complicated world of outlaws, ranchers, soldiers, railroad interests, religious communities, political opportunists, and desperate settlers.

The game combines deliberate, lethal gunfights with survival mechanics, exploration, companion relationships, philosophical dialogue, and decisions that permanently affect characters, settlements, and the story.

Its central premise is that **every action has a consequence, but no action is morally simple**.

Violence may solve an immediate problem while creating lasting enemies. Mercy may preserve a life while endangering others. Obedience may provide security while enabling injustice. A seemingly insignificant decision may return many hours later in an unexpected form.

The player should not simply accumulate experience and better weapons. They should gradually shape the person they become and the world they leave behind.

## 2. CREATIVE VISION

The narrative draws inspiration from three broad literary traditions:

- **Fyodor Dostoevsky:** moral responsibility, guilt, faith, suffering, freedom, rationalization, redemption, and psychological conflict.
- **Lonesome Dove and classic Western literature:** frontier life, difficult journeys, companionship, violence, loss, and the passage of time.
- **James Clavell's historical epics:** political maneuvering, competing institutions, economic interests, cultural conflict, negotiation, and strategic thinking.

These are thematic inspirations, not stories or characters to reproduce. The game must develop its own setting, characters, dialogue, conflicts, and identity.

### Design principles

1. **Consequences over simple morality.** Avoid reducing every decision to an obvious good or evil option.
2. **Characters over quests.** Missions should emerge from what characters want, fear, believe, and conceal.
3. **Violence has weight.** Gunfights should be dangerous, expensive, and capable of changing the story.
4. **Information is power.** Documents, rumors, testimony, personal relationships, and investigation should provide alternatives to shooting.
5. **The frontier is indifferent.** Weather, hunger, thirst, fatigue, distance, and isolation create practical pressure.
6. **The world remembers.** NPCs and settlements react to the player's demonstrated behavior and previous decisions.
7. **Small details create depth.** A conversation at a campfire or an altered relationship can be as important as a major gunfight.
8. **Development must remain achievable.** Build a small, complete game loop before expanding into a large RPG.

## 3. THE PLAYER EXPERIENCE

The intended gameplay loop is:

1. Arrive in a settlement or travel through the frontier.
2. Meet characters, investigate events, gather information, and discover conflicts.
3. Accept a job, pursue a personal objective, or become involved in a local dispute.
4. Resolve the situation through dialogue, investigation, negotiation, stealth, or violence where supported.
5. Experience immediate and delayed consequences.
6. Earn money, acquire supplies, develop relationships, and manage survival needs.
7. Travel onward, rest at camp, and discover new information about companions.
8. Return to a changed world shaped by previous decisions.

Not every mission needs to include combat. Not every conflict needs a peaceful resolution. Some situations should have no completely satisfactory outcome.

## 4. SETTING AND WORLD STRUCTURE

The world consists of a strategic overworld connected to individual top-down settlement, camp, and encounter maps.

The overworld represents long-distance travel. Individual maps contain detailed exploration, buildings, NPCs, dialogue, combat, and interactive objects.

### Major settlements

#### 4.1 Dry Springs — South Texas

**Role:** Starting settlement and introductory hub.

**Visual identity:** Red dirt, adobe buildings, cacti, dry scrubland, wooden porches, and oppressive heat.

**Important locations:**
- Cantina
- Livery stable
- Sheriff's jail
- Telegraph shack

**Narrative themes:** Cattle rustling, smuggling, local corruption, survival, and the fragile authority of frontier law.

Dry Springs introduces movement, interaction, dialogue, basic combat, survival, and the first meaningful moral decisions.

#### 4.2 Fort Concho Outpost — West Texas Plains

**Visual identity:** Wooden palisades, military tents, supply wagons, and open plains.

**Important locations:**
- Quartermaster
- Infirmary
- Armory

**Narrative themes:** Military authority, frontier expansion, competing loyalties, and tensions involving the Comanche people.

Indigenous characters and communities must be written as individual people with their own interests and perspectives, not as interchangeable antagonists.

#### 4.3 Ogallala Crossing — Nebraska Railhead

**Visual identity:** Muddy streets, wooden boardwalks, railway infrastructure, and a busy depot.

**Important locations:**
- Grand saloon
- Bank
- Union Pacific depot
- Clara's freight yard

**Narrative themes:** Industrial expansion, railroad monopolies, gambling, blackmail, labor, financial interests, and political influence.

#### 4.4 Cinnabar Gulch — Black Hills / Wyoming

**Visual identity:** Pine forests, rocky cliffs, mining camps, and sluice boxes.

**Important locations:**
- Assay office
- Opium den
- Blacksmith
- Boarding house

**Narrative themes:** Exploitation, desperate ambition, ideological extremism, addiction, and violent competition for wealth.

#### 4.5 Bitter Creek — Montana Territory

**Visual identity:** Snowy mountains, log cabins, isolated settlements, and imposing civic buildings.

**Important locations:**
- Judge Holt's manor
- Courthouse
- General store
- Church

**Narrative themes:** Political power, accumulated consequences, conflicting loyalties, and the final confrontation.

These five locations define the intended larger world. They do not all need to be implemented in the initial prototype.

## 5. PROTAGONIST AND CHARACTERS

The protagonist should be a fully realized character whose identity, history, and motivations emerge through play and narrative.

Do not turn the protagonist into a generic silent avatar whose only meaningful action is shooting. The protagonist must be capable of reasoning, self-justification, doubt, compassion, resentment, ambition, and moral failure.

### Companion design

Companions should have distinct personalities, histories, motivations, and relationships with the protagonist and one another.

The existing concept includes Gus O'Malley and Red Marya, whose perceptiveness can influence the camp's ability to detect danger.

Each companion should eventually have:
- Personal history and motivations.
- Individual opinions about the player's decisions.
- Relationship and trust variables.
- Personal quests or conflicts.
- Distinct dialogue and reactions.
- Potential to cooperate, disagree, conceal information, steal supplies, or leave the party when justified by the narrative.

Companions must not behave as simple stat bonuses. Their values and beliefs should influence gameplay and story outcomes.

Do not invent a complete cast or major plot before the project has a working prototype. Establish characters incrementally and document their canonical details in a separate narrative file when the cast expands.

## 6. NARRATIVE AND CONSEQUENCE SYSTEM

The narrative is a central gameplay system rather than a sequence of cutscenes.

### 6.1 Meaningful choices

Dialogue and missions should offer choices that reflect different motivations, such as:

- Compassion versus self-preservation.
- Justice versus revenge.
- Loyalty versus personal ambition.
- Public order versus individual freedom.
- Honesty versus strategic deception.
- Forgiveness versus punishment.

Choices should be evaluated by their context and consequences, not assigned a universally correct answer.

### 6.2 Persistent world state

The game must maintain a persistent state containing relevant decisions and consequences.

Examples include:
- Whether a witness was protected, threatened, or killed.
- Whether the player accepted a bribe.
- Whether a companion's confidence was preserved or betrayed.
- Whether a town's authorities consider the player trustworthy.
- Whether a faction received evidence or was deceived.
- Whether a previous enemy survived and may return.

Future dialogue, mission availability, NPC behavior, prices, faction relationships, and endings may depend on these variables.

### 6.3 Moral complexity

Avoid a simplistic morality bar that automatically labels the player good or evil.

Use separate, contextual variables where appropriate, such as:
- Town Honor.
- Companion Guilt.
- Personal Guilt.
- Bounty and legal reputation.
- Relationships and faction standing.

These variables should represent different aspects of the world. They must not be interchangeable or treated as a single universal morality score.

The meaning of a decision should emerge from narrative context, character reactions, and delayed consequences.

### 6.4 Dialogue implementation

Dialogue should be data-driven rather than hardcoded into individual game objects.

Each dialogue sequence should support:
- A speaker and dialogue text.
- Multiple player responses.
- Optional conditions for displaying a response.
- State changes resulting from a choice.
- Links to subsequent dialogue.
- Consequences that persist after leaving the conversation.

Store dialogue in readable JavaScript objects or JSON files. Keep narrative content separate from movement, combat, and interface code.

## 7. TOP-DOWN MOVEMENT AND EXPLORATION

The player controls a cowboy using keyboard movement and mouse aiming.

### Controls

| Input | Action |
|---|---|
| WASD | Move |
| Mouse | Aim |
| Left mouse button | Fire weapon |
| Right mouse button or R | Cock the revolver, where supported |
| Shift | Sprint |
| C | Make camp while on the overworld |
| E | Interact with NPCs and objects |
| Space | Dodge or context-sensitive action, if implemented |
| Tab | Open inventory |
| Esc | Pause or close the current interface |

Controls may be adjusted during development, but they must remain consistent and be documented in the interface.

### Exploration requirements

- Smooth eight-directional movement.
- Camera follows the player.
- Collisions prevent walking through walls and solid objects.
- Interactive NPCs and objects have clear visual indicators.
- Doors, entrances, and exits connect the appropriate maps.
- World transitions preserve relevant player and world state.
- Maps contain readable landmarks and distinct environmental identities.

The initial prototype needs only one small map. A full strategic overworld will be developed after the basic gameplay loop works.

## 8. TACTICAL GUNPLAY

Gunfights should feel tense, deliberate, and lethal rather than arcade-like.

### 8.1 Aiming and accuracy

The player moves with WASD and aims toward the mouse cursor.

Accuracy depends on movement, stance, weapon characteristics, and relevant conditions.

- Standing still improves accuracy.
- Crouching behind appropriate cover improves accuracy and protection.
- Sprinting increases the spread of shots.
- Weapon range affects effectiveness.
- Ammunition and reload time create tactical limitations.

Use a visible aiming reticle or other clear visual feedback to communicate accuracy.

### 8.2 Revolvers

Single-action revolvers require the hammer to be cocked between normal shots.

Implement the cocking mechanic only after basic aiming, firing, ammunition, and reload behavior work reliably.

Fanning the hammer may provide a rapid but inaccurate close-range attack.

### 8.3 Rifles

Lever-action rifles offer greater range and stopping power, with a slower firing cycle. Certain rifle rounds may penetrate thin wooden cover.

### 8.4 Shotguns

Double-barrel shotguns deliver devastating close-range damage across a spread, but have only two shells before reloading.

### 8.5 Cover and sound

- Appropriate half-cover provides protection from incoming fire.
- The initial design target is a 50% chance for qualifying half-cover to block or deflect incoming bullets.
- Gunshots alert nearby NPCs within an acoustic radius.
- Law enforcement or hostile reinforcements may respond according to the situation.
- Sound propagation and detection should remain simple enough for a lightweight browser game.

The cover probability is a design target, not a guarantee of implementation in the first prototype.

### 8.6 Dead-Eye / Grit

A special ability consumes stamina and slows the action for approximately three seconds.

The intended system allows the player to mark targets or specific body/weapon areas, enabling tactical actions such as disarming an outlaw.

A successful disarm may allow the player to avoid killing an opponent and influence subsequent guilt or reputation consequences.

Begin with ordinary shooting. Add this system after the basic combat loop is stable.

### 8.7 Combat design rules

- Avoid enemies that require excessive ammunition to defeat.
- Communicate damage, hits, and deaths clearly.
- Keep weapon behavior distinct.
- Avoid unavoidable damage where player positioning or decisions should matter.
- Combat should have narrative consequences, including witnesses, casualties, legal attention, and companion reactions where appropriate.

## 9. SURVIVAL SYSTEMS

Survival mechanics should create meaningful decisions without becoming tedious micromanagement.

Four primary meters are planned: Stamina, Thirst, Hunger, and Tiredness.

### 9.1 Stamina

Stamina represents short-term physical exertion.

**Drains through:**
- Sprinting.
- Dodging.
- Fanning the hammer.
- Brawling.
- Dead-Eye activation.

**Recovery:** Stamina regenerates rapidly when walking or standing still, subject to fatigue.

At zero stamina, the player cannot sprint, dodge, or activate Dead-Eye until sufficient stamina returns.

Tiredness reduces maximum available stamina. For example, 50% Tiredness may cap maximum stamina at 50%.

### 9.2 Thirst

Thirst drains continuously during overworld travel and drains twice as quickly in Texas desert biomes under the initial balancing model.

**Restoration sources:**
- Canteens.
- Town wells.
- Suitable water sources.
- Certain consumables.

Whiskey may increase morale or courage while worsening dehydration.

At critical thirst levels, aiming deteriorates, screen edges may become blurred, and health may gradually decline.

### 9.3 Hunger

Hunger decreases gradually over in-game days.

**Restoration sources:**
- Salted beef.
- Canned beans.
- Hunted game.
- Meals purchased in settlements.
- Prepared camp food.

At critical hunger levels, stamina regeneration decreases and physical performance deteriorates.

### 9.4 Tiredness

Tiredness accumulates over time and through travel and adverse weather.

**Restoration sources:**
- Sleeping in a saloon or other safe accommodation.
- Resting at a campfire.

A safe bed is intended to restore 100% of tiredness and heal minor injuries. Camping restores approximately 75% but exposes the party to potential night ambushes.

Severe fatigue limits maximum stamina and may increase weapon malfunction risk.

### 9.5 Survival implementation rules

- Meters must change visibly and predictably.
- The interface must communicate critical thresholds.
- Consumables must have clear effects.
- Survival should be less demanding in safe settlements.
- Avoid killing the player unexpectedly because of invisible or unexplained depletion.
- Store the numerical values and balancing parameters centrally rather than scattering them across files.

Exact depletion rates, damage thresholds, and recovery values will be tuned through playtesting.

## 10. CAMPFIRE SYSTEM

The campfire is both a survival station and a narrative hub.

Pressing C while on the overworld opens a biome-appropriate camp map.

### Camp activities

**Prepare supplies**
- Cook hunted meat and suitable herbs.
- Prepare trail stew to restore hunger and thirst.
- Maintain or oil firearms to reduce the risk of malfunctions.

**Organize the night watch**
- Assign a companion to guard the camp.
- Use perceptive companions to improve early detection of ambushes.
- Account for trust, guilt, and personal motivations when determining companion behavior.

**Rest**
- Recover tiredness and, where appropriate, heal minor injuries.
- Risk a night encounter depending on location, party condition, and surrounding danger.

**Talk**
- Trigger optional conversations between companions.
- Explore confessions, philosophical disagreements, personal history, and political analysis.
- Reveal information that may influence future decisions.

Campfire dialogue should be optional when appropriate, but meaningful conversations should not be reduced to generic repetitive lines.

For the initial prototype, implement the camp interface, resting, and one short conversation. Add cooking, night watch, and ambush variations later.

## 11. OVERWORLD TRAVEL AND RANDOM ENCOUNTERS

The strategic overworld connects settlements through trails, rivers, plains, forests, and mountains.

The player travels freely in eight directions, with movement represented by a party or rider icon.

In-game time advances during travel. Hunger, thirst, and tiredness change accordingly.

Entering a settlement or triggering an encounter loads the appropriate local map while preserving the relevant world state.

### Encounter categories

**Environmental hazards**
- Flash floods at river crossings.
- Dust storms that rapidly increase thirst.
- Montana blizzards that increase fatigue and travel risk.

**Moral dilemmas**
- A dying deserter asks for water, mercy, or delivery of a final letter.
- A mob prepares to execute an accused horse thief.
- A desperate stranger offers information in exchange for an ethically questionable favor.

**Political and economic conflicts**
- Pinkerton checkpoints search for contraband or forged documents.
- Rival cattle rustlers threaten a herd.
- A powerful company attempts to suppress evidence or manipulate a settlement.

Encounter selection should depend on region, time, danger, and relevant story variables.

Encounters should be authored and curated rather than relying exclusively on random generation. Randomness should determine when or where appropriate events occur, not replace meaningful narrative design.

## 12. INVENTORY, EQUIPMENT, AND LOOT

Use a simple slot-based equipment system with a shared weight-limited inventory.

### Personal equipment

- One primary long gun: rifle or shotgun.
- One sidearm: revolver.
- One melee weapon or utility tool.
- Two quick-consumable slots.

### Shared inventory

Saddlebags or wagon storage contain categorized lists for:
- Weapons and ammunition.
- Food and water.
- Medical supplies.
- Documents and deeds.
- Valuables and quest items.
- Tools and miscellaneous equipment.

The initial design target for shared capacity is 120–200 lbs, with pack mules increasing capacity.

### Looting

Defeated enemies and selected containers produce a simple interactive loot interface.

Loot may include ammunition, money, documents, supplies, or quest items.

Publicly looting a corpse may reduce Town Honor and increase Companion Guilt when witnesses are present, unless circumstances such as an active bounty justify the action.

Inventory and equipment must be easy to navigate. Do not implement grid-based inventory puzzles or unnecessary item complexity.

## 13. ECONOMY, REPUTATION, AND FACTIONS

The economy should reinforce the narrative.

Money pays for food, water, ammunition, accommodation, medical assistance, equipment, and services.

Different settlements offer different goods and opportunities.

The player may earn money through legitimate work, bounties, trade, gambling, theft, or morally questionable arrangements.

Reputation should be contextual:
- Town Honor reflects local public perception.
- Bounty reflects the attention of law enforcement.
- Faction standing reflects relationships with organized groups.
- Companion trust reflects personal relationships.
- Guilt represents psychological and moral consequences where relevant.

These values should interact when appropriate but remain distinct.

A high bounty may attract law enforcement. A good relationship with a local official may open a negotiation option. A companion who distrusts the protagonist may refuse to participate in a dangerous plan.

Do not implement a large economy before the core game loop is functional.

## 14. VISUAL AND AUDIO DIRECTION

### Visual style

Use readable, top-down 2D pixel art.

The world should emphasize:
- Strong silhouettes.
- Clear separation between traversable terrain and obstacles.
- Recognizable buildings and environmental landmarks.
- Distinct regional palettes.
- Legible characters, weapons, projectiles, and interactive objects.

The five regions should have recognizable visual identities, even if the first prototype uses placeholder assets.

Use free assets with appropriate licenses, or original placeholder graphics. Record the source and license of third-party assets.

### Animation

Prioritize:
1. Player movement.
2. Aiming and shooting.
3. Hit reactions and death.
4. NPC movement.
5. Interaction feedback.

Avoid expensive particle systems, complex shaders, and unnecessary visual effects.

### Audio

The intended atmosphere is restrained: wind, footsteps, horse movement, distant settlement activity, weapon reports, and quiet music where appropriate.

Audio is secondary to establishing a working game. Use licensed or original assets and ensure that the game remains playable when sound is unavailable.

## 15. USER INTERFACE

The interface should be minimal, readable, and functional.

### Gameplay HUD

Display:
- Health.
- Stamina.
- Hunger.
- Thirst.
- Tiredness.
- Equipped weapon.
- Ammunition.
- Relevant interaction prompts.

Do not display every hidden narrative variable continuously. Town Honor, guilt, faction standing, and relationship changes may be communicated through dialogue, journal entries, or contextual notifications.

### Other interfaces

Implement these progressively:
- Dialogue interface.
- Inventory.
- Pause menu.
- Journal and quest log.
- Camp menu.
- Map and travel interface.
- Save/load interface.

Menus should be keyboard-accessible and should not require unnecessarily precise mouse input.

## 16. TECHNICAL ARCHITECTURE

The project must run as a lightweight browser game.

### Required technology

- HTML5.
- CSS.
- Plain JavaScript.
- Phaser 3 loaded through a CDN.
- JSON or JavaScript data files for maps and narrative content.
- Tiled Map Editor for maps when appropriate.

Do not require Unity, Unreal Engine, Node.js, a local development server, a bundler, or a complex build pipeline for the initial prototype.

Use GitHub as the project repository and browser-based testing as the primary development workflow.

### Performance constraints

The development computer has a dual-core Celeron CPU, 4 GB RAM, and Windows 10.

Therefore:
- Keep the runtime lightweight.
- Use modest texture sizes and compact sprite sheets.
- Reuse game objects where practical.
- Avoid unnecessary dependencies.
- Avoid excessive simultaneous NPCs, projectiles, and effects.
- Do not load every world map and asset into memory simultaneously.
- Load only the resources required by the current scene.
- Keep the game responsive on older hardware.

A 60 FPS target is desirable, but stability and responsiveness take priority over achieving a fixed frame rate.

### Code organization

Keep the code modular without introducing unnecessary architectural complexity.

Suggested initial structure:

    /
    ├── index.html
    ├── style.css
    ├── README.md
    ├── DESIGN.md
    ├── LICENSE
    ├── src/
    │   ├── main.js
    │   ├── config.js
    │   ├── scenes/
    │   │   ├── BootScene.js
    │   │   ├── MenuScene.js
    │   │   ├── TownScene.js
    │   │   ├── CampScene.js
    │   │   └── OverworldScene.js
    │   ├── systems/
    │   │   ├── CombatSystem.js
    │   │   ├── SurvivalSystem.js
    │   │   ├── DialogueSystem.js
    │   │   ├── InventorySystem.js
    │   │   └── WorldState.js
    │   └── data/
    │       ├── items.json
    │       ├── dialogue.json
    │       └── quests.json
    └── assets/
        ├── sprites/
        ├── tilesets/
        ├── maps/
        └── audio/

This is a suggested structure, not a requirement to create every file immediately. Add files only when needed. Use ES modules only if they work reliably with the chosen browser-loading approach; otherwise use a simple compatible structure.

### State management

Separate persistent game state from temporary scene state.

Persistent state should eventually include:
- Player position and condition.
- Inventory and equipment.
- Quest progress.
- Dialogue choices.
- NPC and companion relationships.
- Reputation and faction variables.
- World events and discovered locations.

Changing scenes must not accidentally reset relevant state.

Save data locally in the browser using a simple, versioned save format. Do not store passwords or sensitive personal information.

### Error handling

- Avoid silent failures.
- Check for missing assets and malformed data.
- Display understandable error messages during development.
- Ensure a failed optional feature does not prevent the entire game from starting.
- Keep a clear README with testing and deployment instructions.

## 17. DEVELOPMENT ROADMAP

Development must proceed in small, testable milestones.

**Do not attempt to implement the entire game in a single coding pass.**

### Milestone 1 — Playable foundation

Create a browser game with:
- A working HTML page.
- Phaser 3 loaded through a CDN.
- A small top-down map.
- A controllable player.
- WASD movement.
- Camera tracking.
- Basic collisions.
- A visible HUD.
- A clear way to restart or reload the game.

Use simple placeholder graphics if necessary.

**Completion criterion:** The game loads in the browser, the player moves correctly, and obstacles block movement.

### Milestone 2 — First gunfight

Add:
- Mouse aiming.
- Shooting and projectiles or hitscan attacks.
- A basic enemy.
- Health and damage.
- Ammunition and reloading.
- Enemy death and restart behavior.

**Completion criterion:** The player can enter a small encounter, defeat an enemy, take damage, and restart without reloading
