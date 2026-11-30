// Laser-cut exports: DXF (R12, mm) and SVG (mm), single part or all parts nested per thickness.
import { translate, bounds } from './geom.js';
import { t } from './i18n.js';

const f = (n) => (Math.round(n * 1000) / 1000).toString();

// Part paths moved so the outline's bounding box starts at (0,0)
export function normalized(part) {
  const b = part.bbox;
  return {
    w: b.w, h: b.h,
    outline: translate(part.outline, -b.x0, -b.y0),
    cuts: part.cuts.map((c) => translate(c, -b.x0, -b.y0)),
  };
}

function layout(parts, sheetW = 1220, gap = 12) {
  const groups = new Map();
  for (const p of parts) {
    if (!groups.has(p.thickness)) groups.set(p.thickness, []);
    groups.get(p.thickness).push(p);
  }
  const placed = [];
  let yBase = 0;
  for (const [th, list] of [...groups.entries()].sort((a, b) => b[0] - a[0])) {
    const items = list.map((p) => {
      const n = normalized(p);
      // lay long parts flat to save sheet height
      const rot = n.h > n.w && n.h <= sheetW;
      return { p, n, rot, w: rot ? n.h : n.w, h: rot ? n.w : n.h };
    }).sort((a, b) => b.h - a.h);
    let x = 0, y = yBase + 30, rowH = 0;
    for (const it of items) {
      if (x > 0 && x + it.w > sheetW) { x = 0; y += rowH + gap; rowH = 0; }
      placed.push({ ...it, x, y, t: th });
      x += it.w + gap; rowH = Math.max(rowH, it.h);
    }
    placed.push({ label: t('AKRILIK {t} mm', { t: th }), x: 0, y: yBase + 8, t: th });
    yBase = y + rowH + 60;
  }
  return { placed, height: yBase };
}

// Transform a normalized path for placement (optionally rotated 90°)
function place(path, it) {
  // 90° counter-clockwise turn (not a mirror), then shift back into the placement box
  const tr = ([x, y]) => (it.rot ? [it.x + (it.n.h - y), it.y + x] : [it.x + x, it.y + y]);
  if (path.kind === 'circle') { const [cx, cy] = tr([path.cx, path.cy]); return { ...path, cx, cy }; }
  if (path.kind === 'mark') return null;
  return { ...path, pts: path.pts.map(tr) };
}

// ---------- DXF ----------
function dxfEntities(paths, texts) {
  const out = [];
  for (const p of paths) {
    if (!p) continue;
    if (p.kind === 'circle') out.push('0', 'CIRCLE', '8', 'CUT', '10', f(p.cx), '20', f(p.cy), '30', '0', '40', f(p.r));
    else {
      out.push('0', 'POLYLINE', '8', 'CUT', '66', '1', '10', '0', '20', '0', '30', '0', '70', '1');
      for (const [x, y] of p.pts) out.push('0', 'VERTEX', '8', 'CUT', '10', f(x), '20', f(y), '30', '0');
      out.push('0', 'SEQEND', '8', 'CUT');
    }
  }
  for (const t of texts) out.push('0', 'TEXT', '8', 'TEXT', '10', f(t.x), '20', f(t.y), '30', '0', '40', f(t.size), '1', t.text);
  return out;
}

function dxfDoc(entities) {
  const head = [
    '0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'TABLES',
    '0', 'TABLE', '2', 'LTYPE', '70', '1',
    '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0.0',
    '0', 'ENDTAB',
    '0', 'TABLE', '2', 'LAYER', '70', '2',
    '0', 'LAYER', '2', 'CUT', '70', '0', '62', '1', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'TEXT', '70', '0', '62', '5', '6', 'CONTINUOUS',
    '0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES',
  ];
  return [...head, ...entities, '0', 'ENDSEC', '0', 'EOF'].join('\n');
}

export function partDXF(part) {
  const n = normalized(part);
  return dxfDoc(dxfEntities([n.outline, ...n.cuts.filter((c) => c.kind !== 'mark')], []));
}

export function allDXF(parts) {
  const { placed } = layout(parts);
  const paths = [], texts = [];
  for (const it of placed) {
    if (it.label) { texts.push({ x: it.x, y: it.y, size: 8, text: it.label }); continue; }
    paths.push(place(it.n.outline, it), ...it.n.cuts.map((c) => place(c, it)));
    texts.push({ x: it.x + 4, y: it.y + it.h + 3, size: 5, text: `${it.p.name} (${it.t} mm)` });
  }
  return dxfDoc(dxfEntities(paths, texts));
}

// ---------- SVG ----------
function svgPath(p, H) {
  if (!p) return '';
  if (p.kind === 'circle') return `<circle cx="${f(p.cx)}" cy="${f(H - p.cy)}" r="${f(p.r)}"/>`;
  return `<path d="M${p.pts.map(([x, y]) => `${f(x)} ${f(H - y)}`).join('L')}Z"/>`;
}

export function partSVG(part) {
  const n = normalized(part), W = n.w, H = n.h;
  const body = [n.outline, ...n.cuts].map((p) => (p.kind === 'mark' ? '' : svgPath(p, H))).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${f(W)}mm" height="${f(H)}mm" viewBox="0 0 ${f(W)} ${f(H)}">
<g fill="none" stroke="#ff0000" stroke-width="0.1">${body}</g></svg>`;
}

export function allSVG(parts) {
  const { placed, height } = layout(parts);
  const W = 1220, H = height;
  let cut = '', txt = '';
  for (const it of placed) {
    if (it.label) { txt += `<text x="${f(it.x)}" y="${f(H - it.y)}" font-size="8">${it.label}</text>`; continue; }
    cut += [it.n.outline, ...it.n.cuts].map((c) => svgPath(place(c, it), H)).join('');
    txt += `<text x="${f(it.x + 4)}" y="${f(H - (it.y + it.h + 3))}" font-size="5">${it.p.name} (${it.t} mm)</text>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${f(H)}mm" viewBox="0 0 ${W} ${f(H)}">
<g fill="none" stroke="#ff0000" stroke-width="0.1">${cut}</g>
<g fill="#0000ff" font-family="Arial">${txt}</g></svg>`;
}

export function bomCSV(bom) {
  const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
  return [[t('Barang'), t('Kegunaan'), t('Jml')].join(','), ...bom.map((r) => r.map(q).join(','))].join('\n');
}

export function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export { bounds };
