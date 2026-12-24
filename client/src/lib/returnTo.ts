/** Manus login always lands on "/". Pages that start a login leave a note here so we can go back. */
export const RETURN_KEY = "lt-return-v1";

export function rememberReturn(path: string) {
  try {
    localStorage.setItem(RETURN_KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    /* private mode */
  }
}

/** Returns the saved path once (within 15 minutes), then forgets it. */
export function takeReturn(): string | null {
  try {
    const raw = localStorage.getItem(RETURN_KEY);
    if (!raw) return null;
    localStorage.removeItem(RETURN_KEY);
    const { path, at } = JSON.parse(raw) as { path?: string; at?: number };
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return null;
    if (!at || Date.now() - at > 15 * 60_000) return null;
    return path;
  } catch {
    return null;
  }
}
