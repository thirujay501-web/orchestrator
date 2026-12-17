# Legends of the Sunken Grove

A separate Godot 4 third-person fantasy action RPG inside the Orchestrator repository. The game uses DragonFable's breadth of class archetypes as a reference, but all code, abilities, quests, lore, environments and visual assets here are original. No DragonFable or Elden Ring source code or proprietary assets are copied.

## Run the client

1. Install Godot 4.3 or newer.
2. Import games/sunken-grove/project.godot.
3. Run the project (F6/F5).
4. Optionally create or sign in to an Orchestrator/Supabase account in the lobby. Confirm the email first if email confirmation is enabled.
5. Choose a class and host a co-op session, join a friend's IP, or use **Find public co-op world** when a matchmaker endpoint is configured.

### Controls

- WASD: move; Space: jump; Shift: sprint.
- F: basic attack; 1–4: class abilities; Q: healing tonic; E: interact with shrine, NPCs, dungeon entrances and region gates.
- I: inventory; C: craft at Tovin's forge.
- The host/server validates attacks, ability costs/cooldowns, enemy damage, loot and crafting.

## Class paths

Fifteen original playable class paths are implemented, based on the breadth of base and advanced class roles found in DragonFable:

| Class | Role | Unlock |
|---|---|---|
| Warrior | Vanguard | Starting class |
| Mage | Elementalist | Starting class |
| Rogue | Skirmisher | Starting class |
| Dragon Lord | Draconic Champion | Scout Ilyra's story |
| Paladin | Warden | Elder Mara's story |
| Necromancer | Soul Binder | Defeat the Hollow Regent |
| Ranger | Pathfinder | Level 5 |
| Soulweaver | Spirit Channeler | Defeat the Hollow Regent |
| DeathKnight | Grave Vanguard | Defeat the Hollow Regent |
| Ninja | Shadow Striker | Scout Ilyra's story |
| Pirate | Corsair | Tidewatcher Neris's story |
| Technomancer | Arcane Engineer | Tovin's forge |
| DragonSlayer | Wyrm Hunter | Defeat the Blight Warden |
| Guardian | Bulwark | Elder Mara's story |
| DragonRider | Sky Lancer | Defeat the Blight Warden |

Each class has four original abilities, a resource pool, role tuning, movement traits and a distinct visual tint. This is an original adaptation of class-role variety, not a reproduction of DragonFable's exact skill data or balance.
## Current playable world

- **Sunken Grove:** forest hub, Wayfarer's Shrine, Mossfall Outpost and Old Watchtower, now with the Old Rootbridge creek crossing, the Mossen Circle standing stones, the Hollowheart ancient tree and the Overgrown Waystation ruins.
- **Mossfall settlement:** five greybox buildings, a campfire, Elder Mara, Scout Ilyra and Tovin the Smith. NPC interactions unlock class paths and provide vendor/crafting access.
- **Drowned Hollow:** sealed cave entrance that unlocks after the three-guardian shrine turn-in, enclosed Sunken Court boss arena, collision-backed perimeter walls and pillars, rune-lit corners, a separated player entry point and the Hollow Regent boss. Defeating the Regent completes Chapter I.
- **Emberfall Highlands:** a connected volcanic shelf with solid basalt ridges, scorched crystal shards, emissive lava seams, glowing vents and the Cinderwatch ruins. Cinderfang and Basalt Brute patrol the region; the Blight Warden event uses its outer shelf.
- **Ashen Coast:** a connected tidal region with sand flats, a cold-water inlet, collision-backed sea stacks, the Greyfin shipwreck and Tidebreak Landing. Salt Wraith and Drowned Marauder patrol its open beach lanes.
- **World event:** the Blight Warden appears in Emberfall on a timed cycle. Defeating it grants a larger reward; members of the Mossfall Wardens guild who are online receive a small participation reward.
- **Guild prototype:** speak to Elder Mara to join the Mossfall Wardens. The fixed guild affiliation is saved in the existing RLS-protected inventory metadata and restored on login; the online roster is reconstructed per server session. Guild creation, ranks, invitations, bank, moderation and multiple guilds are not yet implemented.

## Combat, inventory and progression

- Host-authoritative movement and enemy simulation, remote interpolation and up to eight peers per test server.
- Three grove guardians, region enemies, Hollow Regent and timed Blight Warden. The opening quest counts only the three named Sunken Grove guardians; regional and boss kills grant their own rewards but cannot bypass that objective. Returning to the shrine unlocks Drowned Hollow; defeating the Hollow Regent completes Chapter I. Both progression flags persist with the character.
- Fifteen class paths with four abilities each, resource costs, cooldowns, healing, guard, evasion, mark-and-strike and damage effects.
- Class-specific basic attack scaling, weapon power, armor mitigation, procedural locomotion/attack animations, coloured armour silhouettes and weapon profiles that distinguish staves, bows, polearms, daggers, maces and blades.
- Inventory with moss bark, iron shards and healing tonics; enemy drops and gold rewards.
- Class weapons sold by Tovin and Mossguard Cuirass crafted from three moss bark and two iron shards.
- Character level/XP, vitality, world position, quest kills, inventory, equipment, gold, selected class, class-story unlock flags and Mossfall Wardens affiliation saved through Supabase.
- Existing rpg_characters, rpg_quest_progress and rpg_inventory tables are reused with row-level security scoped to the authenticated user.

## Accounts and multiplayer security

- Client sign-up/sign-in uses Supabase Auth and a publishable key; the refresh token is stored in the Godot user:// configuration.
- A dedicated server verifies each guest access token against Supabase Auth /auth/v1/user before associating that peer ID with the returned user ID.
- Dedicated-server movement input, combat, class changes, interaction, crafting and consumables are rejected until that peer has a verified account session.
- Dedicated-server saves use the verified guest JWT against the existing RLS-protected RPG tables. The client cannot choose the user_id written by the server.
- Listen-server cloud saves remain host-account-only. Use dedicated mode for verified guest cloud persistence.
- Never ship a Supabase service-role or secret key in the client. Do not attach real-money purchases or tradable economy value to this prototype until the server has a full security and transaction review.

## Dedicated server and matchmaking

A headless Godot server mode and a lightweight matchmaking registry are included.

1. Copy .env.server.example to .env.
2. Set MATCHMAKER_SECRET to a long random secret and PUBLIC_HOST to the server's reachable DNS name or IP.
3. Configure sunken_grove/matchmaker_url in project.godot to the public HTTP(S) URL of the matchmaker for client builds. The default http://127.0.0.1:8080 is local development only.
4. From this directory, run docker compose up --build -d.
5. Open UDP 2456 for game traffic and TCP 8080 for the matchmaker endpoint.
6. Clients can use **Find public co-op world** to discover an available registered server.

The server registers itself and sends heartbeats. The registry is intentionally a small single-process in-memory prototype: sessions disappear on restart, and it does not yet provide Redis/Postgres durability, multi-region fleets, autoscaling, DDoS protection, reservation tickets, party formation, reconnect handoff or orchestration. Do not expose it as a production service without those controls.

## Verification status and limitations

- Godot 4.3 headless import and launch smoke-test workflow: .github/workflows/godot-validation.yml. CI also checks resource paths, class definitions, class unlocks and matchmaker JavaScript syntax.
- The latest workflow attempt did not start a runner (runner_id: 0, no job steps). Static repository contract checks have been run against the current branch and passed; the Godot runtime class tests are now included in CI but have not yet executed. Godot is not installed in the editing environment, so **no Godot import, parse, runtime or multiplayer test has passed yet**.
- The code and container/matchmaker configuration are committed to the feature branch, but no server has been deployed and no production endpoint is configured.
- The world uses procedural greybox geometry and simple primitive characters. The new procedural locomotion/attack motion is an early animation pass, not production character animation.
- Production character models, rigged animation sets, final environment art, VFX, music, SFX, voice, accessibility, localization, full quest chains, companion systems, guild persistence, parties, chat/moderation, robust matchmaking and scalable server orchestration remain future work.

See the [open-world roadmap](../../docs/sunken-grove-open-world-multiplayer-roadmap.md) and the [original art, animation and audio bible](ART_BIBLE.md).
