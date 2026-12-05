import * as S from "@minecraft/server";
await import("./main.mjs");
const reg = { block: {}, item: {} };
S._subs.startup[0]({ blockComponentRegistry: { registerCustomComponent: (n, c) => (reg.block[n] = c) }, itemComponentRegistry: { registerCustomComponent: (n, c) => (reg.item[n] = c) } });
console.log("registered", Object.keys(reg.block), Object.keys(reg.item));
const props = {}; let held = null; let gm = "Survival";
const slot = { getItem: () => held, setItem: (i) => (held = i) };
const player = { typeId: "minecraft:player", isValid: true, dimension: S.dim, location: { x: 0, y: 70, z: 0 },
  getGameMode: () => gm, getDynamicProperty: (k) => props[k], setDynamicProperty: (k, v) => (props[k] = v),
  getComponent: (c) => c === "minecraft:equippable" ? { getEquipmentSlot: () => slot, getEquipment: () => held } : c === "minecraft:inventory" ? { container: { size: 1, emptySlotsCount: 1, addItem: (i) => S.log.push(["give", i.typeId]), getItem: () => held } } : undefined,
  onScreenDisplay: { setTitle: (t, o) => S.log.push(["title", t.translate]), setActionBar: () => {} },
  sendMessage: (m) => S.log.push(["msg", m.translate]), playSound: (s) => S.log.push(["psound", s]), addExperience: () => {} };
S._players.push(player);
const W = S.World, P = S.Perm;
// farm: farmland row with thyme at stage 0
for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) W.set(`${x},63,${z}`, new P("minecraft:farmland", { moisturized_amount: 7 }));
W.set("0,64,0", new P("bramble:thyme", { "bramble:growth": 0 }));
W.set("1,64,0", new P("minecraft:wheat", { growth: 3 }));
const crop = reg.block["bramble:crop"];
let ticks = 0; while (W.get("0,64,0").st["bramble:growth"] < 3 && ticks < 1000) { crop.onRandomTick({ block: S.mkBlock({ x: 0, y: 64, z: 0 }), dimension: S.dim }, { params: { chance: 0.2 } }); ticks++; }
console.log("thyme matured after", ticks, "random ticks");
for (let i = 0; i < 40; i++) crop.onRandomTick({ block: S.mkBlock({ x: 0, y: 64, z: 0 }), dimension: S.dim }, { params: { chance: 0.2 } });
console.log("wheat after 40 companion ticks:", W.get("1,64,0").st.growth);
// hand harvest
held = null; S.log.length = 0;
crop.onPlayerInteract({ block: S.mkBlock({ x: 0, y: 64, z: 0 }), dimension: S.dim, player });
console.log("harvest:", JSON.stringify(S.log.filter(l => l[0] !== "particle")), "stage now", W.get("0,64,0").st["bramble:growth"]);
// bone meal
held = new S.ItemStack("minecraft:bone_meal", 3); crop.onPlayerInteract({ block: S.mkBlock({ x: 0, y: 64, z: 0 }), dimension: S.dim, player });
console.log("after bone meal stage", W.get("0,64,0").st["bramble:growth"], "bone meal left", held?.amount);
// bloom meal on farmland under the crop
held = new S.ItemStack("bramble:bloom_meal", 2);
reg.item["bramble:bloom_meal"].onUseOn({ source: player, block: S.mkBlock({ x: 0, y: 63, z: 0 }) }, { params: { radius: 1 } });
console.log("bloom: thyme", W.get("0,64,0").st["bramble:growth"], "wheat", W.get("1,64,0").st.growth, "left", held?.amount);
// sickle
W.set("1,64,0", new P("minecraft:wheat", { growth: 7 })); W.set("0,64,1", new P("bramble:thyme", { "bramble:growth": 3 }));
const sickle = new S.ItemStack("bramble:iron_sickle", 1); sickle.comps["minecraft:durability"] = { damage: 0, maxDurability: 250, getDamageChance: () => 100 };
held = sickle; S.log.length = 0; W.set("0,64,0", new P("minecraft:air"));
for (const f of S._subs.break) f({ itemStackBeforeBreak: sickle, brokenBlockPermutation: new P("bramble:thyme", { "bramble:growth": 3 }), dimension: S.dim, player, block: S.mkBlock({ x: 0, y: 64, z: 0 }) });
console.log("sickle cmds:", S.log.filter(l => l[0] === "cmd").length, "center replanted:", JSON.stringify(W.get("0,64,0")), "wheat:", W.get("1,64,0").st.growth, "durability dmg:", held?.comps["minecraft:durability"].damage);
// fungus spread
W.set("5,64,5", new P("bramble:chanterelle")); for (let x = 2; x <= 8; x++) for (let z = 2; z <= 8; z++) W.set(`${x},63,${z}`, new P("minecraft:podzol"));
const fung = reg.block["bramble:spreading_fungus"]; for (let i = 0; i < 400; i++) fung.onRandomTick({ block: S.mkBlock({ x: 5, y: 64, z: 5 }), dimension: S.dim }, { params: { mode: "shade", chance: 0.1, max_nearby: 5, soil: ["minecraft:podzol"] } });
console.log("chanterelles after 400 ticks:", [...W.values()].filter(p => p.type.id === "bramble:chanterelle").length, "(cap 5)");
// mortar, food, discovery scan, spawn gift, almanac
held = new S.ItemStack("bramble:saffron_threads", 1); S.log.length = 0;
reg.block["bramble:mortar"].onPlayerInteract({ block: S.mkBlock({ x: 9, y: 64, z: 9 }), dimension: S.dim, player });
console.log("mortar:", JSON.stringify(S.log), "held", held);
const fx = []; reg.item["bramble:food_effects"].onConsume({ source: { addEffect: (...a) => fx.push(a), removeEffect: (id) => fx.push(["cure", id]) } }, { params: { effects: [["regeneration", 10, 0]], cure: ["poison"] } });
console.log("food effects:", JSON.stringify(fx));
S.log.length = 0; for (const f of S._subs.spawn) f({ player, initialSpawn: true }); held = new S.ItemStack("bramble:glowcap", 1); S._subs.interval[0]();
console.log("spawn+scan:", JSON.stringify(S.log), JSON.stringify(props));
reg.item["bramble:almanac"].onUse({ source: player }); await new Promise(r => setTimeout(r, 10));
console.log("almanac opened OK");
