import { world } from "./world/definition.js";

export interface CharacterVoiceProfile {
  id: string;
  name: string;
  role: "narrator" | "npc";
  voice: string;
  description: string;
}

/** Curated RPG character voices built into Ollama's `phonon` TTS model (`ollama show phonon`). */
export const PHONON_VOICES = [
  "Master Aldric",
  "Old Mortlake",
  "Morwenna of the Deep",
  "Sir Bramwell",
  "Vyrmathrax the Ancient",
  "Fennick the Young Elf",
  "Captain Silas Blackwater",
  "The Snow Queen",
  "Fairy Godmother",
  "Grub the Ogre",
  "The Thing Under the Stairs",
  "Azgorath",
  "Freya",
  "Zoey",
  "Easton",
  "Edwin",
  "Hugh",
  "Imogen",
  "Maeve",
  "default",
] as const;

const DEFAULT_NARRATOR_VOICE = "Master Aldric";
const DEFAULT_NPC_VOICE = "Old Mortlake";

function envVoiceKey(speakerId: string): string {
  return `VOICE_${speakerId.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`;
}

export function resolveCharacterVoice(speakerId: string): string {
  const normalized = speakerId.trim().toLowerCase() || "narrator";
  const envOverride = process.env[envVoiceKey(normalized)]?.trim();
  if (envOverride) return envOverride;

  if (normalized === "narrator" || normalized === "dm") {
    return process.env.VOICE_NARRATOR?.trim() || DEFAULT_NARRATOR_VOICE;
  }

  const npc = world.npcs[normalized];
  if (npc?.voice) {
    return npc.voice;
  }

  return DEFAULT_NPC_VOICE;
}

export function getCharacterVoiceProfiles(): CharacterVoiceProfile[] {
  const profiles: CharacterVoiceProfile[] = [
    {
      id: "narrator",
      name: "Dungeon Master",
      role: "narrator",
      voice: resolveCharacterVoice("narrator"),
      description: "Wry, atmospheric narrator who describes the world.",
    },
  ];

  for (const npc of Object.values(world.npcs)) {
    const titleName = npc.name
      .split(" ")
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
      .join(" ");
    profiles.push({
      id: npc.id,
      name: titleName,
      role: "npc",
      voice: resolveCharacterVoice(npc.id),
      description: `Character residing in ${world.rooms[npc.location]?.name ?? npc.location}.`,
    });
  }

  return profiles;
}
