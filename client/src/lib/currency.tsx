import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { money, money2, money2Usd, moneyUsd, getStoredCurrency, setStoredCurrency, getStoredYerRate, setStoredYerRate, type SupportedCurrency } from "./format";

export type { SupportedCurrency };

interface CurrencyContextValue {
  currency: SupportedCurrency;
  setCurrency: (c: SupportedCurrency) => void;
  toggleCurrency: () => void;
  yerRate: number;
  setYerRate: (rate: number) => void;
  formatCents: (cents: number, opts?: { whole?: boolean }) => string;
  formatCents2: (cents: number) => string;
  formatUsd: (amount: number, opts?: { whole?: boolean }) => string;
  formatUsd2: (amount: number) => string;
  currencyLabel: string;
}

const CurrencyCtx = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<SupportedCurrency>(() => getStoredCurrency());
  const [yerRate, setYerRateState] = useState<number>(() => getStoredYerRate());

  useEffect(() => {
    setStoredCurrency(currency);
  }, [currency]);

  useEffect(() => {
    setStoredYerRate(yerRate);
  }, [yerRate]);

  const setCurrency = useCallback((c: SupportedCurrency) => {
    setCurrencyState(c);
    setStoredCurrency(c);
  }, []);

  const toggleCurrency = useCallback(() => {
    setCurrencyState(prev => {
      const next: SupportedCurrency = prev === "YER" ? "USD" : "YER";
      setStoredCurrency(next);
      return next;
    });
  }, []);

  const setYerRate = useCallback((rate: number) => {
    const clean = Number.isFinite(rate) && rate >= 50 && rate <= 20000 ? Math.round(rate) : 530;
    setYerRateState(clean);
    setStoredYerRate(clean);
  }, []);

  const formatCents = useCallback(
    (cents: number, opts?: { whole?: boolean }) => money(cents, { ...opts, currency, yerRate }),
    [currency, yerRate],
  );
  const formatCents2 = useCallback(
    (cents: number) => money2(cents, currency, yerRate),
    [currency, yerRate],
  );
  const formatUsd = useCallback(
    (amount: number, opts?: { whole?: boolean }) => moneyUsd(amount, { ...opts, currency, yerRate }),
    [currency, yerRate],
  );
  const formatUsd2 = useCallback(
    (amount: number) => money2Usd(amount, currency, yerRate),
    [currency, yerRate],
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      setCurrency,
      toggleCurrency,
      yerRate,
      setYerRate,
      formatCents,
      formatCents2,
      formatUsd,
      formatUsd2,
      currencyLabel: currency === "YER" ? "ر.ي" : "USD",
    }),
    [currency, setCurrency, toggleCurrency, yerRate, setYerRate, formatCents, formatCents2, formatUsd, formatUsd2],
  );

  return <CurrencyCtx.Provider value={value}>{children}</CurrencyCtx.Provider>;
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyCtx);
  if (!ctx) {
    // Graceful fallback outside provider
    return {
      currency: getStoredCurrency(),
      setCurrency: setStoredCurrency,
      toggleCurrency: () => undefined,
      yerRate: getStoredYerRate(),
      setYerRate: setStoredYerRate,
      formatCents: (cents, opts) => money(cents, opts),
      formatCents2: cents => money2(cents),
      formatUsd: (amount, opts) => moneyUsd(amount, opts),
      formatUsd2: amount => money2Usd(amount),
      currencyLabel: getStoredCurrency() === "YER" ? "ر.ي" : "USD",
    };
  }
  return ctx;
}
