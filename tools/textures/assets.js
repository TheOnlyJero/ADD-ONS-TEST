// Bramble & Bloom - all textures, drawn in code (Codixel core). Light: top-left. Outline: selout from each sprite's own ramp. Rim: rimLight per ramp.
const { P, render } = require("./lib");
const { C } = require("./canvas");
const T = {};
const band = (v, chars, x, y, strip = 0.34) => chars[P.band(P.clamp(v), chars.length, x, y, strip)];
// fill a mask with a ramp, value from fn (0 dark .. 1 light)
function fill(c, inside, chars, val, over = true, strip) { for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (inside(x, y)) c.set(x, y, band(val(x, y), chars, x, y, strip), over); }
const lightTL = (cx, cy, r) => (x, y) => { const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r; const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)); return P.clamp(0.5 + 0.55 * (-dx * 0.6 - dy * 0.6 + nz * 0.55) - 0.25); };

/* ---------------- CROPS (14x15 -> 16x16 after outline, rooted on block bottom) ---------------- */
const H = 15;
function thymeCrop(stage) {
  const c = new C(14, H), rnd = P.rng(31 + stage * 7);
  const hgt = [3, 5, 7, 9][stage], n = [2, 4, 6, 7][stage];
  const tips = [];
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : i / (n - 1) - 0.5;
    const bx = 7 + u * (stage < 2 ? 4 : 6), tx = 7 + u * (stage < 2 ? 7 : 12) + (rnd() - 0.5) * 1.5;
    const ty = H - 1 - hgt * (1 - Math.abs(u) * 0.45) + rnd() * 1.2;
    c.line(bx, H - 1, tx, ty, "A"); tips.push([Math.round(tx), Math.round(ty)]);
  }
  const stems = []; for (let y = 0; y < H; y++) for (let x = 0; x < 14; x++) if (c.get(x, y) === "A") stems.push([x, y]);
  for (const [x, y] of stems) {
    if (y >= H - 1) continue;
    const t = P.clamp(1 - (y - (H - 1 - hgt)) / hgt);
    for (const [dx, dy] of [[-1, 0], [1, 0]]) if (rnd() < 0.6) c.set(x + dx, y + dy, band(t * 0.85 + (dx < 0 ? 0.15 : 0), "2345", x, y), false);
  }
  if (stage === 3) for (const [x, y] of tips) { c.set(x, y - 1, "q"); c.set(x, y - 2, "s"); c.set(x - 1, y - 1, "r", false); c.set(x + 1, y - 1, "p", false); c.set(x, y - 3, "r", false); }
  if (stage === 2) for (const [x, y] of tips) c.set(x, y - 1, "p", false);
  return { kind: "crop", outline: "thyme", legend: "thyme:12345 stem:A lilac:pqrs", grid: c.rows() };
}
// broad strap leaf: spine from base to tip, half-width profile, left half lit
function strapLeaf(c, bx, by, tx, ty, wmax, chars, bend = 0) {
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = bx + (tx - bx) * u + bend * Math.sin(Math.PI * u), y = by + (ty - by) * u;
    const hw = wmax * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.08)) * (u > 0.92 ? 0.3 : 1);
    for (let k = -hw; k <= hw + 0.01; k += 0.5) {
      const px = Math.round(x + k), py = Math.round(y);
      const side = k < 0 ? 0.18 : -0.1; // left half toward the light
      c.set(px, py, band(P.clamp(0.25 + u * 0.55 + side), chars, px, py), true);
    }
  }
}
function garlicCrop(stage) {
  const c = new C(14, H);
  const L = [[[6, 3, 0.6], [8, 3, 0.6]], [[5, 6, 1], [9, 5, 1], [7, 7, 0.8]], [[3, 9, 1.2], [11, 8, 1.2], [6, 10, 1.1], [9, 9, 1]], [[2, 9, 1.2], [12, 8, 1.2], [5, 10, 1.1], [10, 9, 1.1]]][stage];
  if (stage === 3) { c.line(7, H - 1, 7, 3, "A"); }
  L.forEach(([tx, h, w], i) => strapLeaf(c, 7 + (tx < 7 ? -0.5 : 0.5), H - 1, tx, H - 1 - h, w, "123456", (tx - 7) * 0.25));
  if (stage === 3) { // wild garlic umbel: loose ball of white star flowers
    const pts = [[7, 1], [5, 2], [9, 2], [6, 3], [8, 3], [4, 3], [10, 3], [7, 3], [6, 1], [8, 1], [5, 4], [9, 4]];
    for (const [x, y] of pts) c.set(x, y, "e");
    for (const [x, y] of [[5, 2], [9, 2], [7, 1], [7, 3]]) c.set(x, y, "f");
    for (const [x, y] of [[6, 2], [8, 2], [7, 2], [6, 4], [8, 4]]) c.set(x, y, "c");
    c.set(7, 2, "d");
  }
  return { kind: "crop", outline: "leaf", legend: "leaf:123456 stem:A white:cdef", grid: c.rows() };
}
function crocusCrop(stage) {
  const c = new C(14, H);
  const blades = [[[6, 3], [8, 4]], [[4, 6], [7, 7], [10, 6]], [[2, 8], [5, 10], [8, 10], [11, 8]], [[2, 8], [4, 10], [9, 10], [12, 8]]][stage];
  blades.forEach(([tx, h], i) => { c.line(7 + (i % 2 ? 0 : -1), H - 1, tx, H - 1 - h, (x, y) => band(0.3 + 0.6 * (1 - (y - (H - 1 - h)) / h), "1234", x, y)); });
  if (stage >= 2) c.line(7, H - 1, 7, stage === 3 ? 7 : 8, "A");
  if (stage === 2) c.paste(["q", "r", "q"], 7, 5); // closed bud
  if (stage === 3) c.paste([ // open goblet flower, red stigma threads
    ".m.k.m.",
    "..mlm..",
    "pqrqrsq",
    "pqrsrsq",
    ".pqrsq.",
    "..pqq..",
  ], 4, 1);
  return { kind: "crop", outline: "leaf", legend: "leaf:1234 stem:A crocus:pqrs stig:klm", grid: c.rows() };
}
function brambleCrop(stage) {
  const c = new C(14, H), rnd = P.rng(77 + stage);
  const R = [3, 4.5, 6, 6.5][stage], cy = H - R + (stage === 0 ? 0 : 0.5), cx = 7;
  // arched canes first
  if (stage >= 1) { c.line(7, H - 1, 2, H - 1 - R * 1.3, "A"); c.line(7, H - 1, 12, H - 1 - R * 1.2, "A"); }
  // leaf clumps: several blobs, lit from top-left, darker inside the bush
  const blobs = [[0, 0, 1]]; for (let i = 0; i < 6; i++) { const a = rnd() * Math.PI * 2; blobs.push([Math.cos(a) * R * 0.55, Math.sin(a) * R * 0.45 - 0.5, 0.55 + rnd() * 0.25]); }
  const inside = (x, y) => blobs.some(([bx, by, s]) => { const dx = x + 0.5 - (cx + bx), dy = y + 0.5 - (cy + by); return dx * dx + dy * dy * 1.2 < (R * s) * (R * s); }) && y < H;
  fill(c, inside, "123456", (x, y) => { let v = lightTL(cx - 1, cy - 1, R + 1)(x, y) + (P.noise(x * 0.9, y * 0.9, 5) - 0.5) * 0.35; return v; });
  // leaf-cell creases: a few darker pixels to break the blob into leaves
  for (let y = 0; y < H; y++) for (let x = 0; x < 14; x++) if (inside(x, y) && P.hash(x, y, 9) < 0.12) c.set(x, y, "2");
  const berries = stage === 2 ? "tuv" : stage === 3 ? "kln" : null;
  if (berries) { const spots = [[4, 9], [9, 8], [6, 12], [10, 12], [3, 12], [7, 7]].slice(0, stage === 2 ? 4 : 6); for (const [x, y] of spots) { c.set(x, y, berries[2]); c.set(x + 1, y, berries[1]); c.set(x, y + 1, berries[1]); c.set(x + 1, y + 1, berries[0]); } }
  return { kind: "crop", outline: "leaf", legend: "leaf:123456 wood:A berry:klmn unripe:tuv", grid: c.rows() };
}
for (let s = 0; s < 4; s++) { T[`thyme_stage_${s}`] = thymeCrop(s); T[`wild_garlic_stage_${s}`] = garlicCrop(s); T[`saffron_crocus_stage_${s}`] = crocusCrop(s); T[`bramble_stage_${s}`] = brambleCrop(s); }

T.chanterelle = { kind: "crop", outline: "gold", legend: "gold:abcdef", grid: [
"..............",
"..............",
"..............",
"..............",
"..............",
"....edde......",
"..eeddddcde...",
"..fedddccbc...",
"...cbcdcbb.ed.",
"....bccb..edcd",
".....cb..cbbcb",
".....cb...bcb.",
"....dcb...cb..",
"....dcbb..cb..",
"...cdcbb.ccb..",
] };
T.glowcap = { kind: "crop", outline: "glow", lit: null, legend: "glow:abcdef white:wxyz", grid: [
"..............",
"..............",
"....cdc.......",
"...cefec......",
"...bcddb......",
".....x....cdc.",
".....y...cefdb",
".....x...bccb.",
".....y.....x..",
"..cdc.x....y..",
".cefcbx....x..",
".bccb.y....y..",
"...x..x...xy..",
"...y..yx..xz..",
"..xyz.yz..yz..",
] };

/* ---------------- ITEMS (14x14 -> 16x16) ---------------- */
T.thyme_sprig = { kind: "item", outline: "thyme", legend: "thyme:12345 wood:AB lilac:pqrs", grid: [
"..........s...", ".........rsr..", "........qrqrq.", ".........pqp..", "..........A...", ".......53A34..", "........A.....",
".....43A35....", "......A.......", "...43A35......", "....A.........", ".43A34........", "..A...........", ".B............"] };
{ const c = new C(14, 14); const berry = [".nmm.", "nonml", "mnmml", "lmmlk", ".klk."];
  c.line(8, 3, 7, 5, "A"); c.line(7, 5, 4, 7, "A"); c.line(8, 5, 9, 6, "A");
  c.paste(["......34", "....2343", "..12344.", ".1233...", "..A....."], 6, 0);
  c.paste(berry, 1, 6); c.paste(berry, 7, 6); c.paste(berry, 4, 9);
  T.blackberries = { kind: "item", outline: "berry", legend: "berry:klmno leaf:1234 stem:A", grid: c.rows() }; }
T.thyme_seeds = { kind: "item", outline: "seed", legend: "seed:abc", grid: [
"..............", "..............", "......bc......", ".....abc......", "......a.......", "..bc......bc..", ".abc.....abc..",
"..a.......a...", "......bc......", ".....abc......", "......a.......", "...bc.....bc..", "..abc....abc..", "...a......a..."] };
T.garlic_bulb = { kind: "item", outline: "bulb", legend: "bulb:abcdef leaf:123 paper:A", grid: [
"......23......", "......23......", "......12......", ".....dfe......", ".....efd......", "....defdc.....", "...defedcb....",
"..deffedccb...", "..effdecdcb...", ".deffdecdcbb..", ".ceedcdccbba..", "..cddcbcbba...", "...bccbbaa....", "....A.AA.A...."] };
T.saffron_corm = { kind: "item", outline: "paper", legend: "paper:abcde leaf:23", grid: [
"..............", "..............", "......3.......", "......23......", "......2.......", ".....ced......", "....cedcb.....",
"...ceedccb....", "..ceeddcbba...", "..cedddcbba...", "..bdcdccbaa...", "...bccbbaa....", "....bbbaa.....", ".....a.a.a...."] };
{ // saffron threads: a few red stigmas with flared tips, joined by the pale yellow style at the base
  const c = new C(14, 14);
  const ends = [[4, 2], [8, 1], [11, 4], [12, 8]];
  for (const [ex, ey] of ends) c.line(4, 11, ex, ey, (x, y) => (Math.hypot(x - 4, y - 11) < 2.2 ? "d" : Math.hypot(x - ex, y - ey) < 1.5 ? "a" : (x + y) % 2 ? "b" : "c"));
  for (const [ex, ey] of ends) { c.set(ex, ey, "c"); c.set(ex + (ex < 8 ? -1 : 1), ey, "b", false); }
  c.line(4, 11, 2, 13, "d"); c.set(3, 12, "e"); c.set(5, 11, "e"); c.set(4, 10, "d");
  T.saffron_threads = { kind: "item", outline: "stig", legend: "stig:abcde", grid: c.rows() }; }
function bottle(liquid, name, extra) {
  const c = new C(14, 14), cx = 6.5, cy = 8.5, r = 5;
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
    const d = Math.hypot(x + 0.5 - (cx + 0.5), y + 0.5 - (cy + 0.5) );
    if (d > r) continue;
    if (d > r - 1) c.set(x, y, x + y < cx + cy ? "h" : "g");
    else if (y >= 6) c.set(x, y, band(lightTL(cx + 0.5, cy + 0.5, r)(x, y), "12345", x, y));
    else c.set(x, y, "f");
  }
  c.paste(["gh", "gh", "gh"], 6, 1); c.paste(["AB", "AB"], 6, 0);
  c.set(4, 6, "i"); c.set(4, 7, "i"); c.set(5, 6, "i"); // glass glint
  if (extra) extra(c);
  return { kind: "item", outline: "glass", legend: `glass:fghi ${liquid}:12345 wood:AB` + (extra ? " thyme:xy" : ""), grid: c.rows() };
}
T.thyme_honey_tea = bottle("tea", "tea", (c) => { c.set(9, 9, "y"); c.set(8, 10, "x"); c.set(9, 10, "x"); c.set(7, 11, "x"); });
T.glowcap_tonic = bottle("glow");
{ // blackberry jam jar with gingham cloth cover
  const c = new C(14, 14);
  for (let y = 5; y < 14; y++) for (let x = 2; x < 12; x++) {
    if ((y === 13 || y === 5) && (x === 2 || x === 11)) continue;
    if (x === 2 || x === 11 || y === 13) c.set(x, y, x === 2 ? "h" : "g");
    else c.set(x, y, band(P.clamp(0.75 - (x - 3) / 9 - (y - 6) / 18), "12345", x, y));
  }
  c.paste(["i", "i", "i"], 3, 7);
  c.paste(["..qrqrqrqr..", ".rqrqrqrqrq.", "rqrqrqrqrqrq", ".p.p.p.p.p.p", "..AAAAAAAA.."], 1, 1);
  T.blackberry_jam = { kind: "item", outline: "glass", legend: "glass:fghi jam:12345 cloth:pqr wood:A", grid: c.rows() };
}
{ // chanterelle stew: wooden bowl, golden broth with mushroom bits
  const c = new C(14, 14), cx = 6.5, cy = 6.5;
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
    const ex = (x + 0.5 - (cx + 0.5)) / 6.5, ey = (y + 0.5 - (cy + 0.5)) / 2.8;
    const top = ex * ex + ey * ey <= 1, body = y > cy && (ex * ex + ((y + 0.5 - (cy + 0.5)) / 6.3) ** 2) <= 1 && y < 13;
    if (top) { const rim = ex * ex + ey * ey > 0.62; c.set(x, y, rim ? band(0.75 - ex * 0.3 - ey * 0.4, "ABCDE", x, y) : band(0.65 - ex * 0.25 - ey * 0.35, "1234", x, y)); }
    else if (body) c.set(x, y, band(0.5 - ex * 0.45 - (y - 7) / 14, "ABCDE", x, y));
  }
  for (const [x, y] of [[4, 6], [8, 5], [9, 7], [5, 7]]) { c.set(x, y, "y"); c.set(x + 1, y, "z"); }
  c.set(7, 6, "t"); c.set(3, 6, "t");
  T.chanterelle_stew = { kind: "item", outline: "wood", legend: "wood:ABCDE stew:1234 gold:yz thyme:t", grid: c.rows() };
}
function loaf(name, chars, flecks, axisAng, len, rad) {
  const c = new C(14, 14), cx = 6.5, cy = 6.5, ax = Math.cos(axisAng), ay = Math.sin(axisAng);
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
    const px = x + 0.5 - (cx + 0.5), py = y + 0.5 - (cy + 0.5);
    const t = P.clamp(px * ax + py * ay, -len, len), qx = px - t * ax, qy = py - t * ay, d = Math.hypot(qx, qy);
    if (d > rad) continue;
    const nx = qx / rad, ny = qy / rad, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    c.set(x, y, band(P.clamp(0.5 + 0.5 * (-nx * 0.6 - ny * 0.7 + nz * 0.5) - 0.2), chars, x, y));
  }
  return c;
}
{ const c = loaf("garlic_bread", "ABCDEF", null, -Math.PI / 4, 4.2, 3.6);
  // diagonal score cuts filled with garlic butter + herb flecks
  for (const k of [-3, 0, 3]) { const bx = 6.5 + k * 0.707, by = 6.5 + k * 0.707; c.line(bx - 1, by - 1, bx + 1, by + 1, "e", true); c.set(Math.round(bx - 1), Math.round(by - 1), "f"); }
  for (const [x, y] of [[4, 6], [8, 3], [10, 6], [6, 9], [3, 9]]) if (c.get(x, y) !== ".") c.set(x, y, "2");
  T.garlic_bread = { kind: "item", outline: "crust", legend: "crust:ABCDEF butter:ef thyme:2", grid: c.rows() }; }
{ const c = loaf("roast", "ABCDE", null, -Math.PI / 6, 2.5, 4.3);
  for (const [x, y] of [[4, 5], [7, 4], [9, 7], [5, 8], [8, 9], [3, 7]]) if (c.get(x, y) !== ".") c.set(x, y, P.hash(x, y) < 0.5 ? "2" : "3");
  for (const [x, y] of [[6, 6], [10, 5], [4, 9]]) if (c.get(x, y) !== ".") c.set(x, y, "a");
  T.herb_roasted_potato = { kind: "item", outline: "potato", legend: "potato:ABCDE thyme:23 crust:a", grid: c.rows() }; }
{ // bramble pie: whole pie with a slice missing, lattice over purple filling
  const c = new C(14, 14), cx = 6.5, cy = 6;
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
    const ex = (x + 0.5 - (cx + 0.5)) / 6.6, ey = (y + 0.5 - (cy + 0.5)) / 4.2;
    const ang = Math.atan2(ey, ex), slice = ang > 0.15 && ang < 1.15;
    const r = ex * ex + ey * ey;
    if (r <= 1 && !slice) {
      if (r > 0.6) c.set(x, y, band(0.7 - ex * 0.3 - ey * 0.35, "ABCDE", x, y));
      else c.set(x, y, (x + y) % 3 === 0 || (x - y + 30) % 3 === 0 ? band(0.75 - ey * 0.3, "BCDE", x, y) : band(0.6 - ex * 0.3 - ey * 0.3, "1234", x, y));
    }
    const below = y > cy && y <= cy + 3 && (ex * ex + ((y - 3 + 0.5 - (cy + 0.5)) / 4.2) ** 2) <= 1 && !(ex * ex + ey * ey <= 1 && !slice);
    if (below && !slice) c.set(x, y, band(0.45 - ex * 0.3, "ABCD", x, y));
    if (below && slice && ex > 0 && ey > 0 && (ex * ex + ((y - 3 + 0.5 - (cy + 0.5)) / 4.2) ** 2) <= 1) c.set(x, y, band(0.4, "1234", x, y));
  }
  T.bramble_pie = { kind: "item", outline: "crust", legend: "crust:ABCDE jam:1234", grid: c.rows() }; }
{ // bloom meal: pale green-gold powder mound with petal flecks
  const c = new C(14, 14);
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
    const ex = (x + 0.5 - 7) / 6, ey = (y + 0.5 - 12) / 7;
    if (y < 13 && ex * ex + ey * ey <= 1 && y > 4) c.set(x, y, band(P.clamp(0.75 - ex * 0.4 - (y - 5) / 16), "abcde", x, y));
  }
  for (let x = 2; x < 12; x++) c.set(x, 13, band(0.3 - (x - 7) / 20, "abcde", x, 13));
  for (const [x, y, k] of [[5, 7, "p"], [8, 9, "q"], [6, 10, "y"], [9, 6, "y"], [3, 11, "p"], [10, 11, "q"]]) c.set(x, y, k);
  c.set(4, 3, "y"); c.set(10, 2, "q"); c.set(7, 1, "y");
  T.bloom_meal = { kind: "item", outline: "bloom", legend: "bloom:abcde lilac:pq gold:y", grid: c.rows() }; }
{ // iron sickle: crescent blade + wooden grip
  const c = new C(14, 14), cx = 7.5, cy = 6.5;
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (d >= 3.6 && d <= 5.9 && (a < -0.2 || a > 2.6)) { const inner = d < 4.6; c.set(x, y, inner ? (a < -1.2 && a > -2.6 ? "e" : "d") : band(0.55 - dy / 12, "abc", x, y)); }
  }
  c.line(4, 8, 0, 12, "C"); c.line(5, 8, 1, 12, "B"); c.line(5, 9, 2, 12, "A"); c.set(0, 13, "A"); c.set(1, 13, "A"); c.set(4, 7, "c"); c.set(5, 7, "b");
  T.iron_sickle = { kind: "item", outline: "iron", legend: "iron:abcde wood:ABC", grid: c.rows() }; }
{ // Forager's Almanac: closed book, green leather cover, page block below, gold leaf emblem
  const c = new C(14, 14);
  const quad = (pts) => (x, y) => { let ins = true; for (let i = 0; i < 4; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 4]; if ((bx - ax) * (y + 0.5 - ay) - (by - ay) * (x + 0.5 - ax) < 0) ins = false; } return ins; };
  const cover = [[0.5, 6], [7, 1.2], [13.5, 6], [7, 10.8]];
  const pages = cover.map(([x, y]) => [x, y + 2.4]);
  fill(c, quad(pages), "abc", (x, y) => (y % 2 ? 0.8 : 0.45));
  fill(c, quad(cover), "12345", (x, y) => 0.85 - (x + y - 7) / 18);
  c.line(1, 7, 7, 12, "1"); c.line(1, 6, 7, 11, "2"); // spine edge
  c.paste(["..z.", ".zy.", "zyx.", ".x..", "x..."], 6, 3); // leaf emblem
  c.line(3, 6, 6, 4, "y"); c.line(8, 9, 11, 7, "y"); // gilt bands
  T.foragers_almanac = { kind: "item", outline: "leather", legend: "leather:12345 paper:abc gold:xyz", grid: c.rows() };
}
module.exports = T;
if (require.main === module) {
  const out = {}; for (const k in T) out[k] = render({ name: k, ...T[k] });
  const big = Object.entries(out).map(([k, b]) => ({ buf: b, label: k.replace(/_stage_/, " s").slice(0, 16), scale: 6 }));
  P.save(P.sheet(big, { cols: 8 }), "/tmp/all.png");
  const one = new P.Buf(18 * 8, 18 * Math.ceil(Object.keys(out).length / 8)); one.clear([139, 160, 110]);
  Object.values(out).forEach((b, i) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = b.get(x, y); if (c >>> 24) one.pset((i % 8) * 18 + 1 + x, Math.floor(i / 8) * 18 + 1 + y, c); } });
  P.save(one.scaled ? one.scaled(3) : one, "/tmp/all_1x.png");
  for (const [k, b] of Object.entries(out)) if (b.w !== 16 || b.h !== 16) console.log("SIZE", k, b.w, b.h);
}
