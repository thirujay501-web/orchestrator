# Legends of the Sunken Grove — Godot multiplayer foundation

This folder starts the standalone game client alongside Orchestrator. The browser canvas prototype remains available in Creator OS as a combat reference.

## Run it

1. Install **Godot 4.3 or newer**.
2. In Godot, import `games/sunken-grove/project.godot`.
3. Press **F6/F5** to run the main scene/project.
4. Click **Host co-op world** in one running instance.
5. In a second instance, enter the host's LAN IP and click **Join friend's world**.
6. Allow UDP port **2456** through the host firewall/router for internet play.

Controls: WASD move, Space jump, Shift sprint, F melee attack, E interact at the Wayfarer's Shrine. This is a playable co-op combat/quest slice, not the full game.

## Current implementation

- Standalone Godot 4 project, separate from the Next.js Orchestrator dashboard.
- Procedurally assembled forest hub with three named landmarks, ambient fog, directional lighting and a day-light cycle.
- Third-person player scene with a follow camera.
- ENet host/join flow, up to eight peers, peer join/leave handling and roster synchronization.
- Server-authoritative movement simulation: clients submit bounded movement input; the host simulates all connected characters and broadcasts snapshots. Clients cannot submit damage, loot, currency or quest rewards.
- Remote avatar interpolation and local camera ownership.
- Three server-spawned enemy guardians with pursuit behaviour, timed melee damage, health bars, defeat and timed respawn.
- Server-validated melee requests with range, facing and cooldown checks; clients cannot choose targets or submit damage values.
- A shared-region quest loop: defeat the three guardians, return to the shrine, claim a bonus XP reward.
- Server-owned XP/kill progress replicated to the relevant player, plus player vitality and shrine respawn.

## Prototype boundaries

This is an early playable multiplayer vertical slice. It still does **not** include persistent accounts/characters, matchmaking, NAT traversal, dedicated hosting, inventory/equipment, crafting, dialogue, voice/chat, hardened anti-cheat, moderation, production art/audio, or cloud saves. XP and quest progress currently last only for the active host session; they are not durable character saves. Internet sessions currently require a reachable host address and UDP port forwarding. Do not expose this test server publicly as a production service.

## Multiplayer security and next gates

- Add short-lived server-issued session tickets tied to authenticated Orchestrator accounts before account linking.
- Move from listen-server hosting to dedicated headless authoritative servers before public competitive/economy features.
- Validate all combat, loot, crafting, trading, progression and currency server-side.
- Add reconnect, rate limits, input sanity checks, abuse reporting and server logs.
- Test 2–4 player co-op under latency and packet loss before raising concurrency.

See [the expansion roadmap](../../docs/sunken-grove-open-world-multiplayer-roadmap.md).
