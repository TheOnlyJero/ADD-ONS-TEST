const P = require(process.env.CODIXEL_CORE || "./pixel.js");
// Material ramps (hue-shifted, dark->light). n is set per texture from the char count.
const MAT = {
  leaf:   { hue: 108, sat: 0.50, light: [0.13, 0.55] },
  thyme:  { hue: 100, sat: 0.32, light: [0.14, 0.60] },
  young:  { hue: 92,  sat: 0.55, light: [0.18, 0.62] },
  stem:   { hue: 80,  sat: 0.40, light: [0.15, 0.48] },
  wood:   { hue: 28,  sat: 0.45, light: [0.12, 0.55] },
  lilac:  { hue: 290, sat: 0.45, light: [0.30, 0.80] },
  crocus: { hue: 275, sat: 0.55, light: [0.22, 0.74] },
  stig:   { hue: 14,  sat: 0.85, light: [0.28, 0.62] },
  berry:  { hue: 280, sat: 0.42, light: [0.07, 0.52] },
  unripe: { hue: 355, sat: 0.70, light: [0.22, 0.60] },
  gold:   { hue: 38,  sat: 0.85, light: [0.22, 0.72] },
  glow:   { hue: 178, sat: 0.75, light: [0.22, 0.86] },
  white:  { hue: 55,  sat: 0.18, light: [0.42, 0.95] },
  bulb:   { hue: 40,  sat: 0.22, light: [0.30, 0.90] },
  paper:  { hue: 30,  sat: 0.40, light: [0.18, 0.70] },
  glass:  { hue: 195, sat: 0.28, light: [0.30, 0.92] },
  honey:  { hue: 42,  sat: 0.85, light: [0.25, 0.75] },
  tea:    { hue: 62,  sat: 0.60, light: [0.22, 0.66] },
  iron:   { hue: 215, sat: 0.10, light: [0.18, 0.90] },
  stone:  { hue: 215, sat: 0.06, light: [0.22, 0.72] },
  crust:  { hue: 34,  sat: 0.65, light: [0.18, 0.72] },
  cream:  { hue: 45,  sat: 0.55, light: [0.40, 0.90] },
  jam:    { hue: 300, sat: 0.50, light: [0.10, 0.50] },
  leather:{ hue: 135, sat: 0.35, light: [0.10, 0.45] },
  cloth:  { hue: 5,   sat: 0.45, light: [0.25, 0.70] },
  potato: { hue: 36,  sat: 0.60, light: [0.20, 0.70] },
  bone:   { hue: 60,  sat: 0.30, light: [0.45, 0.92] },
  seed:   { hue: 25,  sat: 0.35, light: [0.10, 0.45] },
  stew:   { hue: 30,  sat: 0.70, light: [0.25, 0.65] },
  bloom:  { hue: 78,  sat: 0.40, light: [0.36, 0.86] },
  butter: { hue: 50,  sat: 0.70, light: [0.58, 0.80] },
  frond:  { hue: 100, sat: 0.50, light: [0.16, 0.60] },
  ginger: { hue: 34,  sat: 0.45, light: [0.30, 0.78] },
  reed:   { hue: 112, sat: 0.45, light: [0.14, 0.55] },
  cloud:  { hue: 28,  sat: 0.90, light: [0.28, 0.70] },
  fennel: { hue: 155, sat: 0.28, light: [0.18, 0.66] },
  pale:   { hue: 52,  sat: 0.65, light: [0.30, 0.82] },
  amber:  { hue: 30,  sat: 0.80, light: [0.20, 0.62] },
  brine:  { hue: 95,  sat: 0.45, light: [0.18, 0.60] },
  copper: { hue: 20,  sat: 0.60, light: [0.18, 0.68] },
  patina: { hue: 168, sat: 0.40, light: [0.35, 0.65] },
  snap:   { hue: 24,  sat: 0.60, light: [0.13, 0.48], shift: 12 },
  soil:   { hue: 25,  sat: 0.35, light: [0.10, 0.35] },
};
// legend string: "leaf:12345 wood:ABC" -> char -> {ramp, idx}
function parseLegend(s) {
  const map = {}, ramps = {};
  for (const tok of s.trim().split(/\s+/)) {
    const [name, chars] = tok.split(":"); const base = name.replace(/#.*/, "");
    const m = MAT[base]; if (!m) throw new Error("no mat " + base);
    const r = P.hueRamp(chars.length, { shift: 45, satDrop: 0.3, ...m });
    ramps[name] = r; [...chars].forEach((c, i) => (map[c] = { r: name, i }));
  }
  return { map, ramps };
}
// spec: {grid:[rows], legend, outline:'rampName', kind:'item'|'crop'|'flat'}
function render(spec) {
  const { map, ramps } = parseLegend(spec.legend);
  const g = spec.grid, H = g.length, W = Math.max(...g.map((r) => r.length));
  let b = new P.Buf(W, H);
  g.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== "." && ch !== " ") { const e = map[ch]; if (!e) throw new Error(`${spec.name}: bad char '${ch}'`); b.pset(x, y, ramps[e.r][e.i]); } }));
  if (spec.kind === "flat") return b;
  const raw = b;
  // rim light: every ramp gets one step lighter on edges facing the top-left light
  if (spec.rim !== false) for (const k in ramps) if (!(spec.noRim || []).includes(k)) b = P.rimLight(b, ramps[k]);
  const o = ramps[spec.outline]; const lit = spec.lit ?? o[1], shade = spec.shade ?? o[0];
  b = P.selout(b, lit, shade);
  if (spec.kind === "crop") b = P.crop(b, 0, 0, b.w, b.h - 1); // grow from block bottom
  b.raw = raw;
  return b;
}
module.exports = { P, MAT, render, parseLegend };
