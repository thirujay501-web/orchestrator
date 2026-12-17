# The Shattered Vale — Orchestrator RPG

A reusable 3D browser-RPG starter inside the existing CreatorOS Next.js application.

## Current prototype
- Three.js procedural third-person world, village, forest, mountains, player avatar and enemy.
- Keyboard movement, jump, interact and basic combat.
- Elder Rowan quest flow, XP, levels and vitality.
- Local character backup plus Supabase-backed cloud character, quest and inventory saves for signed-in users.
- Supabase Realtime private-channel presence and position broadcasts for authenticated players.
- RLS policies isolate each player’s character, inventory and quest records.
- Gemini-powered Elder Rowan dialogue through an authenticated, rate-limited server route; scripted dialogue remains the fallback.
- Responsive HUD and mobile interaction buttons.

## Runtime configuration
Uses the existing Orchestrator Vercel environment variables:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Supabase Auth is the current app identity provider. The RPG uses the existing Supabase publishable key and signed-in user session; it never exposes a service-role key. Durable character, inventory and quest records are stored in dedicated RLS-protected tables. Realtime uses a private authenticated channel for transient presence and movement. The shared Orchestrator Neon/Cloudflare backend remains separate and is not overwritten.

The 3D engine is loaded from jsDelivr at runtime to avoid changing the monorepo dependency lockfile in this first implementation. An internet connection is required to load Three.js.

## Route
`/rpg-world`

## Controls
- WASD / arrows: move
- Space: jump
- E: interact with Elder Rowan
- F: attack the Vale Stalker
