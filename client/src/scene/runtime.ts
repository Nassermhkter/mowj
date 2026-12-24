import type { Layout } from "./layout";

/**
 * Mutable per-frame state shared by the 3D components. Kept outside React so dragging the
 * rail or gliding the camera never re-renders the tree.
 */
export const runtime = {
  layout: null as Layout | null,
  rail: {
    /** rail offset in metres */
    u: 0,
    v: 0,
    /** acceleration of the rail last frame (drives the sway) */
    accel: 0,
    dragging: false,
    /** set by Showroom3D while a drag is in progress */
    dragTarget: 0,
    /** when set, the rail springs to this offset (opening a piece rolls the rail to it) */
    goal: null as number | null,
  },
  /** pointer in NDC (-1..1), smoothed by the camera rig for a tiny parallax */
  pointer: { x: 0, y: 0 },
  /** 0..1 how much the room is in "a piece is open" mode */
  focus: 0,
  /** camera x as currently drawn */
  camX: 0,
  /** ids hovered → impulse queue for the sway */
  impulses: new Map<string, number>(),
  /** true while something is still moving; the frame loop keeps drawing */
  busyUntil: 0,
  /** something that casts a shadow moved this frame → redraw the shadow map */
  shadowDirty: true,
};

export function wrapRail(x: number, length: number) {
  const h = length / 2;
  return ((((x + h) % length) + length) % length) - h;
}

/** Snap target for the rail: the nearest offset that centres a piece. */
export function railSnap(u: number, spacing: number, count: number, loop: boolean, minU: number, maxU: number) {
  const evenShift = count % 2 === 0 ? spacing / 2 : 0;
  const snapped = Math.round((u - evenShift) / spacing) * spacing + evenShift;
  if (loop) return snapped;
  return Math.min(maxU, Math.max(minU, snapped));
}
