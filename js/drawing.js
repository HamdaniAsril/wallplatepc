// 2D technical drawing of one part (for the detail panel) + its hole table.
import { normalized } from './export.js';
import { describe, bounds } from './geom.js';
import { t } from './i18n.js';

const TAG_LABEL = {
  mb: 'Standoff motherboard', wall: 'Paku reklame', tab: 'Slot tab', tnut: 'Baut T-nut', tslot: 'Slot mur T-nut',
  grommet: 'Lubang kabel', button: 'Tombol power', frame: 'Baut rangka', wall: 'Paku reklame', rad: 'Radiator', vent: 'Ventilasi', hdd: 'HDD 3.5"', ssd: 'SSD 2.5"',
  io: 'Bukaan I/O', pcie: 'Jendela PCIe', 'psu-open': 'Bukaan PSU', psu: 'Baut PSU', adj: 'Lubang setel', tap: 'Tap M3',
  tongue: 'Celah lidah PCIe', cable: 'Celah kabel',
};

export function holeRows(part) {
  const n = normalized(part);
  const rows = [];
  const isVent = (t) => t.startsWith('vent');
  const groups = {};
  for (const c of n.cuts) if (isVent(c.tag)) (groups[c.tag] = groups[c.tag] || []).push(c);
  for (const c of n.cuts) {
    if (isVent(c.tag)) continue;
    const d = describe(c);
    rows.push({ tag: c.tag, label: t(TAG_LABEL[c.tag] || c.tag), note: c.note || '', x: d.x, y: d.y, size: t(d.size), unused: /tidak dipakai/.test(c.note || '') });
  }
  rows.sort((a, b) => (a.tag === b.tag ? a.y - b.y || a.x - b.x : a.tag.localeCompare(b.tag)));
  const VENT = { vent: 'Ventilasi radiator', 'vent-gpu': 'Ventilasi kipas GPU', 'vent-psu': 'Ventilasi kipas PSU' };
  for (const [tag, vents] of Object.entries(groups)) {
    const b = bounds(vents);
    rows.push({ tag: 'vent', label: t(VENT[tag] || 'Ventilasi'), note: t('{n} lubang heksagonal 10 mm (lebar kunci), sekat 3 mm', { n: vents.length }), x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, size: `${b.w.toFixed(1)} × ${b.h.toFixed(1)}` });
  }
  rows.forEach((r, i) => (r.no = i + 1));
  return { rows, w: n.w, h: n.h };
}

export function partDrawingSVG(part, rows) {
  const n = normalized(part), W = n.w, H = n.h;
  const pad = Math.max(W, H) * 0.09 + 16;
  const vb = [-pad, -pad, W + pad * 2, H + pad * 2];
  const fs = Math.max(W, H) / 55;
  const Y = (y) => H - y;
  const pathD = (p) => (p.kind === 'circle'
    ? `M${p.cx - p.r} ${Y(p.cy)}a${p.r} ${p.r} 0 1 0 ${p.r * 2} 0a${p.r} ${p.r} 0 1 0 ${-p.r * 2} 0Z`
    : `M${p.pts.map(([x, y]) => `${x.toFixed(2)} ${Y(y).toFixed(2)}`).join('L')}Z`);
  const cutD = [n.outline, ...n.cuts.filter((c) => c.kind !== 'mark')].map(pathD).join('');
  const marks = rows.filter((r) => r.tag !== 'vent').map((r) =>
    `<g class="mk${r.unused ? ' off' : ''}" data-no="${r.no}"><circle cx="${r.x}" cy="${Y(r.y)}" r="${fs * 0.95}"/><text x="${r.x}" y="${Y(r.y) + fs * 0.36}" font-size="${fs}">${r.no}</text></g>`).join('');
  const dimY = H + pad * 0.45, dimX = -pad * 0.45;
  const arrow = `<defs><marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="arw"/></marker></defs>`;
  return `<svg viewBox="${vb.join(' ')}" xmlns="http://www.w3.org/2000/svg" class="drawing">${arrow}
  <path d="${cutD}" class="cut" fill-rule="evenodd"/>
  <g class="dim">
    <line x1="0" y1="${dimY}" x2="${W}" y2="${dimY}" marker-start="url(#ar)" marker-end="url(#ar)"/>
    <text x="${W / 2}" y="${dimY + fs * 1.4}" font-size="${fs * 1.1}">${W.toFixed(1)} mm</text>
    <line x1="${dimX}" y1="0" x2="${dimX}" y2="${H}" marker-start="url(#ar)" marker-end="url(#ar)"/>
    <text x="${dimX - fs * 0.6}" y="${H / 2}" font-size="${fs * 1.1}" transform="rotate(-90 ${dimX - fs * 0.6} ${H / 2})">${H.toFixed(1)} mm</text>
    <text x="0" y="${H + fs * 1.2}" font-size="${fs * 0.8}" class="origin">0,0</text>
  </g>${marks}</svg>`;
}
