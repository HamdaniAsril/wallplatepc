import { build, DEFAULTS, rwDepth } from './design.js';
import { MB_FORMS } from './spec.js';
import { Viewer } from './viewer.js';
import { holeRows, partDrawingSVG } from './drawing.js';
import { partDXF, partSVG, allDXF, allSVG, bomCSV, download } from './export.js';
import { t, lang, setLang } from './i18n.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const STORE = 'wallplate-pc-cfg-v1';

let cfg = { ...DEFAULTS };
try { Object.assign(cfg, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch { /* storage unavailable */ }
let design, selected = 'main';

const viewer = new Viewer($('#viewport'), { onSelect: (id) => { if (id) { selected = id; renderParts(); } } });

// ---------- controls ----------
const NUM = new Set(['gpuLen', 'gpuHeight', 'gpuSlots', 'gpuSlot', 'psuDepth', 'ssd', 'tMain', 'tBr', 'wallGap', 'wallHoleD', 'buttonD']);
function setKey(k, v) {
  cfg[k] = NUM.has(k) ? Number(v) : v;
  try { localStorage.setItem(STORE, JSON.stringify(cfg)); } catch { /* ignore */ }
  
// ---------- language ----------
function applyStatic() {
  for (const el of $$('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of $$('[data-i18n-title]')) { el.title = t(el.dataset.i18nTitle); el.setAttribute('aria-label', el.title); }
  for (const el of $$('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  $('#langBtn').textContent = lang === 'id' ? 'EN' : 'ID';
}
$('#langBtn').addEventListener('click', () => {
  setLang(lang === 'id' ? 'en' : 'id');
  applyStatic();
  rebuild();
});
setLang(lang);
applyStatic();

// ---------- theme ----------
const THEME = 'wallplate-pc-theme';
const root = document.documentElement;
viewer.setTheme(root.dataset.theme);
$('#themeBtn').addEventListener('click', (e) => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  const apply = () => {
    root.dataset.theme = next;
    viewer.setTheme(next);
    try { localStorage.setItem(THEME, next); } catch { /* ignore */ }
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !reduce) {
    // circular reveal growing out of the toggle button
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    root.style.setProperty('--tx', `${x}px`);
    root.style.setProperty('--ty', `${y}px`);
    root.style.setProperty('--tr', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
    document.startViewTransition(apply);
  } else {
    root.classList.add('theme-fade');
    apply();
    setTimeout(() => root.classList.remove('theme-fade'), 450);
  }
});

rebuild();
}
for (const seg of $$('.config .seg')) {
  seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setKey(seg.dataset.key, b.value); });
}
for (const el of $$('.config select, .config input')) {
  const ev = el.type === 'range' ? 'input' : 'change';
  el.addEventListener(ev, () => setKey(el.dataset.key, el.type === 'checkbox' ? el.checked : el.value));
}
function syncControls() {
  for (const seg of $$('.config .seg')) for (const b of $$('button', seg)) b.classList.toggle('on', b.value === String(cfg[seg.dataset.key]));
  const slotSel = $('select[data-key=gpuSlot]');
  const n = MB_FORMS[cfg.board].slots;
  slotSel.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${t('Slot {n}', { n: i + 1 })}${i === 0 ? t(' (atas)') : ''}</option>`).join('');
  for (const el of $$('.config select, .config input')) {
    const k = el.dataset.key;
    if (el.type === 'checkbox') el.checked = !!design.cfg[k];
    else el.value = String(design.cfg[k]);
  }
  for (const o of $$('output[data-for]')) o.textContent = design.cfg[o.dataset.for] + ' mm';
  const hollow = design.cfg.mount === 'hollow';
  for (const k of ['wallGap', 'wallHoleD']) $(`select[data-key=${k}]`).disabled = hollow;
  $('#mountHint').textContent = hollow
    ? t('Rangka besi hollow 20 × 40 di belakang plat, jarak ke dinding 40 mm. Plat dibaut ke rangka pakai rivnut M5.')
    : t('Plat ditahan paku reklame (standoff akrilik) langsung ke tembok.');
}

$('#views').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  $$('#views button').forEach((x) => x.classList.toggle('on', x === b));
  viewer.view(b.value);
});
$('#views button').classList.add('on');
const currentView = () => ($('#views button.on') || {}).value || 'iso';
$('#explode').addEventListener('input', (e) => viewer.setExplode(Number(e.target.value)));
$('#showHw').addEventListener('change', (e) => viewer.setVisible({ hardware: e.target.checked }));
$('#showWall').addEventListener('change', (e) => viewer.setVisible({ wall: e.target.checked }));

for (const b of $$('.tabs button')) b.addEventListener('click', () => {
  $$('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
  $$('.tab').forEach((el) => (el.hidden = el.id !== 'tab-' + b.dataset.tab));
});

const stamp = () => `${cfg.orient === 'landscape' ? 'lebar' : 'tegak'}-${cfg.board}-${cfg.gpuMount === 'vertical' ? 'vgpu' : 'gpu'}-${cfg.mount}`;
$('#dlDxf').addEventListener('click', () => download(`wallplate-pc-${stamp()}.dxf`, allDXF(design.parts), 'application/dxf'));
$('#dlSvg').addEventListener('click', () => download(`wallplate-pc-${stamp()}.svg`, allSVG(design.parts), 'image/svg+xml'));
$('#dlBom').addEventListener('click', () => download(`wallplate-pc-baut-${stamp()}.csv`, bomCSV(design.bom), 'text/csv'));

// ---------- panels ----------
function area(part) {
  const polyA = (pts) => Math.abs(pts.reduce((s, [x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; return s + x * y2 - x2 * y; }, 0) / 2);
  let a = polyA(part.outline.pts);
  for (const c of part.cuts) a -= c.kind === 'circle' ? Math.PI * c.r * c.r : c.kind === 'poly' ? polyA(c.pts) : 0;
  return a;
}
const fmt = (n, d = 1) => n.toFixed(d);

function renderParts() {
  $('#partList').innerHTML = design.parts.map((p) => `
    <li><button data-id="${p.id}" class="${p.id === selected ? 'on' : ''}">
      <span class="nm">${p.name}</span><span class="sz">${fmt(p.bbox.w, 0)} × ${fmt(p.bbox.h, 0)} × ${p.thickness}</span>
      <span class="ds">${p.desc}</span></button></li>`).join('');
  viewer.select(selected);
  const part = design.parts.find((p) => p.id === selected) || design.parts[0];
  const { rows } = holeRows(part);
  $('#partDetail').innerHTML = `
    <div class="detail-head"><h3>${part.name} · ${fmt(part.bbox.w)} × ${fmt(part.bbox.h)} mm · ${t('tebal {t} mm', { t: part.thickness })}</h3>
      <span><button class="btn mini" data-dl="dxf">DXF</button> <button class="btn mini" data-dl="svg">SVG</button></span></div>
    <div class="drawing-wrap">${partDrawingSVG(part, rows)}</div>
    <p class="legend">${t('Koordinat dari sudut kiri bawah part (titik 0,0), dalam mm. Ukuran = diameter lubang, atau lebar × tinggi bukaan.')}</p>
    <table class="tbl"><thead><tr><th>#</th><th>${t('Fungsi')}</th><th class="num">X</th><th class="num">Y</th><th class="num">${t('Ukuran')}</th></tr></thead>
    <tbody>${rows.map((r) => `<tr data-no="${r.no}" class="${r.unused ? 'off' : ''}"><td class="n">${r.no}</td><td>${r.label}<span class="sub">${r.note}</span></td>
      <td class="num">${fmt(r.x, 2)}</td><td class="num">${fmt(r.y, 2)}</td><td class="num">${r.size}</td></tr>`).join('')}</tbody></table>`;
  $$('#partDetail [data-dl]').forEach((b) => b.addEventListener('click', () => {
    const name = `wallplate-pc-${part.id}-${part.thickness}mm.${b.dataset.dl}`;
    download(name, b.dataset.dl === 'dxf' ? partDXF(part) : partSVG(part), b.dataset.dl === 'dxf' ? 'application/dxf' : 'image/svg+xml');
  }));
  for (const tr of $$('#partDetail tbody tr')) {
    const mk = () => $(`#partDetail .mk[data-no="${tr.dataset.no}"]`);
    tr.addEventListener('mouseenter', () => mk()?.classList.add('hl'));
    tr.addEventListener('mouseleave', () => mk()?.classList.remove('hl'));
  }
}
$('#partList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]'); if (!b) return;
  selected = b.dataset.id; renderParts();
});

function renderBOM() {
  $('#bomTable').innerHTML = `<thead><tr><th>${t('Barang')}</th><th>${t('Kegunaan')}</th><th class="num">${t('Jml')}</th></tr></thead><tbody>${
    design.bom.map(([a, b, n]) => `<tr><td>${a}</td><td>${b}</td><td class="num">${n}</td></tr>`).join('')}</tbody>`;
}

function renderNotes() {
  const sources = [
    'Lubang motherboard, bukaan I/O 158.75 × 44.45: Intel microATX Motherboard Interface Specification 1.2 (gbr. 2–4) dan Mini-ITX Addendum 2.0 (gbr. 3).',
    'Pola baut PSU 4 × 6-32 UNC (6/138/114/74/64 mm): Intel ATX12V Power Supply Design Guide 2.2, gbr. 9.',
    'Lubang bawah HDD 3.5" (95.25 × 41.28 / 44.45 / 76.2): SFF-8301. SSD 2.5" (61.72 × 76.6): SFF-8201.',
    'Posisi lidah bracket PCIe (0.558" + n × 0.8"): panduan desain enclosure motherboard Protocase, gbr. 9–11.',
    'Kipas: 120 mm = lubang 105 mm, 140 mm = 124.5 mm.',
  ];
  $('#notes').innerHTML = `<h4>${t('Yang perlu dicek')}</h4><ol>${design.notes.map((n) => `<li>${n}</li>`).join('')}</ol>
  <h4>${t('Sumber ukuran')}</h4><ul>${sources.map((x) => `<li>${t(x)}</li>`).join('')}</ul>`;
}

function renderSummary() {
  const c = design.cfg;
  const byT = {};
  for (const p of design.parts) byT[p.thickness] = (byT[p.thickness] || 0) + area(p) * p.thickness;
  const kg = Object.values(byT).reduce((s, v) => s + v, 0) * 1.19e-6;
  const lo = design.lo;
  const front = rwDepth(c);
  $('#summary').innerHTML = `<h2>${t('Ringkasan')}</h2><dl>
    <dt>${t('Plat utama')}</dt><dd>${lo.W} × ${lo.H} mm</dd>
    <dt>${t('Tebal total dari dinding')}</dt><dd>± ${Math.round(lo.wallGap + c.tMain + front)} mm</dd>
    <dt>${t('Berat akrilik')}</dt><dd>± ${fmt(kg, 1)} kg</dd>
    <dt>${t('Jumlah plat')}</dt><dd>${t('{n} part', { n: design.parts.length })}</dd>
    <dt>${t('Standoff dipakai')}</dt><dd>${lo.f.holes.join(' ')}</dd>
    <dt>${c.mount === 'hollow' ? t('Baut M5 ke rangka') : t('Paku reklame')}</dt><dd>${lo.mounts.length}</dd></dl>`;
}

function rebuild() {
  const prev = design && design.lo;
  design = build(cfg);
  if (!design.parts.some((p) => p.id === selected)) selected = 'main';
  viewer.setDesign(design);
  if (prev && (prev.W !== design.lo.W || prev.H !== design.lo.H)) viewer.view(currentView());
  syncControls(); renderParts(); renderBOM(); renderNotes(); renderSummary();
}

// ---------- language ----------
function applyStatic() {
  for (const el of $$('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of $$('[data-i18n-title]')) { el.title = t(el.dataset.i18nTitle); el.setAttribute('aria-label', el.title); }
  for (const el of $$('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  $('#langBtn').textContent = lang === 'id' ? 'EN' : 'ID';
}
$('#langBtn').addEventListener('click', () => {
  setLang(lang === 'id' ? 'en' : 'id');
  applyStatic();
  rebuild();
});
setLang(lang);
applyStatic();

// ---------- theme ----------
const THEME = 'wallplate-pc-theme';
const root = document.documentElement;
viewer.setTheme(root.dataset.theme);
$('#themeBtn').addEventListener('click', (e) => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  const apply = () => {
    root.dataset.theme = next;
    viewer.setTheme(next);
    try { localStorage.setItem(THEME, next); } catch { /* ignore */ }
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !reduce) {
    // circular reveal growing out of the toggle button
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    root.style.setProperty('--tx', `${x}px`);
    root.style.setProperty('--ty', `${y}px`);
    root.style.setProperty('--tr', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
    document.startViewTransition(apply);
  } else {
    root.classList.add('theme-fade');
    apply();
    setTimeout(() => root.classList.remove('theme-fade'), 450);
  }
});

rebuild();
