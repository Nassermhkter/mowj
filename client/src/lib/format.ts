/** Arabic & Yemeni Rial (YER) / USD formatting helpers. */
import type { Timestamp } from "firebase/firestore";

export type DateInput = Date | string | number | Timestamp;
export type SupportedCurrency = "YER" | "USD";

export const DEFAULT_CURRENCY: SupportedCurrency = "YER";
export const DEFAULT_YER_RATE = 530;

const CURRENCY_STORAGE_KEY = "lt-currency-v1";
const YER_RATE_STORAGE_KEY = "lt-yer-rate-v1";

export function normalizeCurrency(value?: string | null): SupportedCurrency {
  return value === "USD" ? "USD" : "YER";
}

export function getStoredCurrency(): SupportedCurrency {
  try {
    if (typeof window === "undefined") return DEFAULT_CURRENCY;
    const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (saved === "USD" || saved === "YER") return saved;
  } catch {
    /* ignore storage errors */
  }
  return DEFAULT_CURRENCY;
}

export function setStoredCurrency(c: SupportedCurrency): void {
  try {
    if (typeof window !== "undefined") localStorage.setItem(CURRENCY_STORAGE_KEY, c);
  } catch {
    /* ignore storage errors */
  }
}

export function getStoredYerRate(): number {
  try {
    if (typeof window === "undefined") return DEFAULT_YER_RATE;
    const raw = Number(localStorage.getItem(YER_RATE_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= 50 && raw <= 20000) return Math.round(raw);
  } catch {
    /* ignore storage errors */
  }
  return DEFAULT_YER_RATE;
}

export function setStoredYerRate(rate: number): void {
  try {
    if (typeof window !== "undefined" && Number.isFinite(rate) && rate >= 50 && rate <= 20000) {
      localStorage.setItem(YER_RATE_STORAGE_KEY, String(Math.round(rate)));
    }
  } catch {
    /* ignore storage errors */
  }
}

const toDate = (d: DateInput) => {
  if (d instanceof Date) return d;
  if (typeof d === "object" && d !== null && "toDate" in d && typeof d.toDate === "function") {
    return d.toDate();
  }
  return new Date(d as string | number);
};

function formatYerFromUsd(usdAmount: number, rate: number): string {
  const yer = Math.round(usdAmount * rate);
  return `${yer.toLocaleString("en-US")} ر.ي`;
}

/**
 * Formats base USD cents into active currency (YER default using stored exchange rate, or USD).
 */
export const money = (
  cents: number,
  opts: { whole?: boolean; currency?: string; yerRate?: number } = {},
) => {
  const cur = normalizeCurrency(opts.currency ?? getStoredCurrency());
  const usd = (Number(cents) || 0) / 100;
  if (cur === "YER") {
    const rate = opts.yerRate ?? getStoredYerRate();
    return formatYerFromUsd(usd, rate);
  }
  const whole = opts.whole ?? cents % 100 === 0;
  return usd.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
};

/** Formats base USD dollar amounts directly (e.g. 185 -> "98,050 ر.ي" or "$185"). */
export const moneyUsd = (
  amount: number,
  opts: { whole?: boolean; currency?: string; yerRate?: number } = {},
) => money(Math.round((Number(amount) || 0) * 100), opts);

/** Totals formatter: two decimals for USD, whole rials for YER. */
export const money2 = (cents: number, currency?: string, yerRate?: number) => {
  const cur = normalizeCurrency(currency ?? getStoredCurrency());
  const usd = (Number(cents) || 0) / 100;
  if (cur === "YER") {
    return formatYerFromUsd(usd, yerRate ?? getStoredYerRate());
  }
  return usd.toLocaleString("en-US", { style: "currency", currency: "USD" });
};

export const money2Usd = (amount: number, currency?: string, yerRate?: number) =>
  money2(Math.round((Number(amount) || 0) * 100), currency, yerRate);

/** Arabic short date: الثلاثاء، 25/11 */
export const shortDate = (d: DateInput) => {
  const x = toDate(d);
  if (Number.isNaN(x.getTime())) return "—";
  const wd = x.toLocaleDateString("ar-YE", { weekday: "short" });
  return `${wd}، ${x.getDate()}/${x.getMonth() + 1}`;
};

/** Arabic 12h time: 2:30 م */
export const time = (d: DateInput) => {
  const x = toDate(d);
  if (Number.isNaN(x.getTime())) return "";
  let h = x.getHours();
  const m = x.getMinutes();
  const ap = h >= 12 ? "م" : "ص";
  h = h % 12 || 12;
  return `${h}:${m.toString().padStart(2, "0")} ${ap}`;
};

/** الثلاثاء، 25/11 · 2:30 م */
export const stamp = (d: DateInput) => {
  const t = time(d);
  return t ? `${shortDate(d)} · ${t}` : shortDate(d);
};

const FRACTIONS: [number, string][] = [
  [0.125, "⅛"],
  [0.25, "¼"],
  [0.375, "⅜"],
  [0.5, "½"],
  [0.625, "⅝"],
  [0.75, "¾"],
  [0.875, "⅞"],
];

/** 25.5 → "25½" */
export const inchesNumber = (n: number) => {
  const whole = Math.floor(n + 1e-6);
  const frac = n - whole;
  if (frac < 0.06) return `${whole}`;
  const [, glyph] = FRACTIONS.reduce((best, f) =>
    Math.abs(f[0] - frac) < Math.abs(best[0] - frac) ? f : best,
  );
  return whole ? `${whole}${glyph}` : glyph;
};

export const inches = (n: number) => `${inchesNumber(n)} بوصة`;

export const MEASUREMENT_LABEL_AR: Record<string, string> = {
  "Pit to pit": "عرض الصدر",
  Length: "الطول",
  Sleeve: "الكم",
  "Inside circumference": "المحيط الداخلي",
  Brim: "الحافة",
  Width: "العرض",
  Height: "الارتفاع",
  "Strap drop": "طول الحزام",
  Insole: "النعل الداخلي",
  "Shaft height": "ارتفاع الساق",
  "Outsole width": "عرض النعل الخارجي",
};

export function measureLabelAr(label: string): string {
  return MEASUREMENT_LABEL_AR[label] ?? label;
}

/** Formats a typed phone number cleanly. */
export const prettyPhone = (s: string) => {
  const d = s.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  if (d.length !== 10) return s;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
};
