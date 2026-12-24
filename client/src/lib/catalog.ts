import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { WallId } from "@shared/brand.config";
import { buildSeedProductsAsModels } from "./firebase/seedData";
import {
  defaultSettingsObject,
  subscribePublicProducts,
  subscribeStoreSettings,
} from "./firebase/services";
import type { Order, Product, StoreSettings } from "./firebase/types";

/**
 * Storefront-friendly piece shape backed directly by Cloud Firestore `products`.
 * When Firestore is brand-new (empty) or temporarily unreachable, falls back cleanly
 * to the bundled 34-item showroom catalog so visitors can browse and test immediately.
 */
export type CatalogPiece = Product & {
  wall: WallId;
  priceCents: number;
};

export type PublicOrder = Order;

function toCatalogPiece(p: Product): CatalogPiece {
  return {
    ...p,
    wall: p.category,
    priceCents: Math.round((Number(p.price) || 0) * 100),
  };
}

const DEMO_FALLBACK_PIECES: CatalogPiece[] = buildSeedProductsAsModels()
  .filter(p => p.status !== "draft")
  .map(toCatalogPiece);

export function useCatalog() {
  const [raw, setRaw] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    setIsLoading(true);
    setIsError(false);
    setError(null);

    // If a browser extension/VPN delays Firestore on first load, show the bundled demo showroom
    // rather than leaving the visitor stuck on a blank poster forever.
    const fallbackTimer = setTimeout(() => {
      setIsLoading(false);
    }, 4500);

    const unsub = subscribePublicProducts(
      products => {
        clearTimeout(fallbackTimer);
        setRaw(products);
        setIsLoading(false);
      },
      err => {
        clearTimeout(fallbackTimer);
        console.warn("[Catalog] Firestore subscription error (showing demo preview):", err);
        setError(err);
        setIsError(true);
        setIsLoading(false);
      },
    );
    return () => {
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, [reloadTick]);

  const isDemoFallback = raw.length === 0;
  const pieces = useMemo(
    () => (raw.length > 0 ? raw.map(toCatalogPiece) : DEMO_FALLBACK_PIECES),
    [raw],
  );

  const byWall = useMemo(() => {
    const m: Record<WallId, CatalogPiece[]> = {
      jackets: [],
      knits: [],
      "hats-bags": [],
      boots: [],
    };
    for (const p of pieces) {
      m[p.wall]?.push(p);
    }
    for (const k of Object.keys(m) as WallId[]) {
      m[k].sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
    }
    return m;
  }, [pieces]);

  const byId = useMemo(() => new Map(pieces.map(p => [p.id, p])), [pieces]);

  return {
    data: pieces,
    pieces,
    byWall,
    byId,
    isLoading,
    isError,
    isDemoFallback,
    error,
    refetch: () => setReloadTick(t => t + 1),
  };
}

/* ───────────────────────── Store Settings Context ───────────────────────── */

interface StoreSettingsContextValue {
  settings: StoreSettings;
  loaded: boolean;
}

const StoreSettingsCtx = createContext<StoreSettingsContextValue>({
  settings: defaultSettingsObject(),
  loaded: false,
});

export function StoreSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings>(() => defaultSettingsObject());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const unsub = subscribeStoreSettings(
      next => {
        setSettings(next);
        setLoaded(true);
      },
      err => {
        console.warn("[Settings] Firestore subscription fallback to defaults:", err);
        setLoaded(true);
      },
    );
    return unsub;
  }, []);

  const value = useMemo(() => ({ settings, loaded }), [settings, loaded]);
  return createElement(StoreSettingsCtx.Provider, { value }, children);
}

export function useStoreSettings() {
  return useContext(StoreSettingsCtx);
}

/** Phones get the half-size copy of a scene picture (`-sm.webp`) when one exists. */
export function sceneImage(url: string, small: boolean) {
  if (!small || !url.startsWith("/scene/pieces/") || !url.endsWith(".webp")) return url;
  return url.replace(/\.webp$/, "-sm.webp");
}
