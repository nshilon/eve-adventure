export type Direction = "north" | "south" | "east" | "west" | "up" | "down";

export interface Room {
  id: string;
  name: string;
  description: string;
  exits: Partial<Record<Direction, string>>;
}

export interface Item {
  id: string;
  name: string;
  location: string | "inventory";
  portable: boolean;
}

export interface Door {
  id: string;
  from: string;
  to: string;
  locked: boolean;
  key?: string; // item id needed to unlock
}

export interface Npc {
  id: string;
  name: string;
  location: string; // room id
  holds: string[]; // item ids this character can hand over
  voice?: string; // default Ollama Phonon voice profile for this character
}

export interface World {
  start: string;
  rooms: Record<string, Room>;
  items: Record<string, Item>;
  doors: Door[];
  npcs: Record<string, Npc>;
  flags: Record<string, boolean>;
}

export interface GameState {
  location: string;
  inventory: string[];
  itemLocations: Record<string, string>;
  doors: Record<string, { locked: boolean }>;
  npcHolds: Record<string, string[]>;
  flags: Record<string, boolean>;
}

export interface VerbResult {
  ok: boolean;
  facts: string; // ground truth for the narrator to dress up
  state: GameState; // unchanged when ok is false
}
