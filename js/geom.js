// 2D path helpers. A path is either a circle or a closed polygon (points in mm).
// Every cut carries a `tag` (what it is for) used by the hole table and the BOM.

export const circle = (cx, cy, d, tag, note) => ({ kind: 'circle', cx, cy, r: d / 2, tag, note });

export const poly = (pts, tag, note) => ({ kind: 'poly', pts, tag, note });

function arcPts(cx, cy, r, a0, a1, segs) {
  const out = [];
  for (let i = 0; i <= segs; i++) {
    const a = a0 + (a1 - a0) * (i / segs);
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

// Rounded rectangle from (x0,y0) to (x1,y1)
export function rrectPts(x0, y0, x1, y1, r = 0) {
  r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
  if (r <= 0.01) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const s = 6, H = Math.PI / 2;
  return [
    ...arcPts(x1 - r, y0 + r, r, -H, 0, s),
    ...arcPts(x1 - r, y1 - r, r, 0, H, s),
    ...arcPts(x0 + r, y1 - r, r, H, 2 * H, s),
    ...arcPts(x0 + r, y0 + r, r, 2 * H, 3 * H, s),
  ];
}
export const rrect = (x0, y0, x1, y1, r, tag, note) => poly(rrectPts(x0, y0, x1, y1, r), tag, note);

// Obround slot between two centre points with width w
export function slot(xa, ya, xb, yb, w, tag, note) {
  const r = w / 2, ang = Math.atan2(yb - ya, xb - xa), H = Math.PI / 2, s = 8;
  if (Math.hypot(xb - xa, yb - ya) < 0.01) return circle(xa, ya, w, tag, note);
  return poly([
    ...arcPts(xb, yb, r, ang - H, ang + H, s),
    ...arcPts(xa, ya, r, ang + H, ang + 3 * H, s),
  ], tag, note);
}

export const hexPts = (cx, cy, af) => {
  const r = af / Math.sqrt(3); // circumradius from across-flats
  return Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
};

// Hex vent pattern clipped (whole cells only) to a rounded rectangle region
export function hexField(x0, y0, x1, y1, af, web, tag, keep = () => true) {
  const out = [];
  const pitchX = af + web;
  const pitchY = pitchX * Math.sqrt(3) / 2;
  const rc = af / Math.sqrt(3);
  let row = 0;
  for (let y = y0 + rc; y <= y1 - rc + 1e-6; y += pitchY, row++) {
    const off = row % 2 ? pitchX / 2 : 0;
    for (let x = x0 + af / 2 + off; x <= x1 - af / 2 + 1e-6; x += pitchX) {
      if (keep(x, y)) out.push(poly(hexPts(x, y, af), tag));
    }
  }
  return out;
}

// T-slot for captive M3 nut, cut into the edge of a perpendicular part.
// (ex,ey) = point on the edge, (dx,dy) = unit vector pointing into the part.
export function tslot(ex, ey, dx, dy, opt = {}) {
  const depth = opt.depth ?? 15, cw = opt.cw ?? 3.3, nutAt = opt.nutAt ?? 7.5;
  const nw = opt.nw ?? 5.8, nt = opt.nt ?? 2.6;
  const px = -dy, py = dx; // perpendicular
  const P = (a, b) => [ex + dx * a + px * b, ey + dy * a + py * b];
  return poly([
    P(0, -cw / 2), P(nutAt, -cw / 2), P(nutAt, -nw / 2), P(nutAt + nt, -nw / 2),
    P(nutAt + nt, -cw / 2), P(depth, -cw / 2), P(depth, cw / 2), P(nutAt + nt, cw / 2),
    P(nutAt + nt, nw / 2), P(nutAt, nw / 2), P(nutAt, cw / 2), P(0, cw / 2),
  ], 'tslot', 'Slot mur M3 (T-nut)');
}

// A non-cutting marker, only listed in the hole table
export const mark = (x, y, tag, note) => ({ kind: 'mark', x, y, tag, note });

// Splice T-slot notches into the edges of a closed outline. Each notch: { e:[x,y] on an edge, d:[dx,dy] into the part, opt }.
export function withNotches(pts, notches) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    out.push(a);
    const ex = b[0] - a[0], ey = b[1] - a[1], len = Math.hypot(ex, ey);
    if (len < 1e-9) continue;
    const hits = notches
      .map((nt) => {
        const px = nt.e[0] - a[0], py = nt.e[1] - a[1];
        const along = (px * ex + py * ey) / len, off = Math.abs(px * ey - py * ex) / len;
        return { nt, along, off };
      })
      .filter((h) => h.off < 1e-6 && h.along > 0 && h.along < len)
      .sort((p, q) => p.along - q.along);
    for (const h of hits) {
      let seq = tslot(h.nt.e[0], h.nt.e[1], h.nt.d[0], h.nt.d[1], h.nt.opt).pts;
      const d0 = Math.hypot(seq[0][0] - a[0], seq[0][1] - a[1]);
      const d1 = Math.hypot(seq[seq.length - 1][0] - a[0], seq[seq.length - 1][1] - a[1]);
      if (d0 > d1) seq = seq.slice().reverse();
      out.push(...seq);
    }
  }
  return out;
}

export function bounds(paths) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of paths) {
    if (p.kind === 'circle') {
      x0 = Math.min(x0, p.cx - p.r); x1 = Math.max(x1, p.cx + p.r);
      y0 = Math.min(y0, p.cy - p.r); y1 = Math.max(y1, p.cy + p.r);
    } else for (const [x, y] of p.pts) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

export function translate(p, dx, dy) {
  if (p.kind === 'circle') return { ...p, cx: p.cx + dx, cy: p.cy + dy };
  if (p.kind === 'mark') return { ...p, x: p.x + dx, y: p.y + dy };
  return { ...p, pts: p.pts.map(([x, y]) => [x + dx, y + dy]) };
}

// Centre + size summary of a cut, for hole tables
export function describe(p) {
  if (p.kind === 'circle') return { x: p.cx, y: p.cy, size: `Ø${(p.r * 2).toFixed(1)}` };
  if (p.kind === 'mark') return { x: p.x, y: p.y, size: 'mur M3' };
  const b = bounds([p]);
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, size: `${b.w.toFixed(1)} × ${b.h.toFixed(1)}` };
}
