import * as S from "@minecraft/server";
await import("./main.mjs");
const reg = { block: {} };
S._subs.startup[0]({ blockComponentRegistry: { registerCustomComponent: (n, c) => (reg.block[n] = c) }, itemComponentRegistry: { registerCustomComponent: () => {} } });
const W = S.World, P = S.Perm; let total = 0;
for (let trial = 0; trial < 200; trial++) {
  W.clear(); W.set("0,63,0", new P("minecraft:farmland")); W.set("0,64,0", new P("bramble:thyme", { "bramble:growth": 3 }));
  W.set("1,64,0", new P("minecraft:wheat", { growth: 0 }));
  for (let i = 0; i < 40; i++) reg.block["bramble:crop"].onRandomTick({ block: S.mkBlock({ x: 0, y: 64, z: 0 }), dimension: S.dim }, { params: {} });
  total += W.get("1,64,0").st.growth;
}
console.log("avg wheat growth from companion per 40 thyme ticks:", total / 200);
