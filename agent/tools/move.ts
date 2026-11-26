import { defineTool } from "eve/tools";
import { z } from "zod";
import { world } from "../lib/world/definition.js";
import { look, move } from "../lib/world/engine.js";
import { applyState, getState } from "../lib/world/store.js";

export default defineTool({
  description:
    "Move the player one step in a compass direction. The world decides if the move is legal. Narrate only the result.",
  inputSchema: z.object({
    direction: z.enum(["north", "south", "east", "west", "up", "down"]),
  }),
  async execute({ direction }) {
    const result = move(world, getState(), direction);
    if (result.ok) {
      applyState(result.state);
      const lookResult = look(world, result.state);
      return {
        ok: true,
        facts: `${result.facts}\n${lookResult.facts}`,
        state: result.state,
      };
    }
    return { ok: result.ok, facts: result.facts, state: result.state };
  },
});
