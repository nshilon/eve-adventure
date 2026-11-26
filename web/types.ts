export interface RoleConfigInfo {
  provider: "ollama" | "gemini";
  modelId: string;
  contextWindowTokens: number;
}

export interface CharacterVoiceInfo {
  id: string;
  name: string;
  role: "narrator" | "npc";
  voice: string;
  description: string;
}

export interface AdventureConfig {
  models: {
    defaultProvider: "ollama" | "gemini";
    ollamaHost: string;
    roles: {
      system1: RoleConfigInfo;
      fast: RoleConfigInfo;
      chat: RoleConfigInfo;
      character: RoleConfigInfo;
    };
  };
  speech: {
    enabled: boolean;
    model: string;
    endpoint: string;
    characters: CharacterVoiceInfo[];
    availableVoices: string[];
  };
  world: {
    start: string;
    rooms: Array<{
      id: string;
      name: string;
      exits: Record<string, string>;
    }>;
    npcs: Array<{
      id: string;
      name: string;
      location: string;
      voice?: string;
    }>;
  };
}

export interface HermitToolOutput {
  speaker?: string;
  speakerName?: string;
  voice?: string;
  line: string;
  offers: { item: string } | null;
  hint: string | null;
}

export interface SpeechRequestItem {
  id: string;
  speaker: string;
  speakerName: string;
  text: string;
  voiceOverride?: string;
}
