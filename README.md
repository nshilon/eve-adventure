# eve-adventure

A voiced text adventure game built with **[eve 1.5](https://github.com/vercel/eve)**, **Bun**, **Biome**, **System 1 decision routing**, and **Ollama Phonon speech synthesis**. Play in your browser via the **Web Channel**, in your terminal via the eve TUI, or in **Slack**.

---

## Highlights

- **Local Ollama or Remote Google Gemini via `.env`** — Switch globally (`MODEL_PROVIDER=ollama` or `MODEL_PROVIDER=gemini`) or mix providers per role (e.g. local System 1 decisions + remote Gemini storytelling).
- **System 1 Decision Routing (`eve/models` `auto()` & `eve/ai` `decide()`)** — Uses Ollama's native `/v1/systemone` endpoint (`nimble:latest` / `pplx-decider:27b`) or Gemini Flash-Lite (`gemini-3.5-flash-lite`) for instant, zero-output-token routing:
  - Routine dungeon verbs (`look`, `move`, `take`, `inventory`, `unlock`) route to the low-latency **Fast** model (`gemma4:e4b-mlx` / `gemini-3.5-flash-lite`) with reasoning disabled.
  - Storytelling, puzzles, and NPC encounters route to the expressive **Chat** model (`gemma4:12b-mlx` / `gemini-3.8-flash`).
  - Character interactions (`talk_to_hermit`) and item risk checks (`use`) also run quick System 1 classifications.
- **Personalized Character Voices with Ollama Phonon (`phonon:latest`)** — Every speaker has a distinct RPG voice configurable via `.env` or live in the Web UI:
  - **Dungeon Master**: `Master Aldric`
  - **The Hermit**: `Old Mortlake`
- **Interactive Web Channel (`eveVite` + `useEveAgent`)** — Atmospheric dungeon chronicle UI with streaming DM narration, distinct character dialogue cards, sequential auto-voice playback, live World Map HUD, Human-in-the-Loop approval cards, and real-time System 1 routing visibility.
- **Deterministic World Engine & Durable State** — Rooms, doors, inventory, and NPC holdings live in pure TypeScript (`agent/lib/world/`) persisted across turns via eve's `defineState()`.

---

## Project Structure

```text
├── .env.example                    # Local Ollama / Remote Gemini / Voice config template
├── biome.json                      # Biome linting & formatting config
├── vite.config.ts                  # Vite 8 + eveVite() web channel integration
├── index.html                      # Web Channel entry
├── agent/
│   ├── agent.ts                    # Root Dungeon Master with System 1 auto() routing
│   ├── instructions.md             # Dungeon Master system prompt
│   ├── channels/
│   │   ├── adventure.ts            # Custom /eve/v1/adventure/{config,speak} channel
│   │   ├── eve.ts                  # Default HTTP session channel
│   │   └── slack.ts                # Slack channel via Vercel Connect
│   ├── lib/
│   │   ├── models.ts               # .env provider & role-based model registry
│   │   ├── systemone.ts            # AI SDK v4 DecisionModel for Ollama /v1/systemone & Gemini
│   │   ├── voices.ts               # Character voice registry & .env voice overrides
│   │   ├── speech.ts               # Ollama Phonon /v1/audio/speech synthesis client
│   │   └── world/                  # Deterministic game engine, types, definition & durable store
│   ├── subagents/hermit/
│   │   ├── agent.ts                # Isolated Hermit character agent (character model tier)
│   │   └── instructions.md         # Hermit personality & key-gating logic
│   └── tools/
│       ├── look.ts, move.ts, take.ts, inventory.ts, unlock.ts, npc_give.ts
│       ├── talk_to_hermit.ts       # Workflow tool: System 1 intent check + structured subagent reply
│       └── use.ts                  # HITL approval gate (potion + System 1 risk check)
├── web/
│   ├── App.tsx                     # React 19 + useEveAgent interactive adventure UI
│   ├── useSpeechQueue.ts           # Sequential multi-character Phonon audio playback queue
│   ├── styles.css                  # Dark-fantasy chronicle styling
│   └── types.ts
└── tests/
    └── adventure.test.ts           # Bun test suite (world engine, models, voices)
```

---

## Getting Started

### Prerequisites

- **[Bun](https://bun.sh)** (`1.4+`) and **Node.js 24+**
- **Local mode (`MODEL_PROVIDER=ollama`)**: [Ollama](https://ollama.com) `0.40.9+` with models pulled:

  ```bash
  ollama pull nimble:latest
  ollama pull gemma4:e4b-mlx
  ollama pull gemma4:12b-mlx
  ollama pull phonon:latest
  OLLAMA_CONTEXT_LENGTH=64000 ollama serve
  ```
- **Remote mode (`MODEL_PROVIDER=gemini`)**: a Google AI API key in `GOOGLE_GENERATIVE_AI_API_KEY` (or `GEMINI_API_KEY`).

### Install & Configure

```bash
bun install
cp .env.example .env
```

Edit `.env` to choose `MODEL_PROVIDER=ollama` or `MODEL_PROVIDER=gemini`, customize model tiers (`SYSTEM1`, `FAST`, `CHAT`, `CHARACTER`), or pick any voice from `ollama show phonon`.

### Play in the Web Channel (Recommended)

```bash
bun run web
```

Opens the voiced Dungeon Chronicle UI at `http://localhost:5173`. `eveVite()` automatically starts the eve agent server and proxies `/eve/v1/*` (including `/eve/v1/adventure/speak`).

### Play in the Terminal (eve TUI)

```bash
bun run dev
```

---

## Scripts

| Command             | Description                                          |
| ------------------- | ---------------------------------------------------- |
| `bun run web`       | Launch Vite + `eveVite()` voiced Web Channel UI      |
| `bun run web:build` | Build production Web Channel bundle                  |
| `bun run dev`       | Start eve dev server with native terminal TUI        |
| `bun run build`     | Build standalone eve agent output                    |
| `bun run start`     | Start built eve production server                    |
| `bun test`          | Run Bun unit tests                                   |
| `bun run typecheck` | Run TypeScript (`tsgo`) across agent, web, and tests |
| `bun run lint`      | Run Biome linter & formatter check                   |
| `bun run lint:fix`  | Auto-fix formatting and lint issues with Biome       |
