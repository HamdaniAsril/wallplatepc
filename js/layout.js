// Layout engine: places every module from the chosen hardware, then sizes the main plate around it.
// World axes: X right, Y up (wall plane), Z out of the wall. Main plate front face is z = 0, origin at its bottom-left.
import * as S from './spec.js';

const IN = S.IN;
export const K = {
  XB: 85,        // X of motherboard datum hole B (fixes the rear wall at the left)
  SO_H: 10, PCB_T: 1.6,
  Z_PCB: 40,     // vertical GPU: card PCB centre plane (backplate toward the plate, fans toward the room)
  PSU_Z0: 3,     // PSU sits on 3 mm rubber feet
  EDGE: 42,      // no cut closer than this to the plate edge (the edge band is reserved for wall mounting)
  BAND: 25,      // centre line of the mounting band (paku reklame holes / hollow frame)
  GPU_GAP: 40,   // card top edge to board bottom edge (power connector room)
};
export const PANEL_IN = K.XB - S.IO_APERTURE.panelFromDatum;   // 72.73, inner face of the left wall
export const ZBT = K.SO_H + K.PCB_T;                           // board top surface z

export const mbXY = (lo, u, v) => [K.XB + v * IN, lo.YB + u * IN];
export const tongueY = (lo, k) => lo.YB + S.SLOT1_TONGUE_U * IN - S.SLOT_PITCH * (k - 1);
export const pcbY = (lo, k) => tongueY(lo, k) + S.PCB_FROM_TONGUE;
export const bracketY = (lo, k) => pcbY(lo, k) - S.BRACKET_FROM_PCB;
export const zTab = () => ZBT + S.TAB_ABOVE_BOARD;

// Z geometry of a vertical (parallel to wall) GPU bracket; fans face the room
export function vgpuZ(c) {
  const nS = Math.ceil(c.gpuSlots);
  const zPcb = K.Z_PCB;
  const br0 = zPcb - (S.SLOT_PITCH / 2 - S.BRACKET_FROM_PCB);
  const br1 = br0 + nS * S.SLOT_PITCH;
  return {
    nS, zPcb, br0, br1, win0: zPcb + 0.5, win1: br1 - 3, ear1: br0 - 8, ear2: br1 + 8,
    screwsZ: Array.from({ length: nS }, (_, i) => zPcb + S.BRACKET_FROM_PCB + i * S.SLOT_PITCH),
  };
}

const rect = (x0, y0, x1, y1, r, note) => ({ x0, y0, x1, y1, r, note });

// Evenly spread points along an edge, at most `step` apart
function along(a0, a1, step) {
  const n = Math.max(1, Math.ceil((a1 - a0) / step));
  return Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n);
}

// Place the HDD and the SSD block (SSDs always stay together), each with a SATA grommet at its
// connector end, in free space inside [x0,x1]x[y0,y1].
function packDrives(c, obstacles, x0, x1, y0, y1) {
  const items = [];
  const one = (spec) => ({ v: [spec.w, spec.l], h: [spec.l, spec.w], split: (d) => [d] });
  if (c.hdd) items.push({ kind: 'hdd', ...one(S.HDD35) });
  if (c.ssd === 1) items.push({ kind: 'ssd', ...one(S.SSD25) });
  if (c.ssd === 2) {
    const a = S.SSD25.w, l = S.SSD25.l, gap = 10;
    items.push({
      kind: 'ssd', v: [2 * a + gap, l], h: [l, 2 * a + gap],
      split: (d) => d.orient === 'v'
        ? [{ ...d, x1: d.x0 + a }, { ...d, x0: d.x0 + a + gap }]
        : [{ ...d, y1: d.y0 + a }, { ...d, y0: d.y0 + a + gap }],
    });
  }
  const used = [...obstacles], GAP = 10;
  const hit = (r, soft = true) => used.some((o) => (soft || !o.soft) && r.x0 < o.x1 + GAP && o.x0 < r.x1 + GAP && r.y0 < o.y1 + GAP && o.y0 < r.y1 + GAP);
  const out = { drives: { orient: 'v', hdd: null, ssd: [] }, grommets: [], right: 0 };
  for (const it of items) {
    let best = null;
    for (const orient of ['v', 'h']) {
      const [w, h] = it[orient];
      for (let x = x0; x + w <= x1; x += 5) for (let y = y0; y + h <= y1; y += 5) {
        // connector end: top for 'v', left for 'h'; the grommet sits just past it
        const g = orient === 'v'
          ? rect(x + 10, y + h + 8, x + w - 10, y + h + 30, 10, 'Lubang kabel SATA')
          : rect(x - 30, y + 10, x - 8, y + h - 10, 10, 'Lubang kabel SATA');
        const d = { x0: x, y0: y, x1: x + w, y1: y + h };
        const foot = { x0: Math.min(x, g.x0), y0: y, x1: x + w, y1: Math.max(y + h, g.y1) };
        if (foot.x0 < x0 || foot.y1 > y1 || hit(d) || hit(g, false)) continue;
        const score = (x + w) + (y1 - y) * 0.05;          // prefer the smallest right edge (narrow plate), then high
        if (!best || score < best.score) best = { score, d: { ...d, orient }, g, foot };
      }
    }
    if (!best) return null;
    used.push(best.d, best.g);
    out.grommets.push(best.g);
    if (it.kind === 'hdd') out.drives.hdd = best.d; else out.drives.ssd.push(...it.split(best.d));
    out.right = Math.max(out.right, best.d.x1);
  }
  return out;
}

// Classic arrangement: drives in one row to the right of the PSU, one SATA grommet above the first
function rowDrives(c, p, obstacles) {
  const out = { drives: { orient: 'v', hdd: null, ssd: [] }, grommets: [], right: 0 };
  let x = p.x1 + 52;
  const feet = [];
  if (c.hdd) { out.drives.hdd = { x0: x, y0: p.y0, x1: x + S.HDD35.w, y1: p.y0 + S.HDD35.l, orient: 'v' }; x += S.HDD35.w + 18; }
  for (let i = 0; i < c.ssd; i++) { out.drives.ssd.push({ x0: x, y0: p.y0 + 10, x1: x + S.SSD25.w, y1: p.y0 + 10 + S.SSD25.l, orient: 'v' }); x += S.SSD25.w + 10; }
  const first = out.drives.hdd || out.drives.ssd[0];
  if (first) out.grommets.push(rect(first.x0 + 10, first.y1 + 8, first.x0 + 90, first.y1 + 30, 10, 'Lubang kabel SATA'));
  const near = (r, o) => r.x0 < o.x1 + 6 && o.x0 < r.x1 + 6 && r.y0 < o.y1 + 6 && o.y0 < r.y1 + 6;
  const bodies = [out.drives.hdd, ...out.drives.ssd].filter(Boolean);
  const clash = bodies.some((r) => obstacles.some((o) => near(r, o))) || out.grommets.some((r) => obstacles.some((o) => !o.soft && near(r, o)));
  if (clash) return null;
  out.right = first ? x - (out.drives.ssd.length ? 10 : 18) : 0;
  return out;
}

export function layout(c) {
  const f = S.MB_FORMS[c.board];
  const rad = S.RADS[c.cooler];
  const vertical = c.gpuMount === 'vertical';
  const portrait = c.orient !== 'landscape';
  const tB = c.tBr, D = c.psuDepth;
  const lo = { orient: portrait ? 'portrait' : 'landscape', f, grommets: [], boxes: [] };
  const box = (name, x0, x1, y0, y1, z0, z1) => lo.boxes.push({ name, min: [x0, y0, z0], max: [x1, y1, z1] });

  // ---- bottom of the left column
  let floor;
  if (portrait) {
    const y0 = K.EDGE + tB;
    const p = (lo.psu = { side: 'left', x0: PANEL_IN, x1: PANEL_IN + D, y0, y1: y0 + S.PSU.w, z0: K.PSU_Z0 });
    lo.grommets.push(rect(p.x1 + 12, p.y0 + 15, p.x1 + 34, p.y1 - 15, 11, 'Lubang kabel PSU'));
    floor = p.y1;
  } else floor = K.EDGE;

  // ---- GPU zone (vertical mode) and board position
  let boardY0;
  if (vertical) {
    const yRP = portrait ? floor + 16.6 + tB : K.EDGE + 6.6 + tB;   // riser PCB top surface
    const cardTop = yRP + 3 + c.gpuHeight;
    const yTab = yRP + S.TAB_ABOVE_BOARD;
    const zoneTop = Math.max(cardTop, yTab + 1);
    lo.gpu = { vertical, yRP, cardTop, yTab, x1: PANEL_IN + c.gpuLen };
    lo.riser = { x0: PANEL_IN + 22, x1: PANEL_IN + 192, yTop: yRP - K.PCB_T - 5 };
    lo.grommets.push(rect(K.XB + 65, zoneTop + 9, 0, zoneTop + 31, 10, 'Lubang kabel daya GPU / header bawah'));
    boardY0 = zoneTop + K.GPU_GAP;
  } else {
    lo.gpu = { vertical, x1: PANEL_IN + c.gpuLen };
    lo.grommets.push(rect(K.XB + 40, floor + 12, -1, floor + 34, 10, 'Lubang kabel header bawah'));
    boardY0 = floor + 46;
  }
  lo.YB = boardY0 - f.u[0] * IN;
  lo.board = { x0: K.XB + f.v[0] * IN, x1: K.XB + f.v[1] * IN, y0: boardY0, y1: lo.YB + f.u[1] * IN };
  for (const g of lo.grommets) { if (g.x1 === 0) g.x1 = Math.min(K.XB + 215, lo.board.x1 - 10); if (g.x1 === -1) g.x1 = Math.min(K.XB + 175, lo.board.x1 - 10); }
  lo.ioTop = lo.YB + S.IO_APERTURE.u0 * IN + S.IO_APERTURE.w;

  const b = lo.board;
  lo.grommets.push(rect(b.x1 + 12, Math.max(b.y0 + 15, lo.YB + 4.6 * IN), b.x1 + 34, Math.min(b.y1 - 15, lo.YB + 6.8 * IN), 11, 'Lubang kabel 24-pin'));
  lo.grommets.push(rect(K.XB + 15, b.y1 + 22, K.XB + 115, b.y1 + 44, 11, 'Lubang kabel EPS CPU'));
  lo.button = { x: K.XB + 150, y: b.y1 + 33 };

  const leftColRight = Math.max(b.x1 + 34, lo.gpu.x1, vertical ? lo.riser.x1 : 0);
  const radW = rad ? Math.max(rad.w, S.FAN[rad.fan].hole + 12) : 0;
  // Radiator top is flush with the motherboard top. It only has to stay clear of the GPU sideways
  // when it reaches down into the GPU's height; a short radiator sits right next to the board.
  const placeRad = (minBottom) => {
    const cy = Math.max(b.y1 - rad.len / 2, minBottom + rad.len / 2);
    const gpuTop = vertical ? Math.max(lo.gpu.cardTop, lo.gpu.yTab) + 10 : pcbY(lo, c.gpuSlot) + 10;
    const clearOf = cy - rad.len / 2 > gpuTop ? b.x1 + 34 : leftColRight;
    return { cx: clearOf + 22 + radW / 2, cy, w: radW, len: rad.len, def: rad };
  };

  if (portrait) {
    const p = lo.psu;
    // Try the radiator flush with the board top, and raised above a drive row next to the PSU;
    // keep whichever gives the narrower plate (then the shorter one).
    const baseGrommets = lo.grommets.slice();
    const tryRad = (radMin, mode = 'pack') => {
      const rd = rad ? placeRad(radMin) : null;
      const W0 = Math.ceil(Math.max(leftColRight + 45, rd ? rd.cx + radW / 2 + 45 : 0, p.x1 + 34 + 45));
      const H = Math.ceil(Math.max(lo.ioTop + 30, b.y1 + 44 + 45, rd ? rd.cy + rad.len / 2 + 45 : 0));
      // HDD/SSD go into free space (beside the board, under the radiator, next to the PSU),
      // widening the plate only when they do not fit inside the width the rest already needs.
      const obstacles = [
        { x0: 0, y0: 0, x1: PANEL_IN + 2, y1: H },
        { x0: p.x0, y0: p.y0 - tB - 2, x1: p.x1 + 34, y1: p.y1 },
        { x0: b.x0, y0: b.y0, x1: b.x1 + 34, y1: b.y1 + 44 },
        ...baseGrommets,
      ];
      if (vertical) obstacles.push(
        { x0: PANEL_IN, y0: lo.riser.yTop - tB - 2, x1: lo.gpu.x1, y1: b.y0, soft: true },
        { x0: lo.riser.x0, y0: lo.riser.yTop - tB - 2, x1: lo.riser.x1, y1: lo.riser.yTop + 2 },
      );
      else obstacles.push({ x0: PANEL_IN, y0: pcbY(lo, c.gpuSlot) - c.gpuSlots * S.SLOT_PITCH - 2, x1: lo.gpu.x1, y1: pcbY(lo, c.gpuSlot) + 6 });
      if (rd) obstacles.push({ x0: rd.cx - radW / 2 - 3, y0: rd.cy - rad.len / 2, x1: rd.cx + radW / 2 + 3, y1: rd.cy + rad.len / 2 });
      let packed = null;
      if (mode === 'row') {
        packed = rowDrives(c, p, obstacles);
        if (!packed) return null;
      } else for (let lim = W0 - K.EDGE; !packed; lim += 20) packed = packDrives(c, obstacles, PANEL_IN, lim, K.EDGE, H - K.EDGE);
      return { rd, H, W: Math.ceil(Math.max(W0, packed.right + 45)), packed };
    };
    const rowTop = p.y1 + 48;
    const tries = (rad ? [tryRad(K.EDGE + 5), tryRad(rowTop), tryRad(rowTop, 'row')] : [tryRad(0), tryRad(0, 'row')]).filter(Boolean);
    const best = tries.sort((a, z) => a.W - z.W || a.H - z.H)[0];
    lo.rad = best.rd; lo.W = best.W; lo.H = best.H;
    lo.drives = best.packed.drives;
    lo.grommets = [...baseGrommets, ...best.packed.grommets];
    lo.leftWall = { y0: p.y0 - 22, y1: lo.ioTop + 18 };
    lo.psuPanel = null;
  } else {
    // right column, top-down: PSU (top flush with the board top, like the radiator), then HDD, then SSDs
    if (rad) lo.rad = placeRad(K.EDGE + 5);
    const colX0 = Math.max(leftColRight + 25, rad ? lo.rad.cx + radW / 2 + 25 : 0);
    const sx = colX0 + 34;
    const need = S.PSU.w + 25 + tB + (c.hdd ? S.HDD35.w + (c.ssd ? 20 : 0) : 0) + (c.ssd ? S.SSD25.w : 0) + 10;
    const colTop = Math.max(b.y1, K.EDGE + need);
    const py0 = colTop - S.PSU.w;
    // PSU left edge = HDD left edge, PSU cable cutout directly above the SATA cutout
    lo.psu = { side: 'right', x0: sx, x1: sx + D, y0: py0, y1: colTop, z0: K.PSU_Z0 };
    lo.grommets.push(rect(colX0, py0 + 15, colX0 + 22, colTop - 15, 11, 'Lubang kabel PSU'));
    lo.drives = { orient: 'h', hdd: null, ssd: [] };
    let y = py0 - 25 - tB;
    const top = y;
    if (c.hdd) { lo.drives.hdd = { x0: sx, y0: y - S.HDD35.w, x1: sx + S.HDD35.l, y1: y }; y -= S.HDD35.w + 20; }
    for (let i = 0; i < c.ssd; i++) {
      const x0 = sx + i * (S.SSD25.l + 10);
      lo.drives.ssd.push({ x0, y0: y - S.SSD25.w, x1: x0 + S.SSD25.l, y1: y });
    }
    if (c.ssd) y -= S.SSD25.w; else if (c.hdd) y += 20;
    if (c.hdd || c.ssd) lo.grommets.push(rect(colX0, y + 5, colX0 + 22, Math.max(y + 60, top - 5), 11, 'Lubang kabel SATA'));
    const drivesRight = Math.max(0, ...[lo.drives.hdd, ...lo.drives.ssd].filter(Boolean).map((d) => d.x1));
    lo.W = Math.ceil(Math.max(lo.psu.x1 + tB + 55, drivesRight + 45));
    lo.H = Math.ceil(Math.max(lo.ioTop + 30, b.y1 + 44 + 45, rad ? lo.rad.cy + rad.len / 2 + 45 : 0, lo.psu.y1 + 22 + 45));
    lo.leftWall = { y0: vertical ? lo.gpu.yRP - 22 : b.y0 - 30, y1: lo.ioTop + 18 };
    lo.psuPanel = { y0: py0 - 22, y1: colTop + 22 };
  }
  const p = lo.psu;
  lo.psuShelf = p.side === 'left' ? { x0: p.x0 + 22, x1: p.x1 - 18, yTop: p.y0 } : { x0: p.x0 + 18, x1: p.x1 - 22, yTop: p.y0 };

  // ---- wall mounting points in the edge band
  const W = lo.W, H = lo.H, B = K.BAND;
  const step = c.mount === 'hollow' ? 180 : 380;
  const pts = [];
  for (const x of along(B, W - B, step)) pts.push([x, B], [x, H - B]);
  for (const y of along(B, H - B, step).slice(1, -1)) pts.push([B, y], [W - B, y]);
  lo.mounts = pts;
  lo.wallGap = c.mount === 'hollow' ? 40 : c.wallGap;
  if (c.mount === 'hollow') {
    const t0 = B - 10, t1 = B + 10;   // 20 mm face of a 20x40 tube
    lo.frame = [
      { name: 'Hollow atas', x0: t0, x1: W - t0, y0: H - t1, y1: H - t0, len: W - 2 * t0 },
      { name: 'Hollow bawah', x0: t0, x1: W - t0, y0: t0, y1: t1, len: W - 2 * t0 },
      { name: 'Hollow kiri', x0: t0, x1: t1, y0: t1, y1: H - t1, len: H - 2 * t1 },
      { name: 'Hollow kanan', x0: W - t1, x1: W - t0, y0: t1, y1: H - t1, len: H - 2 * t1 },
    ];
  }

  // ---- coarse hardware boxes for collision checks
  box('motherboard', b.x0, b.x1, b.y0, b.y1, K.SO_H, ZBT + 40);
  box('psu', p.x0, p.x1, p.y0, p.y1, p.z0, p.z0 + S.PSU.h);
  if (lo.rad) box('radiator', lo.rad.cx - lo.rad.w / 2, lo.rad.cx + lo.rad.w / 2, lo.rad.cy - rad.len / 2, lo.rad.cy + rad.len / 2, 10, 62);
  if (lo.drives.hdd) { const d = lo.drives.hdd; box('hdd', d.x0, d.x1, d.y0, d.y1, 0, 28); }
  lo.drives.ssd.forEach((d, i) => box('ssd' + i, d.x0, d.x1, d.y0, d.y1, 0, 9));
  if (vertical) box('gpu', PANEL_IN, lo.gpu.x1, lo.gpu.yRP - 15, lo.gpu.cardTop, K.Z_PCB - 4, K.Z_PCB + c.gpuSlots * S.SLOT_PITCH);
  return lo;
}
