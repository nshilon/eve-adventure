// defineState (from eve/context) creates a named, durable per-session slot for
// the game state. Unlike a plain module-level variable, it survives eve's
// workflow step boundaries: each tool call runs as a separate durable step and
// re-executes module code fresh, so a plain `let state = ...` resets on every
// tool call. defineState persists the value in the workflow's durable store and
// restores it when the next step starts. Learned from:
// node_modules/eve/docs/guides/state.md
import { defineState } from "eve/context";
import { world } from "./definition.js";
import { initialState } from "./engine.js";
import type { GameState } from "./types.js";

const gameState = defineState("text-adventure.game-state", () =>
  initialState(world),
);

export const getState = (): GameState => gameState.get();
export const applyState = (next: GameState): void => {
  gameState.update(() => next);
};
export const resetGame = (): void => {
  gameState.update(() => initialState(world));
};
