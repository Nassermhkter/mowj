import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

const KEY = "lt-bag-v2";

type BagCtx = {
  ids: string[];
  has: (id: string) => boolean;
  add: (id: string) => void;
  remove: (id: string) => void;
  removeMany: (ids: string[]) => void;
  clear: () => void;
  open: boolean;
  setOpen: (v: boolean) => void;
  /** Bumps each time something is added, so the bag button can tick. */
  pulse: number;
};

const Ctx = createContext<BagCtx | null>(null);

function read(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v)
      ? Array.from(new Set(v.filter((n): n is string => typeof n === "string" && n.trim().length > 0)))
      : [];
  } catch {
    return [];
  }
}

export function BagProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>(() => (typeof window === "undefined" ? [] : read()));
  const [open, setOpen] = useState(false);
  const [pulse, setPulse] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(ids));
    } catch {
      /* private mode */
    }
  }, [ids]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setIds(read());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = useCallback((id: string) => {
    setIds(cur => (cur.includes(id) ? cur : [...cur, id]));
    setPulse(p => p + 1);
  }, []);
  const remove = useCallback((id: string) => setIds(cur => cur.filter(x => x !== id)), []);
  const removeMany = useCallback((list: string[]) => setIds(cur => cur.filter(x => !list.includes(x))), []);
  const clear = useCallback(() => setIds([]), []);

  const value = useMemo<BagCtx>(
    () => ({ ids, has: id => ids.includes(id), add, remove, removeMany, clear, open, setOpen, pulse }),
    [ids, add, remove, removeMany, clear, open, pulse],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBag() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBag outside BagProvider");
  return v;
}
