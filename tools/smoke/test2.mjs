import * as S from "@minecraft/server";
await import("./main.mjs");
const reg = { block: {}, item: {} };
S._subs.startup[0]({ blockComponentRegistry: { registerCustomComponent: (n, c) => (reg.block[n] = c) }, itemComponentRegistry: { registerCustomComponent: (n, c) => (reg.item[n] = c) } });
let held = null; const slot = { getItem: () => held, setItem: (i) => (held = i) };
let look = null;
const player = { typeId: "minecraft:player", getGameMode: () => "Survival", getComponent: (c) => c === "minecraft:equippable" ? { getEquipmentSlot: () => slot, getEquipment: () => held } : undefined,
  onScreenDisplay: { setActionBar: (m) => S.log.push(["bar", m.translate]) }, playSound: (s) => S.log.push(["psound", s]), getBlockFromViewDirection: () => look };
const W = S.World, P = S.Perm;
W.set("0,63,0", new P("minecraft:farmland", { moisturized_amount: 0 })); W.set("1,63,0", new P("minecraft:farmland", { moisturized_amount: 0 }));
held = new S.ItemStack("bramble:thyme_seeds", 5);
const pl = reg.item["bramble:planter"];
pl.onUseOn({ source: player, block: S.mkBlock({ x: 0, y: 63, z: 0 }), blockFace: "Up" }, { params: { block: "bramble:thyme", soil: ["minecraft:farmland"] } });
pl.onUseOn({ source: player, block: S.mkBlock({ x: 0, y: 63, z: 0 }), blockFace: "Up" }, { params: { block: "bramble:thyme", soil: ["minecraft:farmland"] } });
W.set("2,63,0", new P("minecraft:stone"));
pl.onUseOn({ source: player, block: S.mkBlock({ x: 2, y: 63, z: 0 }), blockFace: "Up" }, { params: { block: "bramble:thyme", soil: ["minecraft:farmland"] } });
console.log("planted:", JSON.stringify(W.get("0,64,0")), "stone spot:", W.get("2,64,0"), "seeds left:", held.amount, "(expect 4)");
// watering can
const can = new S.ItemStack("bramble:copper_watering_can", 1); can.comps["minecraft:durability"] = { damage: 32, maxDurability: 33 }; held = can; S.log.length = 0;
const wc = reg.item["bramble:watering_can"];
wc.onUseOn({ source: player, block: S.mkBlock({ x: 0, y: 64, z: 0 }) }, { params: { radius: 1 } });
console.log("empty can:", JSON.stringify(S.log));
look = { block: { typeId: "minecraft:water" } }; wc.onUse({ source: player }); console.log("after refill damage", can.comps["minecraft:durability"].damage);
wc.onUseOn({ source: player, block: S.mkBlock({ x: 0, y: 64, z: 0 }) }, { params: { radius: 1 } });
console.log("moisture:", W.get("0,63,0").st.moisturized_amount, W.get("1,63,0").st.moisturized_amount, "damage now", can.comps["minecraft:durability"].damage);
