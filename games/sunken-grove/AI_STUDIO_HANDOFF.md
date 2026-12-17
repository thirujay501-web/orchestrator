# Legends of the Sunken Grove — Google AI Studio handoff

This is an original Godot 4.3 3D action-RPG project. Treat the Godot project as the source of truth. Do not convert it into a browser-only imitation.

## Project entry point
- Open the `games/sunken-grove/project.godot` file in Godot 4.3 or later.
- Main scene: `res://scenes/main.tscn`
- Renderer: Godot Compatibility / GL Compatibility.
- Game scripts, scenes, assets and multiplayer services are in this directory.

## Current game systems
- Three connected greybox overworld regions: Sunken Grove, Emberfall Highlands and Ashen Coast.
- Drowned Hollow dungeon and Hollow Regent boss encounter.
- Fifteen playable class definitions, class skills and class-specific procedural weapon silhouettes.
- Host/join co-op prototype using ENet, plus a separate matchmaker service.
- Supabase-backed account/character persistence integration.
- Greybox geometry and procedural placeholder characters; this is not yet a finished art build.

## Controller support added
The project input map includes keyboard and standard SDL/Godot joypad actions, intended to work with a DualSense controller when the OS/driver exposes it as a standard gamepad.

| Action | Controller binding |
|---|---|
| Move | Left stick |
| Jump | Cross / South face button |
| Interact | Circle / East face button |
| Attack | Square / West face button |
| Ability 1 | Triangle / North face button |
| Ability 2 | R1 |
| Ability 3 | L1 |
| Ability 4 | R2 |
| Use tonic | L2 |
| Sprint | L3 |
| Inventory | Options / Start |
| Craft | Create / Select |

Button glyphs may vary by operating system and controller driver. The input actions, rather than hard-coded glyphs, are the supported interface.

## Console-readiness requirements — not yet a PS5 build
Do not claim PS5 compatibility or produce a PS5 package from this repository. A commercial PS5 release requires Sony developer approval, authorized PS5 hardware/devkit, platform SDK access, platform-specific integration and Sony certification. A standard Godot export template does not create a PS5 executable.

Before any console release:
1. Obtain authorized PlayStation developer access and follow Sony's current engine/middleware requirements.
2. Confirm an authorized PS5 export/toolchain path; do not assume standard Godot exports target PS5.
3. Add full controller UI focus navigation, remappable controls, vibration settings, suspend/resume handling and platform-safe save flows.
4. Replace localhost matchmaker defaults with production TLS endpoints; verify network, reconnect and service outage behavior.
5. Profile frame time, memory, shader compilation, streaming and multiplayer load on authorized target hardware.
6. Add accessibility settings, safe-area UI layout, localization and platform entitlement/trophy integration where required.
7. Complete platform QA, security review and Sony certification.

## Instructions for AI Studio
Use this project as a code-review and implementation handoff. Preserve Godot as the game engine. Review the full source tree before changing architecture. Do not delete multiplayer, Supabase, class, inventory, quest or region systems to make a simplified demo. Make changes in small, reviewable steps, report exact files changed, and distinguish static inspection from an actual Godot runtime test. Never invent credentials; use environment variables and server-side secrets only.
