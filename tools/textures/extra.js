const { P, render, parseLegend } = require("./lib");
const T = require("./assets");
const fs = require("fs");
const OUT = process.argv[2] || "/tmp/out";
// ---- Mortar & pestle block atlas (block faces: no outline; rim = lit top edge, dark bottom edge)
function mortar() {
  const b = new P.Buf(16, 16), S = P.hueRamp(6, { hue: 215, sat: 0.07, light: [0.2, 0.72], shift: 40 });
  const W = P.hueRamp(4, { hue: 28, sat: 0.42, light: [0.2, 0.55], shift: 40 }), Gn = P.hueRamp(4, { hue: 95, sat: 0.45, light: [0.18, 0.5] });
  const n = (x, y) => (P.fbm(x * 0.35, y * 0.35, 3, 4) - 0.5) * 0.5;
  // side 16x6: rim row lit, base row dark, chisel marks
  for (let y = 0; y < 6; y++) for (let x = 0; x < 16; x++) {
    let v = 0.62 - y * 0.07 + n(x, y); if (y === 0) v = 0.95; if (y === 5) v = 0.12;
    if ((x === 3 || x === 11) && y > 1 && y < 5) v -= 0.25;
    b.pset(x, y, S[P.band(P.clamp(v), 6, x, y)]);
  }
  // top 10x10 at (0,6): rim ring + bowl interior + herb paste
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
    const dx = x + 0.5 - 5, dy = y + 0.5 - 5, d = Math.hypot(dx, dy);
    let c;
    if (x === 0 || y === 0 || x === 9 || y === 9 || d > 4.3) c = S[P.band(P.clamp(0.8 - (dx + dy) / 20 + n(x, y + 10)), 6, x, y)];
    else if (d > 3.3) c = S[P.band(P.clamp(0.25 + (dx + dy) / 14), 6, x, y)]; // inner wall: lit on far (bottom-right) side
    else c = Gn[P.band(P.clamp(0.45 - (dx + dy) / 10 + n(x + 3, y), 0, 1), 4, x, y)];
    b.pset(x, y + 6, c);
  }
  // pestle 6x10 at (10,6): stone club, lit left
  for (let y = 0; y < 10; y++) for (let x = 0; x < 6; x++) {
    const v = 0.8 - x * 0.12 - (y === 0 ? -0.2 : 0) + n(x + 20, y) * 0.5;
    b.pset(10 + x, 6 + y, S[P.band(P.clamp(v), 6, x, y)]);
  }
  return b;
}
// ---- pack icon: small meadow scene from the add-on's own sprites
function packIcon(sprites) {
  const b = new P.Buf(32, 32);
  const sky = P.hueRamp(4, { hue: 205, sat: 0.45, light: [0.55, 0.82], shift: 20 });
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) b.pset(x, y, sky[3 - P.band(y / 26, 4, x, y, 0.12)]);
  const grass = P.hueRamp(5, { hue: 100, sat: 0.5, light: [0.2, 0.55] }), dirt = P.hueRamp(4, { hue: 28, sat: 0.4, light: [0.15, 0.45] });
  for (let y = 26; y < 32; y++) for (let x = 0; x < 32; x++) b.pset(x, y, y < 28 + (P.hash(x, 1) < 0.4 ? 1 : 0) ? grass[P.band(0.7 - (y - 26) * 0.2 + (P.hash(x, y) - 0.5) * 0.3, 5, x, y)] : dirt[P.band(0.5 + (P.hash(x, y, 3) - 0.5) * 0.6, 4, x, y)]);
  const put = (s, ox, oy) => { for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c = s.px[y * s.w + x]; if (c >>> 24) b.pset(ox + x, oy + y, c); } };
  put(sprites.bramble_stage_3, -4, 11); put(sprites.thyme_stage_3, 17, 12); put(sprites.saffron_crocus_stage_3, 7, 11); put(sprites.chanterelle, 18, 13);
  return b.scaled(8);
}
const sprites = {}; for (const k in T) sprites[k] = render({ name: k, ...T[k] });
sprites.mortar = mortar();
module.exports = { sprites, packIcon };
function exportAll(rp, bp) {
  const fs = require("fs"), path = require("path");
  const crops = /^(thyme|wild_garlic|saffron_crocus|bramble|chamomile|ginger|cloudberry|sea_fennel)_stage_|^(chanterelle|glowcap|mortar)$/;
  for (const [k, b] of Object.entries(sprites)) {
    const dir = path.join(rp, "textures", crops.test(k) ? "blocks/bramble" : "items/bramble");
    fs.mkdirSync(dir, { recursive: true }); P.save(b, path.join(dir, k + ".png"));
  }
  const icon = packIcon(sprites); P.save(icon, path.join(rp, "pack_icon.png")); P.save(icon, path.join(bp, "pack_icon.png"));
}
module.exports.exportAll = exportAll;
if (require.main === module && process.argv[2] === "export") { exportAll(process.argv[3], process.argv[4]); console.log("exported", Object.keys(sprites).length, "textures"); }
else if (require.main === module) {
  const icon = packIcon(sprites);
  P.save(P.sheet([{ buf: sprites.mortar, label: "mortar atlas", scale: 10 }, { buf: icon, label: "pack icon", scale: 1 }]), "/tmp/extra.png");
}
