import type { GameDefinition } from "./types";

export const GAME_CATALOG: readonly GameDefinition[] = [
  {
    id: "shattered-vale",
    title: "The Shattered Vale",
    genre: "Open-world fantasy RPG",
    route: "/rpg-world",
    description: "Explore a procedural fantasy valley, complete quests, fight creatures and play alongside other adventurers.",
    systems: ["3D world", "AI NPC dialogue", "Realtime multiplayer", "Cloud saves", "Inventory", "Quest progression"],
  },
];
