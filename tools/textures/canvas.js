// char-canvas helpers: build grids procedurally, then render() them
class C {
  constructor(w, h) { this.w = w; this.h = h; this.g = Array.from({ length: h }, () => Array(w).fill(".")); }
  set(x, y, ch, over = true) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; if (over || this.g[y][x] === ".") this.g[y][x] = ch; }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? "." : this.g[y][x]; }
  paste(pat, x, y, over = true) { pat.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== ".") this.set(x + i, y + j, ch, over); })); }
  // pixel-perfect line (Bresenham, no L corners)
  line(x0, y0, x1, y1, ch, over = true) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { this.set(x0, y0, typeof ch === "function" ? ch(x0, y0) : ch, over); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  rows() { return this.g.map((r) => r.join("")); }
}
module.exports = { C };
