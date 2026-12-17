export type GamePlayerPresence = {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  updatedAt: number;
};

export type GameCharacterSave = {
  name: string;
  level: number;
  xp: number;
  health: number;
  position_x: number;
  position_z: number;
  quest_state: "available" | "active" | "complete";
  stalker_defeated: boolean;
};

export type GameInventoryItem = {
  item_key: string;
  quantity: number;
};

export type GameQuestProgress = {
  quest_key: string;
  status: "available" | "active" | "complete";
  progress: Record<string, unknown>;
};

export type GameDefinition = {
  id: string;
  title: string;
  genre: string;
  route: string;
  description: string;
  systems: readonly string[];
};
