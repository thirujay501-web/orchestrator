# Orchestrator Game Platform

The game platform separates reusable account, presence, save, inventory, quest and AI services from individual game worlds.

## Shared contracts
- `types.ts`: player presence, character save, inventory, quest and game definition types.
- `catalog.ts`: the registry of games published inside Orchestrator Game Studio.
- `supabase-client.ts`: shared browser identity and Supabase session.
- `api/game-ai`: authenticated Gemini NPC dialogue service.
- `supabase/migrations`: RLS-protected persistent game data and private Realtime room policies.

## Adding another game
1. Add a new game definition to `GAME_CATALOG` with a unique ID and route.
2. Create a route under the Creator OS app and reuse the shared presence/save contracts.
3. Add game-specific tables only when the shared character, inventory and quest structures are insufficient.
4. Keep every player-owned table protected by RLS and use private Realtime channels for player communication.
5. Add server-side validation before enabling competitive scoring, trading, rewards or purchases.

## Security boundary
The current browser prototype broadcasts movement for visual multiplayer only. Do not trust client-sent movement, combat, inventory or score values for competitive rewards or payments. Production game economies need server-authoritative validation and auditable transactions.
