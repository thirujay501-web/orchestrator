# Legends of the Sunken Grove — game module

This is an original Orchestrator game prototype. It lives at `apps/creator-os/app/game-studio.tsx` and is exposed through the **Fantasy RPG Studio** navigation item.

## Design direction

- Story-led chapter and quest progression, NPC/lore hooks, class identity, equipment and companion expansion: broad genre inspiration from classic 2D browser RPGs such as DragonFable.
- Deliberate real-time combat: stamina costs, attack commitment, dodge invulnerability, guard stamina drain, narrow parry timing, enemy wind-ups, stagger windows and a two-stage boss encounter.
- All names, world fiction, code, placeholder visuals and encounter logic in this prototype are original to this repository.

## Current playable loop

1. Move through the Sunken Grove using A/D or the arrow keys.
2. Use J for light attacks, I for a stamina-heavy strike, K for a dodge roll, Shift to guard, L to attempt a parry, and Q to drink a field tonic.
3. Watch the enemy's red attack tell. Dodge through the hit or time a parry to stagger it.
4. Defeat the Ashen Warden, then press E at the fallen gate to enter the Hollow Regent encounter.
5. Defeat the Regent to finish the prototype chapter. XP, level, health, stamina and tonic counts are shown in the HUD.

Fighting styles currently alter combat values: Warden has stronger heavy hits, Ranger has a quicker light combo and longer reach, and Spellblade has cheaper light attacks with a balanced heavy strike.

## Current limitations

- The prototype runs inside the browser-based Creator OS module; it is not yet a standalone Godot/Unity project.
- The current run is session-local. Cloud save, account-bound progression, multiplayer, audio, final sprite/animation art, world transitions, inventory/equipment UI, pets, NPC dialogue and more chapters remain future work.
- The game uses original canvas-drawn placeholder shapes. No DragonFable or Elden Ring game assets, characters, maps, music, proprietary code or extracted production data are bundled.
- Do not label the current build as a complete commercial game.

## Open-source research and license boundaries

- [DragonFable-Private-Server](https://github.com/hiperesp/DragonFable-Private-Server) declares MIT for its repository code. Its development documentation separately describes downloading original production database content and SWF game files. This project does **not** copy those production files or bundle the private-server implementation; the repository is used only as a high-level reference for server/client separation and game-data concepts.
- [Mistpaw](https://github.com/Chuanyin1202/mistpaw) describes an MIT-licensed Godot ARPG codebase while its media has separate terms. It is a useful reference for action-RPG encounter patterns, not a dependency of this Next.js prototype.
- [GDQuest Open RPG](https://github.com/gdquest-demos/godot-open-rpg) is an MIT-licensed Godot teaching project for turn-based RPG systems. It is not copied into this real-time combat module.
- Elden Ring is proprietary. This project implements broad action-RPG design ideas independently and does not use its source code or assets.

Before importing any external code or media, verify the exact repository revision and the license for each individual asset as well as the code license.


## Standalone 3D multiplayer foundation

A separate Godot 4 project now lives in `games/sunken-grove/`. It is the beginning of the 3D direction and is deliberately separate from the browser canvas proof of concept above. The first network slice provides an ENet host/join flow for up to eight peers, host-simulated movement, remote avatar snapshots/interpolation and an original forest hub with named landmarks. See [the Godot run guide](../games/sunken-grove/README.md).

The Godot build is still an early network/world foundation. It is not yet a persistent MMO or a GTA-scale game: dedicated servers, authenticated session tickets, matchmaking, account-linked saves, combat replication, quests, inventory, enemy AI, moderation, production assets/audio and load testing remain to be implemented. The direct-IP host mode is intended for controlled development tests only.
