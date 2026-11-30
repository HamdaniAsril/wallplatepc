// Tiny i18n: the Indonesian source text is the key; English comes from the table below.
// Placeholders use {name} and are filled from the vars object.
const KEY = 'wallplate-pc-lang';

export let lang = (() => {
  try { const s = localStorage.getItem(KEY); if (s === 'id' || s === 'en') return s; } catch { /* storage unavailable */ }
  return 'id';   // Indonesian by default; the toggle remembers the choice
})();

export function setLang(l) {
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  document.documentElement.lang = l;
}

export function t(src, vars = {}) {
  const s = lang === 'en' ? (EN[src] ?? src) : src;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
}

const EN = {
  // ---- page
  'Casing PC open-frame untuk dinding, plat akrilik': 'Open-frame wall-mounted PC case, acrylic plates',
  'Unduh DXF (semua plat)': 'Download DXF (all plates)',
  'Daftar baut CSV': 'Bolt list CSV',
  'Bentuk': 'Layout', 'Tegak': 'Portrait', 'Lebar': 'Landscape',
  'Paku reklame': 'Sign standoffs', 'Rangka hollow': 'Steel frame',
  'Ukuran plat dan posisi GPU, PSU, radiator ikut menyesuaikan ukuran board.': 'Plate size and the GPU, PSU and radiator positions follow the board size.',
  'Vertikal (riser)': 'Vertical (riser)', 'Langsung ke slot': 'Direct in slot',
  'Panjang kartu': 'Card length', 'Tinggi kartu': 'Card height', 'Tebal': 'Thickness', 'Slot PCIe': 'PCIe slot',
  '2 slot': '2 slots', '2.5 slot': '2.5 slots', '3 slot': '3 slots', '3.5 slot': '3.5 slots',
  'Pendingin CPU': 'CPU cooler',
  'Air cooler tower (±158 mm)': 'Tower air cooler (±158 mm)',
  'Air cooler low-profile (±70 mm)': 'Low-profile air cooler (±70 mm)',
  'Panjang PSU': 'PSU length',
  'Akrilik & dinding': 'Acrylic & wall', 'Plat utama': 'Main plate', 'Panel/dudukan': 'Panels/shelves',
  'Jarak ke dinding': 'Wall gap', 'Lubang paku': 'Standoff hole', 'Tombol power': 'Power button',
  'Depan': 'Front', 'Samping': 'Side', 'Atas': 'Top', 'Urai': 'Explode', 'Dinding': 'Wall',
  'Klik plat akrilik untuk melihat ukuran dan posisi lubangnya': 'Click an acrylic plate to see its size and hole positions',
  'Plat': 'Plates', 'Baut & part': 'Bolts & parts', 'Catatan': 'Notes',
  'Ganti tema terang/gelap': 'Switch light/dark theme', 'Ganti bahasa': 'Switch language',
  'Konfigurasi': 'Configuration', 'Detail': 'Details',

  // ---- main.js
  'Slot {n}': 'Slot {n}', ' (atas)': ' (top)',
  'Rangka besi hollow 20 × 40 di belakang plat, jarak ke dinding 40 mm. Plat dibaut ke rangka pakai rivnut M5.':
    'A 20 × 40 hollow steel frame behind the plate, 40 mm from the wall. The plate bolts to the frame with M5 rivnuts.',
  'Plat ditahan paku reklame (standoff akrilik) langsung ke tembok.': 'The plate is held straight to the wall by sign standoffs.',
  'tebal {t} mm': '{t} mm thick',
  'Koordinat dari sudut kiri bawah part (titik 0,0), dalam mm. Ukuran = diameter lubang, atau lebar × tinggi bukaan.':
    'Coordinates from the bottom-left corner of the part (0,0), in mm. Size = hole diameter, or width × height of an opening.',
  'Fungsi': 'Purpose', 'Ukuran': 'Size', 'Barang': 'Item', 'Kegunaan': 'Used for', 'Jml': 'Qty',
  'Yang perlu dicek': 'Check before cutting', 'Sumber ukuran': 'Dimension sources',
  'Lubang motherboard, bukaan I/O 158.75 × 44.45: Intel microATX Motherboard Interface Specification 1.2 (gbr. 2–4) dan Mini-ITX Addendum 2.0 (gbr. 3).':
    'Motherboard holes, I/O opening 158.75 × 44.45: Intel microATX Motherboard Interface Specification 1.2 (fig. 2–4) and Mini-ITX Addendum 2.0 (fig. 3).',
  'Pola baut PSU 4 × 6-32 UNC (6/138/114/74/64 mm): Intel ATX12V Power Supply Design Guide 2.2, gbr. 9.':
    'PSU bolt pattern 4 × 6-32 UNC (6/138/114/74/64 mm): Intel ATX12V Power Supply Design Guide 2.2, fig. 9.',
  'Lubang bawah HDD 3.5" (95.25 × 41.28 / 44.45 / 76.2): SFF-8301. SSD 2.5" (61.72 × 76.6): SFF-8201.':
    '3.5" HDD bottom holes (95.25 × 41.28 / 44.45 / 76.2): SFF-8301. 2.5" SSD (61.72 × 76.6): SFF-8201.',
  'Posisi lidah bracket PCIe (0.558" + n × 0.8"): panduan desain enclosure motherboard Protocase, gbr. 9–11.':
    'PCIe bracket tongue positions (0.558" + n × 0.8"): Protocase motherboard enclosure design guide, fig. 9–11.',
  'Kipas: 120 mm = lubang 105 mm, 140 mm = 124.5 mm.': 'Fans: 120 mm = 105 mm hole spacing, 140 mm = 124.5 mm.',
  'Ringkasan': 'Summary', 'Tebal total dari dinding': 'Total depth from wall', 'Berat akrilik': 'Acrylic weight',
  'Jumlah plat': 'Parts', '{n} part': '{n} parts', 'Standoff dipakai': 'Standoffs used', 'Baut M5 ke rangka': 'M5 bolts to frame',

  // ---- drawing / export
  'Standoff motherboard': 'Motherboard standoff', 'Slot tab': 'Tab slot', 'Baut T-nut': 'T-nut bolt', 'Slot mur T-nut': 'T-nut slot',
  'Lubang kabel': 'Cable hole', 'Radiator': 'Radiator', 'Ventilasi': 'Vent', 'Bukaan I/O': 'I/O opening',
  'Jendela PCIe': 'PCIe window', 'Bukaan PSU': 'PSU opening', 'Baut PSU': 'PSU bolt', 'Lubang setel': 'Adjust hole', 'Tap M3': 'Tap M3',
  'Celah lidah PCIe': 'PCIe tongue slot', 'Celah kabel': 'Cable slot', 'Baut rangka': 'Frame bolt',
  'Ventilasi radiator': 'Radiator vent', 'Ventilasi kipas GPU': 'GPU fan vent', 'Ventilasi kipas PSU': 'PSU fan vent',
  '{n} lubang heksagonal 10 mm (lebar kunci), sekat 3 mm': '{n} hexagonal holes, 10 mm across flats, 3 mm webs',
  'mur M3': 'M3 nut', 'AKRILIK {t} mm': 'ACRYLIC {t} mm',

  // ---- layout grommets
  'Lubang kabel daya GPU / header bawah': 'Cable hole: GPU power / bottom headers', 'Lubang kabel header bawah': 'Cable hole: bottom headers',
  'Lubang kabel 24-pin': 'Cable hole: 24-pin', 'Lubang kabel EPS CPU': 'Cable hole: CPU EPS', 'Lubang kabel PSU': 'Cable hole: PSU', 'Lubang kabel SATA': 'Cable hole: SATA',

  // ---- design: parts and cuts
  'Plat Utama': 'Main Plate', 'Dibaut ke rangka besi hollow di belakangnya': 'Bolted to the hollow steel frame behind it',
  'Ditempel ke dinding dengan paku reklame': 'Held to the wall with sign standoffs',
  'Baut M5 ke rangka hollow (rivnut)': 'M5 bolt to the hollow frame (rivnut)', 'Lubang paku reklame ke dinding': 'Sign standoff hole to the wall',
  'Standoff motherboard lubang {k} ({form})': 'Motherboard standoff hole {k} ({form})',
  'Slot tab {what}': 'Tab slot, {what}', 'Baut M3 ke {what}': 'M3 bolt to {what}',
  'panel belakang': 'rear panel', 'panel PSU': 'PSU panel', 'dudukan PSU': 'PSU shelf', 'dudukan riser': 'riser shelf',
  'Celah lidah bracket PCIe slot {k}': 'PCIe bracket tongue slot, slot {k}', 'Tombol power Ø{d} mm': 'Power button Ø{d} mm',
  'Baut radiator/kipas {fan} mm (oval ±3)': 'Radiator/fan bolt {fan} mm (slotted ±3)',
  'Slot mur M3 (T-nut) ke plat utama': 'M3 nut slot (T-nut) to the main plate', 'Jendela port PCIe slot {k}': 'PCIe port window, slot {k}',
  'Bukaan I/O motherboard + port PCIe slot 1': 'Motherboard I/O + PCIe slot 1 port opening',
  'Baut flens PCIe (oval, setel tinggi)': 'PCIe flange bolt (slotted, height adjust)',
  'Bukaan I/O motherboard (ATX 158.75 × 44.45)': 'Motherboard I/O opening (ATX 158.75 × 44.45)',
  'Jendela port GPU vertikal': 'Vertical GPU port window', 'Baut penahan bracket GPU (oval, setel tinggi)': 'GPU bracket holder bolt (slotted, height adjust)',
  'Panel Belakang': 'Rear Panel', 'Tegak lurus plat utama: I/O, slot GPU, PSU': 'Perpendicular to the main plate: I/O, GPU slots, PSU',
  'Tegak lurus plat utama: I/O dan slot GPU': 'Perpendicular to the main plate: I/O and GPU slots',
  'Bukaan belakang PSU (inlet AC, saklar)': 'PSU rear opening (AC inlet, switch)', 'Baut PSU 6-32 UNC': 'PSU bolt 6-32 UNC',
  'Panel PSU': 'PSU Panel', 'Tegak lurus plat utama, sisi belakang PSU dibaut di sini': 'Perpendicular to the main plate; the PSU rear bolts here',
  'Dudukan PSU': 'PSU Shelf', 'Menahan berat PSU dari bawah': 'Carries the PSU weight from below',
  'Penahan Bracket GPU': 'GPU Bracket Holder', 'Tab bracket GPU (vertikal) bertumpu & dibaut di sini': 'The vertical GPU bracket tab rests and bolts here',
  'Slot mur M3 (T-nut) ke panel belakang': 'M3 nut slot (T-nut) to the rear panel', 'Tap M3: baut tab bracket GPU #{n}': 'Tap M3: GPU bracket tab bolt #{n}',
  'Dudukan Riser': 'Riser Shelf', 'Ujung female kabel riser PCIe dibaut di sini': 'The female end of the PCIe riser cable bolts here',
  'Slot baut riser (universal)': 'Riser bolt slot (universal)', 'Celah ties kabel': 'Cable tie slot',
  'Flens Slot PCIe': 'PCIe Slot Flange', 'Tab bracket kartu PCIe dibaut di sini (seperti casing tower)': 'PCIe card bracket tabs bolt here (like a tower case)',
  'Tap M3: baut bracket PCIe slot {k}': 'Tap M3: PCIe bracket bolt, slot {k}',

  // ---- design: BOM
  'Akrilik bening {t} mm': 'Clear acrylic {t} mm', 'Plat utama {w} × {h} mm': 'Main plate {w} × {h} mm',
  'Panel + dudukan (lihat tab Plat)': 'Panels + shelves (see the Plates tab)',
  'Spacer hex M3 F-F 10 mm': 'M3 F-F hex standoff 10 mm', 'Standoff motherboard {form}': 'Motherboard standoffs ({form})',
  'Baut M3 × 12': 'M3 × 12 bolt', 'Spacer ke plat (dari belakang)': 'Standoff to plate (from behind)',
  'Baut M3 × 6': 'M3 × 6 bolt', 'Motherboard ke spacer': 'Motherboard to standoffs',
  'Baut M3 × 20 + mur M3': 'M3 × 20 bolt + M3 nut', 'Sambungan T-nut plat utama ↔ panel/dudukan': 'T-nut joints, main plate ↔ panels/shelves',
  'Baut M3 × 16 + mur M3': 'M3 × 16 bolt + M3 nut', 'Telinga flens/penahan GPU ke panel belakang': 'Flange/GPU holder ears to the rear panel',
  'Baut 6-32 UNC × 1/2"': '6-32 UNC × 1/2" bolt', 'PSU ke panel': 'PSU to panel',
  'Karet kaki 3 mm': '3 mm rubber feet', 'Bantalan PSU': 'PSU pads',
  'Push button metal Ø{d} (momentary)': 'Metal push button Ø{d} (momentary)', 'Tombol power ke header F_PANEL': 'Power button to the F_PANEL header',
  'Besi hollow 20 × 40, tebal 1.2 mm': 'Hollow steel 20 × 40, 1.2 mm wall',
  'Rangka: 2 × {a} mm + 2 × {b} mm (sisi 40 tegak ke dinding)': 'Frame: 2 × {a} mm + 2 × {b} mm (40 mm side toward the wall)',
  'Rivnut M5 + baut M5 × 16 + ring': 'M5 rivnut + M5 × 16 bolt + washer', 'Plat utama ke rangka hollow (lubang besi Ø7)': 'Main plate to the hollow frame (Ø7 hole in the steel)',
  'Fischer S8 + sekrup 5 × 60': 'Fischer S8 plug + 5 × 60 screw', 'Rangka hollow ke tembok (lewat sisi belakang)': 'Hollow frame to the wall (through the back face)',
  'Las / siku L 40 mm + sekrup': 'Weld, or 40 mm L-brackets + screws', 'Sambungan sudut rangka': 'Frame corner joints',
  'Paku reklame Ø19 × {g} mm': 'Sign standoff Ø19 × {g} mm', 'Plat ke dinding (lubang Ø{d})': 'Plate to wall (Ø{d} hole)',
  'Fischer S6 + sekrup 4 × 40': 'Fischer S6 plug + 4 × 40 screw', 'Paku reklame ke tembok': 'Standoffs to the wall',
  'Kabel riser PCIe x16 (≥ 250 mm)': 'PCIe x16 riser cable (≥ 250 mm)', 'Motherboard ke GPU vertikal': 'Motherboard to the vertical GPU',
  'Baut M3 × 10 + spacer M3 5 mm + mur': 'M3 × 10 bolt + 5 mm M3 spacer + nut', 'Ujung riser ke dudukan riser': 'Riser end to the riser shelf',
  'Baut M3 × 6 (thumbscrew)': 'M3 × 6 thumbscrew', 'Tab bracket GPU (lubang di-tap M3)': 'GPU bracket tab (M3 tapped hole)',
  'Tab bracket PCIe (lubang di-tap M3)': 'PCIe bracket tab (M3 tapped hole)',
  'Spacer M3/M4 10 mm + baut ±25 mm': '10 mm M3/M4 spacer + ±25 mm bolt', 'Radiator {r} ke plat (ikuti ulir radiator)': 'Radiator {r} to plate (match the radiator thread)',
  'Baut 6-32 UNC × 1/2" + ring karet': '6-32 UNC × 1/2" bolt + rubber washer', 'Baut M3 × 10': 'M3 × 10 bolt',

  // ---- design: notes
  'Lubang motherboard, bukaan I/O, pola baut PSU, HDD dan kipas mengikuti dokumen standar (lihat Sumber).':
    'Motherboard holes, the I/O opening, PSU, HDD and fan bolt patterns follow the standard documents (see Sources).',
  'Lubang standoff mengikuti {form} (lubang {holes}). Ganti tipe board, plat dan layout dihitung ulang.':
    'Standoff holes follow {form} (holes {holes}). Change the board type and the plate and layout are recalculated.',
  'Ukuran plat dihitung dari hardware yang dipilih ({w} × {h} mm). Ganti motherboard, GPU, pendingin atau PSU, layout dan ukuran plat ikut berubah.':
    'The plate size is calculated from the chosen hardware ({w} × {h} mm). Change the motherboard, GPU, cooler or PSU and the layout and plate size follow.',
  'Panel belakang setebal 8 mm terlalu tebal untuk menjepit I/O shield; pakai board dengan I/O shield terpasang, atau tanpa shield.':
    'An 8 mm rear panel is too thick for an I/O shield to clip into; use a board with an integrated I/O shield, or none.',
  'Lubang "Tap M3" dibor Ø2.5 lalu di-tap M3. Slot T-nut memakai mur M3 biasa (5.5 mm).':
    '"Tap M3" holes are drilled Ø2.5 and tapped M3. T-nut slots take a standard M3 nut (5.5 mm).',
  'Posisi slot PCIe (Y) diturunkan dari posisi lidah bracket standar; tinggi tab (Z) adalah estimasi, jadi flens dipasang di lubang oval ±3 mm. Pasang kartu dulu, baru kencangkan flens.':
    'PCIe slot positions (Y) come from the standard bracket tongue positions; the tab height (Z) is an estimate, so the flange sits in ±3 mm slots. Fit the card first, then tighten the flange.',
  'Pola lubang ujung riser beda tiap merek, jadi dudukan riser memakai slot panjang. Penahan bracket GPU dipasang di lubang oval ±3 mm: pasang GPU dulu, baru kencangkan.':
    'Riser end hole patterns differ per brand, so the riser shelf uses long slots. The GPU bracket holder sits in ±3 mm slots: fit the GPU first, then tighten.',
  'Lubang radiator dibuat oval ±3 mm karena jarak antar-kipas radiator sedikit beda antar-merek.':
    'Radiator holes are slotted ±3 mm because fan spacing differs slightly between radiator brands.',
  'Rangka hollow 20 × 40 berjarak 15 mm dari tepi plat, jadi tidak terlihat dari samping. Bor besi Ø7 untuk rivnut tepat di belakang setiap lubang M5 plat (pakai plat sebagai mal). Lubang ke tembok dibor di sisi belakang hollow kiri dan kanan.':
    'The 20 × 40 hollow frame sits 15 mm in from the plate edge, so it is hidden from the side. Drill Ø7 in the steel for a rivnut behind every M5 hole of the plate (use the plate as a template). Wall holes go through the back face of the left and right tubes.',
  'Ukur ulang paku reklame yang kamu beli: diameter ulir tutupnya menentukan lubang Ø{d} mm.':
    'Measure the sign standoffs you buy: the cap thread diameter decides the Ø{d} mm hole.',
};
