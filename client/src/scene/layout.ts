import { brand, type WallConfig, type WallId } from "@shared/brand.config";
import type { CatalogPiece } from "@/lib/catalog";

/**
 * Pure geometry for the showroom: where every wall, fixture, sign and piece sits.
 * Units are metres. The back wall is the plane z = 0 (facing +z), the floor is y = 0.
 * The four walls of brand.config are bays side by side along x, split by plaster piers,
 * so the camera only ever slides sideways and stays frontal.
 */

export type Device = "desktop" | "phone";

export type Frame = { w: number; h: number; cy: number; fov: number };

export const RAIL = { y: 1.95, z: 0.28, r: 0.016 };
/** Distance of a slanted shelf's back edge from the wall. */
export const SHELF_BACK_Z = 0.04;

export type HangKind = "rail" | "peg-front" | "peg-back" | "stand";

export type Slot = {
  pieceId: string;
  wall: WallId;
  /** index along its wall (for the arrows and the rail) */
  index: number;
  kind: HangKind;
  /** rest pivot: the hang point for hanging pieces, bottom centre for standing ones */
  x: number;
  y: number;
  z: number;
  /** lean toward the viewer (slanted shelf) */
  tilt: number;
  rotY: number;
  /** picture height in metres */
  height: number;
  /** where the pivot sits on the picture, as a fraction of height from the top */
  hangAt: number;
};

export type Rail = {
  bayX: number;
  spacing: number;
  count: number;
  loop: boolean;
  /** loop length (count × spacing) */
  length: number;
  /** drag limits when the rail does not loop */
  minU: number;
  maxU: number;
  x0: number;
  x1: number;
  brackets: number[];
};

export type Cubbies = {
  x: number;
  y: number;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  depth: number;
  board: number;
};

export type Pegboard = { x: number; y: number; w: number; h: number; z: number; pegs: { x: number; y: number }[] };

export type Shelf = { x: number; y: number; len: number; depth: number; angle: number };

export type Sign = { text: string; x: number; y: number; size: number; italic?: boolean; color: "ink" | "soft" };

export type Bay = {
  wall: WallConfig;
  x: number;
  width: number;
  slots: Slot[];
  signs: Sign[];
  rail?: Rail;
  cubbies?: Cubbies;
  pegboard?: Pegboard;
  shelves?: Shelf[];
};

export type Layout = {
  device: Device;
  aspect: number;
  frame: Frame;
  /** camera distance from the plane z = 0.3 */
  distance: number;
  visW: number;
  visH: number;
  bays: Bay[];
  piers: { x: number; w: number }[];
  totalW: number;
};

export function deviceFor(width: number, height: number): Device {
  const a = width / Math.max(1, height);
  return a < 0.8 || width < 640 ? "phone" : "desktop";
}

export function frameFor(device: Device, aspect: number): Frame {
  if (device === "phone") return { w: 1.62, h: 3.35, cy: 2.0, fov: 34 };
  const t = Math.min(1, Math.max(0, (aspect - 1) / 0.5));
  return { w: 4.2 + (5.8 - 4.2) * t, h: 3.25, cy: 1.68, fov: 30 };
}

export function viewFor(frame: Frame, aspect: number) {
  const t = Math.tan((frame.fov * Math.PI) / 360);
  const distance = Math.max(frame.h / (2 * t), frame.w / (2 * t * aspect));
  return { distance, visH: 2 * distance * t, visW: 2 * distance * t * aspect };
}

/** Per-device size of pieces relative to the wall's pieceHeight. */
const PHONE_SCALE: Record<string, number> = { rail: 1, cubbies: 0.88, pegboard: 0.82, "slanted-shelf": 0.9 };

function pieceHeight(wall: WallConfig, p: CatalogPiece, device: Device) {
  const s = device === "phone" ? PHONE_SCALE[wall.fixture] ?? 1 : 1;
  return wall.pieceHeight * (p.scale || 1) * s;
}

type BayDraft = Omit<Bay, "x" | "width"> & { fixtureW: number };

function railBay(wall: WallConfig, list: CatalogPiece[], device: Device, visW: number): BayDraft {
  const n = Math.max(1, list.length);
  const spacing = device === "phone" ? 0.8 : Math.min(1.05, Math.max(0.8, (visW + 1.1) / n));
  const length = n * spacing;
  const loop = length >= visW + 1.1;
  const span = Math.max(length, visW) + 0.4;
  const over = Math.max(0, (length - visW) / 2 + 0.25);
  const slots: Slot[] = list.map((p, i) => ({
    pieceId: p.id,
    wall: wall.id,
    index: i,
    kind: "rail",
    x: (i - (n - 1) / 2) * spacing,
    y: RAIL.y + RAIL.r,
    z: RAIL.z - 0.006 - (i % 3) * 0.004,
    tilt: 0,
    rotY: ((i % 2 ? 1 : -1) * 2 * Math.PI) / 180,
    height: pieceHeight(wall, p, device),
    hangAt: 0,
  }));
  const signs: Sign[] =
    device === "phone"
      ? [
          { text: brand.wordmark.line1, x: 0, y: 3.2, size: Math.min(0.44, visW * 0.27), color: "ink" },
          { text: brand.wordmark.line2, x: 0, y: 2.78, size: Math.min(0.44, visW * 0.27), color: "ink" },
          { text: brand.heroHeadline, x: 0, y: 2.36, size: 0.105, italic: true, color: "soft" },
        ]
      : [
          {
            text: `${brand.wordmark.line1} ${brand.wordmark.line2}`,
            x: 0,
            y: 2.84,
            size: Math.min(0.64, visW * 0.108),
            color: "ink",
          },
          { text: brand.heroHeadline, x: 0, y: 2.37, size: 0.15, italic: true, color: "soft" },
        ];
  const half = span / 2;
  const step = device === "phone" ? 1.6 : 1.9;
  const nB = Math.max(2, Math.round(span / step) + 1);
  const brackets = Array.from({ length: nB }, (_, i) => -half + 0.15 + ((span - 0.3) * i) / (nB - 1));
  return {
    wall,
    slots,
    signs,
    rail: { bayX: 0, spacing, count: n, loop, length, minU: loop ? -Infinity : -over, maxU: loop ? Infinity : over, x0: -half, x1: half, brackets },
    fixtureW: span,
  };
}

function cubbyBay(wall: WallConfig, list: CatalogPiece[], device: Device): BayDraft {
  const n = Math.max(1, list.length);
  const phone = device === "phone";
  const cols = phone ? 2 : n <= 6 ? 3 : 4;
  const rows = Math.max(phone ? 3 : 2, Math.ceil(n / cols));
  const cellW = phone ? 0.68 : 0.8;
  const cellH = phone ? 0.5 : 0.56;
  const board = 0.035;
  const depth = 0.42;
  const unitW = cols * cellW + (cols + 1) * board;
  const unitH = rows * cellH + (rows + 1) * board;
  const y0 = phone ? 0.68 : 0.72;
  const slots: Slot[] = list.map((p, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const row = rows - 1 - r; // fill from the top shelf down
    return {
      pieceId: p.id,
      wall: wall.id,
      index: i,
      kind: "stand",
      x: -unitW / 2 + board + c * (cellW + board) + cellW / 2,
      y: y0 + board + row * (cellH + board),
      z: depth * 0.55,
      tilt: 0,
      rotY: 0,
      height: pieceHeight(wall, p, device),
      hangAt: 1,
    };
  });
  const top = y0 + unitH;
  return {
    wall,
    slots,
    signs: wall.sign ? [{ text: wall.sign, x: 0, y: top + (phone ? 0.5 : 0.58), size: phone ? 0.36 : 0.52, color: "ink" }] : [],
    cubbies: { x: 0, y: y0, cols, rows, cellW, cellH, depth, board },
    fixtureW: unitW,
  };
}

function pegBay(wall: WallConfig, list: CatalogPiece[], device: Device): BayDraft {
  const n = Math.max(1, list.length);
  const phone = device === "phone";
  const cols = phone ? Math.min(3, n) : Math.min(5, n);
  const rows = Math.ceil(n / cols);
  const pitchX = phone ? 0.5 : 0.8;
  const pitchY = phone ? 0.85 : 0.95;
  const w = cols * pitchX + (phone ? 0.08 : 0.5);
  const h = rows * pitchY + (phone ? 0.35 : 0.55);
  const y0 = phone ? 0.6 : 0.62;
  const z = 0.05;
  const pegTipZ = z + 0.015 + 0.1;
  const pegs: { x: number; y: number }[] = [];
  const slots: Slot[] = list.map((p, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const inRow = Math.min(cols, n - r * cols);
    const px = (c - (inRow - 1) / 2) * pitchX;
    const py = y0 + h - (phone ? 0.25 : 0.3) - r * pitchY;
    pegs.push({ x: px, y: py });
    const hat = (p.hangAt ?? 0) > 0.05;
    return {
      pieceId: p.id,
      wall: wall.id,
      index: i,
      kind: hat ? "peg-front" : "peg-back",
      x: px,
      y: py,
      z: hat ? pegTipZ - 0.01 : pegTipZ - 0.035,
      tilt: 0,
      rotY: 0,
      height: pieceHeight(wall, p, device),
      hangAt: p.hangAt ?? 0,
    };
  });
  return {
    wall,
    slots,
    signs: wall.sign ? [{ text: wall.sign, x: 0, y: y0 + h + (phone ? 0.4 : 0.5), size: phone ? 0.3 : 0.46, color: "ink" }] : [],
    pegboard: { x: 0, y: y0, w, h, z, pegs },
    fixtureW: w,
  };
}

function shelfBay(wall: WallConfig, list: CatalogPiece[], device: Device): BayDraft {
  const n = Math.max(1, list.length);
  const phone = device === "phone";
  const perShelf = phone ? 2 : n <= 5 ? n : Math.min(5, Math.ceil(n / 2));
  const tiers = Math.max(phone ? 2 : 1, Math.ceil(n / perShelf));
  const pitch = phone ? 0.68 : 0.8;
  const len = perShelf * pitch + 0.25;
  const depth = 0.32;
  const angle = 0.2;
  const tierGap = phone ? 0.9 : 0.95;
  const baseY = phone ? 0.85 : tiers > 1 ? 0.85 : 1.2;
  const shelves: Shelf[] = Array.from({ length: tiers }, (_, t) => ({ x: 0, y: baseY + (tiers - 1 - t) * tierGap, len, depth, angle }));
  const slots: Slot[] = list.map((p, i) => {
    const t = Math.min(tiers - 1, Math.floor(i / perShelf));
    const c = i - t * perShelf;
    const inShelf = Math.min(perShelf, n - t * perShelf);
    const s = shelves[t];
    // shelf.y is the top surface at the front edge; the board rises toward the wall.
    // Pieces stand 45% of the depth back from the front edge.
    const d = depth * 0.45;
    return {
      pieceId: p.id,
      wall: wall.id,
      index: i,
      kind: "stand",
      x: (c - (inShelf - 1) / 2) * pitch,
      y: s.y + d * Math.sin(angle),
      z: SHELF_BACK_Z + (depth - d) * Math.cos(angle),
      tilt: angle * 0.9,
      rotY: 0,
      height: pieceHeight(wall, p, device),
      hangAt: 1,
    };
  });
  const top = shelves[0].y + 0.62;
  return {
    wall,
    slots,
    signs: wall.sign ? [{ text: wall.sign, x: 0, y: top + (phone ? 0.48 : 0.6), size: phone ? 0.36 : 0.52, color: "ink" }] : [],
    shelves,
    fixtureW: len,
  };
}

export function buildLayout(
  pieces: Record<WallId, CatalogPiece[]>,
  device: Device,
  aspect: number,
): Layout {
  const frame = frameFor(device, aspect);
  const { distance, visW, visH } = viewFor(frame, aspect);
  const pierW = device === "phone" ? 0.45 : 0.7;
  const drafts = brand.walls.map(wall => {
    const list = pieces[wall.id] ?? [];
    switch (wall.fixture) {
      case "rail":
        return railBay(wall, list, device, visW);
      case "cubbies":
        return cubbyBay(wall, list, device);
      case "pegboard":
        return pegBay(wall, list, device);
      default:
        return shelfBay(wall, list, device);
    }
  });
  const bays: Bay[] = [];
  const piers: { x: number; w: number }[] = [];
  let cursor = 0;
  drafts.forEach((d, i) => {
    const width = Math.max(visW + (device === "phone" ? 0.5 : 0.6), d.fixtureW + (device === "phone" ? 0.6 : 1.4));
    const x = cursor + width / 2;
    const { fixtureW: _f, ...rest } = d;
    const bay: Bay = { ...rest, x, width };
    // shift everything of the bay to its centre x
    bay.slots = bay.slots.map(s => ({ ...s, x: s.x + x }));
    bay.signs = bay.signs.map(s => ({ ...s, x: s.x + x }));
    if (bay.rail) bay.rail = { ...bay.rail, bayX: x, x0: bay.rail.x0 + x, x1: bay.rail.x1 + x, brackets: bay.rail.brackets.map(b => b + x) };
    if (bay.cubbies) bay.cubbies = { ...bay.cubbies, x: bay.cubbies.x + x };
    if (bay.pegboard) bay.pegboard = { ...bay.pegboard, x: bay.pegboard.x + x, pegs: bay.pegboard.pegs.map(p => ({ ...p, x: p.x + x })) };
    if (bay.shelves) bay.shelves = bay.shelves.map(s => ({ ...s, x: s.x + x }));
    bays.push(bay);
    cursor += width;
    if (i < drafts.length - 1) {
      piers.push({ x: cursor + pierW / 2, w: pierW });
      cursor += pierW;
    }
  });
  return { device, aspect, frame, distance, visW, visH, bays, piers, totalW: cursor };
}

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
