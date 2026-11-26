# eve-adventure

An interactive 3D voiced text adventure game built with **[eve 1.5](https://github.com/vercel/eve)**, **Three.js + WebGPU**, **Bun**, **Biome**, **System 1 decision routing**, and **Ollama Phonon / Web Speech API** synthesis — with full **English (LTR)** and **Hebrew (`עברית`, RTL)** support.

Play in your browser via the **Web Channel**, in your terminal via the eve TUI, or in **Slack**.

---

## Highlights

- **Interactive Animated 3D Scene (Three.js + WebGPU)** — Real-time 3D dioramas for all three rooms (**A Mossy Clearing**, **The Abandoned Cottage**, and **The Cellar**) rendered via `three/webgpu` (`WebGPURenderer`) with automatic WebGL2 fallback:
  - **Animated Characters**: Articulated **Hermit** (breathing cloak, glancing/nodding head, blinking eyes, talking beard bob, swinging lantern, circling moth, audio-reactive rune rings, and removable belt key) plus an orbiting **Dungeon Master Spirit Wisp** that flares during narration.
  - **Living Environments**: Swaying birch trees, rotating ground mist, chimney smoke puffs, dancing fireflies, hanging draft-swayed lantern, swirling potion orbs, smoothly hinged lockable trapdoor, flickering cellar torches with rising embers, dripping water ripples, and a glinting coin hoard.
  - **Click-to-Act & Deterministic Sync**: Every world tool returns the deterministic `GameState` snapshot; items, padlocks, keys, and doors update immediately in 3D, and clicking any interactive object sends the corresponding command to the agent.
- **Local Ollama or Remote Google Gemini via `.env`** — Switch globally (`MODEL_PROVIDER=ollama` or `MODEL_PROVIDER=gemini`) or mix providers per role (e.g., local System 1 decisions + remote Gemini storytelling).
- **System 1 Decision Routing (`eve/models` `auto()` & `eve/ai` `decide()`)** — Uses Ollama's native `/v1/systemone` endpoint (`nimble:latest` / `pplx-decider:27b`) or Gemini Flash-Lite (`gemini-3.5-flash-lite`) for fast turn routing, Hermit speech intent assessment, and item safety checks.
- **Dual Speech Engines + Mute Option** — Configure in the **Settings** modal or top bar:
  - **Ollama Phonon (`phonon:latest`)**: Personalized local RPG voices (`Master Aldric` for the Dungeon Master, `Old Mortlake` for the Hermit, plus 18+ built-in fantasy voices).
  - **Web Speech API (`window.speechSynthesis`)**: Zero-dependency browser TTS with per-character voice selection, rate & pitch sliders, `he-IL` Hebrew voice selection, and optional automatic fallback when Ollama is offline.
  - **Disabled / Muted**: Instant speech mute in the UI or server-wide via `SPEECH_ENABLED=false`.
- **English (LTR) & Hebrew (`עברית`, RTL) Localization** — Switch language inside **Settings** to update UI direction, 3D hover tooltips, quick actions, browser TTS language (`he-IL`), and Dungeon Master / Hermit narration via eve's `clientContext`.

---

## Project Structure

```text
├── .env.example                    # Local Ollama / Remote Gemini / Voice config template
├── biome.json                      # Biome linting & formatting config
├── vite.config.ts                  # Vite 8 + eveVite() web channel integration
├── index.html                      # Web Channel entry
├── agent/
│   ├── agent.ts                    # Root Dungeon Master with System 1 auto() routing
│   ├── instructions.md             # Dungeon Master system prompt (English & Hebrew aware)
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
│   ├── AdventureCanvas.tsx         # Interactive 3D stage wrapper + hover tooltips
│   ├── SettingsModal.tsx           # Tabbed Settings view (Language, Speech, 3D Scene, Models)
│   ├── settings.ts                 # Persistent user settings store
│   ├── i18n.ts                     # English (LTR) & Hebrew (RTL) localization dictionary
│   ├── useSpeechQueue.ts           # Sequential Ollama Phonon & Web Speech API playback queue
│   ├── styles.css                  # Dark-fantasy LTR/RTL styling
│   └── scene/
│       ├── AdventureScene.ts       # Three.js WebGPURenderer controller, raycaster & animations
│       ├── rooms.ts                # Procedural 3D Clearing, Cottage, Cellar, Hermit & DM Wisp
│       └── textures.ts             # Offline procedural PBR CanvasTextures
└── tests/
    └── adventure.test.ts           # Bun test suite (world engine, models, voices, i18n)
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

### Play in the Web Channel (Recommended)

```bash
bun run web
```

Opens the interactive 3D WebGPU Dungeon Chronicle at `http://localhost:5173`. Click **Settings** in the top bar to switch between **English** and **עברית (RTL)**, choose **Ollama Phonon**, **Web Speech API**, or **Disabled**, tune character voices, toggle 3D animations, or switch graphics backends.

### Play in the Terminal (eve TUI)

```bash
bun run dev
```

---

## Scripts

| Command             | Description                                          |
| ------------------- | ---------------------------------------------------- |
| `bun run web`       | Launch Vite + `eveVite()` interactive 3D Web Channel |
| `bun run web:build` | Build production Web Channel bundle                  |
| `bun run dev`       | Start eve dev server with native terminal TUI        |
| `bun run build`     | Build standalone eve agent output                    |
| `bun run start`     | Start built eve production server                    |
| `bun test`          | Run Bun unit tests                                   |
| `bun run typecheck` | Run TypeScript (`tsgo`) across agent, web, and tests |
| `bun run lint`      | Run Biome linter & formatter check                   |
| `bun run lint:fix`  | Auto-fix formatting and lint issues with Biome       |
