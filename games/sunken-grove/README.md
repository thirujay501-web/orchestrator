# Legends of the Sunken Grove — Godot multiplayer foundation

This folder starts the standalone game client alongside Orchestrator. The browser canvas prototype remains available in Creator OS as a combat reference.

## Run it

1. Install **Godot 4.3 or newer**.
2. In Godot, import `games/sunken-grove/project.godot`.
3. Press **F6/F5** to run the main scene/project.
4. Click **Host co-op world** in one running instance.
5. In a second instance, enter the host's LAN IP and click **Join friend's world**.
6. Allow UDP port **2456** through the host firewall/router for internet play.

Controls: WASD move, Space jump, Shift sprint. This initial scene is a small forest-region networking test, not the full game.

## Current implementation

- Standalone Godot 4 project, separate from the Next.js Orchestrator dashboard.
- Procedurally assembled forest hub with three named landmarks, ambient fog, directional lighting and a day-light cycle.
- Third-person player scene with a follow camera.
- ENet host/join flow, up to eight peers, peer join/leave handling and roster synchronization.
- Server-authoritative movement simulation: clients submit bounded movement input; the host simulates all connected characters and broadcasts snapshots. Clients cannot submit damage, loot, currency or quest rewards.
- Remote avatar interpolation and local camera ownership.

## Prototype boundaries

This is an initial networking/world foundation. It does **not** yet include persistent accounts/characters, matchmaking, NAT traversal, dedicated hosting, combat replication, enemy AI, quests, inventory, voice/chat, anti-cheat hardening, moderation, production art/audio, or cloud saves. Internet sessions currently require a reachable host address and UDP port forwarding. Do not expose this test server publicly as a production service.

## Multiplayer security and next gates

- Add short-lived server-issued session tickets tied to authenticated Orchestrator accounts before account linking.
- Move from listen-server hosting to dedicated headless authoritative servers before public competitive/economy features.
- Validate all combat, loot, crafting, trading, progression and currency server-side.
- Add reconnect, rate limits, input sanity checks, abuse reporting and server logs.
- Test 2–4 player co-op under latency and packet loss before raising concurrency.

See [the expansion roadmap](../../docs/sunken-grove-open-world-multiplayer-roadmap.md).
