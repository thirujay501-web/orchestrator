# Legends of the Sunken Grove — original art and audio bible

This document is the production brief for the game's original asset set. It is not a claim that final art, rigging, animation or recorded audio has already been delivered. All assets must be commissioned, created in-house, or sourced under a licence that permits commercial game use.

## Visual identity

**Core direction:** atmospheric, readable, painterly dark fantasy with a grounded adventure tone. The world should feel ancient and overgrown rather than uniformly grim. Use strong silhouettes, tactile materials, restrained emissive accents and environmental storytelling. Avoid copying DragonFable, Elden Ring or any other game's recognisable character designs, UI, maps, iconography, music or assets.

**Palette**
- Sunken Grove: deep pine, wet stone, moss green, pale mist and muted warm sunlight.
- Mossfall: weathered timber, ochre canvas, hearth amber, linen and iron.
- Drowned Hollow: blue-black stone, desaturated teal runes, bone ash and restrained crimson boss accents.
- Emberfall: basalt, rust, burnt umber, ember orange and volcanic glass.
- Ashen Coast: slate blue, sea-glass teal, salt white, driftwood and storm grey.
- Class effects: one readable signature accent per class; effects must not obscure enemy telegraphs.

## Character and creature design

### Player silhouettes
Every class should be recognisable at gameplay camera distance through weapon profile, shoulder/helmet silhouette and one class accent—not colour alone.

| Class path | Silhouette and material language |
|---|---|
| Warrior | Broad practical armour, one-handed blade, worn steel and leather |
| Mage | Layered robe, tall staff, etched ceramic and cool arcane glass |
| Rogue | Light asymmetrical leathers, paired short blades, low-profile hood |
| Dragon Lord | Scale-reinforced armour, heavy glaive, ember-brass details |
| Paladin | Upright plate silhouette, sunward mace, ivory and aged gold |
| Necromancer | Long mantle, grave focus, bone-white runes and violet glass |
| Ranger | Field cloak, longbow, mosswood and woven wraps |
| Soulweaver | Spirit-thread mantle, paired blade/focus, translucent teal accents |
| DeathKnight | Heavy dark plate, broad greatsword, chipped iron and restrained crimson |
| Ninja | Compact layered wraps, curved blade, smoke-grey and muted jade |
| Pirate | Weathered coat, cutlass, brass fittings and sea-worn cloth |
| Technomancer | Tool harness, arc driver, machined iron and contained cyan light |
| DragonSlayer | Reinforced hunter gear, long pike, trophy plates and scarred steel |
| Guardian | Towering shield profile, heavy armour, stone and muted bronze |
| DragonRider | Aerodynamic lance silhouette, drake-scale panels and ember trim |

### Creature silhouettes
- Grove Stalker: low, quick, branch-like antlers and a narrow torso.
- Mossfang: quadruped predator, broad jaw, moss-fringed back.
- Hollow Sentinel: upright stone-and-root guardian with a shielded chest.
- Hollow Regent: tall, crowned silhouette with a broken halo, layered stone plates and a clearly readable phase-two glow.
- Blight Warden: large volcanic guardian with a molten core and heavy, deliberate wind-ups.
- Regional creatures should each have a unique attack read and silhouette before adding texture detail.

## Environment kit

Build modular kits rather than one-off meshes:
- Mossfall: timber wall, plaster infill, roof beams, thatch/slate roof, door, window, stall, forge, chimney, fence, sign, lantern and interior prop sets.
- Grove: modular roots, fallen logs, rock clusters, fern/grass clumps, mushrooms, shrine stones, trail markers and bridge pieces.
- Drowned Hollow: cave wall/floor/ceiling modules, basalt columns, broken arches, rune plates, water basins, gate pieces, boss dais and checkpoint shrine.
- Emberfall: basalt cliffs, cracked ground, obsidian spires, vents, ash drifts and ember-lit props.
- Ashen Coast: cliffs, tide pools, driftwood, wreckage, sea grass, salt-crusted masonry and beacon pieces.

Every traversal-critical prop needs collision and a clear navigation silhouette. Decorative foliage can use simplified collision or no collision. Keep combat arenas readable and free of clutter around boss telegraphs.

## Animation requirements

Use a shared humanoid skeleton with class-specific weapon attachment points and animation overrides. Minimum player set:
- idle, walk, jog, sprint, start/stop, turn-in-place and jump/fall/land;
- basic attack, combo follow-through, heavy attack, hit reaction, stagger and death;
- guard, parry, dodge, cast, ranged release, heal and interact;
- weapon draw/sheathe and class-specific locomotion overlays.

Boss set:
- idle/roam, target acquire, three readable wind-up tiers, attack, recovery, stagger, phase transition, phase-two variants, defeat and respawn.
- Telegraphs must communicate hit area and timing independently of colour (shape, motion and audio cue).

Animation acceptance: no foot sliding at normal movement speeds, no weapon clipping in core attacks, root motion disabled unless the server movement model explicitly supports it, and attack windows aligned to server-authoritative hit validation.

## Music and sound

Create an original adaptive score with stems that can be mixed by gameplay state:
- Grove exploration: airy strings, low woodwinds, hand percussion and restrained natural ambience.
- Mossfall: warm acoustic motif, hearth, smithing and settlement life.
- Drowned Hollow: low drones, water resonance, distant stone movement and sparse percussion.
- Boss: escalating rhythmic layers, phase-two intensity lift and a clear defeat resolve.
- Emberfall and Ashen Coast: distinct regional motifs and ambience.

SFX deliverables:
- class-specific light/heavy attacks, blocks, parries, dodges, casts, heals and resource feedback;
- enemy movement, telegraphs, impacts, stagger, death and boss phase changes;
- UI navigation, inventory, crafting, quest updates, portals and matchmaking feedback;
- ambience loops for wind, canopy, insects, water, fire, forge and cave resonance.

Mix requirements: separate Master/Music/SFX/Ambience buses, independent volume controls, audio ducking for dialogue/critical telegraphs, stereo-safe spatialisation, no clipping, and subtitle/caption support for important non-verbal cues. Do not use generated or sampled music that imitates a recognisable copyrighted soundtrack.

## Technical delivery

- Godot 4 compatible GLB for rigged characters and modular environments; PNG/WebP textures with source files retained.
- Texture sets: base colour, normal, roughness/metallic packed maps and optional emissive.
- Prefer trim sheets and atlases for modular architecture; target 1K–2K hero textures and lower-resolution background props based on platform budget.
- LODs and collision meshes for large outdoor scenes; avoid expensive transparent foliage and excessive dynamic lights.
- Animation clips use consistent naming: `idle`, `walk`, `run`, `attack_light_01`, `attack_heavy_01`, `hit_front`, `dodge`, `cast_01`, `death`.
- Audio: WAV masters for source, Ogg Vorbis for shipped loops/stingers; use loop markers and documented loudness targets.
- Every delivered asset needs creator/source, licence, attribution requirement, modification rights and redistribution rights recorded in an asset manifest.

## Production gates

1. Approve one hero player, one enemy, one Mossfall building and one Drowned Hollow room as style targets.
2. Complete and test the shared rig, material pipeline and modular environment kit.
3. Replace greybox assets in the full first region and tune lighting/fog on target hardware.
4. Integrate the full animation set and validate server/client attack timing.
5. Integrate music/SFX buses, accessibility controls and audio mix.
6. Profile performance, memory, loading and streaming before adding more regions.
