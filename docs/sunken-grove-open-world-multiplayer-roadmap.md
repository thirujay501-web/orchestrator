# Legends of the Sunken Grove — build and expansion roadmap

## Direction and reference

Build an original third-person fantasy action RPG with DragonFable-inspired class breadth and progression, plus deliberate stamina/combat readability and exploration systems. DragonFable is a class-role reference only. Do not copy its source code, exact skill scripts, character designs, maps, story text, music or art. Do not copy Elden Ring or other proprietary game code/assets. All implementation and assets must be original or properly licensed.

The ambition is a large, persistent, co-operative world. The six requested workstreams are tracked below. A task is not complete until it has been implemented and verified in the target runtime.

## Current architecture

- Godot 4 client and headless dedicated-server mode.
- ENet game transport; server owns movement simulation, enemy state, combat, rewards, inventory and crafting.
- Supabase Auth plus existing RLS-protected RPG character, inventory and quest tables.
- Dedicated server verifies guest access tokens with Supabase Auth before using the guest JWT for RLS-scoped persistence.
- Lightweight HTTP matchmaker registry for dedicated-server registration, heartbeat and session discovery.
- The matchmaker is a single-process in-memory prototype, not a durable or horizontally scalable service.
- Orchestrator remains the account, launcher, community and operations hub; the game runs as a separate Godot project.

## 1. Run Godot and fix import/runtime errors

**Implemented:** Godot project, main scene, player scene, autoloads, headless dedicated server, and a GitHub Actions import/launch workflow.

**Additional checks added:** Python resource/autoload/class-contract validation and Node syntax validation for the matchmaker are now part of CI. The resource/class contracts were checked against the current branch and passed. A Godot SceneTree class-catalogue test has also been added to CI.

**Not verified:** The latest GitHub Actions attempts ended before a runner was allocated (runner_id 0 and no job steps). Godot is not installed in the editing environment. No successful Godot import, GDScript parse, launch, gameplay or multiplayer test has been recorded.

Next acceptance steps:
- Obtain a functioning Godot 4.3+ runtime and run headless editor import.
- Fix every parser, resource, scene and runtime error reported by Godot.
- Run two local clients plus one dedicated server; test join/leave, movement, combat, boss state, matchmaking, auth, save/reload and disconnect/reconnect.
- Add automated smoke tests for class abilities, enemy rewards, inventory crafting and account save round trips.

**Gate:** clean Godot import and launch, with logs free of script errors, then successful 2–4 player test.

## 2. Build the first complete region

**Greybox content now present:**
- Sunken Grove hub, Wayfarer's Shrine and Old Watchtower.
- Mossfall settlement with five simple buildings, campfire and Elder Mara, Scout Ilyra and Tovin the Smith.
- Drowned Hollow cave entrance gated behind the first guardian quest, enclosed Sunken Court boss arena with collision-backed walls and pillars, rune-lit corners, separated entry point and Hollow Regent encounter.
- First chapter progression: three guardian kills → shrine turn-in and dungeon unlock → Hollow Regent defeat and chapter completion. Unlock flags are saved with the character inventory metadata.
- Connected Emberfall Highlands and Ashen Coast greybox regions.
- Cinderfang, Basalt Brute, Salt Wraith and Drowned Marauder.
- Timed Blight Warden world event in Emberfall.

Next acceptance steps:
- Replace placeholder geometry with a navigable handcrafted settlement, roads, interiors, cave traversal and boss arena.
- Add NPC schedules, dialogue trees, quest chains, shops, reputation, environmental storytelling and region-specific side quests.
- Add boss phases, telegraphs, adds, status effects, loot tables, checkpoints and a complete dungeon loop.
- Add collision/navigation tests and ensure portals, world bounds and spawn points work for all players.

**Gate:** one polished region with a full main quest, side quests, settlement, cave, boss and repeatable co-op activities.

## 3. Classes, weapons, equipment, magic, crafting and inventory

**Implemented as an original class foundation:**
- Warrior, Mage and Rogue starting classes, plus Dragon Lord, Paladin, Necromancer, Ranger, Soulweaver, DeathKnight, Ninja, Pirate, Technomancer, DragonSlayer, Guardian and DragonRider advanced paths.
- Dragon Lord, Paladin, Necromancer, Ranger and Soulweaver advanced paths.
- Four abilities per class, resource costs, cooldowns and class-specific roles.
- Class movement tuning and visual tint; procedural locomotion and attack motion; class-coloured armour pieces and distinct staff, bow, polearm, dagger, mace and blade silhouettes.
- Class weapons, armor mitigation, gold, moss bark, iron shards, healing tonics and a forge crafting recipe.
- Enemy drops and class/story unlock flags.
- The opening quest now counts only Grove Stalker, Mossfang and Hollow Sentinel defeats; boss and expansion-region kills cannot skip the first-region objective.

Next acceptance steps:
- Balance skills with cooldown, resource, hitbox, stagger, status, range and animation testing.
- Add weapon families, weapon movesets, armor sets, stat affixes, inventory UI interactions, equipment slots, item rarity, consumable use and storage.
- Add full spell effects, projectile hit detection and class-specific animations.
- Add gathering nodes, more recipes, vendors, salvage and economy sinks.
- Persist item ownership, equipped gear, class mastery and unlocks under server authority.

**Gate:** each class has a complete viable combat loop; items and rewards are persistent, server-authoritative and testable.

## 4. Dedicated multiplayer, matchmaking and guest persistence

**Implemented foundation:**
- Dedicated headless server startup using the --dedicated argument.
- Dockerfile and Compose stack for a Godot server plus matchmaker.
- Matchmaker server registration, heartbeat, expiry and public session discovery.
- Lobby button for public session discovery; direct-IP join remains available.
- Guest clients submit their Supabase access token; dedicated server verifies the token against Supabase Auth and uses the verified JWT for RLS-protected character, inventory and quest saves.
- Character, XP, health, position, quest progress, inventory, gear, gold, selected class and class story flags are included in the save path.

**Still required before production:**
- Deploy the dedicated server and matchmaker to a real host, configure public DNS/TLS and verify UDP reachability.
- Replace the in-memory matchmaker registry with durable Redis/Postgres storage, server reservations, capacity-aware allocation and health checks.
- Add short-lived signed join tickets, reconnect handoff, rate limits, DDoS protection, server fleet orchestration, observability and abuse controls.
- Run multi-client account isolation and RLS tests, including invalid/expired/revoked tokens and cross-account access attempts.
- Add a proper per-account character selection screen and durable party/session model.

**Gate:** two or more remote accounts can join, save and reload independent characters on a deployed dedicated server with no account crossover.

## 5. Multiple regions, world events, guilds and multiplayer activities

**Prototype now present:** three connected greybox regions, a timed world boss, Mossfall Wardens membership persisted in the existing inventory metadata, an online roster rebuilt on server join, and a small online guild participation reward for the world event.

**Still required:**
- More handcrafted regions, dungeons, story chapters, dynamic encounters and world-state changes.
- Persistent guild creation, ownership, ranks, invitations, guild bank, guild progression and moderation. The single fixed Mossfall Wardens affiliation is persisted, but there is no guild management service yet.
- Parties, ready checks, role-aware matchmaking, shared quests, revives, instanced dungeons and reconnect recovery.
- Seasonal events, world bosses, region control and other activities with server-side reward validation.
- Chat, mute, block, report and moderation controls before open public communication.

**Gate:** multiple groups can form, coordinate and complete persistent activities across regions without losing progress or duplicating rewards.

## 6. Production art, animation, music and sound

**Current status:** the project uses original procedural greybox geometry, an improved primitive character rig with class-specific weapon silhouettes, and a first procedural locomotion/attack animation pass. An original production art/animation/audio bible is now in `games/sunken-grove/ART_BIBLE.md`. This is not production art or a finished soundtrack.

Next acceptance steps:
- Lock an original visual art bible and character/region style guide.
- Create or commission rigged player/enemy/NPC models, environment kits, materials, VFX, UI and readable combat telegraphs.
- Add class-specific animation state machines, locomotion, attacks, hit reactions, guard, dodge, casting, death and boss phases.
- Produce original or properly licensed adaptive music, ambience, UI audio, combat SFX and voice; include volume, subtitles and accessibility controls.
- Profile draw calls, texture memory, shader cost, animation CPU and target-device frame rates.

**Gate:** a cohesive, optimized and legally cleared asset set, with audio and animation integrated and tested in real gameplay.

## Current verification boundary

- Feature branch: feat/phase1-3-supabase-inngest.
- Draft pull request: #20.
- No merge or production deployment has been made.
- The GitHub Godot workflow has not executed any steps because GitHub did not allocate a runner. Do not describe the current code as Godot-tested.
- The matchmaker is not deployed; its in-memory sessions are lost on restart.
- Guild membership is session-only; durable guild services are not implemented.
- Production art, animation, music and sound are outstanding.
