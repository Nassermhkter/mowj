import { brand } from "@shared/brand.config";
import type { Timestamp } from "firebase/firestore";
import { tsToDate, type Fulfilment, type OrderStatus, type StoreSettings } from "./firebase/types";

export type { Fulfilment, OrderStatus };

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "تم الاستلام",
  packed: "تم التغليف",
  shipped: "تم الشحن",
  ready: "جاهز للاستلام",
  picked_up: "تم التسليم",
  cancelled: "ملغي",
};

/** The steps a customer sees on the status page, in order. */
export const STEPS: Record<Fulfilment, OrderStatus[]> = {
  ship: ["received", "packed", "shipped"],
  pickup: ["received", "packed", "ready", "picked_up"],
};

/** Same order of steps as Firestore services (NEXT_ORDER_STATUS). */
export const NEXT: Record<Fulfilment, Partial<Record<OrderStatus, OrderStatus>>> = {
  ship: { received: "packed", packed: "shipped" },
  pickup: { received: "packed", packed: "ready", ready: "picked_up" },
};

export const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  packed: "تحديد كمغلف",
  shipped: "تحديد كمشحون",
  ready: "جاهز للاستلام",
  picked_up: "تم التسليم",
};

export const OPEN_STATUSES: OrderStatus[] = ["received", "packed", "ready"];

type DateLike = Timestamp | Date | string | number | null | undefined;

type Stamps = {
  createdAt: DateLike;
  packedAt?: DateLike;
  shippedAt?: DateLike;
  readyAt?: DateLike;
  pickedUpAt?: DateLike;
  cancelledAt?: DateLike;
};

export function stepTime(o: Stamps, s: OrderStatus): Date | null {
  switch (s) {
    case "received":
      return tsToDate(o.createdAt);
    case "packed":
      return tsToDate(o.packedAt);
    case "shipped":
      return tsToDate(o.shippedAt);
    case "ready":
      return tsToDate(o.readyAt);
    case "picked_up":
      return tsToDate(o.pickedUpAt);
    case "cancelled":
      return tsToDate(o.cancelledAt);
  }
}

export function trackingHref(number?: string | null) {
  const tpl = brand.fulfilment.shipping.trackingUrl;
  if (!number || !tpl) return null;
  return tpl.replace("{tracking}", encodeURIComponent(number.replace(/\s+/g, "")));
}

export function shippingCents(f: Fulfilment, settings?: StoreSettings | null) {
  if (f !== "ship") return 0;
  if (settings && Number.isFinite(settings.shippingPrice)) {
    return Math.round(settings.shippingPrice * 100);
  }
  return brand.fulfilment.shipping.priceCents;
}

export function paymentLine(f: Fulfilment) {
  return f === "ship" ? brand.payment.ship : brand.payment.pickup;
}
