import { brand } from "@shared/brand.config";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { db, emailToInviteKey, storage } from "./config";
import { handleFirestoreError, OperationType } from "./errors";
import { DEFAULT_STORE_SETTINGS, SEED_ORDERS, SEED_PRODUCTS } from "./seedData";
import {
  isSafeImageUrl,
  type ActivityEntityType,
  type ActivityLog,
  type Fulfilment,
  type Order,
  type OrderItem,
  type OrderStatus,
  type Product,
  type ProductInput,
  type ProductStatus,
  type ShippingAddress,
  type StoreSettings,
  type TeamInvite,
  type UserProfile,
  type UserRole,
} from "./types";

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 72) || "piece"
  );
}

function generateSecureToken(length = 24): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function generateId(prefix = "id"): string {
  const rnd = generateSecureToken(10).toLowerCase();
  return `${prefix}-${rnd}`.replace(/[^a-zA-Z0-9_-]/g, "");
}

function generateOrderNumber(): string {
  const d = new Date();
  const y = String(d.getFullYear()).slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const bytes = new Uint16Array(1);
  crypto.getRandomValues(bytes);
  const code = String(1000 + (bytes[0] % 9000));
  return `${brand.orderPrefix}-${y}${m}-${code}`;
}

export class PiecesUnavailableError extends Error {
  constructor(public pieceIds: string[]) {
    super(`unavailable:${pieceIds.join(",")}`);
  }
}

export type Actor = { uid: string; name: string };

/* ───────────────────────── Activity Logs ───────────────────────── */

export async function logActivity(
  actor: Actor,
  action: string,
  entityType: ActivityEntityType,
  entityId: string,
  description: string,
): Promise<void> {
  const colPath = "activity_logs";
  try {
    await addDoc(collection(db, colPath), {
      userId: actor.uid,
      userName: actor.name.slice(0, 120) || "Staff",
      action: action.slice(0, 80),
      entityType,
      entityId: entityId.slice(0, 128) || "system",
      description: description.slice(0, 500),
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    // Non-blocking audit log warning to prevent masking primary user actions
    console.warn("[ActivityLog] failed to write:", err);
  }
}

export function subscribeActivityLogs(
  onData: (logs: ActivityLog[]) => void,
  onError?: (err: Error) => void,
  maxCount = 150,
): Unsubscribe {
  const colPath = "activity_logs";
  const q = query(collection(db, colPath), orderBy("timestamp", "desc"), limit(maxCount));
  return onSnapshot(
    q,
    snap => {
      onData(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<ActivityLog, "id">) })));
    },
    err => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, colPath);
    },
  );
}

/* ───────────────────────── Store Settings ───────────────────────── */

export function defaultSettingsObject(): StoreSettings {
  return {
    ...DEFAULT_STORE_SETTINGS,
    updatedAt: new Date(),
  };
}

export function subscribeStoreSettings(
  onData: (settings: StoreSettings) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = "store_settings/default";
  return onSnapshot(
    doc(db, "store_settings", "default"),
    snap => {
      if (snap.exists()) {
        onData({ ...defaultSettingsObject(), ...(snap.data() as StoreSettings) });
      } else {
        onData(defaultSettingsObject());
      }
    },
    err => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, path);
    },
  );
}

export async function saveStoreSettings(
  input: Omit<StoreSettings, "updatedAt">,
  actor: Actor,
): Promise<void> {
  const path = "store_settings/default";
  try {
    await setDoc(doc(db, "store_settings", "default"), {
      storeName: input.storeName.trim().slice(0, 120),
      storeDescription: input.storeDescription.trim().slice(0, 600),
      contactEmail: input.contactEmail.trim().slice(0, 320),
      contactPhone: input.contactPhone.trim().slice(0, 40),
      whatsapp: input.whatsapp.replace(/[^\d+]/g, "").slice(0, 40),
      instagram: input.instagram.trim().slice(0, 256),
      shippingPrice: round2(Math.max(0, Math.min(500, Number(input.shippingPrice) || 0))),
      pickupEnabled: Boolean(input.pickupEnabled),
      shippingEnabled: Boolean(input.shippingEnabled),
      currency: (input.currency.trim().toUpperCase() || "USD").slice(0, 3),
      announcement: input.announcement.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, "settings.update", "settings", "default", `Updated store settings for ${input.storeName}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/* ───────────────────────── Products ───────────────────────── */

const wallOrder = brand.walls.map(w => w.id);

function sortProducts(list: Product[]): Product[] {
  return [...list].sort((a, b) => {
    const wa = wallOrder.indexOf(a.category);
    const wb = wallOrder.indexOf(b.category);
    if (wa !== wb) return wa - wb;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.title.localeCompare(b.title);
  });
}

/** Public storefront stream: strictly excludes 'draft' documents so security rules match. */
export function subscribePublicProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const colPath = "products";
  const q = query(
    collection(db, colPath),
    where("status", "in", ["available", "reserved", "sold"]),
    limit(200),
  );
  return onSnapshot(
    q,
    snap => {
      const list = snap.docs.map(d => d.data() as Product);
      onData(sortProducts(list));
    },
    err => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, colPath);
    },
  );
}

/** Admin stream: returns all products including drafts. */
export function subscribeAllProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const colPath = "products";
  const q = query(collection(db, colPath), limit(250));
  return onSnapshot(
    q,
    snap => {
      const list = snap.docs.map(d => d.data() as Product);
      onData(sortProducts(list));
    },
    err => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, colPath);
    },
  );
}

function sanitizeProductPayload(input: ProductInput, id: string, sortOrder: number) {
  const imageUrl = input.imageUrl.trim();
  if (!isSafeImageUrl(imageUrl)) {
    throw new Error("Main image URL must be a valid https://, http://, or local /path URL.");
  }
  const gallery = (input.gallery ?? [])
    .map(u => u.trim())
    .filter(u => u && isSafeImageUrl(u))
    .slice(0, 8);
  if (!gallery.includes(imageUrl) && gallery.length < 8) {
    gallery.unshift(imageUrl);
  }
  const measurements = (input.measurements ?? [])
    .filter(m => m.label.trim().length > 0 && Number.isFinite(m.inches))
    .map(m => ({ label: m.label.trim().slice(0, 40), inches: Math.max(0, Math.min(200, Number(m.inches))) }))
    .slice(0, 8);
  const compareAt =
    input.compareAtPrice !== null && input.compareAtPrice !== undefined && Number.isFinite(Number(input.compareAtPrice)) && Number(input.compareAtPrice) > 0
      ? round2(Math.min(50000, Number(input.compareAtPrice)))
      : null;

  return {
    id,
    slug: slugify(input.slug?.trim() || input.title),
    title: input.title.trim().slice(0, 120),
    description: input.description.trim().slice(0, 2000),
    category: input.category,
    era: input.era.trim().slice(0, 40),
    tagSize: input.tagSize.trim().slice(0, 40),
    measurements,
    condition: input.condition.trim().slice(0, 240),
    price: round2(Math.max(0, Math.min(50000, Number(input.price) || 0))),
    compareAtPrice: compareAt,
    imageUrl: imageUrl.slice(0, 1024),
    imageKind: input.imageKind,
    gallery,
    status: input.status,
    featured: Boolean(input.featured),
    stock: Math.max(0, Math.min(100, Math.floor(Number(input.stock) || 0))),
    scale: Math.max(0.3, Math.min(3, Number(input.scale) || 1)),
    hangAt: Math.max(0, Math.min(0.9, Number(input.hangAt) || 0)),
    sortOrder: Math.max(0, Math.min(100000, Number(sortOrder) || 1)),
  };
}

export async function createProduct(input: ProductInput, actor: Actor): Promise<string> {
  const base = slugify(input.slug?.trim() || input.title);
  const id = input.id?.trim() ? input.id.trim().replace(/[^a-zA-Z0-9_-]/g, "") : `${base}-${generateSecureToken(5).toLowerCase()}`;
  const payload = sanitizeProductPayload(input, id, input.sortOrder ?? 99);
  const path = `products/${id}`;
  try {
    await setDoc(doc(db, "products", id), {
      ...payload,
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, "product.create", "product", id, `Added "${payload.title}" (${payload.category}, $${payload.price})`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProduct(id: string, input: ProductInput, existing: Product, actor: Actor): Promise<void> {
  const payload = sanitizeProductPayload(input, id, input.sortOrder ?? existing.sortOrder);
  const path = `products/${id}`;
  try {
    await updateDoc(doc(db, "products", id), {
      ...payload,
      id: existing.id,
      isDemo: existing.isDemo,
      createdAt: existing.createdAt,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, "product.update", "product", id, `Updated "${payload.title}" (${payload.status}, $${payload.price})`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function setProductStatus(product: Product, status: ProductStatus, actor: Actor): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const nextStock = status === "sold" ? 0 : status === "available" ? Math.max(1, product.stock) : product.stock;
    await updateDoc(doc(db, "products", product.id), {
      status,
      stock: nextStock,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, "product.status", "product", product.id, `Changed "${product.title}" status from ${product.status} to ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleProductFeatured(product: Product, actor: Actor): Promise<void> {
  const path = `products/${product.id}`;
  try {
    await updateDoc(doc(db, "products", product.id), {
      featured: !product.featured,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, "product.featured", "product", product.id, `${!product.featured ? "Featured" : "Unfeatured"} "${product.title}"`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function duplicateProduct(source: Product, actor: Actor): Promise<string> {
  return createProduct(
    {
      title: `${source.title} (Copy)`.slice(0, 120),
      slug: `${source.slug}-copy-${generateSecureToken(4).toLowerCase()}`,
      description: source.description,
      category: source.category,
      era: source.era,
      tagSize: source.tagSize,
      measurements: source.measurements,
      condition: source.condition,
      price: source.price,
      compareAtPrice: source.compareAtPrice ?? null,
      imageUrl: source.imageUrl,
      imageKind: source.imageKind,
      gallery: source.gallery,
      status: "draft",
      featured: false,
      stock: 1,
      scale: source.scale,
      hangAt: source.hangAt,
      sortOrder: source.sortOrder + 1,
    },
    actor,
  );
}

export async function deleteProduct(product: Product, actor: Actor): Promise<void> {
  const path = `products/${product.id}`;
  try {
    await deleteDoc(doc(db, "products", product.id));
    await logActivity(actor, "product.delete", "product", product.id, `Deleted "${product.title}"`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/** Uploads an image to Firebase Storage if enabled; throws a helpful message if unavailable on free tier. */
export async function uploadProductImage(file: File): Promise<string> {
  if (!storage) {
    throw new Error("Firebase Storage is not enabled. Use an image URL or local /scene/pieces/ asset instead.");
  }
  if (!["image/png", "image/webp", "image/jpeg"].includes(file.type)) {
    throw new Error("Only PNG, WebP, or JPEG images are supported.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image must be smaller than 5 MB.");
  }
  const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(0, 60);
  const path = `products/${Date.now()}-${safeName}`;
  try {
    const r = ref(storage, path);
    await uploadBytes(r, file, { contentType: file.type });
    return await getDownloadURL(r);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("storage") || msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("unauthorized")) {
      throw new Error("Firebase Storage is unavailable on the current billing plan or rules. Paste an image URL instead.");
    }
    throw err;
  }
}

/* ───────────────────────── Orders (Atomic One-of-One Transactions) ───────────────────────── */

export interface PlaceOrderInput {
  productIds: string[];
  fulfilment: Fulfilment;
  customerName: string;
  email: string;
  phone: string;
  shippingAddress?: ShippingAddress | null;
  customerNote?: string;
}

export async function placeOrderAtomic(input: PlaceOrderInput): Promise<{ token: string; orderNumber: string }> {
  const uniqueIds = Array.from(new Set(input.productIds.filter(Boolean)));
  if (!uniqueIds.length) throw new Error("Your bag is empty.");
  if (uniqueIds.length > 20) throw new Error("Maximum 20 pieces per order.");

  const token = generateSecureToken(28);
  const orderNumber = generateOrderNumber();

  try {
    await runTransaction(db, async tx => {
      // 1. Read authoritative settings & every product/reservation BEFORE any writes
      const settingsSnap = await tx.get(doc(db, "store_settings", "default"));
      const settings = settingsSnap.exists() ? (settingsSnap.data() as StoreSettings) : defaultSettingsObject();

      if (input.fulfilment === "ship" && !settings.shippingEnabled) {
        throw new Error("Shipping is currently paused. Please select local pickup.");
      }
      if (input.fulfilment === "pickup" && !settings.pickupEnabled) {
        throw new Error("Local pickup is currently paused. Please select shipping.");
      }

      const productSnaps = await Promise.all(uniqueIds.map(id => tx.get(doc(db, "products", id))));
      const resSnaps = await Promise.all(uniqueIds.map(id => tx.get(doc(db, "reservations", id))));

      const unavailable: string[] = [];
      const items: OrderItem[] = [];
      let subtotal = 0;

      productSnaps.forEach((snap, idx) => {
        const id = uniqueIds[idx];
        if (!snap.exists()) {
          unavailable.push(id);
          return;
        }
        const p = snap.data() as Product;
        if (p.status !== "available") {
          unavailable.push(id);
          return;
        }
        const price = round2(Number(p.price));
        subtotal = round2(subtotal + price);
        items.push({
          productId: p.id,
          title: p.title,
          era: p.era,
          tagSize: p.tagSize,
          price,
          imageUrl: p.imageUrl,
        });
      });

      if (unavailable.length > 0) {
        throw new PiecesUnavailableError(unavailable);
      }

      const shippingCost = input.fulfilment === "ship" ? round2(Number(settings.shippingPrice) || 0) : 0;
      const total = round2(subtotal + shippingCost);

      const cleanAddress: ShippingAddress | null =
        input.fulfilment === "ship" && input.shippingAddress
          ? {
              address1: input.shippingAddress.address1.trim().slice(0, 160),
              ...(input.shippingAddress.address2?.trim()
                ? { address2: input.shippingAddress.address2.trim().slice(0, 160) }
                : {}),
              city: input.shippingAddress.city.trim().slice(0, 80),
              state: input.shippingAddress.state.trim().toUpperCase().slice(0, 2),
              zip: input.shippingAddress.zip.trim().slice(0, 10),
            }
          : null;

      // 2. Write order doc
      tx.set(doc(db, "orders", token), {
        id: token,
        token,
        orderNumber,
        customerName: input.customerName.trim().slice(0, 120),
        email: input.email.trim().slice(0, 320),
        phone: input.phone.trim().slice(0, 40),
        fulfilment: input.fulfilment,
        shippingAddress: cleanAddress,
        items,
        subtotal,
        shippingCost,
        total,
        status: "received",
        trackingNumber: null,
        customerNote: input.customerNote?.trim() ? input.customerNote.trim().slice(0, 400) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 3. Atomically lock every reservation & mark every product reserved
      uniqueIds.forEach((id, idx) => {
        const resSnap = resSnaps[idx];
        const resRef = doc(db, "reservations", id);
        if (resSnap.exists()) {
          tx.update(resRef, {
            orderId: token,
            status: "reserved",
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(resRef, {
            productId: id,
            orderId: token,
            status: "reserved",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        tx.update(doc(db, "products", id), {
          status: "reserved",
          updatedAt: serverTimestamp(),
        });
      });
    });

    return { token, orderNumber };
  } catch (err) {
    if (err instanceof PiecesUnavailableError) throw err;
    handleFirestoreError(err, OperationType.WRITE, `orders/${token}`);
  }
}

export function subscribeOrderByToken(
  token: string,
  onData: (order: Order | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `orders/${token}`;
  return onSnapshot(
    doc(db, "orders", token),
    snap => {
      onData(snap.exists() ? (snap.data() as Order) : null);
    },
    err => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, path);
    },
  );
}

export function subscribeOrders(
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void,
  maxCount = 200,
): Unsubscribe {
  const colPath = "orders";
  const q = query(collection(db, colPath), orderBy("createdAt", "desc"), limit(maxCount));
  return onSnapshot(
    q,
    snap => {
      onData(snap.docs.map(d => d.data() as Order));
    },
    err => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, colPath);
    },
  );
}

export async function customerUpdateDelivery(
  token: string,
  fulfilment: Fulfilment,
  shippingAddress: ShippingAddress | null,
): Promise<void> {
  const path = `orders/${token}`;
  try {
    await runTransaction(db, async tx => {
      const orderRef = doc(db, "orders", token);
      const [orderSnap, settingsSnap] = await Promise.all([
        tx.get(orderRef),
        tx.get(doc(db, "store_settings", "default")),
      ]);
      if (!orderSnap.exists()) throw new Error("Order not found.");
      const order = orderSnap.data() as Order;
      if (order.status !== "received") {
        throw new Error("This order is already being packed. Message us and we'll sort it out.");
      }
      const settings = settingsSnap.exists() ? (settingsSnap.data() as StoreSettings) : defaultSettingsObject();
      const shippingCost = fulfilment === "ship" ? round2(Number(settings.shippingPrice) || 0) : 0;
      const total = round2(Number(order.subtotal) + shippingCost);
      const cleanAddress: ShippingAddress | null =
        fulfilment === "ship" && shippingAddress
          ? {
              address1: shippingAddress.address1.trim().slice(0, 160),
              ...(shippingAddress.address2?.trim() ? { address2: shippingAddress.address2.trim().slice(0, 160) } : {}),
              city: shippingAddress.city.trim().slice(0, 80),
              state: shippingAddress.state.trim().toUpperCase().slice(0, 2),
              zip: shippingAddress.zip.trim().slice(0, 10),
            }
          : null;

      tx.update(orderRef, {
        fulfilment,
        shippingAddress: cleanAddress,
        shippingCost,
        total,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function customerCancelOrderAtomic(token: string): Promise<void> {
  const path = `orders/${token}`;
  try {
    await runTransaction(db, async tx => {
      const orderRef = doc(db, "orders", token);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error("Order not found.");
      const order = orderSnap.data() as Order;
      if (order.status !== "received") {
        throw new Error("This order is already being packed or cannot be cancelled online.");
      }
      const ids = order.items.map(i => i.productId);
      const resSnaps = await Promise.all(ids.map(id => tx.get(doc(db, "reservations", id))));
      const prodSnaps = await Promise.all(ids.map(id => tx.get(doc(db, "products", id))));

      tx.update(orderRef, {
        status: "cancelled",
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      ids.forEach((id, i) => {
        const resSnap = resSnaps[i];
        const prodSnap = prodSnaps[i];
        if (resSnap.exists() && resSnap.data().orderId === token && resSnap.data().status === "reserved") {
          tx.update(doc(db, "reservations", id), {
            status: "released",
            updatedAt: serverTimestamp(),
          });
          if (prodSnap.exists() && prodSnap.data().status === "reserved") {
            tx.update(doc(db, "products", id), {
              status: "available",
              updatedAt: serverTimestamp(),
            });
          }
        }
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export const NEXT_ORDER_STATUS: Record<Fulfilment, Partial<Record<OrderStatus, OrderStatus>>> = {
  ship: { received: "packed", packed: "shipped" },
  pickup: { received: "packed", packed: "ready", ready: "picked_up" },
};
const OPEN_ORDER_STATUSES: OrderStatus[] = ["received", "packed", "ready"];

export async function adminUpdateOrderStatus(
  order: Order,
  nextStatus: OrderStatus,
  actor: Actor,
  trackingNumber?: string,
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    await runTransaction(db, async tx => {
      const orderRef = doc(db, "orders", order.id);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error("Order not found.");
      const live = orderSnap.data() as Order;
      if (live.status === nextStatus) return;
      const isCancel = nextStatus === "cancelled";
      const isNext = NEXT_ORDER_STATUS[live.fulfilment][live.status] === nextStatus;
      if (!(isNext || (isCancel && OPEN_ORDER_STATUSES.includes(live.status)))) {
        throw new Error(`Cannot transition order from ${live.status} to ${nextStatus}.`);
      }

      const ids = live.items.map(i => i.productId);
      const prodSnaps = await Promise.all(ids.map(id => tx.get(doc(db, "products", id))));
      const resSnaps = await Promise.all(ids.map(id => tx.get(doc(db, "reservations", id))));

      const patch: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === "packed") patch.packedAt = serverTimestamp();
      if (nextStatus === "shipped") {
        patch.shippedAt = serverTimestamp();
        if (trackingNumber !== undefined) patch.trackingNumber = trackingNumber.trim().slice(0, 64) || null;
      }
      if (nextStatus === "ready") patch.readyAt = serverTimestamp();
      if (nextStatus === "picked_up") patch.pickedUpAt = serverTimestamp();
      if (nextStatus === "cancelled") patch.cancelledAt = serverTimestamp();

      tx.update(orderRef, patch);

      if (nextStatus === "shipped" || nextStatus === "picked_up") {
        ids.forEach((id, i) => {
          if (prodSnaps[i].exists()) {
            tx.update(doc(db, "products", id), {
              status: "sold",
              stock: 0,
              updatedAt: serverTimestamp(),
            });
          }
          if (resSnaps[i].exists() && resSnaps[i].data().orderId === live.id) {
            tx.update(doc(db, "reservations", id), {
              status: "sold",
              updatedAt: serverTimestamp(),
            });
          }
        });
      } else if (nextStatus === "cancelled") {
        ids.forEach((id, i) => {
          const p = prodSnaps[i];
          if (p.exists() && p.data().status === "reserved") {
            tx.update(doc(db, "products", id), {
              status: "available",
              stock: Math.max(1, Number(p.data().stock) || 1),
              updatedAt: serverTimestamp(),
            });
          }
          if (resSnaps[i].exists() && resSnaps[i].data().orderId === live.id) {
            tx.update(doc(db, "reservations", id), {
              status: "released",
              updatedAt: serverTimestamp(),
            });
          }
        });
      }
    });

    await logActivity(
      actor,
      `order.${nextStatus}`,
      "order",
      order.id,
      `Updated ${order.orderNumber} (${order.customerName}) to ${nextStatus}${trackingNumber ? ` · tracking ${trackingNumber}` : ""}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateOrderTracking(order: Order, trackingNumber: string, actor: Actor): Promise<void> {
  const path = `orders/${order.id}`;
  const clean = trackingNumber.trim().slice(0, 64) || null;
  try {
    await updateDoc(doc(db, "orders", order.id), {
      trackingNumber: clean,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, "order.tracking", "order", order.id, `Updated tracking on ${order.orderNumber}: ${clean ?? "cleared"}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/* ───────────────────────── Team & Permissions ───────────────────────── */

export function subscribeTeam(
  onData: (users: UserProfile[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const colPath = "users";
  const q = query(collection(db, colPath), limit(100));
  return onSnapshot(
    q,
    snap => {
      onData(snap.docs.map(d => d.data() as UserProfile));
    },
    err => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, colPath);
    },
  );
}

export function subscribeInvites(
  onData: (invites: TeamInvite[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const colPath = "team_invites";
  const q = query(collection(db, colPath), limit(100));
  return onSnapshot(
    q,
    snap => {
      onData(snap.docs.map(d => d.data() as TeamInvite));
    },
    err => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, colPath);
    },
  );
}

export async function inviteTeamMember(
  email: string,
  name: string,
  role: Exclude<UserRole, "owner">,
  actor: Actor,
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const id = emailToInviteKey(cleanEmail);
  const path = `team_invites/${id}`;
  try {
    await setDoc(doc(db, "team_invites", id), {
      id,
      email: cleanEmail,
      name: name.trim().slice(0, 120) || cleanEmail.split("@")[0],
      role,
      status: "pending",
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, "team.invite", "user", id, `Invited ${cleanEmail} as ${role}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function revokeInvite(invite: TeamInvite, actor: Actor): Promise<void> {
  const path = `team_invites/${invite.id}`;
  try {
    await updateDoc(doc(db, "team_invites", invite.id), {
      status: "revoked",
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, "team.invite_revoke", "user", invite.id, `Revoked invite for ${invite.email}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserRole(target: UserProfile, role: UserRole, actor: Actor): Promise<void> {
  const path = `users/${target.uid}`;
  try {
    await updateDoc(doc(db, "users", target.uid), { role });
    await logActivity(actor, "user.role", "user", target.uid, `Changed ${target.email} role to ${role}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleUserActive(target: UserProfile, isActive: boolean, actor: Actor): Promise<void> {
  const path = `users/${target.uid}`;
  try {
    await updateDoc(doc(db, "users", target.uid), { isActive });
    await logActivity(actor, "user.active", "user", target.uid, `${isActive ? "Activated" : "Deactivated"} ${target.email}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteStaffUser(target: UserProfile, actor: Actor): Promise<void> {
  const path = `users/${target.uid}`;
  try {
    await deleteDoc(doc(db, "users", target.uid));
    await logActivity(actor, "user.delete", "user", target.uid, `Removed staff account ${target.email}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateOwnProfileName(uid: string, name: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      name: name.trim().slice(0, 120),
      lastLoginAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/* ───────────────────────── Idempotent Demo Seeding ───────────────────────── */

export async function seedDemoCatalog(
  actor: Actor,
): Promise<{ added: number; skipped: number; ordersAdded: number; settingsCreated: boolean }> {
  const colPath = "products";
  try {
    const existingSnap = await getDocs(collection(db, colPath));
    const existingIds = new Set(existingSnap.docs.map(d => d.id));
    const existingSlugs = new Set(existingSnap.docs.map(d => String(d.data().slug || "")));

    const toAdd = SEED_PRODUCTS.filter(p => !existingIds.has(p.id) && !existingSlugs.has(p.slug));
    let added = 0;

    // Batch in chunks safely under Firestore 500-op limit
    for (let i = 0; i < toAdd.length; i += 25) {
      const chunk = toAdd.slice(i, i + 25);
      const batch = writeBatch(db);
      for (const p of chunk) {
        batch.set(doc(db, "products", p.id), {
          id: p.id,
          slug: p.slug,
          title: p.title,
          description: p.description,
          category: p.category,
          era: p.era,
          tagSize: p.tagSize,
          measurements: p.measurements,
          condition: p.condition,
          price: p.price,
          compareAtPrice: p.compareAtPrice ?? null,
          imageUrl: p.imageUrl,
          imageKind: "cutout",
          gallery: p.gallery,
          status: p.status,
          featured: p.featured,
          stock: p.status === "sold" ? 0 : 1,
          scale: p.scale,
          hangAt: p.hangAt,
          sortOrder: p.sortOrder,
          isDemo: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      added += chunk.length;
    }

    let settingsCreated = false;
    const settingsRef = doc(db, "store_settings", "default");
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      await setDoc(settingsRef, {
        ...DEFAULT_STORE_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      settingsCreated = true;
    }

    // Seed 6 realistic demo orders (idempotent — never overwrites existing orders)
    const productById = new Map(SEED_PRODUCTS.map(p => [p.id, p]));
    let ordersAdded = 0;
    for (const o of SEED_ORDERS) {
      const orderRef = doc(db, "orders", o.token);
      const orderSnap = await getDoc(orderRef);
      if (orderSnap.exists()) continue;

      const items: OrderItem[] = o.productIds
        .map(id => productById.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map(p => ({
          productId: p.id,
          title: p.title,
          era: p.era,
          tagSize: p.tagSize,
          price: p.price,
          imageUrl: p.imageUrl,
        }));
      if (items.length === 0) continue;

      const subtotal = round2(items.reduce((s, it) => s + it.price, 0));
      const shippingCost = o.fulfilment === "ship" ? round2(DEFAULT_STORE_SETTINGS.shippingPrice) : 0;
      const total = round2(subtotal + shippingCost);

      await setDoc(orderRef, {
        id: o.token,
        token: o.token,
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        email: o.email,
        phone: o.phone,
        fulfilment: o.fulfilment,
        shippingAddress: o.shippingAddress,
        items,
        subtotal,
        shippingCost,
        total,
        status: o.status,
        trackingNumber: o.trackingNumber,
        customerNote: o.customerNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...(o.status === "packed" || o.status === "ready" || o.status === "shipped" || o.status === "picked_up"
          ? { packedAt: serverTimestamp() }
          : {}),
        ...(o.status === "ready" || o.status === "picked_up" ? { readyAt: serverTimestamp() } : {}),
        ...(o.status === "shipped" ? { shippedAt: serverTimestamp() } : {}),
        ...(o.status === "picked_up" ? { pickedUpAt: serverTimestamp() } : {}),
        ...(o.status === "cancelled" ? { cancelledAt: serverTimestamp() } : {}),
      });
      ordersAdded++;
    }

    await setDoc(doc(db, "seed_meta", "catalog_v1"), {
      key: "catalog_v1",
      version: "1.1",
      count: existingIds.size + added,
      seededBy: actor.uid,
      seededAt: serverTimestamp(),
    });

    await logActivity(
      actor,
      "seed.run",
      "seed",
      "catalog_v1",
      `Idempotent seed complete: added ${added} products, ${ordersAdded} demo orders, skipped ${SEED_PRODUCTS.length - added} existing products`,
    );

    return { added, skipped: SEED_PRODUCTS.length - added, ordersAdded, settingsCreated };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, colPath);
  }
}

export async function removeDemoCatalog(actor: Actor): Promise<number> {
  const colPath = "products";
  try {
    const q = query(collection(db, colPath), where("isDemo", "==", true));
    const snap = await getDocs(q);
    if (snap.empty) return 0;

    let removed = 0;
    for (let i = 0; i < snap.docs.length; i += 25) {
      const chunk = snap.docs.slice(i, i + 25);
      const batch = writeBatch(db);
      for (const d of chunk) {
        batch.delete(d.ref);
      }
      await batch.commit();
      removed += chunk.length;
    }

    await logActivity(actor, "seed.remove_demo", "seed", "catalog_v1", `Removed ${removed} demonstration products`);
    return removed;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, colPath);
  }
}

export { generateId };
