# eve-adventure

A text adventure game built with [eve](https://github.com/vercel/eve), Vercel's open-source agent framework. Play a dungeon crawler through your terminal or Slack — no UI required.

This is the companion code for the article **[eve: Vercel's New Agent Framework, Turns a Folder Into an Agent](https://www.shiftleftai.dev/posts/eve-vercel-agent-framework/)**.

---

## What this demonstrates

Eve turns a folder into an agent. This project uses that pattern to build a classic text adventure with three moving parts:

- **A Dungeon Master agent** that narrates the world and dispatches player actions to tools
- **A deterministic world engine** that manages game state — rooms, items, locked doors, NPCs — so the model can never hallucinate locations or items that don't exist
- **An NPC subagent** (the hermit) that handles character dialogue and item offers as a separate, delegated agent

The game is playable via the eve native TUI (`eve dev`) or through Slack after a one-command channel setup.

---

## Project structure

```
agent/
├── agent.ts              # Main Dungeon Master agent (model, tools, subagents)
├── instructions.md       # Dungeon Master system prompt
├── channels/
│   ├── eve.ts            # Eve native channel (dev + Vercel OIDC)
│   └── slack.ts          # Slack channel via Vercel Connect
├── lib/world/
│   ├── definition.ts     # World data — rooms, items, doors, NPCs
│   ├── engine.ts         # Pure game verb functions (move, take, unlock, …)
│   ├── store.ts          # Durable game state via eve's defineState()
│   └── types.ts          # TypeScript interfaces
├── subagents/hermit/
│   ├── agent.ts          # Hermit character agent with structured output
│   └── instructions.md   # Hermit personality and gating logic
└── tools/
    ├── look.ts           # Observe the current room
    ├── move.ts           # Move between rooms
    ├── take.ts           # Pick up items
    ├── inventory.ts      # List carried items
    ├── use.ts            # Use/consume an item (requires human approval)
    ├── unlock.ts         # Unlock a door with a key
    └── npc_give.ts       # Receive an item from an NPC
```

---

## The game world

Three connected rooms:

```
[Clearing] --east--> [Cottage] --down (locked)--> [Cellar]
```

- The **hermit** lives in the clearing and holds the `rusty_key`
- He'll only hand it over if you ask about the cottage, cellar, or trapdoor
- The **trapdoor** between the cottage and cellar is locked until you use the key
- A **potion** in the cottage and a **hoard** in the cellar are yours to take
- Drinking the potion requires Slack button approval (human-in-the-loop)

---

## Architecture highlights

### Grounding against hallucination

Every action goes through a tool. The DM agent cannot narrate a room it hasn't called `look()` for, cannot move somewhere that exit doesn't exist, and cannot invent items. Tools return `{ ok, facts, state }` — the agent narrates only those facts.

### NPC delegation

When a player addresses the hermit, the main agent delegates to the hermit subagent, which returns a typed struct:

```typescript
{
  line: string;                     // The hermit's spoken dialogue
  offers: { item: string } | null;  // Item the hermit intends to give
  hint: string | null;              // Optional cryptic hint
}
```

The parent agent then calls `npc_give()` to actually transfer the item — the subagent never touches world state directly.

### Durable state

Game state persists across tool calls using eve's `defineState()`. The hermit won't forget he already gave you the key if the agent pauses mid-workflow.

### Human-in-the-loop

Marking a tool `needsApproval: true` automatically surfaces a Slack button without any extra code. The potion `use` tool uses this — drinking an unknown substance should require confirmation.

---

## Getting started

**Prerequisites:** Node.js 24+, an Anthropic API key, the `eve` CLI

```bash
npm install
```

### Run locally

```bash
npm run dev
```

Opens the eve TUI in your terminal. Type commands like `look around`, `go east`, `talk to the hermit`, `take the potion`.

### Add Slack

```bash
eve channels add slack
```

Follow the wizard. After setup, mention your agent in any channel or DM it directly.

### Deploy to Vercel

```bash
vercel deploy
```

Configure `ANTHROPIC_API_KEY` and any Vercel Connect credentials in your Vercel project environment variables.

---

## Scripts

| Command             | Description                   |
| ------------------- | ----------------------------- |
| `npm run dev`       | Start dev server with eve TUI |
| `npm run build`     | Compile with eve              |
| `npm run start`     | Production start              |
| `npm run typecheck` | Run TypeScript checks         |

---

## Further reading

- Article: [eve: Vercel's New Agent Framework, Turns a Folder Into an Agent](https://www.shiftleftai.dev/posts/eve-vercel-agent-framework/)
- [eve framework docs](https://github.com/vercel/eve)
- [Vercel AI SDK](https://sdk.vercel.ai)
