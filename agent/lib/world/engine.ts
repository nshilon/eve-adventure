import type { Direction, GameState, VerbResult, World } from "./types.js";

export function initialState(world: World): GameState {
  const itemLocations: Record<string, string> = {};
  for (const item of Object.values(world.items))
    itemLocations[item.id] = item.location;
  const doors: Record<string, { locked: boolean }> = {};
  for (const d of world.doors) doors[d.id] = { locked: d.locked };
  const npcHolds: Record<string, string[]> = {};
  for (const n of Object.values(world.npcs)) npcHolds[n.id] = [...n.holds];
  return {
    location: world.start,
    inventory: [],
    itemLocations,
    doors,
    npcHolds,
    flags: { ...world.flags },
  };
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\s_-]+/g, " ")
    .trim();
}

export function resolveItemId(world: World, query: string): string | null {
  const q = normalize(query);
  for (const item of Object.values(world.items)) {
    if (normalize(item.id) === q || normalize(item.name) === q) return item.id;
  }
  return null;
}

export function look(world: World, s: GameState): VerbResult {
  const room = world.rooms[s.location];
  const items = Object.values(world.items)
    .filter((i) => s.itemLocations[i.id] === s.location)
    .map((i) => i.name);
  const characters = Object.values(world.npcs)
    .filter((n) => n.location === s.location)
    .map((n) => n.name);
  const facts =
    `room: ${room.name}\n` +
    `look: ${room.description}\n` +
    `exits: ${Object.keys(room.exits).join(", ") || "none"}\n` +
    `items here: ${items.join(", ") || "none"}\n` +
    `characters here: ${characters.join(", ") || "none"}`;
  return { ok: true, facts, state: s };
}

export function move(world: World, s: GameState, dir: Direction): VerbResult {
  const dest = world.rooms[s.location].exits[dir];
  if (!dest) return { ok: false, facts: `there is no exit ${dir}`, state: s };
  const door = world.doors.find(
    (d) =>
      (d.from === s.location && d.to === dest) ||
      (d.from === dest && d.to === s.location),
  );
  if (door && s.doors[door.id].locked) {
    return { ok: false, facts: `the ${door.id} is locked`, state: s };
  }
  return {
    ok: true,
    facts: `moved ${dir} into ${world.rooms[dest].name}`,
    state: { ...s, location: dest },
  };
}

export function take(world: World, s: GameState, itemId: string): VerbResult {
  const item = world.items[itemId];
  if (!item)
    return { ok: false, facts: `there is no ${itemId} here`, state: s };
  if (s.itemLocations[itemId] !== s.location)
    return { ok: false, facts: `the ${item.name} is not here`, state: s };
  if (!item.portable)
    return { ok: false, facts: `the ${item.name} cannot be carried`, state: s };
  return {
    ok: true,
    facts: `took the ${item.name}`,
    state: {
      ...s,
      inventory: [...s.inventory, itemId],
      itemLocations: { ...s.itemLocations, [itemId]: "inventory" },
    },
  };
}

export function unlock(world: World, s: GameState, doorId: string): VerbResult {
  const door = world.doors.find((d) => d.id === doorId);
  if (!door) return { ok: false, facts: `there is no ${doorId}`, state: s };
  if (!s.doors[doorId].locked)
    return { ok: false, facts: `the ${doorId} is already unlocked`, state: s };
  if (door.key && !s.inventory.includes(door.key))
    return {
      ok: false,
      facts: `you need the ${
        world.items[door.key].name
      } to unlock the ${doorId}`,
      state: s,
    };
  return {
    ok: true,
    facts: `unlocked the ${doorId}`,
    state: { ...s, doors: { ...s.doors, [doorId]: { locked: false } } },
  };
}

export function inventory(world: World, s: GameState): VerbResult {
  const names = s.inventory.map((id) => world.items[id].name);
  return {
    ok: true,
    facts: `carrying: ${names.join(", ") || "nothing"}`,
    state: s,
  };
}

export function use(_world: World, s: GameState, itemId: string): VerbResult {
  if (!s.inventory.includes(itemId))
    return { ok: false, facts: `you are not carrying that`, state: s };
  if (itemId === "potion") {
    return {
      ok: true,
      facts: `drank the potion; a warmth spreads, nothing else happens`,
      state: { ...s, flags: { ...s.flags, potion_drunk: true } },
    };
  }
  return { ok: false, facts: `nothing happens when you use that`, state: s };
}

export function npcGive(
  world: World,
  s: GameState,
  npcId: string,
  itemQuery: string,
): VerbResult {
  const npc = world.npcs[npcId];
  if (!npc) return { ok: false, facts: `there is no such character`, state: s };
  if (npc.location !== s.location)
    return { ok: false, facts: `${npc.name} is not here`, state: s };

  const itemId = resolveItemId(world, itemQuery);
  if (!itemId)
    return {
      ok: false,
      facts: `there is no item called ${itemQuery}`,
      state: s,
    };

  const holds = s.npcHolds[npcId] ?? [];
  if (!holds.includes(itemId))
    return {
      ok: false,
      facts: `${npc.name} has nothing like that to give`,
      state: s,
    };

  return {
    ok: true,
    facts: `${npc.name} hands you the ${world.items[itemId].name}`,
    state: {
      ...s,
      inventory: [...s.inventory, itemId],
      itemLocations: { ...s.itemLocations, [itemId]: "inventory" },
      npcHolds: { ...s.npcHolds, [npcId]: holds.filter((i) => i !== itemId) },
    },
  };
}
