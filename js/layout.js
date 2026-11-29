// Layout engine: places every module from the chosen hardware, then sizes the main plate around it.
// World axes: X right, Y up (wall plane), Z out of the wall. Main plate front face is z = 0, origin at its bottom-left.
import * as S from './spec.js';

const IN = S.IN;
export const K = {
  XB: 85,        // X of motherboard datum hole B (fixes the rear wall at the left)
  SO_H: 10, PCB_T: 1.6,
  Z_PCB: 40,     // vertical GPU: card PCB centre plane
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

// Z geometry of a vertical (parallel to wall) GPU bracket
export function vgpuZ(c) {
  const nS = Math.ceil(c.gpuSlots);
  const br0 = K.Z_PCB - (S.SLOT_PITCH / 2 - S.BRACKET_FROM_PCB);
  const br1 = br0 + nS * S.SLOT_PITCH;
  return {
    nS, br0, br1, win0: K.Z_PCB + 0.5, win1: br1 - 3, ear1: br0 - 8, ear2: br1 + 8,
    screwsZ: Array.from({ length: nS }, (_, i) => K.Z_PCB + S.BRACKET_FROM_PCB + i * S.SLOT_PITCH),
  };
}

const rect = (x0, y0, x1, y1, r, note) => ({ x0, y0, x1, y1, r, note });

// Evenly spread points along an edge, at most `step` apart
function along(a0, a1, step) {
  const n = Math.max(1, Math.ceil((a1 - a0) / step));
  return Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n);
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
  let floor, drivesRight = 0, lowTop = 0;
  if (portrait) {
    const y0 = K.EDGE + tB;
    const p = (lo.psu = { side: 'left', x0: PANEL_IN, x1: PANEL_IN + D, y0, y1: y0 + S.PSU.w, z0: K.PSU_Z0 });
    // drives row to the right of the PSU
    lo.grommets.push(rect(p.x1 + 12, p.y0 + 15, p.x1 + 34, p.y1 - 15, 11, 'Lubang kabel PSU'));
    let x = p.x1 + 52;
    lo.drives = { orient: 'v', hdd: null, ssd: [] };
    if (c.hdd) { lo.drives.hdd = { x0: x, y0: p.y0, x1: x + S.HDD35.w, y1: p.y0 + S.HDD35.l }; x += S.HDD35.w + 18; }
    for (let i = 0; i < c.ssd; i++) { lo.drives.ssd.push({ x0: x, y0: p.y0 + 10, x1: x + S.SSD25.w, y1: p.y0 + 10 + S.SSD25.l }); x += S.SSD25.w + 10; }
    const first = lo.drives.hdd || lo.drives.ssd[0];
    if (first) lo.grommets.push(rect(first.x0 + 10, first.y1 + 8, first.x0 + 90, first.y1 + 30, 10, 'Lubang kabel SATA'));
    drivesRight = x - 10;
    lowTop = Math.max(p.y1, first ? first.y1 + 30 : 0);
    floor = vertical ? p.y1 : lowTop + 4;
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
    lo.grommets.push(rect(K.XB + 65, floor + 12, 0, floor + 34, 10, 'Lubang kabel header bawah'));
    boardY0 = floor + 46;
  }
  lo.YB = boardY0 - f.u[0] * IN;
  lo.board = { x0: K.XB + f.v[0] * IN, x1: K.XB + f.v[1] * IN, y0: boardY0, y1: lo.YB + f.u[1] * IN };
  for (const g of lo.grommets) if (g.x1 === 0) g.x1 = Math.min(K.XB + 215, lo.board.x1 - 10);
  lo.ioTop = lo.YB + S.IO_APERTURE.u0 * IN + S.IO_APERTURE.w;

  const b = lo.board;
  lo.grommets.push(rect(b.x1 + 12, Math.max(b.y0 + 15, lo.YB + 4.6 * IN), b.x1 + 34, Math.min(b.y1 - 15, lo.YB + 6.8 * IN), 11, 'Lubang kabel 24-pin'));
  lo.grommets.push(rect(K.XB + 15, b.y1 + 22, K.XB + 115, b.y1 + 44, 11, 'Lubang kabel EPS CPU'));
  lo.button = { x: K.XB + 150, y: b.y1 + 33 };

  const leftColRight = Math.max(b.x1 + 34, lo.gpu.x1, vertical ? lo.riser.x1 : 0);
  const radW = rad ? Math.max(rad.w, S.FAN[rad.fan].hole + 12) : 0;

  if (portrait) {
    const p = lo.psu;
    if (rad) {
      const y0 = vertical ? lo.gpu.yRP - 15 : b.y0;
      const cy = Math.max((y0 + b.y1) / 2, lowTop + 18 + rad.len / 2);
      lo.rad = { cx: leftColRight + 22 + radW / 2, cy, w: radW, len: rad.len, def: rad };
    }
    lo.W = Math.ceil(Math.max(leftColRight + 45, rad ? lo.rad.cx + radW / 2 + 45 : 0, drivesRight + 45, p.x1 + 34 + 45));
    lo.H = Math.ceil(Math.max(lo.ioTop + 30, b.y1 + 44 + 45, rad ? lo.rad.cy + rad.len / 2 + 45 : 0));
    lo.leftWall = { y0: p.y0 - 22, y1: lo.ioTop + 18 };
    lo.psuPanel = null;
  } else {
    // right column: drives at the bottom, PSU above, PSU panel on the right edge
    const colX0 = (rad ? leftColRight + 22 + radW + 25 : leftColRight + 25);
    lo.grommets.push(rect(colX0, K.EDGE + 20, colX0 + 22, K.EDGE + 190, 11, 'Lubang kabel SATA'));
    const sx = colX0 + 34;
    lo.drives = { orient: 'h', hdd: null, ssd: [] };
    let y = K.EDGE + 10;
    for (let i = 0; i < c.ssd; i++) {
      const x0 = sx + i * (S.SSD25.l + 10);
      lo.drives.ssd.push({ x0, y0: y, x1: x0 + S.SSD25.l, y1: y + S.SSD25.w });
    }
    if (c.ssd) y += S.SSD25.w + 20;
    if (c.hdd) { lo.drives.hdd = { x0: sx, y0: y, x1: sx + S.HDD35.l, y1: y + S.HDD35.w }; y += S.HDD35.w; }
    const colW = Math.max(34 + 2 * S.SSD25.l + 10, 34 + S.HDD35.l, D + 70);
    const colX1 = colX0 + colW;
    const py0 = Math.max(y, K.EDGE) + 25 + tB;
    lo.psu = { side: 'right', x0: colX1 - D, x1: colX1, y0: py0, y1: py0 + S.PSU.w, z0: K.PSU_Z0 };
    lo.grommets.push(rect(colX1 - D - 34, py0 + 15, colX1 - D - 12, py0 + S.PSU.w - 15, 11, 'Lubang kabel PSU'));
    lo.W = Math.ceil(colX1 + tB + 55);
    lo.H = Math.ceil(Math.max(lo.ioTop + 30, b.y1 + 44 + 45, rad ? rad.len + 90 : 0, lo.psu.y1 + 22 + 45));
    if (rad) lo.rad = { cx: leftColRight + 22 + radW / 2, cy: lo.H / 2, w: radW, len: rad.len, def: rad };
    lo.leftWall = { y0: vertical ? lo.gpu.yRP - 22 : b.y0 - 30, y1: lo.ioTop + 18 };
    lo.psuPanel = { y0: py0 - 22, y1: py0 + S.PSU.w + 22 };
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
