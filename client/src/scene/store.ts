import type { WallId } from "@shared/brand.config";
import { useSyncExternalStore } from "react";

export type ScreenRect = { left: number; right: number; top: number; bottom: number };

export type ShowroomState = {
  wall: WallId;
  focusedId: string | null;
  /** Hovered piece and where its name label goes (CSS px). */
  hover: { id: string; x: number; y: number } | null;
  /** Projected screen rect of the opened piece, for the arrows beside it. */
  focusRect: ScreenRect | null;
  /** "poster" until the 3D room has drawn its first full frame. */
  mode: "poster" | "3d" | "still";
};

type Listener = () => void;

let state: ShowroomState = {
  wall: "jackets",
  focusedId: null,
  hover: null,
  focusRect: null,
  mode: "poster",
};
const listeners = new Set<Listener>();

export const showroom = {
  get: () => state,
  set(patch: Partial<ShowroomState>) {
    let changed = false;
    for (const k of Object.keys(patch) as (keyof ShowroomState)[]) {
      if (state[k] !== patch[k]) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    state = { ...state, ...patch };
    listeners.forEach(l => l());
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useShowroom<T>(select: (s: ShowroomState) => T): T {
  return useSyncExternalStore(
    showroom.subscribe,
    () => select(showroom.get()),
    () => select(showroom.get()),
  );
}

/** Commands the UI sends to the 3D rail (drag from the still view, keyboard, etc.). */
export const railCommands = {
  nudge: (_dir: number) => {},
};
