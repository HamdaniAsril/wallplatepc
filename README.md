# Wallplate PC

Desain casing PC open-frame yang ditempel ke dinding, dari plat akrilik. Model 3D-nya bisa diatur langsung di browser, dan file potong laser (DXF/SVG) dibuat dari geometri yang sama.

## Menjalankan

Modul JavaScript butuh server lokal (tidak bisa dibuka dengan klik dua kali):

```bash
python3 -m http.server 8642
```

Lalu buka http://localhost:8642. three.js dan font dimuat dari CDN, jadi perlu internet.

## Pilihan di web

- **Bentuk**: tegak (PSU dan storage di bawah) atau lebar (PSU dan storage di kolom kanan, dengan panel PSU sendiri).
- **Pemasangan ke dinding**: paku reklame langsung ke tembok, atau rangka besi hollow 20 × 40 di belakang plat (plat dibaut ke rangka pakai rivnut M5).
- **Motherboard**: ATX, Micro-ATX, Mini-ITX. Lubang standoff, posisi GPU, radiator, dan ukuran plat dihitung ulang mengikuti board.
- **GPU**: vertikal pakai riser (sejajar dinding, langsung di bawah motherboard), atau langsung ke slot (tegak lurus seperti casing tower). Bisa diatur panjang, tinggi, tebal slot, dan posisi slot PCIe.
- **Pendingin CPU**: AIO 360 / 280 / 240 atau air cooler. Lubang radiator dan ventilasi heksagonal menyesuaikan.
- **PSU & storage**: panjang PSU, HDD 3.5", 0–2 SSD 2.5".
- **Akrilik & dinding**: tebal plat, jarak ke dinding, diameter lubang paku reklame, diameter tombol power.

Ukuran plat utama dihitung dari hardware yang dipilih, misalnya ATX + AIO 360: 600 × 787 mm (tegak) atau 858 × 619 mm (lebar). Tepi plat selebar ±42 mm dikosongkan untuk paku reklame atau rangka hollow.

## Part akrilik

| Part | Fungsi |
|---|---|
| Plat Utama | Dipasang ke dinding (paku reklame atau rangka hollow); semua hardware dibaut di sini |
| Panel Belakang | Tegak lurus plat utama, seperti panel belakang tower: bukaan I/O, jendela GPU, dan lubang PSU (versi tegak) |
| Panel PSU | Versi lebar saja: sisi belakang PSU dibaut di sini, di tepi kanan |
| Dudukan PSU | Rak kecil di bawah PSU, menahan beratnya |
| Penahan Bracket GPU + Dudukan Riser | Mode GPU vertikal |
| Flens Slot PCIe | Mode GPU langsung ke slot |

Sambungan antar-plat memakai tab-dan-slot plus mur M3 di slot T (T-nut), jadi tidak perlu lem atau siku besi.

## Sumber ukuran

- Lubang motherboard (A–S, datum B), bukaan I/O 158.75 × 44.45: Intel *microATX Motherboard Interface Specification* 1.2, gambar 2–4; *Mini-ITX Addendum* 2.0, gambar 3.
- PSU ATX 150 × 86, 4 baut 6-32 UNC (6 / 138 / 114 / 74 / 64 mm): Intel *ATX12V Power Supply Design Guide* 2.2, gambar 9. Panel belakang memakai 8 lubang supaya PSU bisa dipasang kipas menghadap keluar atau ke plat.
- HDD 3.5": SFF-8301. SSD 2.5": SFF-8201. Kipas 120 mm = lubang 105, 140 mm = 124.5.
- Posisi lidah bracket PCIe (0.558" + n × 0.8" dari tepi board): panduan desain enclosure motherboard Protocase.

## Yang perlu dicek sebelum potong

- Tinggi tab bracket GPU dan posisi bracket terhadap PCB kartu adalah estimasi, bukan dari dokumen standar. Karena itu flens PCIe dan penahan bracket GPU dipasang di lubang oval ±3 mm: pasang kartu dulu, baru kencangkan.
- Pola lubang ujung riser beda tiap merek, jadi dudukan riser memakai slot panjang.
- Diameter lubang paku reklame tergantung barang yang dibeli; ukur ulir tutupnya.
- Panel belakang 8 mm terlalu tebal untuk menjepit I/O shield. Pakai board dengan I/O shield terpasang, atau tanpa shield.

## Struktur kode

- `js/spec.js`: angka standar (lubang, PSU, drive, kipas)
- `js/design.js`: konfigurasi → part akrilik, posisi lubang, daftar baut
- `js/hardware.js`, `js/viewer.js`: model 3D (three.js)
- `js/drawing.js`, `js/export.js`: gambar 2D, tabel lubang, ekspor DXF/SVG/CSV
