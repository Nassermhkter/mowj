import type { WallId } from "@shared/brand.config";
import type { Timestamp } from "firebase/firestore";

export type CategoryId = WallId; // "jackets" | "knits" | "hats-bags" | "boots"
export type ProductStatus = "available" | "reserved" | "sold" | "draft";
export type ImageKind = "cutout" | "photo";
export type Fulfilment = "ship" | "pickup";
export type OrderStatus = "received" | "packed" | "shipped" | "ready" | "picked_up" | "cancelled";
export type UserRole = "owner" | "admin" | "manager" | "fulfillment" | "viewer";

export interface MeasurementRow {
  label: string;
  inches: number;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: CategoryId;
  era: string;
  tagSize: string;
  measurements: MeasurementRow[];
  condition: string;
  price: number; // USD
  compareAtPrice?: number | null;
  imageUrl: string;
  imageKind: ImageKind;
  gallery: string[];
  status: ProductStatus;
  featured: boolean;
  stock: number;
  scale: number;
  hangAt: number;
  sortOrder: number;
  isDemo: boolean;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
}

export interface ProductInput {
  id?: string;
  slug?: string;
  title: string;
  description: string;
  category: CategoryId;
  era: string;
  tagSize: string;
  measurements: MeasurementRow[];
  condition: string;
  price: number;
  compareAtPrice?: number | null;
  imageUrl: string;
  imageKind: ImageKind;
  gallery: string[];
  status: ProductStatus;
  featured: boolean;
  stock: number;
  scale: number;
  hangAt: number;
  sortOrder?: number;
}

export interface ShippingAddress {
  address1: string;
  address2?: string | null;
  city: string;
  state: string;
  zip: string;
}

export interface OrderItem {
  productId: string;
  title: string;
  era: string;
  tagSize: string;
  price: number; // USD
  imageUrl: string;
}

export interface Order {
  id: string;
  token: string;
  orderNumber: string;
  customerName: string;
  email: string;
  phone: string;
  fulfilment: Fulfilment;
  shippingAddress: ShippingAddress | null;
  items: OrderItem[];
  subtotal: number;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  trackingNumber: string | null;
  customerNote: string | null;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
  packedAt?: Timestamp | Date | null;
  shippedAt?: Timestamp | Date | null;
  readyAt?: Timestamp | Date | null;
  pickedUpAt?: Timestamp | Date | null;
  cancelledAt?: Timestamp | Date | null;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Timestamp | Date;
  lastLoginAt: Timestamp | Date;
}

export interface TeamInvite {
  id: string;
  email: string;
  name: string;
  role: Exclude<UserRole, "owner">;
  status: "pending" | "accepted" | "revoked";
  createdBy: string;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
}

export interface StoreSettings {
  storeName: string;
  storeDescription: string;
  contactEmail: string;
  contactPhone: string;
  whatsapp: string;
  instagram: string;
  shippingPrice: number; // USD
  pickupEnabled: boolean;
  shippingEnabled: boolean;
  currency: string;
  announcement: string;
  updatedAt: Timestamp | Date;
}

export type ActivityEntityType = "product" | "order" | "user" | "settings" | "seed" | "system";

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  entityType: ActivityEntityType;
  entityId: string;
  description: string;
  timestamp: Timestamp | Date;
}

export function tsToDate(value: Timestamp | Date | string | number | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === "object" && "toDate" in value && typeof value.toDate === "function") {
    return value.toDate();
  }
  const d = new Date(value as string | number);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:" || parsed.protocol === "tel:";
  } catch {
    return false;
  }
}
