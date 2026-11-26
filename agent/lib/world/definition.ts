import type { World } from "./types.js";

export const world: World = {
  start: "clearing",
  rooms: {
    clearing: {
      id: "clearing",
      name: "A Mossy Clearing",
      description:
        "Birch trees lean over a ring of damp stones. A cottage sits to the east.",
      exits: { east: "cottage" },
    },
    cottage: {
      id: "cottage",
      name: "The Abandoned Cottage",
      description:
        "Dust, a cold hearth, and a trapdoor set into the floorboards.",
      exits: { west: "clearing", down: "cellar" },
    },
    cellar: {
      id: "cellar",
      name: "The Cellar",
      description: "Earthen walls and the smell of old coins.",
      exits: { up: "cottage" },
    },
  },
  items: {
    potion: {
      id: "potion",
      name: "unlabeled potion",
      location: "cottage",
      portable: true,
    },
    hoard: {
      id: "hoard",
      name: "small hoard of coins",
      location: "cellar",
      portable: true,
    },
    rusty_key: {
      id: "rusty_key",
      name: "rusty key",
      location: "hermit",
      portable: true,
    },
    // The key starts in the hermit's keeping, not on the map. See npcHolds below.
  },
  doors: [
    {
      id: "trapdoor",
      from: "cottage",
      to: "cellar",
      locked: true,
      key: "rusty_key",
    },
  ],
  npcs: {
    hermit: {
      id: "hermit",
      name: "the hermit",
      location: "clearing",
      holds: ["rusty_key"],
      voice: "Old Mortlake",
    },
  },
  flags: { potion_drunk: false },
};
