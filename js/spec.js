// Standard dimensions used by the design. All values in millimetres unless noted.
// Sources:
//  - microATX Motherboard Interface Spec v1.2 (Intel), Fig. 2, 3, 4  -> hole letters, datum B, I/O aperture
//  - Mini-ITX Addendum v2.0 to microATX spec, Fig. 3                  -> ITX holes C,F,H,J, board edges
//  - ATX12V Power Supply Design Guide v2.2, Fig. 9                    -> PSU outline + 4x 6-32 rear holes
//  - SFF-8301 rev 1.6 (3.5" drives), SFF-8201 (2.5" drives)           -> drive bottom holes
//  - Protocase "How to design enclosures for motherboards", Fig. 9-11 -> PCI bracket tongue positions

export const IN = 25.4;

// Motherboard mounting holes, in inches, relative to datum hole B (0,0).
// u runs along the rear (I/O) edge, positive toward the I/O aperture.
// v runs from the rear edge toward the front edge of the board.
export const MB_HOLES = {
  A: [-3.1, 0], B: [0, 0], C: [1.8, 0], F: [8.0, 0.9],
  G: [-3.1, 6.1], H: [1.8, 6.1], J: [8.0, 6.1],
  K: [-3.1, 8.95], L: [1.8, 8.95], M: [8.0, 8.95],
  R: [-0.8, 6.1], S: [0, 6.1],
};

export const MB_FORMS = {
  atx:  { label: 'ATX',        u: [-3.75, 8.25], v: [-0.4, 9.2],   holes: ['A','C','F','G','H','J','K','L','M'], slots: 7 },
  matx: { label: 'Micro-ATX',  u: [-1.35, 8.25], v: [-0.4, 9.2],   holes: ['B','C','F','H','J','L','M','R','S'], slots: 4 },
  itx:  { label: 'Mini-ITX',   u: [1.55, 1.55 + 170 / IN], v: [-0.4, -0.4 + 170 / IN], holes: ['C','F','H','J'], slots: 1 },
};

export const MB_HOLE_D = 3.96;          // board hole (0.156")
export const IO_APERTURE = {            // relative to datum B, inches (u) / mm (above board top)
  u0: 2.096, w: 6.25 * IN, h: 1.75 * IN, aboveBoardTop: 3.81, panelFromDatum: 0.483 * IN,
};

// Expansion slots. Tongue centre (Protocase fig. 9/10): 0.558" + n*0.8" from the board edge
// furthest from the I/O. Converted to datum B: top slot tongue at u = 1.608".
export const SLOT_PITCH = 0.8 * IN;     // 20.32
export const SLOT1_TONGUE_U = 1.608;    // inches from datum B
export const PCB_FROM_TONGUE = 10.6;    // mm, card PCB centre above tongue centre (matches PCI pin-1 line of mATX fig. 3 within 0.7 mm)
export const BRACKET_FROM_PCB = 7.1;    // mm, bracket centre sits this far toward the component side of the PCB (estimate)
export const TONGUE_FROM_EDGE = 0.69;   // mm, tongue centre outside board rear edge
export const TONGUE_SLOT = { w: 10.69, l: 1.42 };
export const TAB_ABOVE_BOARD = 104;     // mm, bracket tab underside above board top (estimate, adjustable)
export const TAB_SCREW_IN = 6.35;       // mm, tab screw from bracket outer face (estimate)

// ATX PSU (ATX12V PSDG 2.2 fig. 9). Rear face viewed from outside, origin bottom-left.
export const PSU = {
  w: 150, h: 86,
  holes: [[6, 80], [144, 80], [6, 16], [120, 6]],
  holeD: 3.7,                           // clearance for #6-32 UNC
};
export const psuHolesBothWays = () => {
  const a = PSU.holes.map(([x, y]) => [x, y]);
  const b = PSU.holes.map(([x, y]) => [PSU.w - x, PSU.h - y]);
  return [...a, ...b];
};

// 3.5" drive bottom holes (SFF-8301): width 101.6, holes 95.25 apart, rows A7, A7+A6, A7+A13 from connector end.
export const HDD35 = { w: 101.6, l: 147, h: 26.1, across: 95.25, rows: [41.28, 41.28 + 44.45, 41.28 + 76.2], holeD: 3.7 };
// 2.5" drive bottom holes (SFF-8201): width 69.85, holes 61.72 apart, rows 76.6 apart.
export const SSD25 = { w: 69.85, l: 100.45, h: 7, across: 61.72, rows: [14.0, 14.0 + 76.6], holeD: 3.4 };

// Fans / radiators
export const FAN = { 120: { hole: 105.0, size: 120 }, 140: { hole: 124.5, size: 140 } };
export const RADS = {
  aio360: { fan: 120, count: 3, len: 397, w: 120, t: 27, label: 'AIO 360 mm' },
  aio280: { fan: 140, count: 2, len: 315, w: 140, t: 27, label: 'AIO 280 mm' },
  aio240: { fan: 120, count: 2, len: 277, w: 120, t: 27, label: 'AIO 240 mm' },
  air:    null,
  airlp:  null,
};
// Air coolers: height above the CPU (tower ~155-165 mm, low-profile ~45-70 mm)
export const AIR_COOLERS = { air: { h: 158, label: 'Air cooler tower' }, airlp: { h: 70, label: 'Air cooler low-profile' } };

export const M3_CLEAR = 3.4;
export const M3_TAP = 2.5;
export const NUT_M3 = { af: 5.5, t: 2.4 };
