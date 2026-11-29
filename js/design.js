// Turns a configuration into acrylic parts (2D cut geometry + 3D placement), hardware placement and a BOM.
// World axes: X right, Y up (wall plane), Z out of the wall. Main plate front face is z = 0.
import * as S from './spec.js';
import { circle, rrect, slot, poly, hexField, mark, withNotches, bounds } from './geom.js';

export const DEFAULTS = {
  board: 'atx', gpuMount: 'vertical', gpuLen: 310, gpuHeight: 125, gpuSlots: 3, gpuSlot: 1,
  cooler: 'aio360', psuDepth: 160, hdd: true, ssd: 2,
  tMain: 8, tBr: 8, wallGap: 35, wallHoleD: 10, buttonD: 16,
};

export const L = {
  W: 600, H: 780, R: 15,
  XB: 85, YB: 500,            // world position of motherboard datum hole B
  SO_H: 10, PCB_T: 1.6,       // motherboard standoff height, PCB thickness
  PSU_Y0: 45, PSU_Z0: 3,      // PSU bottom side rests on its shelf, 3 mm rubber feet off the plate
  RW_Y0: 35, RW_Y1: 730, RW_D: 130,
  Y_RP: 220, Z_PCB: 40,       // vertical GPU: riser PCB top surface, card PCB centre plane
  RAD_X: 495, RAD_Y: 520,
};
const IN = S.IN;
const PANEL_IN = L.XB - S.IO_APERTURE.panelFromDatum;     // 72.73, inner face of the rear wall
const ZBT = L.SO_H + L.PCB_T;                               // board top surface z
export const geo = { PANEL_IN, ZBT };

export const mbXY = (u, v) => [L.XB + v * IN, L.YB + u * IN];
export const tongueY = (k) => L.YB + S.SLOT1_TONGUE_U * IN - S.SLOT_PITCH * (k - 1);
export const pcbY = (k) => tongueY(k) + S.PCB_FROM_TONGUE;
export const bracketY = (k) => pcbY(k) - S.BRACKET_FROM_PCB;
export const zTab = () => ZBT + S.TAB_ABOVE_BOARD;

function frame(o, u, v, n) { return { o, u, v, n }; }

// ---------- Main plate ----------
function mainPlate(c) {
  const { W, H, R } = L;
  const cuts = [];
  const outline = rrect(0, 0, W, H, R, 'outline');

  // Wall standoffs (paku reklame)
  for (const [x, y] of [[25, 25], [300, 25], [575, 25], [25, 390], [575, 390], [25, 755], [300, 755], [575, 755]])
    cuts.push(circle(x, y, c.wallHoleD, 'wall', 'Lubang paku reklame ke dinding'));

  // Motherboard holes (all 12 so the plate takes ATX, mATX and ITX)
  const used = new Set(S.MB_FORMS[c.board].holes);
  for (const [k, [u, v]] of Object.entries(S.MB_HOLES)) {
    const [x, y] = mbXY(u, v);
    const forms = Object.entries(S.MB_FORMS).filter(([, f]) => f.holes.includes(k)).map(([, f]) => f.label).join('/');
    cuts.push(circle(x, y, S.M3_CLEAR, 'mb', `Standoff MB lubang ${k} (${forms})${used.has(k) ? '' : ' — tidak dipakai'}`));
  }

  // Rear wall: tab slots + T-nut screw holes
  const tabsY = [90, 265, 380, 620], tnutY = [200, 330, 400, 720];
  for (const y of tabsY) cuts.push(rrect(PANEL_IN - c.tBr - 0.15, y - 15.15, PANEL_IN + 0.15, y + 15.15, 0, 'tab', 'Slot tab panel belakang'));
  for (const y of tnutY) cuts.push(circle(PANEL_IN - c.tBr / 2, y, S.M3_CLEAR, 'tnut', 'Baut M3 ke panel belakang'));

  // PSU shelf
  const psuShelfTop = L.PSU_Y0;
  for (const [x0, x1] of [[105, 125], [175, 195]]) cuts.push(rrect(x0 - 0.15, psuShelfTop - c.tBr - 0.15, x1 + 0.15, psuShelfTop + 0.15, 0, 'tab', 'Slot tab dudukan PSU'));
  cuts.push(circle(150, psuShelfTop - c.tBr / 2, S.M3_CLEAR, 'tnut', 'Baut M3 ke dudukan PSU'));

  if (c.gpuMount === 'vertical') {
    const top = L.Y_RP - L.PCB_T - 5;
    for (const [x0, x1] of [[110, 130], [230, 250]]) cuts.push(rrect(x0 - 0.15, top - c.tBr - 0.15, x1 + 0.15, top + 0.15, 0, 'tab', 'Slot tab dudukan riser'));
    cuts.push(circle(180, top - c.tBr / 2, S.M3_CLEAR, 'tnut', 'Baut M3 ke dudukan riser'));
  } else {
    // Tongue slots for the bottom tongue of each PCIe bracket (it reaches below the board)
    const n = S.MB_FORMS[c.board].slots;
    const xT = L.XB - 0.4 * IN - S.TONGUE_FROM_EDGE;
    for (let k = 1; k <= n; k++) cuts.push(rrect(xT - 1.1, tongueY(k) - 6, xT + 1.1, tongueY(k) + 6, 0.5, 'tongue', `Celah lidah bracket PCIe slot ${k}`));
  }

  // Cable grommets
  cuts.push(rrect(330, 570, 352, 670, 11, 'grommet', 'Lubang kabel 24-pin'));
  cuts.push(rrect(100, 735, 200, 757, 11, 'grommet', 'Lubang kabel EPS CPU'));
  cuts.push(rrect(150, 378, 300, 398, 10, 'grommet', 'Lubang kabel header bawah / daya GPU'));
  cuts.push(rrect(285, 60, 307, 180, 11, 'grommet', 'Lubang kabel PSU'));
  cuts.push(rrect(330, 198, 410, 218, 10, 'grommet', 'Lubang kabel SATA'));
  cuts.push(circle(35, 690, c.buttonD, 'button', `Tombol power Ø${c.buttonD} mm`));

  // Radiator
  const rad = S.RADS[c.cooler];
  if (rad) {
    const f = S.FAN[rad.fan], hx = f.hole / 2;
    const centers = Array.from({ length: rad.count }, (_, i) => L.RAD_Y + (i - (rad.count - 1) / 2) * rad.fan);
    for (const cy of centers) for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const x = L.RAD_X + sx * hx, y = cy + sy * hx;
      cuts.push(slot(x, y - 3, x, y + 3, 4.4, 'rad', `Baut radiator/kipas ${rad.fan} mm (oval ±3)`));
    }
    const vx = rad.fan === 140 ? 56 : 46;
    const vy = (rad.count * rad.fan) / 2 - 10;
    cuts.push(...hexField(L.RAD_X - vx, L.RAD_Y - vy, L.RAD_X + vx, L.RAD_Y + vy, 10, 3, 'vent'));
  }

  // Drives
  if (c.hdd) {
    const x0 = 320, yTop = L.PSU_Y0 + S.HDD35.l;
    for (const r of S.HDD35.rows) for (const x of [x0 + 3.175, x0 + 3.175 + S.HDD35.across])
      cuts.push(circle(x, yTop - r, S.HDD35.holeD, 'hdd', 'HDD 3.5" (6-32)'));
  }
  for (let i = 0; i < c.ssd; i++) {
    const x0 = 432 + i * 80, yTop = 60 + S.SSD25.l;
    for (const r of S.SSD25.rows) for (const dx of [(S.SSD25.w - S.SSD25.across) / 2, (S.SSD25.w + S.SSD25.across) / 2])
      cuts.push(circle(x0 + dx, yTop - r, S.SSD25.holeD, 'ssd', `SSD 2.5" #${i + 1} (M3)`));
  }

  return {
    id: 'main', name: 'Plat Utama', desc: 'Plat dinding, semua komponen menempel di sini',
    thickness: c.tMain, outline, cuts,
    frame: frame([0, 0, -c.tMain], [1, 0, 0], [0, 1, 0], [0, 0, 1]), explode: [0, 0, -1],
  };
}

// ---------- Rear wall (perpendicular, like a tower's back panel) ----------
export const rwDepth = (c) => Math.ceil(Math.max(L.RW_D, c.gpuMount === 'vertical' ? vgpu(c).ear2 + 18 : zTab() + 14));

function rearWall(c) {
  const { RW_Y0: y0, RW_Y1: y1 } = L, d = rwDepth(c);
  const tabsY = [90, 265, 380, 620], tnutY = [200, 330, 400, 720];
  // Outline in (s = world Y, t = world Z), tabs drop into the main plate (t < 0)
  const pts = [[y0, 0]];
  for (const y of tabsY) pts.push([y - 15, 0], [y - 15, -c.tMain], [y + 15, -c.tMain], [y + 15, 0]);
  pts.push([y1, 0], [y1, d], [y0, d]);
  const outline = poly(withNotches(pts, tnutY.map((y) => ({ e: [y, 0], d: [0, 1], opt: { depth: 15 } }))), 'outline');
  const cuts = tnutY.map((y) => mark(y, 9, 'tslot', 'Slot mur M3 (T-nut) ke plat utama'));

  // I/O aperture (ATX spec), merged with slot 1 window in direct mode
  const io = { s0: L.YB + S.IO_APERTURE.u0 * IN, t0: ZBT + S.IO_APERTURE.aboveBoardTop };
  io.s1 = io.s0 + S.IO_APERTURE.w; io.t1 = io.t0 + S.IO_APERTURE.h;
  const zT = zTab();

  if (c.gpuMount === 'direct') {
    const n = S.MB_FORMS[c.board].slots, tb0 = 14, tb1 = zT - c.tBr - 3;
    for (let k = 2; k <= n; k++) cuts.push(rrect(pcbY(k) - 12, tb0, pcbY(k) - 0.5, tb1, 2, 'pcie', `Jendela port PCIe slot ${k}`));
    const b0 = pcbY(1) - 12, b1 = pcbY(1) - 0.5;
    cuts.push(poly([[b0, tb0], [b1, tb0], [b1, io.t0], [io.s1, io.t0], [io.s1, io.t1], [b1, io.t1], [b1, tb1], [b0, tb1]], 'io', 'Bukaan I/O motherboard + port PCIe slot 1'));
    // Flange ear slots (adjustable in Z)
    const fl = flangeSpan(c);
    for (const y of [fl.yTop - 7, fl.yBot + 7]) cuts.push(slot(y, zT - c.tBr / 2 - 3, y, zT - c.tBr / 2 + 3, S.M3_CLEAR, 'adj', 'Baut flens PCIe (oval, setel tinggi)'));
  } else {
    cuts.push(rrect(io.s0, io.t0, io.s1, io.t1, 1, 'io', 'Bukaan I/O motherboard (ATX 158.75 × 44.45)'));
    const v = vgpu(c);
    cuts.push(rrect(L.Y_RP - 2, v.win0, L.Y_RP + 100, v.win1, 2, 'pcie', 'Jendela port GPU vertikal'));
    for (const z of [v.ear1, v.ear2]) cuts.push(slot(v.yTab - c.tBr / 2 - 3, z, v.yTab - c.tBr / 2 + 3, z, S.M3_CLEAR, 'adj', 'Baut penahan bracket GPU (oval, setel tinggi)'));
  }

  // PSU: opening + 6-32 holes for both orientations
  cuts.push(rrect(L.PSU_Y0 + 12, L.PSU_Z0 + 12, L.PSU_Y0 + 138, L.PSU_Z0 + 74, 3, 'psu-open', 'Bukaan belakang PSU (inlet AC, saklar)'));
  for (const [x, y] of S.psuHolesBothWays())
    cuts.push(circle(L.PSU_Y0 + S.PSU.w - x, L.PSU_Z0 + y, S.PSU.holeD, 'psu', 'Baut PSU 6-32 UNC'));

  return {
    id: 'rear', name: 'Panel Belakang', desc: 'Tegak lurus plat utama: I/O, slot GPU, PSU',
    thickness: c.tBr, outline, cuts,
    frame: frame([PANEL_IN - c.tBr, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]), explode: [-1, 0, 0.3],
  };
}

// ---------- Shelves (lie in the X-Z plane, top surface at yTop) ----------
function shelf(c, id, name, desc, yTop, x0, x1, depth, tabs, tnutX, extraCuts = []) {
  const pts = [[x0, 0]];
  for (const [a, b] of tabs) pts.push([a, 0], [a, -c.tMain], [b, -c.tMain], [b, 0]);
  pts.push([x1, 0], [x1, depth - 6], [x1 - 6, depth], [x0 + 6, depth], [x0, depth - 6]);
  return {
    id, name, desc, thickness: c.tBr,
    outline: poly(withNotches(pts, [{ e: [tnutX, 0], d: [0, 1], opt: { depth: 15 } }]), 'outline'),
    cuts: [mark(tnutX, 9, 'tslot', 'Slot mur M3 (T-nut) ke plat utama'), ...extraCuts],
    frame: frame([0, yTop, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]), explode: [0, -0.4, 1],
  };
}

export function vgpu(c) {
  const nS = Math.ceil(c.gpuSlots);
  const br0 = L.Z_PCB - (S.SLOT_PITCH / 2 - S.BRACKET_FROM_PCB);  // bracket edge on the PCB back side
  const br1 = br0 + nS * S.SLOT_PITCH;
  return {
    nS, br0, br1,
    win0: L.Z_PCB + 0.5, win1: br1 - 3,
    ear1: br0 - 8, ear2: br1 + 8,
    yTab: L.Y_RP + S.TAB_ABOVE_BOARD,
    screwsZ: Array.from({ length: nS }, (_, i) => L.Z_PCB + S.BRACKET_FROM_PCB + i * S.SLOT_PITCH),
  };
}

function flangeSpan(c) {
  const n = S.MB_FORMS[c.board].slots;
  return { n, yTop: bracketY(1) + S.SLOT_PITCH / 2 + 14, yBot: bracketY(n) - S.SLOT_PITCH / 2 - 14 };
}

// Strip with ears at both ends; the ears touch the rear wall, the body leaves room for the bracket sheet metal.
function earStrip(a0, a1, ear, body, gap) {
  const X0 = PANEL_IN;
  return [[X0, a0], [X0 + body, a0], [X0 + body, a1], [X0, a1], [X0, a1 - ear], [X0 + gap, a1 - ear], [X0 + gap, a0 + ear], [X0, a0 + ear]];
}

function gpuParts(c) {
  const parts = [];
  if (c.gpuMount === 'vertical') {
    const v = vgpu(c);
    const a0 = v.ear1 - 6, a1 = v.ear2 + 6;
    const ears = [v.ear1, v.ear2];
    const cuts = [
      ...ears.map((z) => mark(PANEL_IN + 8, z, 'tslot', 'Slot mur M3 (T-nut) ke panel belakang')),
      ...v.screwsZ.map((z, i) => circle(PANEL_IN + S.TAB_SCREW_IN, z, S.M3_TAP, 'tap', `Tap M3: baut tab bracket GPU #${i + 1}`)),
    ];
    parts.push({
      id: 'gpuledge', name: 'Penahan Bracket GPU', desc: 'Tab bracket GPU (vertikal) bertumpu & dibaut di sini',
      thickness: c.tBr, outline: poly(withNotches(earStrip(a0, a1, 12, 16, 1.4), ears.map((z) => ({ e: [PANEL_IN, z], d: [1, 0], opt: { depth: 12, nutAt: 6.5 } }))), 'outline'), cuts,
      frame: frame([0, v.yTab, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]), explode: [0.3, 0.6, 1],
    });
    const top = L.Y_RP - L.PCB_T - 5;
    parts.push(shelf(c, 'riser', 'Dudukan Riser', 'Ujung female kabel riser PCIe dibaut di sini', top, 95, 265, 75,
      [[110, 130], [230, 250]], 180,
      [slot(108, L.Z_PCB, 252, L.Z_PCB, S.M3_CLEAR, 'adj', 'Slot baut riser (universal)'), slot(140, 62, 220, 62, 6, 'cable', 'Celah ties kabel')]));
  } else {
    const fl = flangeSpan(c), zT = zTab();
    const ears = [fl.yTop - 7, fl.yBot + 7];
    const cuts = ears.map((y) => mark(PANEL_IN + 8, y, 'tslot', 'Slot mur M3 (T-nut) ke panel belakang'));
    for (let k = 1; k <= fl.n; k++) cuts.push(circle(PANEL_IN + S.TAB_SCREW_IN, bracketY(k), S.M3_TAP, 'tap', `Tap M3: baut bracket PCIe slot ${k}`));
    parts.push({
      id: 'flange', name: 'Flens Slot PCIe', desc: 'Tab bracket kartu PCIe dibaut di sini (seperti casing tower)',
      thickness: c.tBr, outline: poly(withNotches(earStrip(fl.yBot, fl.yTop, 14, 16, 1.4), ears.map((y) => ({ e: [PANEL_IN, y], d: [1, 0], opt: { depth: 12, nutAt: 6.5 } }))), 'outline'), cuts,
      frame: frame([0, 0, zT - c.tBr], [1, 0, 0], [0, 1, 0], [0, 0, 1]), explode: [0.2, 0, 1],
    });
  }
  return parts;
}

export function build(cfg) {
  const c = { ...DEFAULTS, ...cfg };
  if (c.board === 'itx') c.gpuSlot = 1;
  c.gpuSlot = Math.min(c.gpuSlot, S.MB_FORMS[c.board].slots);
  const parts = [
    mainPlate(c), rearWall(c),
    shelf(c, 'psushelf', 'Dudukan PSU', 'Menahan berat PSU dari bawah', L.PSU_Y0, 95, 205, 70, [[105, 125], [175, 195]], 150),
    ...gpuParts(c),
  ];
  for (const p of parts) p.bbox = bounds([p.outline]);
  return { cfg: c, parts, bom: bom(c, parts), notes: notes(c) };
}

function count(parts, tag) { return parts.reduce((n, p) => n + p.cuts.filter((x) => x.tag === tag).length, 0); }

function bom(c, parts) {
  const nMb = S.MB_FORMS[c.board].holes.length;
  const rows = [
    ['Akrilik bening ' + c.tMain + ' mm', 'Plat utama ' + L.W + ' × ' + L.H + ' mm', 1],
    ['Akrilik bening ' + c.tBr + ' mm', 'Panel belakang + dudukan (lihat daftar part)', parts.length - 1],
    ['Spacer hex M3 F-F 10 mm', 'Standoff motherboard ' + S.MB_FORMS[c.board].label, nMb],
    ['Baut M3 × 12 (kepala dari belakang plat)', 'Mengikat spacer ke plat', nMb],
    ['Baut M3 × 6', 'Motherboard ke spacer', nMb],
    ['Baut M3 × 20 + mur M3', 'Sambungan T-nut plat utama ↔ panel/dudukan', count(parts, 'tnut')],
    ['Baut M3 × 16 + mur M3', 'Telinga flens/penahan GPU ke panel belakang', 2],
    ['Baut 6-32 UNC × 1/2"', 'PSU ke panel belakang', 4],
    ['Karet kaki 3 mm', 'Bantalan PSU', 4],
    ['Paku reklame Ø19 × ' + c.wallGap + ' mm', 'Plat ke dinding (lubang Ø' + c.wallHoleD + ')', 8],
    ['Fischer S6 + sekrup 4 × 40', 'Paku reklame ke tembok', 8],
    ['Push button metal Ø' + c.buttonD + ' (momentary)', 'Tombol power ke header F_PANEL', 1],
  ];
  if (c.gpuMount === 'vertical') {
    rows.push(['Kabel riser PCIe x16 (≥ 300 mm)', 'Motherboard ke GPU vertikal', 1]);
    rows.push(['Baut M3 × 10 + spacer M3 5 mm + mur', 'Ujung riser ke dudukan riser', 2]);
    rows.push(['Baut M3 × 6 (thumbscrew)', 'Tab bracket GPU (lubang di-tap M3)', vgpu(c).nS]);
  } else {
    rows.push(['Baut M3 × 6 (thumbscrew)', 'Tab bracket PCIe (lubang di-tap M3)', Math.ceil(c.gpuSlots)]);
  }
  const rad = S.RADS[c.cooler];
  if (rad) rows.push(['Spacer M3/M4 10 mm + baut ±25 mm', 'Radiator ' + rad.label + ' ke plat (ikuti ulir radiator)', rad.count * 4]);
  if (c.hdd) rows.push(['Baut 6-32 UNC × 1/2" + ring karet', 'HDD 3.5"', 4]);
  if (c.ssd) rows.push(['Baut M3 × 10', 'SSD 2.5"', 4 * c.ssd]);
  return rows;
}

function notes(c) {
  const n = [
    'Lubang motherboard, bukaan I/O, pola baut PSU, HDD dan kipas mengikuti dokumen standar (lihat panel Sumber).',
    'Plat utama punya 12 lubang standoff: pasang spacer hanya di lubang yang dipakai board kamu.',
    'Panel belakang setebal 8 mm terlalu tebal untuk menjepit I/O shield; pakai board dengan I/O shield terpasang, atau tanpa shield.',
    'Lubang "Tap M3" dibor Ø2.5 lalu di-tap M3. Slot T-nut memakai mur M3 biasa (5.5 mm).',
  ];
  if (c.gpuMount === 'direct') n.push('Posisi slot PCIe (Y) diturunkan dari posisi lidah bracket standar; tinggi tab (Z) adalah estimasi, jadi flens dipasang di lubang oval ±3 mm. Pasang kartu dulu, baru kencangkan flens.');
  else n.push('Pola lubang ujung riser beda tiap merek, jadi dudukan riser memakai slot panjang. Penahan bracket GPU dipasang di lubang oval ±3 mm: pasang GPU dulu, baru kencangkan.');
  if (S.RADS[c.cooler]) n.push('Lubang radiator dibuat oval ±3 mm karena jarak antar-kipas radiator sedikit beda antar-merek.');
  n.push('Ukur ulang paku reklame yang kamu beli: diameter ulir tutupnya menentukan lubang Ø' + c.wallHoleD + ' mm.');
  return n;
}
