# Legends of the Sunken Grove — Godot multiplayer foundation

This folder starts the standalone game client alongside Orchestrator. The browser canvas prototype remains available in Creator OS as a combat reference.

## Run it

1. Install **Godot 4.3 or newer**.
2. In Godot, import `games/sunken-grove/project.godot`.
3. Press **F6/F5** to run the main scene/project.
4. Optionally sign in or create an account in the lobby to enable host-side cloud character saves. Confirm your email first if Supabase email confirmation is enabled.
5. Click **Host co-op world** in one running instance.
6. In a second instance, enter the host's LAN IP and click **Join friend's world**.
7. Allow UDP port **2456** through the host firewall/router for internet play.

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
- Supabase email/password sign-up and sign-in in the lobby, refresh-token restoration, and authenticated cloud character records.
- Character level/XP, health, world position and `clear_the_grove` quest kill progress are saved to the existing `rpg_characters` and `rpg_quest_progress` tables under per-user RLS.
- Automatic save after progression changes and a 30-second host autosave interval; offline play remains available.

## Prototype boundaries

This is an early playable multiplayer vertical slice. Account authentication and cloud saves are implemented for the listen-server host, but the flow has not yet been run inside Godot. Guest players can authenticate but their cloud character data is deliberately not applied or saved: a dedicated server must verify each guest JWT and load/save that player under their own identity. The current host still controls session gameplay and is not a production trust boundary. The game also lacks matchmaking, NAT traversal, dedicated hosting, inventory/equipment, crafting, dialogue, voice/chat, hardened anti-cheat, moderation, and production art/audio. Internet sessions require a reachable host address and UDP port forwarding. Do not expose this test server publicly as a production service.

## Account and cloud-save setup

- The game uses the project publishable key, which is safe for client use; no service-role or secret key is shipped.
- Supabase Auth issues the user access token. The game stores only the refresh token in the local Godot `user://` config and refreshes the session on launch. A sign-out control is available in the lobby.
- RLS on `rpg_characters` and `rpg_quest_progress` scopes rows to `auth.uid()`. The existing database schema and policies were checked before wiring the client.
- Character saves are not yet protected against a modified host client. Do not attach tradable items, purchases, competitive rankings or real-money value to these fields until a dedicated authoritative server verifies sessions and owns progression writes.
- Test account creation, email confirmation, sign-in, refresh, first-character creation, reload and save round-trip in a Godot 4.3+ runtime before calling this feature verified.

## Multiplayer security and next gates

- Add short-lived server-issued session tickets tied to authenticated Orchestrator accounts before account linking.
- Move from listen-server hosting to dedicated headless authoritative servers before public competitive/economy features.
- Validate all combat, loot, crafting, trading, progression and currency server-side.
- Add reconnect, rate limits, input sanity checks, abuse reporting and server logs.
- Test 2–4 player co-op under latency and packet loss before raising concurrency.

A headless Godot import and launch smoke-test workflow is defined in `.github/workflows/godot-validation.yml`; its first run is still pending GitHub runner availability.

See [the expansion roadmap](../../docs/sunken-grove-open-world-multiplayer-roadmap.md).
