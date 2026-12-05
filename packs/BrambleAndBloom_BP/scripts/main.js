// @ts-check
// Bramble & Bloom - gameplay scripts (@minecraft/server 2.11.0, @minecraft/server-ui 2.3.0)
import {
  system,
  world,
  BlockPermutation,
  Direction,
  EquipmentSlot,
  GameMode,
  ItemStack,
} from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

const NS = "bramble";
const GROWTH = "bramble:growth";
const MAX = 3;

/* ------------------------------------------------------------------------------------------------
 * Small helpers
 * ---------------------------------------------------------------------------------------------- */

/** @param {number} n */
const chance = (n) => Math.random() < n;
/** @param {number} a @param {number} b */
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
/** @param {import("@minecraft/server").Vector3} l */
const center = (l) => ({ x: l.x + 0.5, y: l.y + 0.5, z: l.z + 0.5 });

/** @param {import("@minecraft/server").Player} p */
const isCreative = (p) => p.getGameMode() === GameMode.Creative;

/**
 * Remove `amount` from the item in the player's main hand (nothing in creative).
 * @param {import("@minecraft/server").Player} player
 * @param {number} [amount]
 */
function consumeMainhand(player, amount = 1) {
  if (isCreative(player)) return;
  const eq = player.getComponent("minecraft:equippable");
  if (!eq) return;
  const slot = eq.getEquipmentSlot(EquipmentSlot.Mainhand);
  const item = slot.getItem();
  if (!item) return;
  if (item.amount > amount) {
    item.amount -= amount;
    slot.setItem(item);
  } else slot.setItem(undefined);
}

/** @param {import("@minecraft/server").Player} player */
function mainhand(player) {
  return player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand);
}

/**
 * @param {import("@minecraft/server").Dimension} dim
 * @param {import("@minecraft/server").Vector3} loc
 * @param {string} id
 * @param {number} count
 */
function drop(dim, loc, id, count) {
  if (count > 0) dim.spawnItem(new ItemStack(id, count), center(loc));
}

/**
 * @param {import("@minecraft/server").Block} block
 * @returns {number}
 */
function getGrowth(block) {
  const v = block.permutation.getState(/** @type {any} */ (GROWTH));
  return typeof v === "number" ? v : 0;
}

/**
 * @param {import("@minecraft/server").Block} block
 * @param {number} stage
 */
function setGrowth(block, stage) {
  block.setPermutation(block.permutation.withState(/** @type {any} */ (GROWTH), Math.max(0, Math.min(MAX, stage))));
}

/* ------------------------------------------------------------------------------------------------
 * Crop knowledge shared by crops, bloom meal, sickle and thyme companion planting
 * ---------------------------------------------------------------------------------------------- */

/** vanilla crops: block id -> [state name, max value]
 * @type {Record<string, [string, number]>} */
const VANILLA_CROPS = {
  "minecraft:wheat": ["growth", 7],
  "minecraft:carrots": ["growth", 7],
  "minecraft:potatoes": ["growth", 7],
  "minecraft:beetroot": ["growth", 7],
  "minecraft:nether_wart": ["age", 3],
};

/** Harvest by hand (interact) when mature: drops and the stage the plant falls back to
 * @type {Record<string, {drops: [string, number, number][], resetTo: number}>} */
const HAND_HARVEST = {
  "bramble:thyme": { drops: [["bramble:thyme_sprig", 2, 3]], resetTo: 1 },
  "bramble:wild_garlic": { drops: [["bramble:garlic_bulb", 1, 3]], resetTo: 1 },
  "bramble:saffron_crocus": { drops: [["bramble:saffron_threads", 1, 2]], resetTo: 1 },
  "bramble:bramble": { drops: [["bramble:blackberries", 2, 3]], resetTo: 2 },
  "bramble:chamomile": { drops: [["bramble:chamomile_flowers", 2, 3]], resetTo: 1 },
  "bramble:ginger": { drops: [["bramble:ginger_root", 1, 2]], resetTo: 1 },
  "bramble:cloudberry": { drops: [["bramble:cloudberries", 2, 3]], resetTo: 2 },
  "bramble:sea_fennel": { drops: [["bramble:sea_fennel", 2, 3]], resetTo: 1 },
};

/**
 * Describes any crop we know how to grow / harvest.
 * @param {import("@minecraft/server").Block} block
 * @returns {{ state: string, max: number, custom: boolean } | undefined}
 */
function cropInfo(block) {
  const id = block.typeId;
  if (id in HAND_HARVEST) return { state: GROWTH, max: MAX, custom: true };
  const v = VANILLA_CROPS[id];
  return v ? { state: v[0], max: v[1], custom: false } : undefined;
}

/**
 * @param {import("@minecraft/server").Block} block
 * @param {{ state: string, max: number }} info
 */
function cropAge(block, info) {
  const v = block.permutation.getState(/** @type {any} */ (info.state));
  return typeof v === "number" ? v : 0;
}

/**
 * Advance any known crop. Returns true if it grew.
 * @param {import("@minecraft/server").Block} block
 * @param {number} steps
 */
function growCrop(block, steps) {
  const info = cropInfo(block);
  if (!info) return false;
  const age = cropAge(block, info);
  if (age >= info.max) return false;
  block.setPermutation(block.permutation.withState(/** @type {any} */ (info.state), Math.min(info.max, age + steps)));
  return true;
}

/** @param {import("@minecraft/server").Block} block @param {string} particle */
function sparkle(block, particle = "minecraft:crop_growth_emitter") {
  try {
    block.dimension.spawnParticle(particle, center(block.location));
  } catch {
    /* particle id unavailable: purely cosmetic */
  }
}

/* ------------------------------------------------------------------------------------------------
 * Custom components
 * ---------------------------------------------------------------------------------------------- */

/** @type {import("@minecraft/server").BlockCustomComponent} */
const CropComponent = {
  onRandomTick(e, { params }) {
    const block = e.block;
    const p = /** @type {{ chance?: number, bush?: boolean }} */ (params ?? {});
    const stage = getGrowth(block);
    const below = block.below();
    if (!below) return;

    // Companion planting: flowering thyme hurries along crops within 2 blocks
    // (3 tries per tick at 50% -> roughly +20% growth speed for each neighbouring wheat-like crop).
    if (block.typeId === "bramble:thyme" && stage === MAX) {
      for (let i = 0; i < 3; i++) {
        const dx = randInt(-2, 2), dz = randInt(-2, 2);
        if ((!dx && !dz) || !chance(0.5)) continue;
        const n = block.offset({ x: dx, y: 0, z: dz });
        if (n && n.typeId !== "bramble:thyme" && growCrop(n, 1)) sparkle(n, "minecraft:villager_happy");
      }
    }
    if (stage >= MAX) return;

    const light = block.getLightLevel();
    if (light < 9) return;
    let c = p.chance ?? 0.2;
    if (below.typeId === "minecraft:farmland") {
      const moist = below.permutation.getState(/** @type {any} */ ("moisturized_amount"));
      if (!(typeof moist === "number" && moist > 0)) c *= 0.6; // dry farmland
    } else c *= 0.3; // growing wild on plain soil
    if (chance(c)) setGrowth(block, stage + 1);
  },

  onPlayerInteract(e) {
    const player = e.player;
    if (!player) return;
    const block = e.block;
    const stage = getGrowth(block);
    const held = mainhand(player);
    if (held?.typeId === "bramble:bloom_meal") return; // handled by the item's own component

    if (held?.typeId === "minecraft:bone_meal") {
      if (stage >= MAX) return;
      setGrowth(block, stage + (chance(0.4) ? 2 : 1));
      consumeMainhand(player);
      sparkle(block);
      block.dimension.playSound("item.bone_meal.use", center(block.location));
      return;
    }

    const h = HAND_HARVEST[block.typeId];
    if (!h || stage < MAX) return;
    for (const [id, a, b] of h.drops) drop(block.dimension, block.location, id, randInt(a, b));
    setGrowth(block, h.resetTo);
    block.dimension.playSound("block.sweet_berry_bush.pick", center(block.location));
    discover(player, block.typeId);
  },
};

/** Chanterelles creep across shaded forest floor; glowcaps spread in total darkness. */
/** @type {import("@minecraft/server").BlockCustomComponent} */
const SpreadingFungusComponent = {
  onRandomTick(e, { params }) {
    const p = /** @type {{ mode?: string, chance?: number, max_nearby?: number, soil?: string[] }} */ (params ?? {});
    if (!chance(p.chance ?? 0.1)) return;
    const block = e.block, dim = e.dimension, o = block.location;
    // population cap in a 9x3x9 box, like vanilla mushrooms
    let n = 0;
    for (let x = -4; x <= 4; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -4; z <= 4; z++) {
          const b = dim.getBlock({ x: o.x + x, y: o.y + y, z: o.z + z });
          if (b?.typeId === block.typeId && ++n >= (p.max_nearby ?? 5)) return;
        }
    const target = dim.getBlock({ x: o.x + randInt(-2, 2), y: o.y + randInt(-1, 1), z: o.z + randInt(-2, 2) });
    if (!target || !target.isAir) return;
    const sky = target.getSkyLightLevel();
    if (p.mode === "dark" ? sky > 0 : sky >= 15) return;
    const soil = target.below();
    if (!soil || !(p.soil ?? []).includes(soil.typeId)) return; // same list as the block's placement_filter
    target.setType(block.typeId);
  },
};

/** @type {Record<string, [string, number]>} */
const MORTAR_RECIPES = {
  "bramble:saffron_threads": ["minecraft:orange_dye", 2],
  "bramble:blackberries": ["minecraft:purple_dye", 1],
  "bramble:chanterelle": ["minecraft:yellow_dye", 2],
  "bramble:glowcap": ["minecraft:glowstone_dust", 2],
  "bramble:thyme_sprig": ["minecraft:green_dye", 1],
  "bramble:chamomile_flowers": ["minecraft:white_dye", 2],
  "bramble:cloudberries": ["minecraft:orange_dye", 1],
  "minecraft:bone": ["minecraft:bone_meal", 4],
};

/** @type {import("@minecraft/server").BlockCustomComponent} */
const MortarComponent = {
  onPlayerInteract(e) {
    const player = e.player;
    if (!player) return;
    const held = mainhand(player);
    const r = held && MORTAR_RECIPES[held.typeId];
    const pos = center(e.block.location);
    if (!r) {
      player.onScreenDisplay.setActionBar({ translate: "bramble.mortar.hint" });
      return;
    }
    consumeMainhand(player);
    e.dimension.spawnItem(new ItemStack(r[0], r[1]), { x: pos.x, y: pos.y + 0.4, z: pos.z });
    e.dimension.playSound("block.grindstone.use", pos, { volume: 0.6, pitch: 1.3 });
  },
};

/** @type {import("@minecraft/server").ItemCustomComponent} */
const FoodEffectsComponent = {
  onConsume(e, { params }) {
    const p = /** @type {{ effects?: [string, number, number][], cure?: string[] }} */ (params ?? {});
    const who = e.source;
    for (const [id, seconds, amp] of p.effects ?? []) who.addEffect(id, seconds * 20, { amplifier: amp, showParticles: true });
    for (const id of p.cure ?? []) who.removeEffect(id);
  },
};

/** Bloom meal: like bone meal, but for a 3x3 patch of crops (vanilla and Bramble & Bloom). */
/** @type {import("@minecraft/server").ItemCustomComponent} */
const BloomMealComponent = {
  onUseOn(e, { params }) {
    const player = e.source;
    if (player.typeId !== "minecraft:player") return;
    const r = /** @type {{ radius?: number }} */ (params ?? {}).radius ?? 1;
    let origin = e.block;
    if (!cropInfo(origin)) {
      const up = origin.above();
      if (!up) return;
      origin = up; // clicked the farmland under a crop
    }
    let grown = 0;
    for (let x = -r; x <= r; x++)
      for (let z = -r; z <= r; z++) {
        const b = origin.offset({ x, y: 0, z });
        if (!b) continue;
        const info = cropInfo(b);
        if (!info) continue;
        const steps = info.max === MAX ? randInt(1, 2) : randInt(2, 4);
        if (growCrop(b, steps)) {
          grown++;
          sparkle(b);
        }
      }
    if (!grown) return;
    consumeMainhand(/** @type {import("@minecraft/server").Player} */ (player));
    e.block.dimension.playSound("item.bone_meal.use", center(origin.location), { pitch: 0.8 });
  },
};

/** @type {import("@minecraft/server").ItemCustomComponent} */
const AlmanacComponent = {
  onUse(e) {
    const p = e.source;
    if (p.typeId !== "minecraft:player") return;
    system.run(() => openAlmanac(p));
  },
};

/**
 * Seeds, bulbs, roots and berries: plant the crop on the top face of a valid soil block.
 * Runs alongside minecraft:block_placer; whichever acts first wins, the other finds the spot taken.
 * @type {import("@minecraft/server").ItemCustomComponent}
 */
const PlanterComponent = {
  onUseOn(e, { params }) {
    const p = /** @type {{ block?: string, soil?: string[] }} */ (params ?? {});
    const player = e.source;
    if (player.typeId !== "minecraft:player" || !p.block) return;
    if (e.blockFace !== Direction.Up || !(p.soil ?? []).includes(e.block.typeId)) return;
    const above = e.block.above();
    if (!above || !above.isAir) return;
    above.setPermutation(BlockPermutation.resolve(p.block, { [GROWTH]: 0 }));
    consumeMainhand(/** @type {import("@minecraft/server").Player} */ (player));
    e.block.dimension.playSound("dig.grass", center(above.location), { volume: 0.7, pitch: 1.1 });
  },
};

/**
 * Copper watering can. Durability is the water gauge: full = 0 damage, empty = max - 1 (it never breaks).
 * Use on crops/farmland to water a 3x3 patch; use while looking at water to refill.
 * @type {import("@minecraft/server").ItemCustomComponent}
 */
const WateringCanComponent = {
  onUse(e) {
    const player = e.source;
    if (player.typeId !== "minecraft:player") return;
    const hit = player.getBlockFromViewDirection({ includeLiquidBlocks: true, includePassableBlocks: false, maxDistance: 6 });
    const id = hit?.block.typeId;
    if (id !== "minecraft:water" && id !== "minecraft:flowing_water") return;
    const pl = /** @type {import("@minecraft/server").Player} */ (player);
    const slot = pl.getComponent("minecraft:equippable")?.getEquipmentSlot(EquipmentSlot.Mainhand);
    const item = slot?.getItem();
    const dur = item?.getComponent("minecraft:durability");
    if (!slot || !item || !dur || dur.damage === 0) return;
    dur.damage = 0;
    slot.setItem(item);
    pl.playSound("bucket.fill_water");
    pl.onScreenDisplay.setActionBar({ translate: "bramble.can.filled" });
  },
  onUseOn(e, { params }) {
    const player = /** @type {import("@minecraft/server").Player} */ (e.source);
    if (player.typeId !== "minecraft:player") return;
    const slot = player.getComponent("minecraft:equippable")?.getEquipmentSlot(EquipmentSlot.Mainhand);
    const item = slot?.getItem();
    const dur = item?.getComponent("minecraft:durability");
    if (!slot || !item || !dur) return;
    if (dur.damage >= dur.maxDurability - 1) {
      player.onScreenDisplay.setActionBar({ translate: "bramble.can.empty" });
      return;
    }
    const r = /** @type {{ radius?: number }} */ (params ?? {}).radius ?? 1;
    let origin = e.block;
    if (origin.typeId === "minecraft:farmland") origin = origin.above() ?? origin;
    let watered = 0;
    for (let x = -r; x <= r; x++)
      for (let z = -r; z <= r; z++) {
        const b = origin.offset({ x, y: 0, z });
        if (!b) continue;
        const soil = b.typeId === "minecraft:farmland" ? b : b.below();
        if (soil?.typeId === "minecraft:farmland") {
          soil.setPermutation(soil.permutation.withState(/** @type {any} */ ("moisturized_amount"), 7));
          watered++;
        }
        if (cropInfo(b)) {
          watered++;
          if (chance(0.3)) growCrop(b, 1);
          sparkle(b, "minecraft:water_splash_particle");
        }
      }
    if (!watered) return;
    if (!isCreative(player)) {
      dur.damage += 1;
      slot.setItem(item);
    }
    e.block.dimension.playSound("bucket.empty_water", center(origin.location), { volume: 0.5, pitch: 1.4 });
  },
};

/* The sickle is registered as a component (so the JSON component resolves); its work happens in the
 * playerBreakBlock listener below, because breaking blocks is not an item custom component event. */
/** @type {import("@minecraft/server").ItemCustomComponent} */
const SickleComponent = {};

system.beforeEvents.startup.subscribe((ev) => {
  ev.blockComponentRegistry.registerCustomComponent("bramble:crop", CropComponent);
  ev.blockComponentRegistry.registerCustomComponent("bramble:spreading_fungus", SpreadingFungusComponent);
  ev.blockComponentRegistry.registerCustomComponent("bramble:mortar", MortarComponent);
  ev.itemComponentRegistry.registerCustomComponent("bramble:food_effects", FoodEffectsComponent);
  ev.itemComponentRegistry.registerCustomComponent("bramble:bloom_meal", BloomMealComponent);
  ev.itemComponentRegistry.registerCustomComponent("bramble:almanac", AlmanacComponent);
  ev.itemComponentRegistry.registerCustomComponent("bramble:sickle", SickleComponent);
  ev.itemComponentRegistry.registerCustomComponent("bramble:planter", PlanterComponent);
  ev.itemComponentRegistry.registerCustomComponent("bramble:watering_can", WateringCanComponent);
});

/* ------------------------------------------------------------------------------------------------
 * Sickle: breaking a mature crop also reaps the mature crops around it and replants them
 * ---------------------------------------------------------------------------------------------- */
world.afterEvents.playerBreakBlock.subscribe((e) => {
  const tool = e.itemStackBeforeBreak;
  if (tool?.typeId !== "bramble:iron_sickle") return;
  const perm = e.brokenBlockPermutation;
  const id = perm.type.id;
  const v = VANILLA_CROPS[id];
  const state = id in HAND_HARVEST ? GROWTH : v?.[0];
  const max = id in HAND_HARVEST ? MAX : v?.[1];
  if (!state || max === undefined) return;
  const age = perm.getState(/** @type {any} */ (state));
  if (age !== max) return;

  const { dimension: dim, player } = e;
  const o = e.block.location;
  let reaped = 0;
  // replant the broken block itself
  const below = dim.getBlock({ x: o.x, y: o.y - 1, z: o.z });
  if (e.block.isAir && below && (below.typeId === "minecraft:farmland" || below.typeId === "minecraft:soul_sand")) {
    e.block.setPermutation(perm.withState(/** @type {any} */ (state), 0));
  }
  for (let x = -1; x <= 1; x++)
    for (let z = -1; z <= 1; z++) {
      if (!x && !z) continue;
      const b = dim.getBlock({ x: o.x + x, y: o.y, z: o.z + z });
      if (!b) continue;
      const info = cropInfo(b);
      if (!info || cropAge(b, info) !== info.max) continue;
      const l = b.location;
      try {
        dim.runCommand(`loot spawn ${l.x + 0.5} ${l.y + 0.5} ${l.z + 0.5} mine ${l.x} ${l.y} ${l.z}`);
      } catch {
        continue;
      }
      b.setPermutation(b.permutation.withState(/** @type {any} */ (info.state), 0));
      reaped++;
    }
  if (reaped && !isCreative(player)) damageSickle(player, reaped);
});

/** @param {import("@minecraft/server").Player} player @param {number} uses */
function damageSickle(player, uses) {
  const slot = player.getComponent("minecraft:equippable")?.getEquipmentSlot(EquipmentSlot.Mainhand);
  const item = slot?.getItem();
  if (!slot || !item || item.typeId !== "bramble:iron_sickle") return;
  const dur = item.getComponent("minecraft:durability");
  if (!dur) return;
  const unbreaking = item.getComponent("minecraft:enchantable")?.getEnchantment("unbreaking")?.level ?? 0;
  let dmg = 0;
  for (let i = 0; i < uses; i++) if (Math.random() * 100 < dur.getDamageChance(unbreaking)) dmg++;
  if (dur.damage + dmg >= dur.maxDurability) {
    slot.setItem(undefined);
    player.playSound("random.break");
    return;
  }
  dur.damage += dmg;
  slot.setItem(item);
}

/* ------------------------------------------------------------------------------------------------
 * Discoveries + Forager's Almanac
 * ---------------------------------------------------------------------------------------------- */
const DISCOVERIES = [
  { key: "thyme", items: ["bramble:thyme_sprig", "bramble:thyme_seeds"], blocks: ["bramble:thyme"], icon: "textures/items/bramble/thyme_sprig" },
  { key: "garlic", items: ["bramble:garlic_bulb"], blocks: ["bramble:wild_garlic"], icon: "textures/items/bramble/garlic_bulb" },
  { key: "saffron", items: ["bramble:saffron_threads", "bramble:saffron_corm"], blocks: ["bramble:saffron_crocus"], icon: "textures/items/bramble/saffron_threads" },
  { key: "bramble", items: ["bramble:blackberries"], blocks: ["bramble:bramble"], icon: "textures/items/bramble/blackberries" },
  { key: "chanterelle", items: ["bramble:chanterelle"], blocks: ["bramble:chanterelle"], icon: "textures/blocks/bramble/chanterelle" },
  { key: "glowcap", items: ["bramble:glowcap"], blocks: ["bramble:glowcap"], icon: "textures/blocks/bramble/glowcap" },
  { key: "chamomile", items: ["bramble:chamomile_flowers"], blocks: ["bramble:chamomile"], icon: "textures/items/bramble/chamomile_flowers" },
  { key: "ginger", items: ["bramble:ginger_root"], blocks: ["bramble:ginger"], icon: "textures/items/bramble/ginger_root" },
  { key: "cloudberry", items: ["bramble:cloudberries"], blocks: ["bramble:cloudberry"], icon: "textures/items/bramble/cloudberries" },
  { key: "sea_fennel", items: ["bramble:sea_fennel"], blocks: ["bramble:sea_fennel"], icon: "textures/items/bramble/sea_fennel" },
];
const FOUND_PROP = "bramble:p_found";
const DONE_PROP = "bramble:p_complete";
const GIFT_PROP = "bramble:p_almanac_given";

/** @param {import("@minecraft/server").Player} p @returns {string[]} */
function found(p) {
  const v = p.getDynamicProperty(FOUND_PROP);
  if (typeof v !== "string") return [];
  try {
    const a = JSON.parse(v);
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}

/**
 * Record a discovery from an item or block id. Celebrates the first time only.
 * @param {import("@minecraft/server").Player} player
 * @param {string} typeId
 */
function discover(player, typeId) {
  const d = DISCOVERIES.find((x) => x.items.includes(typeId) || x.blocks.includes(typeId));
  if (!d) return;
  const list = found(player);
  if (list.includes(d.key)) return;
  list.push(d.key);
  player.setDynamicProperty(FOUND_PROP, JSON.stringify(list));
  player.onScreenDisplay.setTitle({ translate: "bramble.discovery.title" }, {
    subtitle: { translate: `bramble.entry.${d.key}.name` },
    fadeInDuration: 10,
    stayDuration: 50,
    fadeOutDuration: 20,
  });
  player.sendMessage({ translate: "bramble.discovery.chat", with: { rawtext: [{ translate: `bramble.entry.${d.key}.name` }, { text: `${list.length}` }, { text: `${DISCOVERIES.length}` }] } });
  player.playSound("random.levelup", { volume: 0.6, pitch: 1.4 });
  player.addExperience(5);
  if (list.length === DISCOVERIES.length && !player.getDynamicProperty(DONE_PROP)) {
    player.setDynamicProperty(DONE_PROP, true);
    system.runTimeout(() => {
      if (!player.isValid) return;
      player.onScreenDisplay.setTitle({ translate: "bramble.complete.title" }, { subtitle: { translate: "bramble.complete.subtitle" }, fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 20 });
      player.sendMessage({ translate: "bramble.complete.chat" });
      player.playSound("ui.toast.challenge_complete");
      player.dimension.spawnItem(new ItemStack("bramble:bloom_meal", 16), player.location);
    }, 80);
  }
}

// Picking up / crafting / trading counts too: a light inventory scan once per second.
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    const inv = player.getComponent("minecraft:inventory")?.container;
    if (!inv) continue;
    const have = found(player);
    if (have.length === DISCOVERIES.length) continue;
    for (let i = 0; i < inv.size; i++) {
      const it = inv.getItem(i);
      if (it && it.typeId.startsWith(NS + ":")) discover(player, it.typeId);
    }
  }
}, 20);

world.afterEvents.playerBreakBlock.subscribe((e) => {
  const id = e.brokenBlockPermutation.type.id;
  if (id.startsWith(NS + ":")) discover(e.player, id);
});

// Every forager starts with an Almanac.
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn || player.getDynamicProperty(GIFT_PROP)) return;
  player.setDynamicProperty(GIFT_PROP, true);
  const inv = player.getComponent("minecraft:inventory")?.container;
  const book = new ItemStack("bramble:foragers_almanac", 1);
  if (inv && inv.emptySlotsCount > 0) inv.addItem(book);
  else player.dimension.spawnItem(book, player.location);
  player.sendMessage({ translate: "bramble.welcome" });
});

/** @param {import("@minecraft/server").Player} player */
async function openAlmanac(player) {
  const have = found(player);
  const form = new ActionFormData()
    .title({ translate: "bramble.almanac.title" })
    .body({ rawtext: [{ translate: "bramble.almanac.body", with: [`${have.length}`, `${DISCOVERIES.length}`] }] });
  for (const d of DISCOVERIES) {
    if (have.includes(d.key)) form.button({ translate: `bramble.entry.${d.key}.name` }, d.icon);
    else form.button({ translate: "bramble.almanac.unknown" });
  }
  player.playSound("item.book.page_turn");
  const res = await form.show(/** @type {any} */ (player));
  if (res.canceled || res.selection === undefined) return;
  const d = DISCOVERIES[res.selection];
  const known = have.includes(d.key);
  const page = new ActionFormData()
    .title(known ? { translate: `bramble.entry.${d.key}.name` } : { translate: "bramble.almanac.unknown" })
    .body(
      known
        ? { rawtext: [{ translate: `bramble.entry.${d.key}.page` }, { text: "\n\n§2" }, { translate: "bramble.almanac.uses" }, { text: "§r " }, { translate: `bramble.entry.${d.key}.uses` }] }
        : { translate: `bramble.entry.${d.key}.hint` }
    )
    .button({ translate: "bramble.almanac.back" });
  const r2 = await page.show(/** @type {any} */ (player));
  if (!r2.canceled) system.run(() => openAlmanac(player));
}
