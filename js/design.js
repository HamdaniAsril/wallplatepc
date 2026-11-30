// Turns a configuration into acrylic parts (2D cut geometry + 3D placement) and a BOM, on top of layout.js.
import * as S from './spec.js';
import { circle, rrect, slot, poly, hexField, mark, withNotches, bounds } from './geom.js';
import { t } from './i18n.js';
import { layout, K, PANEL_IN, ZBT, tongueY, pcbY, bracketY, zTab, vgpuZ } from './layout.js';

export { K, PANEL_IN, ZBT };
export const DEFAULTS = {
  board: 'atx', orient: 'portrait', mount: 'paku',
  gpuMount: 'vertical', gpuLen: 310, gpuHeight: 125, gpuSlots: 3, gpuSlot: 1,
  cooler: 'aio360', psuDepth: 160, hdd: true, ssd: 2,
  tMain: 8, tBr: 8, wallGap: 35, wallHoleD: 10, buttonD: 16,
};
const IN = S.IN;
const frame = (o, u, v, n) => ({ o, u, v, n });

// Pick n positions in [a0,a1], as evenly spread as `ok(c)` allows
function spread(a0, a1, n, ok) {
  const out = [], seg = (a1 - a0) / n;
  for (let i = 0; i < n; i++) {
    const ideal = a0 + seg * (i + 0.5);
    for (let d = 0; d <= seg / 2 + 60; d += 2) {
      const hit = [ideal - d, ideal + d].find((c) => c >= a0 && c <= a1 && ok(c, out));
      if (hit !== undefined) { out.push(hit); break; }
    }
  }
  return out.sort((a, b) => a - b);
}
const free = (c, half, intervals) => intervals.every(([f0, f1]) => c + half < f0 || c - half > f1);

// ---------- joints of the perpendicular walls (shared by main plate + wall parts) ----------
function wallJoints(s0, s1, tnutForbid, tabForbid) {
  const len = s1 - s0;
  const tnuts = spread(s0 + 16, s1 - 16, Math.max(2, Math.round(len / 180)), (x) => free(x, 3, tnutForbid));
  const tabs = spread(s0 + 20, s1 - 20, Math.max(2, Math.round(len / 170)), (x, got) =>
    free(x, 15, tabForbid) && tnuts.every((t) => Math.abs(t - x) > 22) && got.every((g) => Math.abs(g - x) > 40));
  return { tnuts, tabs };
}

function leftWallInfo(c, lo) {
  const io = { s0: lo.YB + S.IO_APERTURE.u0 * IN, t0: ZBT + S.IO_APERTURE.aboveBoardTop };
  io.s1 = io.s0 + S.IO_APERTURE.w; io.t1 = io.t0 + S.IO_APERTURE.h;
  const n = lo.f.slots;
  const tnutForbid = [[io.s0 - 6, io.s1 + 6]], tabForbid = [];
  if (c.gpuMount === 'direct') for (let k = 1; k <= n; k++) {
    tnutForbid.push([pcbY(lo, k) - 18, pcbY(lo, k) + 6]);
    tabForbid.push([tongueY(lo, k) - 9, tongueY(lo, k) + 9]);
  }
  if (lo.psu.side === 'left') tnutForbid.push([lo.psu.y0 - 4, lo.psu.y1 + 4]);
  return { io, ...wallJoints(lo.leftWall.y0, lo.leftWall.y1, tnutForbid, tabForbid) };
}

function psuPanelJoints(lo) {
  const { y0, y1 } = lo.psuPanel;
  return { tnuts: [y0 + 11, y1 - 11], tabs: [y0 + 60, y1 - 60] };
}

function flangeSpan(lo) {
  const n = lo.f.slots;
  return { n, yTop: bracketY(lo, 1) + S.SLOT_PITCH / 2 + 14, yBot: bracketY(lo, n) - S.SLOT_PITCH / 2 - 14 };
}

function driveHoles(d, spec, orient, tag, note) {
  const across = [(spec.w - spec.across) / 2, (spec.w + spec.across) / 2];
  const out = [];
  for (const r of spec.rows) for (const a of across)
    out.push(orient === 'v' ? circle(d.x0 + a, d.y1 - r, spec.holeD, tag, note) : circle(d.x0 + r, d.y0 + a, spec.holeD, tag, note));
  return out;
}

// ---------- Main plate ----------
function mainPlate(c, lo, lw) {
  const { W, H } = lo;
  const cuts = [];
  for (const [x, y] of lo.mounts) cuts.push(c.mount === 'hollow'
    ? circle(x, y, 5.5, 'frame', t('Baut M5 ke rangka hollow (rivnut)'))
    : circle(x, y, c.wallHoleD, 'wall', t('Lubang paku reklame ke dinding')));

  for (const k of lo.f.holes) {
    const [u, v] = S.MB_HOLES[k];
    cuts.push(circle(K.XB + v * IN, lo.YB + u * IN, S.M3_CLEAR, 'mb', t('Standoff motherboard lubang {k} ({form})', { k, form: lo.f.label })));
  }
  const wallSlots = (x0, x1, j, what) => {
    for (const y of j.tabs) cuts.push(rrect(x0 - 0.15, y - 15.15, x1 + 0.15, y + 15.15, 0, 'tab', t('Slot tab {what}', { what })));
    for (const y of j.tnuts) cuts.push(circle((x0 + x1) / 2, y, S.M3_CLEAR, 'tnut', t('Baut M3 ke {what}', { what })));
  };
  wallSlots(PANEL_IN - c.tBr, PANEL_IN, lw, t('panel belakang'));
  if (lo.psuPanel) wallSlots(lo.psu.x1, lo.psu.x1 + c.tBr, psuPanelJoints(lo), t('panel PSU'));

  const shelfSlots = (sh, what) => {
    const top = sh.yTop;
    for (const [a, b] of [[sh.x0 + 10, sh.x0 + 30], [sh.x1 - 30, sh.x1 - 10]]) cuts.push(rrect(a - 0.15, top - c.tBr - 0.15, b + 0.15, top + 0.15, 0, 'tab', t('Slot tab {what}', { what })));
    cuts.push(circle((sh.x0 + sh.x1) / 2, top - c.tBr / 2, S.M3_CLEAR, 'tnut', t('Baut M3 ke {what}', { what })));
  };
  shelfSlots(lo.psuShelf, t('dudukan PSU'));
  if (c.gpuMount === 'vertical') shelfSlots(lo.riser, t('dudukan riser'));
  else {
    const xT = K.XB - 0.4 * IN - S.TONGUE_FROM_EDGE;
    for (let k = 1; k <= lo.f.slots; k++) cuts.push(rrect(xT - 1.1, tongueY(lo, k) - 6, xT + 1.1, tongueY(lo, k) + 6, 0.5, 'tongue', t('Celah lidah bracket PCIe slot {k}', { k })));
  }
  for (const g of lo.grommets) cuts.push(rrect(g.x0, g.y0, g.x1, g.y1, g.r, 'grommet', t(g.note)));
  cuts.push(circle(lo.button.x, lo.button.y, c.buttonD, 'button', t('Tombol power Ø{d} mm', { d: c.buttonD })));

  if (lo.rad) {
    const rad = lo.rad.def, f = S.FAN[rad.fan], hx = f.hole / 2;
    for (let i = 0; i < rad.count; i++) {
      const cy = lo.rad.cy + (i - (rad.count - 1) / 2) * rad.fan;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const x = lo.rad.cx + sx * hx, y = cy + sy * hx;
        cuts.push(slot(x, y - 3, x, y + 3, 4.4, 'rad', t('Baut radiator/kipas {fan} mm (oval ±3)', { fan: rad.fan })));
      }
    }
    const vx = rad.fan === 140 ? 56 : 46, vy = (rad.count * rad.fan) / 2 - 10;
    cuts.push(...hexField(lo.rad.cx - vx, lo.rad.cy - vy, lo.rad.cx + vx, lo.rad.cy + vy, 10, 3, 'vent'));
  }
  const dr = lo.drives;
  if (dr.hdd) cuts.push(...driveHoles(dr.hdd, S.HDD35, dr.hdd.orient || dr.orient, 'hdd', 'HDD 3.5" (6-32)'));
  dr.ssd.forEach((d, i) => cuts.push(...driveHoles(d, S.SSD25, d.orient || dr.orient, 'ssd', `SSD 2.5" #${i + 1} (M3)`)));

  return {
    id: 'main', name: t('Plat Utama'), desc: c.mount === 'hollow' ? t('Dibaut ke rangka besi hollow di belakangnya') : t('Ditempel ke dinding dengan paku reklame'),
    thickness: c.tMain, outline: rrect(0, 0, W, H, 15, 'outline'), cuts,
    frame: frame([0, 0, -c.tMain], [1, 0, 0], [0, 1, 0], [0, 0, 1]), explode: [0, 0, -1],
  };
}

// ---------- Perpendicular wall in the Y-Z plane ----------
function wallOutline(c, s0, s1, d, j) {
  const pts = [[s0, 0]];
  for (const y of j.tabs) pts.push([y - 15, 0], [y - 15, -c.tMain], [y + 15, -c.tMain], [y + 15, 0]);
  pts.push([s1, 0], [s1, d], [s0, d]);
  return poly(withNotches(pts, j.tnuts.map((y) => ({ e: [y, 0], d: [0, 1], opt: { depth: 15 } }))), 'outline');
}

function psuCuts(lo, side) {
  const p = lo.psu, cuts = [rrect(p.y0 + 12, p.z0 + 12, p.y0 + 138, p.z0 + 74, 3, 'psu-open', t('Bukaan belakang PSU (inlet AC, saklar)'))];
  for (const [x, y] of S.psuHolesBothWays()) cuts.push(circle(side === 'left' ? p.y1 - x : p.y0 + x, p.z0 + y, S.PSU.holeD, 'psu', t('Baut PSU 6-32 UNC')));
  return cuts;
}

// Height of the tallest thing in front of the main plate
export function frontHeight(c) {
  const cool = S.AIR_COOLERS[c.cooler] ? ZBT + 6 + S.AIR_COOLERS[c.cooler].h : 62;
  const gpu = c.gpuMount === 'direct' ? ZBT + 3 + c.gpuHeight : K.Z_PCB + c.gpuSlots * S.SLOT_PITCH;
  return Math.max(cool, gpu, K.PSU_Z0 + S.PSU.h);
}
// The rear wall is as deep as the tallest component, so nothing sticks out past the case outline
export const rwDepth = (c) => Math.ceil(Math.max(130, frontHeight(c) + 6, c.gpuMount === 'vertical' ? vgpuZ(c).ear2 + 18 : zTab() + 14));

function leftWall(c, lo, lw) {
  const d = rwDepth(c), { io } = lw, zT = zTab();
  const cuts = lw.tnuts.map((y) => mark(y, 9, 'tslot', t('Slot mur M3 (T-nut) ke plat utama')));
  if (c.gpuMount === 'direct') {
    const n = lo.f.slots, tb0 = 14, tb1 = zT - c.tBr - 3;
    for (let k = 2; k <= n; k++) cuts.push(rrect(pcbY(lo, k) - 12, tb0, pcbY(lo, k) - 0.5, tb1, 2, 'pcie', t('Jendela port PCIe slot {k}', { k })));
    const b0 = pcbY(lo, 1) - 12, b1 = pcbY(lo, 1) - 0.5;
    cuts.push(poly([[b0, tb0], [b1, tb0], [b1, io.t0], [io.s1, io.t0], [io.s1, io.t1], [b1, io.t1], [b1, tb1], [b0, tb1]], 'io', t('Bukaan I/O motherboard + port PCIe slot 1')));
    const fl = flangeSpan(lo);
    for (const y of [fl.yTop - 7, fl.yBot + 7]) cuts.push(slot(y, zT - c.tBr / 2 - 3, y, zT - c.tBr / 2 + 3, S.M3_CLEAR, 'adj', t('Baut flens PCIe (oval, setel tinggi)')));
  } else {
    cuts.push(rrect(io.s0, io.t0, io.s1, io.t1, 1, 'io', t('Bukaan I/O motherboard (ATX 158.75 × 44.45)')));
    const v = vgpuZ(c), yRP = lo.gpu.yRP, yTab = lo.gpu.yTab;
    cuts.push(rrect(yRP - 2, v.win0, yRP + 100, v.win1, 2, 'pcie', t('Jendela port GPU vertikal')));
    for (const z of [v.ear1, v.ear2]) cuts.push(slot(yTab - c.tBr / 2 - 3, z, yTab - c.tBr / 2 + 3, z, S.M3_CLEAR, 'adj', t('Baut penahan bracket GPU (oval, setel tinggi)')));
  }
  if (lo.psu.side === 'left') cuts.push(...psuCuts(lo, 'left'));
  return {
    id: 'rear', name: t('Panel Belakang'), desc: lo.psu.side === 'left' ? t('Tegak lurus plat utama: I/O, slot GPU, PSU') : t('Tegak lurus plat utama: I/O dan slot GPU'),
    thickness: c.tBr, outline: wallOutline(c, lo.leftWall.y0, lo.leftWall.y1, d, lw), cuts,
    frame: frame([PANEL_IN - c.tBr, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]), explode: [-1, 0, 0.3],
  };
}

function psuPanel(c, lo) {
  const j = psuPanelJoints(lo);
  return {
    id: 'psupanel', name: t('Panel PSU'), desc: t('Tegak lurus plat utama, sisi belakang PSU dibaut di sini'),
    thickness: c.tBr, outline: wallOutline(c, lo.psuPanel.y0, lo.psuPanel.y1, 100, j),
    cuts: [...j.tnuts.map((y) => mark(y, 9, 'tslot', t('Slot mur M3 (T-nut) ke plat utama'))), ...psuCuts(lo, 'right')],
    frame: frame([lo.psu.x1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]), explode: [1, 0, 0.3],
  };
}

// ---------- Shelves (X-Z plane, top surface at yTop) ----------
function shelf(c, id, name, desc, sh, depth, extraCuts = []) {
  const { x0, x1 } = sh, tn = (x0 + x1) / 2;
  const pts = [[x0, 0], [x0 + 10, 0], [x0 + 10, -c.tMain], [x0 + 30, -c.tMain], [x0 + 30, 0],
    [x1 - 30, 0], [x1 - 30, -c.tMain], [x1 - 10, -c.tMain], [x1 - 10, 0],
    [x1, 0], [x1, depth - 6], [x1 - 6, depth], [x0 + 6, depth], [x0, depth - 6]];
  return {
    id, name, desc, thickness: c.tBr,
    outline: poly(withNotches(pts, [{ e: [tn, 0], d: [0, 1], opt: { depth: 15 } }]), 'outline'),
    cuts: [mark(tn, 9, 'tslot', t('Slot mur M3 (T-nut) ke plat utama')), ...extraCuts],
    frame: frame([0, sh.yTop, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]), explode: [0, -0.4, 1],
  };
}

function earStrip(a0, a1, ear, body, gap) {
  const X0 = PANEL_IN;
  return [[X0, a0], [X0 + body, a0], [X0 + body, a1], [X0, a1], [X0, a1 - ear], [X0 + gap, a1 - ear], [X0 + gap, a0 + ear], [X0, a0 + ear]];
}

function gpuParts(c, lo) {
  if (c.gpuMount === 'vertical') {
    const v = vgpuZ(c), ears = [v.ear1, v.ear2];
    const ledge = {
      id: 'gpuledge', name: t('Penahan Bracket GPU'), desc: t('Tab bracket GPU (vertikal) bertumpu & dibaut di sini'), thickness: c.tBr,
      outline: poly(withNotches(earStrip(v.ear1 - 6, v.ear2 + 6, 12, 16, 1.4), ears.map((z) => ({ e: [PANEL_IN, z], d: [1, 0], opt: { depth: 12, nutAt: 6.5 } }))), 'outline'),
      cuts: [
        ...ears.map((z) => mark(PANEL_IN + 8, z, 'tslot', t('Slot mur M3 (T-nut) ke panel belakang'))),
        ...v.screwsZ.map((z, i) => circle(PANEL_IN + S.TAB_SCREW_IN, z, S.M3_TAP, 'tap', t('Tap M3: baut tab bracket GPU #{n}', { n: i + 1 }))),
      ],
      frame: frame([0, lo.gpu.yTab, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]), explode: [0.3, 0.6, 1],
    };
    const r = lo.riser;
    const riser = shelf(c, 'riser', t('Dudukan Riser'), t('Ujung female kabel riser PCIe dibaut di sini'), r, 75, [
      slot(r.x0 + 13, K.Z_PCB, r.x1 - 13, K.Z_PCB, S.M3_CLEAR, 'adj', t('Slot baut riser (universal)')),
      slot(r.x0 + 45, 62, r.x1 - 45, 62, 6, 'cable', t('Celah ties kabel')),
    ]);
    return [ledge, riser];
  }
  const fl = flangeSpan(lo), zT = zTab(), ears = [fl.yTop - 7, fl.yBot + 7];
  const cuts = ears.map((y) => mark(PANEL_IN + 8, y, 'tslot', t('Slot mur M3 (T-nut) ke panel belakang')));
  for (let k = 1; k <= fl.n; k++) cuts.push(circle(PANEL_IN + S.TAB_SCREW_IN, bracketY(lo, k), S.M3_TAP, 'tap', t('Tap M3: baut bracket PCIe slot {k}', { k })));
  return [{
    id: 'flange', name: t('Flens Slot PCIe'), desc: t('Tab bracket kartu PCIe dibaut di sini (seperti casing tower)'), thickness: c.tBr,
    outline: poly(withNotches(earStrip(fl.yBot, fl.yTop, 14, 16, 1.4), ears.map((y) => ({ e: [PANEL_IN, y], d: [1, 0], opt: { depth: 12, nutAt: 6.5 } }))), 'outline'),
    cuts, frame: frame([0, 0, zT - c.tBr], [1, 0, 0], [0, 1, 0], [0, 0, 1]), explode: [0.2, 0, 1],
  }];
}

export function build(cfg) {
  const c = { ...DEFAULTS, ...cfg };
  if (c.board === 'itx') c.gpuSlot = 1;
  c.gpuSlot = Math.min(c.gpuSlot, S.MB_FORMS[c.board].slots);
  const lo = layout(c);
  const lw = leftWallInfo(c, lo);
  const parts = [
    mainPlate(c, lo, lw), leftWall(c, lo, lw),
    ...(lo.psuPanel ? [psuPanel(c, lo)] : []),
    shelf(c, 'psushelf', t('Dudukan PSU'), t('Menahan berat PSU dari bawah'), lo.psuShelf, 70),
    ...gpuParts(c, lo),
  ];
  for (const p of parts) p.bbox = bounds([p.outline]);
  return { cfg: c, lo, parts, bom: bom(c, lo, parts), notes: notes(c, lo) };
}

const count = (parts, tag) => parts.reduce((n, p) => n + p.cuts.filter((x) => x.tag === tag).length, 0);

function bom(c, lo, parts) {
  const nMb = lo.f.holes.length;
  const rows = [
    [t('Akrilik bening {t} mm', { t: c.tMain }), t('Plat utama {w} × {h} mm', { w: lo.W, h: lo.H }), 1],
    [t('Akrilik bening {t} mm', { t: c.tBr }), t('Panel + dudukan (lihat tab Plat)'), parts.length - 1],
    [t('Spacer hex M3 F-F 10 mm'), t('Standoff motherboard {form}', { form: lo.f.label }), nMb],
    [t('Baut M3 × 12'), t('Spacer ke plat (dari belakang)'), nMb],
    [t('Baut M3 × 6'), t('Motherboard ke spacer'), nMb],
    [t('Baut M3 × 20 + mur M3'), t('Sambungan T-nut plat utama ↔ panel/dudukan'), count(parts, 'tnut')],
    [t('Baut M3 × 16 + mur M3'), t('Telinga flens/penahan GPU ke panel belakang'), 2],
    [t('Baut 6-32 UNC × 1/2"'), t('PSU ke panel'), 4],
    [t('Karet kaki 3 mm'), t('Bantalan PSU'), 4],
    [t('Push button metal Ø{d} (momentary)', { d: c.buttonD }), t('Tombol power ke header F_PANEL'), 1],
  ];
  if (c.mount === 'hollow') {
    const f = lo.frame;
    rows.push([t('Besi hollow 20 × 40, tebal 1.2 mm'), t('Rangka: 2 × {a} mm + 2 × {b} mm (sisi 40 tegak ke dinding)', { a: Math.round(f[0].len), b: Math.round(f[2].len) }), 4]);
    rows.push([t('Rivnut M5 + baut M5 × 16 + ring'), t('Plat utama ke rangka hollow (lubang besi Ø7)'), lo.mounts.length]);
    rows.push([t('Fischer S8 + sekrup 5 × 60'), t('Rangka hollow ke tembok (lewat sisi belakang)'), lo.H > 650 ? 6 : 4]);
    rows.push([t('Las / siku L 40 mm + sekrup'), t('Sambungan sudut rangka'), 4]);
  } else {
    rows.push([t('Paku reklame Ø19 × {g} mm', { g: c.wallGap }), t('Plat ke dinding (lubang Ø{d})', { d: c.wallHoleD }), lo.mounts.length]);
    rows.push([t('Fischer S6 + sekrup 4 × 40'), t('Paku reklame ke tembok'), lo.mounts.length]);
  }
  if (c.gpuMount === 'vertical') {
    rows.push([t('Kabel riser PCIe x16 (≥ 250 mm)'), t('Motherboard ke GPU vertikal'), 1]);
    rows.push([t('Baut M3 × 10 + spacer M3 5 mm + mur'), t('Ujung riser ke dudukan riser'), 2]);
    rows.push([t('Baut M3 × 6 (thumbscrew)'), t('Tab bracket GPU (lubang di-tap M3)'), vgpuZ(c).nS]);
  } else rows.push([t('Baut M3 × 6 (thumbscrew)'), t('Tab bracket PCIe (lubang di-tap M3)'), Math.ceil(c.gpuSlots)]);
  if (lo.rad) rows.push([t('Spacer M3/M4 10 mm + baut ±25 mm'), t('Radiator {r} ke plat (ikuti ulir radiator)', { r: lo.rad.def.label }), lo.rad.def.count * 4]);
  if (c.hdd) rows.push([t('Baut 6-32 UNC × 1/2" + ring karet'), 'HDD 3.5"', 4]);
  if (c.ssd) rows.push([t('Baut M3 × 10'), 'SSD 2.5"', 4 * c.ssd]);
  return rows;
}

function notes(c, lo) {
  const n = [
    t('Lubang motherboard, bukaan I/O, pola baut PSU, HDD dan kipas mengikuti dokumen standar (lihat Sumber).'),
    t('Lubang standoff mengikuti {form} (lubang {holes}). Ganti tipe board, plat dan layout dihitung ulang.', { form: lo.f.label, holes: lo.f.holes.join(', ') }),
    t('Ukuran plat dihitung dari hardware yang dipilih ({w} × {h} mm). Ganti motherboard, GPU, pendingin atau PSU, layout dan ukuran plat ikut berubah.', { w: lo.W, h: lo.H }),
    t('Panel belakang setebal 8 mm terlalu tebal untuk menjepit I/O shield; pakai board dengan I/O shield terpasang, atau tanpa shield.'),
    t('Lubang "Tap M3" dibor Ø2.5 lalu di-tap M3. Slot T-nut memakai mur M3 biasa (5.5 mm).'),
  ];
  if (c.gpuMount === 'direct') n.push(t('Posisi slot PCIe (Y) diturunkan dari posisi lidah bracket standar; tinggi tab (Z) adalah estimasi, jadi flens dipasang di lubang oval ±3 mm. Pasang kartu dulu, baru kencangkan flens.'));
  else n.push(t('Pola lubang ujung riser beda tiap merek, jadi dudukan riser memakai slot panjang. Penahan bracket GPU dipasang di lubang oval ±3 mm: pasang GPU dulu, baru kencangkan.'));
  if (lo.rad) n.push(t('Lubang radiator dibuat oval ±3 mm karena jarak antar-kipas radiator sedikit beda antar-merek.'));
  if (c.mount === 'hollow') n.push(t('Rangka hollow 20 × 40 berjarak 15 mm dari tepi plat, jadi tidak terlihat dari samping. Bor besi Ø7 untuk rivnut tepat di belakang setiap lubang M5 plat (pakai plat sebagai mal). Lubang ke tembok dibor di sisi belakang hollow kiri dan kanan.'));
  else n.push(t('Ukur ulang paku reklame yang kamu beli: diameter ulir tutupnya menentukan lubang Ø{d} mm.', { d: c.wallHoleD }));
  return n;
}
