import { defineAgent } from "eve";

export default defineAgent({
  // Hidden from direct tool calls; invoked via the structured talk_to_hermit workflow tool.
  tool: false,
  description:
    "The hermit who lingers in the mossy clearing. Delegate to him when the player speaks to, asks, or questions the hermit.",
  model: "anthropic/claude-sonnet-4.6",
});
