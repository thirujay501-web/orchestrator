# Sunken Grove — open-world and multiplayer expansion plan

## Product direction

Evolve the current browser combat prototype into an original, third-person 3D fantasy action RPG with a persistent shared world. The ambition is broad open-world scope and systemic depth, not a copy of GTA VI or any other protected game. All world fiction, characters, quests, maps, models, animation, audio and code must be original or properly licensed.

The current Next.js canvas game remains a combat proof of concept. A separate Godot 4 project now exists at `games/sunken-grove/` and has an early third-person forest hub, ENet host/join, host-simulated movement, three server-simulated enemy guardians, range/facing/cooldown-validated melee requests, player vitality, a three-guardian quest and shrine reward. Keep Orchestrator as the account, launcher, community and management hub; build the game itself as a separate Godot 4 project.

## Recommended technical architecture

- **Game client:** Godot 4, 3D third-person controller, animation state machine, physics, streaming world scenes, UI and accessibility settings.
- **Online authority:** Dedicated headless game servers. The server owns player movement validation, combat outcomes, enemy AI, loot, quest state and world events. Clients send inputs and receive validated state; never trust client-reported damage, currency or inventory.
- **Session layer:** Matchmaking, party formation, server discovery, reconnect and region selection. Evaluate Nakama or a small dedicated session service; select after a vertical-slice load test.
- **Persistence:** PostgreSQL-backed character, inventory, quest, guild and economy records. Supabase can remain the account/data foundation, but high-frequency movement and combat must not be sent through ordinary database writes or Supabase Realtime broadcasts.
- **Realtime:** Use low-latency game-server networking for movement and combat. Use Realtime channels for low-frequency lobby presence, party status and social notifications only.
- **Orchestrator integration:** Launch game sessions from Orchestrator, use a server-validated account-linking flow, and show character/account status. Never expose service-role keys in the game client.

## World pillars

1. **A continuous-feeling world:** several handcrafted regions connected by roads, caves, ruins, settlements and traversal routes. Stream regions around the player rather than loading one enormous scene.
2. **Living settlements:** named NPCs, schedules, vendors, crafting stations, faction reputation, rumours, dialogue and quest hubs.
3. **Exploration:** landmarks, secrets, environmental storytelling, weather, day/night, interiors, hidden routes, world events and discoverable lore.
4. **Combat with consequence:** readable enemy telegraphs, stamina, dodge, guard, parry, class builds, weapon families, status effects, elite enemies and multi-phase bosses.
5. **Progression:** character levels, skills, equipment, crafting, gathering, cosmetics, mounts/companions and chapter-based story progression.
6. **Cooperative play:** shared parties, revive/support mechanics, instanced dungeons, world bosses, guilds and opt-in PvP zones only if designed and balanced deliberately.
7. **A persistent economy:** server-validated item ownership, trading rules, currency sinks, anti-duplication controls, audit logs and moderation tools.

## Multiplayer rules

- Start with a 2–4 player co-op test instance; do not begin with a massively shared world.
- The server is authoritative for movement validation, hit detection, boss state, rewards, inventory and quest completion.
- Use server-assigned player IDs and short-lived session tickets. Room codes are discovery aids, not authorization.
- Add reconnect handling, rate limits, input validation, anti-cheat telemetry and server-side transaction logs before public tests.
- Separate private party instances from public hubs. Add larger shared events only after concurrency and load testing.
- Provide mute, block, report and moderation controls before open chat or public matchmaking.

## Delivery sequence and acceptance gates

### Phase 0 — production foundation
- [x] Create a standalone Godot 4 game project in the repository.
- Define target platforms, minimum hardware, camera, art direction and content pipeline.
- [x] Add a GitHub Actions Godot 4.3 headless import and launch smoke-test workflow; execution is pending an available GitHub runner.\n- [x] Add a reproducible local run guide.
- Preserve the current browser prototype as a reference until the new vertical slice is playable.

**Gate:** a clean checkout imports and runs the Godot project with no missing assets or secrets.

### Phase 1 — immersive single-player vertical slice
- [x] Establish the first forest hub, player controller, three guardian enemies and a basic quest/reward loop as a greybox prototype.
- [ ] Build one polished region with a settlement, wilderness loop, cave/dungeon and boss arena.
- Add third-person movement, camera collision, climbing/jumping where appropriate, responsive combat, enemy behaviours, dialogue, quests, loot and checkpoints.
- Add sound, music, animation, lighting, weather and day/night.
- [x] Add Supabase email/password account flow and host-side character/quest save integration (runtime verification pending).
- [ ] Verify account creation, email confirmation, token refresh and save/reload round-trip in Godot; then add dedicated-server-verified guest saves.

**Gate:** a new player can complete a 30–60 minute loop, leave, return and retain valid progress.

### Phase 2 — online co-op
- [x] Establish a direct-IP ENet test session for up to eight peers with host-authoritative movement and combat requests.
- [ ] Add account linking, lobby, party invites, matchmaking and dedicated authoritative servers.
- Synchronize movement, combat, enemy state, revives, loot ownership and party quest progress.
- Add reconnect, latency compensation where justified, server logs and moderation controls.

**Gate:** 2–4 players can complete the same dungeon together under simulated latency without duplicated rewards or client-authoritative damage.

### Phase 3 — open-world expansion
- Add more regions, settlements, factions, quest chains, mounts, crafting, gathering, world events, dungeons and world bosses.
- Add streaming/LOD, server region routing, content tools and automated regression tests.

**Gate:** performance, save integrity and server capacity are measured on target devices before each content expansion.

### Phase 4 — live operations
- Add guilds, seasonal story arcs, events, economy monitoring, customer support/moderation tools, backups, observability and disaster recovery.
- Expand concurrent player capacity only after load tests and operating-cost review.

**Gate:** operational runbooks, rollback, restore tests, abuse response and capacity budgets are in place before public launch.

## Scope and honest status

The browser-based Sunken Grove module remains a local combat prototype. The new Godot project is an early greybox co-op slice, not a production game. It now contains a Supabase account flow and host-side durable character/quest save code, but this has not been runtime-tested in Godot; guest saves still require dedicated-server JWT verification. It has no dedicated server, matchmaking, persistent economy, social systems, audio pipeline or production art. Its listen-server host is for controlled tests only. This plan is architecture and delivery scope, not a claim that those systems have already been built or deployed.

A GTA-scale production cannot be delivered in one commit. Build a complete, testable vertical slice first, then expand content and concurrency based on measured performance, budget and player feedback.
