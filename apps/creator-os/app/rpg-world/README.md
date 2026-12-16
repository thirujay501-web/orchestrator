# The Shattered Vale — Orchestrator RPG

A reusable 3D browser-RPG starter inside the existing CreatorOS Next.js application.

## Current prototype
- Three.js procedural third-person world, village, forest, mountains, player avatar and enemy.
- Keyboard movement, jump, interact and basic combat.
- Elder Rowan quest flow, XP, levels and vitality.
- Local character save in browser storage.
- Supabase Realtime broadcast/presence for ephemeral shared-world player positions.
- Responsive HUD and mobile interaction buttons.

## Runtime configuration
Uses the existing Orchestrator Vercel environment variables:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Realtime is used only for transient player presence/position messages. Durable player accounts, inventory, quest progress, entitlements and purchases are not stored in Supabase by this prototype. The repository's canonical backend direction remains Neon + Better Auth + Cloudflare Workers; future persistent RPG services should be added there after the backend health, authentication and migrations are verified.

The 3D engine is loaded from jsDelivr at runtime to avoid changing the monorepo dependency lockfile in this first implementation. An internet connection is required to load Three.js.

## Route
`/rpg-world`

## Controls
- WASD / arrows: move
- Space: jump
- E: interact with Elder Rowan
- F: attack the Vale Stalker
