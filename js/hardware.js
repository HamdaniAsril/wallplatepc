// Simplified 3D models of the PC hardware, placed from the same numbers as the acrylic parts.
import * as THREE from 'three';
import * as S from './spec.js';
import { K, PANEL_IN, ZBT, mbXY, pcbY, zTab, vgpuZ } from './layout.js';

const IN = S.IN;
const M = {
  pcb: new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: 0.75, metalness: 0.15 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.6, metalness: 0.35 }),
  black: new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.8, metalness: 0.1 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.35, metalness: 0.85 }),
  gun: new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.45, metalness: 0.7 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc8a24a, roughness: 0.35, metalness: 0.9 }),
  ram: new THREE.MeshStandardMaterial({ color: 0x2f3540, roughness: 0.5, metalness: 0.5 }),
  white: new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.6 }),
  fan: new THREE.MeshStandardMaterial({ color: 0x1c1f23, roughness: 0.55, metalness: 0.2 }),
  blade: new THREE.MeshStandardMaterial({ color: 0x30343a, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide }),
  accent: new THREE.MeshStandardMaterial({ color: 0x5fd4ff, emissive: 0x2a9fd6, emissiveIntensity: 0.9, roughness: 0.3 }),
  label: new THREE.MeshStandardMaterial({ color: 0x8a8f98, roughness: 0.5, metalness: 0.3 }),
};
export const hwMaterials = M;

// Axis-aligned box from world min/max corners
function box(x0, x1, y0, y1, z0, z1, mat) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  const m = new THREE.Mesh(g, mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Cylinder along an axis ('x' | 'y' | 'z')
function cyl(r, h, axis, x, y, z, mat, seg = 32) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}

// A fan facing +axis: square frame, hub, blades
function fan(size, thick, center, axis) {
  const g = new THREE.Group();
  const s = size, t = thick;
  g.add(box(-s / 2, s / 2, -s / 2, s / 2, 0, t, M.fan));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(s * 0.46, 1.6, 8, 48), M.accent);
  ring.position.z = t + 0.4; g.add(ring);
  const hub = cyl(s * 0.16, 2, 'z', 0, 0, t + 1, M.blade); g.add(hub);
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.3, s * 0.12), M.blade);
    const a = (i / 7) * Math.PI * 2;
    b.position.set(Math.cos(a) * s * 0.29, Math.sin(a) * s * 0.29, t + 0.6);
    b.rotation.z = a; b.rotation.x = 0.35; g.add(b);
  }
  // orient: local +z -> axis
  const dir = { '+z': [0, 0, 0], '-z': [Math.PI, 0, 0], '+x': [0, Math.PI / 2, 0], '-x': [0, -Math.PI / 2, 0], '-y': [Math.PI / 2, 0, 0], '+y': [-Math.PI / 2, 0, 0] }[axis];
  g.rotation.set(...dir);
  g.position.set(...center);
  return g;
}

function motherboard(c, lo) {
  const g = new THREE.Group(); g.name = 'motherboard';
  const f = lo.f;
  const [xa, ya] = mbXY(lo, f.u[0], f.v[0]), [xb, yb] = mbXY(lo, f.u[1], f.v[1]);
  const z0 = K.SO_H, z1 = z0 + K.PCB_T;
  g.add(box(xa, xb, ya, yb, z0, z1, M.pcb));
  for (const k of f.holes) {
    const [x, y] = mbXY(lo, ...S.MB_HOLES[k]);
    g.add(cyl(3.18, K.SO_H, 'z', x, y, K.SO_H / 2, M.brass, 6));
    g.add(cyl(2.8, 1.6, 'z', x, y, z1 + 0.8, M.metal, 16));
  }
  const B = (u0, u1, v0, v1, h, mat, zb = z1) => {
    const [x0, y0] = mbXY(lo, u0, v0), [x1, y1] = mbXY(lo, u1, v1);
    return box(x0, x1, y0, y1, zb, zb + h, mat);
  };
  const clipU = (u) => Math.max(f.u[0] + 0.05, Math.min(f.u[1] - 0.05, u));
  const clipV = (v) => Math.max(f.v[0] + 0.05, Math.min(f.v[1] - 0.05, v));
  // I/O block, VRM heatsinks, socket
  g.add(B(2.2, 8.15, -0.45, 0.75, 38, M.gun));
  g.add(B(3.7, 7.9, 0.85, 1.55, 26, M.gun));
  g.add(B(7.35, 7.95, 1.6, 4.4, 22, M.gun));
  g.add(B(4.1, 5.9, 2.2, 4.0, 5, M.metal));
  // RAM
  const nRam = c.board === 'itx' ? 2 : 4;
  for (let i = 0; i < nRam; i++) {
    const v = 5.15 + i * 0.33;
    g.add(B(2.75, 7.95, v, v + 0.25, 34, M.ram));
    g.add(B(2.75, 7.95, v + 0.02, v + 0.23, 2.5, M.accent, z1 + 34));
  }
  // 24-pin, chipset
  g.add(B(5.2, 6.4, clipV(8.82), clipV(9.15), 13, M.white));
  if (c.board !== 'itx') g.add(B(0.4, 1.6, 6.3, 7.7, 9, M.gun));
  // PCIe slots
  for (let k = 1; k <= f.slots; k++) {
    const y = pcbY(lo, k), [x0] = mbXY(lo, 0, 0.95), x1 = x0 + 89;
    g.add(box(x0, Math.min(x1, mbXY(lo, 0, clipV(f.v[1]))[0]), y - 3.8, y + 3.8, z1, z1 + 11, k === c.gpuSlot ? M.metal : M.black));
  }
  return g;
}

function cooler(c, lo) {
  const g = new THREE.Group(); g.name = 'cooler';
  const [cx, cy] = mbXY(lo, 5.0, 3.1), zb = ZBT + 6;
  const rad = lo.rad && lo.rad.def;
  if (!rad) {
    g.add(box(cx - 25, cx + 25, cy - 62, cy + 62, zb + 4, zb + 158, M.metal));
    g.add(cyl(4, 150, 'z', cx - 10, cy, zb + 80, M.brass, 12));
    g.add(fan(120, 25, [cx + 27, cy, zb + 90], '+x'));
    return g;
  }
  g.add(cyl(30, 22, 'z', cx, cy, zb + 11, M.dark, 40));
  g.add(cyl(26, 1.5, 'z', cx, cy, zb + 22.8, M.accent, 40));
  const RX = lo.rad.cx, RY = lo.rad.cy;
  const x0 = RX - rad.w / 2, x1 = RX + rad.w / 2, y0 = RY - rad.len / 2, y1 = RY + rad.len / 2;
  g.add(box(x0, x1, y0 + 18, y1 - 18, 10, 10 + rad.t, M.dark));
  g.add(box(x0 - 2, x1 + 2, y0, y0 + 18, 10, 10 + rad.t + 4, M.black));
  g.add(box(x0 - 2, x1 + 2, y1 - 18, y1, 10, 10 + rad.t + 4, M.black));
  for (let i = 0; i < rad.count; i++) {
    const fy = RY + (i - (rad.count - 1) / 2) * rad.fan;
    g.add(fan(rad.fan, 25, [RX, fy, 10 + rad.t], '+z'));
  }
  // Two hoses from the top end tank to the pump
  for (const off of [-14, 14]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(RX + off, y1 - 9, 10 + rad.t / 2),
      new THREE.Vector3(RX + off, y1 + 22, 45),
      new THREE.Vector3((RX + cx) / 2, Math.max(y1, cy) + 10, 70 + off),
      new THREE.Vector3(cx + 40, cy + 30 + off, zb + 30),
      new THREE.Vector3(cx + 18, cy + off, zb + 16),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 5.5, 10, false), M.black));
  }
  return g;
}

function gpu(c, lo) {
  const g = new THREE.Group(); g.name = 'gpu';
  const P = PANEL_IN, Lc = c.gpuLen, Hc = c.gpuHeight;
  const thick = c.gpuSlots * S.SLOT_PITCH - 4;
  const nFans = Lc >= 285 ? 3 : 2;
  if (c.gpuMount === 'vertical') {
    const v = vgpuZ(c), zp = K.Z_PCB, yRP = lo.gpu.yRP, yf = yRP + 3, yTab = lo.gpu.yTab;
    g.add(box(P + 1, P + Lc, yf, yf + Hc, zp - 0.8, zp + 0.8, M.pcb));
    g.add(box(P + 2, P + Lc, yf + 2, yf + Hc, zp - 3.8, zp - 0.8, M.gun));
    g.add(box(P + 4, P + Lc, yf + 4, yf + Hc - 2, zp + 0.8, zp + thick, M.dark));
    const fd = Math.min(Hc - 18, 98), step = (Lc - 20) / nFans;
    for (let i = 0; i < nFans; i++) g.add(fan(fd, 3, [P + 14 + step * (i + 0.5), yf + Hc / 2 + 2, zp + thick - 2], '+z'));
    g.add(box(P + 6, P + Lc - 6, yf + Hc - 1, yf + Hc + 0.5, zp + 4, zp + thick - 4, M.accent));
    // bracket + tab
    g.add(box(P, P + 0.9, yRP - 15, yTab + 0.9, v.br0, v.br1, M.metal));
    g.add(box(P, P + 11.4, yTab, yTab + 0.9, v.br0, v.br1, M.metal));
    // riser end + ribbon
    const rx0 = P + 40, rx1 = P + 135;
    g.add(box(rx0 - 8, rx1 + 8, yRP - K.PCB_T, yRP, zp - 14, zp + 14, M.pcb));
    g.add(box(rx0, rx1, yRP, yRP + 11, zp - 4, zp + 4, M.black));
    const [sx] = mbXY(lo, 0, 2.4), sy = pcbY(lo, c.gpuSlot), sz = ZBT + 11;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx1 + 6, yRP - 1, zp - 16),
      new THREE.Vector3(rx1 + 40, yRP + 20, 14),
      new THREE.Vector3(sx + 20, (yRP + sy) / 2, 12),
      new THREE.Vector3(sx, sy - 30, sz + 4),
      new THREE.Vector3(sx, sy, sz + 2),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 3.2, 6, false), M.black));
  } else {
    const yp = pcbY(lo, c.gpuSlot), z0 = ZBT + 3, zt = zTab();
    const nS = Math.ceil(c.gpuSlots);
    g.add(box(P + 1, P + Lc, yp - 0.8, yp + 0.8, z0, z0 + Hc, M.pcb));
    g.add(box(P + 2, P + Lc, yp + 0.8, yp + 3.8, z0 + 2, z0 + Hc, M.gun));
    g.add(box(P + 4, P + Lc, yp - thick, yp - 0.8, z0 + 4, z0 + Hc - 2, M.dark));
    const fd = Math.min(Hc - 18, 98), step = (Lc - 20) / nFans;
    for (let i = 0; i < nFans; i++) g.add(fan(fd, 3, [P + 14 + step * (i + 0.5), yp - thick + 2, z0 + Hc / 2 + 2], '-y'));
    g.add(box(P + 6, P + Lc - 6, yp - thick + 4, yp - 4, z0 + Hc - 1, z0 + Hc + 0.5, M.accent));
    const by1 = yp + 2.1, by0 = by1 - nS * S.SLOT_PITCH + 1.9;
    g.add(box(P, P + 0.9, by0, by1, ZBT - 15, zt + 0.9, M.metal));
    g.add(box(P, P + 11.4, by0, by1, zt, zt + 0.9, M.metal));
  }
  return g;
}

function psu(c, lo) {
  const g = new THREE.Group(); g.name = 'psu';
  const p = lo.psu, z0 = p.z0, z1 = z0 + S.PSU.h, D = p.x1 - p.x0;
  const rearX = p.side === 'left' ? p.x0 : p.x1, frontX = p.side === 'left' ? p.x1 : p.x0, s = p.side === 'left' ? 1 : -1;
  g.add(box(p.x0, p.x1, p.y0, p.y1, z0, z1, M.black));
  g.add(fan(120, 1.5, [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, z1], '+z'));
  g.add(box(rearX - 0.5 * s, rearX + 0.2 * s, p.y0 + 20, p.y0 + 52, z0 + 20, z0 + 44, M.dark));
  g.add(box(frontX - 0.2 * s, frontX + 0.5 * s, p.y0 + 15, p.y1 - 15, z0 + 15, z1 - 15, M.gun));
  for (const [x, y] of [[p.x0 + 15, p.y0 + 15], [p.x1 - 15, p.y0 + 15], [p.x0 + 15, p.y1 - 15], [p.x1 - 15, p.y1 - 15]])
    g.add(cyl(6, 3, 'z', x, y, 1.5, M.black, 16));
  return g;
}

function drives(c, lo) {
  const g = new THREE.Group(); g.name = 'drives';
  const d = lo.drives, h = d.orient === 'h';
  if (d.hdd) {
    const r = d.hdd;
    g.add(box(r.x0, r.x1, r.y0, r.y1, 1, 1 + S.HDD35.h, M.metal));
    g.add(h ? box(r.x0 + 20, r.x0 + 110, r.y0 + 10, r.y1 - 10, 1 + S.HDD35.h, 1.6 + S.HDD35.h, M.label)
      : box(r.x0 + 10, r.x1 - 10, r.y0 + 20, r.y0 + 110, 1 + S.HDD35.h, 1.6 + S.HDD35.h, M.label));
  }
  for (const r of d.ssd) {
    g.add(box(r.x0, r.x1, r.y0, r.y1, 1, 1 + S.SSD25.h, M.dark));
    g.add(h ? box(r.x0 + 15, r.x1 - 25, r.y0 + 8, r.y1 - 8, 1 + S.SSD25.h, 1.5 + S.SSD25.h, M.accent)
      : box(r.x0 + 8, r.x1 - 8, r.y0 + 15, r.y1 - 25, 1 + S.SSD25.h, 1.5 + S.SSD25.h, M.accent));
  }
  return g;
}

function mounts(c, lo) {
  const g = new THREE.Group(); g.name = 'mounts';
  const back = -c.tMain;
  if (c.mount === 'hollow') {
    const steel = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.55, metalness: 0.6 });
    for (const m of lo.frame) g.add(box(m.x0, m.x1, m.y0, m.y1, back - lo.wallGap, back, steel));
    for (const [x, y] of lo.mounts) g.add(cyl(4.5, 3, 'z', x, y, 1.5, M.metal, 12));
  } else {
    for (const [x, y] of lo.mounts) {
      g.add(cyl(9.5, lo.wallGap, 'z', x, y, back - lo.wallGap / 2, M.metal, 28));
      g.add(cyl(9.5, 9, 'z', x, y, 4.5, M.metal, 28));
    }
  }
  return g;
}

function button(c, lo) {
  const g = new THREE.Group();
  g.add(cyl(c.buttonD / 2 + 1, 6, 'z', lo.button.x, lo.button.y, 3, M.metal, 28));
  g.add(cyl(c.buttonD / 2 - 1.5, 0.8, 'z', lo.button.x, lo.button.y, 6.3, M.accent, 28));
  return g;
}

export function buildHardware(design) {
  const c = design.cfg, lo = design.lo;
  const g = new THREE.Group();
  g.add(motherboard(c, lo), cooler(c, lo), gpu(c, lo), psu(c, lo), drives(c, lo), button(c, lo));
  return { hardware: g, mounts: mounts(c, lo) };
}
