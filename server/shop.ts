import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { nanoid } from "nanoid";
import { brand } from "../shared/brand.config";
import {
  InsertPiece,
  MeasurementRow,
  Order,
  OrderItem,
  orderItems,
  orders,
  Piece,
  pieces,
} from "../drizzle/schema";
import { getDb } from "./db";

export type OrderStatus = Order["status"];
export type Fulfilment = Order["fulfilment"];
export type OrderWithItems = Order & { items: OrderItem[] };

/* ───────────────────────── in-memory fallback ───────────────────────── */

const mem = {
  initialized: false,
  nextPieceId: 1,
  nextOrderId: 1,
  nextOrderItemId: 1,
  pieces: [] as Piece[],
  orders: [] as Order[],
  orderItems: [] as OrderItem[],
};

function ensureMemSeed() {
  if (mem.initialized) return;
  mem.initialized = true;
  const now = new Date();
  const order = new Map<string, number>();
  for (const [i, p] of brand.pieces.entries()) {
    order.set(p.wall, (order.get(p.wall) ?? 0) + 1);
    mem.pieces.push({
      id: mem.nextPieceId++,
      slug: p.slug,
      wall: p.wall,
      title: p.title,
      era: p.era,
      tagSize: p.tagSize,
      measurements: p.measurements,
      condition: p.condition,
      priceCents: Math.round(p.price * 100),
      imageUrl: p.image,
      imageKind: "cutout",
      scale: p.scale ?? 1,
      hangAt: p.hangAt ?? 0,
      status: p.status ?? "available",
      sortOrder: order.get(p.wall) ?? i + 1,
      createdAt: now,
      updatedAt: now,
    });
  }
}

async function dbOrNull() {
  return getDb();
}

/* ───────────────────────── pieces ───────────────────────── */

const wallOrder = brand.walls.map(w => w.id);

export async function listPieces(): Promise<Piece[]> {
  const d = await dbOrNull();
  if (!d) {
    ensureMemSeed();
    return [...mem.pieces]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .sort((a, b) => wallOrder.indexOf(a.wall) - wallOrder.indexOf(b.wall));
  }
  const rows = await d.select().from(pieces).orderBy(asc(pieces.sortOrder), asc(pieces.id));
  return rows.sort((a, b) => wallOrder.indexOf(a.wall) - wallOrder.indexOf(b.wall));
}

export type PieceInput = {
  id?: number;
  wall: Piece["wall"];
  title: string;
  era: string;
  tagSize: string;
  measurements: MeasurementRow[];
  condition: string;
  priceCents: number;
  imageUrl: string;
  imageKind: Piece["imageKind"];
  scale: number;
  hangAt: number;
  status: Piece["status"];
};

function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 72) || "piece"
  );
}

export async function savePiece(input: PieceInput): Promise<Piece> {
  const d = await dbOrNull();
  const values = {
    wall: input.wall,
    title: input.title,
    era: input.era,
    tagSize: input.tagSize,
    measurements: input.measurements,
    condition: input.condition,
    priceCents: input.priceCents,
    imageUrl: input.imageUrl,
    imageKind: input.imageKind,
    scale: input.scale,
    hangAt: input.hangAt,
    status: input.status,
  };
  if (!d) {
    ensureMemSeed();
    const now = new Date();
    if (input.id) {
      const idx = mem.pieces.findIndex(p => p.id === input.id);
      if (idx === -1) throw new TRPCError({ code: "NOT_FOUND", message: "Piece not found" });
      mem.pieces[idx] = { ...mem.pieces[idx], ...values, updatedAt: now };
      return mem.pieces[idx];
    }
    const maxSort = mem.pieces
      .filter(p => p.wall === input.wall)
      .reduce((m, p) => Math.max(m, p.sortOrder), 0);
    const created: Piece = {
      id: mem.nextPieceId++,
      slug: `${slugify(input.title)}-${nanoid(5).toLowerCase()}`,
      ...values,
      sortOrder: maxSort + 1,
      createdAt: now,
      updatedAt: now,
    };
    mem.pieces.push(created);
    return created;
  }
  if (input.id) {
    await d.update(pieces).set(values).where(eq(pieces.id, input.id));
    const [row] = await d.select().from(pieces).where(eq(pieces.id, input.id)).limit(1);
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Piece not found" });
    return row;
  }
  const last = await d.select({ s: pieces.sortOrder }).from(pieces).where(eq(pieces.wall, input.wall)).orderBy(desc(pieces.sortOrder)).limit(1);
  const insert: InsertPiece = {
    ...values,
    slug: `${slugify(input.title)}-${nanoid(5).toLowerCase()}`,
    sortOrder: (last[0]?.s ?? 0) + 1,
  };
  const [res] = await d.insert(pieces).values(insert).$returningId();
  const [row] = await d.select().from(pieces).where(eq(pieces.id, res.id)).limit(1);
  return row;
}

export async function setPieceStatus(id: number, status: Piece["status"]) {
  const d = await dbOrNull();
  if (!d) {
    ensureMemSeed();
    const row = mem.pieces.find(p => p.id === id);
    if (row) {
      row.status = status;
      row.updatedAt = new Date();
    }
    return;
  }
  await d.update(pieces).set({ status }).where(eq(pieces.id, id));
}

/* ───────────────────────── orders ───────────────────────── */

export type PlaceOrderInput = {
  pieceIds: number[];
  fulfilment: Fulfilment;
  name: string;
  email: string;
  phone: string;
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  zip?: string;
  note?: string;
};

export class PiecesUnavailableError extends Error {
  constructor(public pieceIds: number[]) {
    super("unavailable");
  }
}

function shippingFor(f: Fulfilment) {
  return f === "ship" ? brand.fulfilment.shipping.priceCents : brand.fulfilment.pickup.priceCents;
}

function addressFields(input: Pick<PlaceOrderInput, "fulfilment" | "address1" | "address2" | "city" | "state" | "zip">) {
  if (input.fulfilment !== "ship") {
    return { address1: null, address2: null, city: null, state: null, zip: null };
  }
  return {
    address1: input.address1?.trim() || null,
    address2: input.address2?.trim() || null,
    city: input.city?.trim() || null,
    state: input.state?.trim().toUpperCase() || null,
    zip: input.zip?.trim() || null,
  };
}

/**
 * Places an order and reserves its pieces in one transaction. Each piece is reserved with a
 * conditional UPDATE (status must still be "available"), so two shoppers can never get the same
 * one-of-one piece. Throws PiecesUnavailableError listing the pieces that were already gone.
 */
export async function placeOrder(input: PlaceOrderInput): Promise<Order> {
  const d = await dbOrNull();
  const ids = Array.from(new Set(input.pieceIds));
  if (!d) {
    ensureMemSeed();
    const rows = mem.pieces.filter(p => ids.includes(p.id));
    const missing = ids.filter(id => !rows.find(r => r.id === id));
    const gone = [...missing, ...rows.filter(r => r.status !== "available").map(r => r.id)];
    if (gone.length) throw new PiecesUnavailableError(gone);
    const now = new Date();
    for (const row of rows) {
      row.status = "reserved";
      row.updatedAt = now;
    }
    const subtotal = rows.reduce((s, r) => s + r.priceCents, 0);
    const shipping = shippingFor(input.fulfilment);
    const id = mem.nextOrderId++;
    const order: Order = {
      id,
      token: nanoid(24),
      number: `${brand.orderPrefix}-${1000 + id}`,
      fulfilment: input.fulfilment,
      status: "received",
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      ...addressFields(input),
      note: input.note?.trim() || null,
      subtotalCents: subtotal,
      shippingCents: shipping,
      totalCents: subtotal + shipping,
      trackingNumber: null,
      createdAt: now,
      updatedAt: now,
      packedAt: null,
      shippedAt: null,
      readyAt: null,
      pickedUpAt: null,
      cancelledAt: null,
    };
    mem.orders.push(order);
    for (const r of rows) {
      mem.orderItems.push({
        id: mem.nextOrderItemId++,
        orderId: order.id,
        pieceId: r.id,
        title: r.title,
        era: r.era,
        tagSize: r.tagSize,
        priceCents: r.priceCents,
        imageUrl: r.imageUrl,
      });
    }
    return order;
  }
  return d.transaction(async tx => {
    const rows = await tx.select().from(pieces).where(inArray(pieces.id, ids));
    const missing = ids.filter(id => !rows.find(r => r.id === id));
    const gone: number[] = [...missing];
    for (const row of rows) {
      const [res] = await tx
        .update(pieces)
        .set({ status: "reserved" })
        .where(and(eq(pieces.id, row.id), eq(pieces.status, "available")));
      if ((res as unknown as { affectedRows: number }).affectedRows !== 1) gone.push(row.id);
    }
    if (gone.length) throw new PiecesUnavailableError(gone);

    const subtotal = rows.reduce((s, r) => s + r.priceCents, 0);
    const shipping = shippingFor(input.fulfilment);
    const token = nanoid(24);
    const [ins] = await tx
      .insert(orders)
      .values({
        token,
        number: `tmp-${nanoid(10)}`,
        fulfilment: input.fulfilment,
        status: "received",
        name: input.name.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        ...addressFields(input),
        note: input.note?.trim() || null,
        subtotalCents: subtotal,
        shippingCents: shipping,
        totalCents: subtotal + shipping,
      })
      .$returningId();
    const number = `${brand.orderPrefix}-${1000 + ins.id}`;
    await tx.update(orders).set({ number }).where(eq(orders.id, ins.id));
    await tx.insert(orderItems).values(
      rows.map(r => ({
        orderId: ins.id,
        pieceId: r.id,
        title: r.title,
        era: r.era,
        tagSize: r.tagSize,
        priceCents: r.priceCents,
        imageUrl: r.imageUrl,
      })),
    );
    const [order] = await tx.select().from(orders).where(eq(orders.id, ins.id)).limit(1);
    return order;
  });
}

async function withItems(list: Order[]): Promise<OrderWithItems[]> {
  if (!list.length) return [];
  const d = await dbOrNull();
  if (!d) {
    return list.map(o => ({ ...o, items: mem.orderItems.filter(i => i.orderId === o.id) }));
  }
  const items = await d.select().from(orderItems).where(inArray(orderItems.orderId, list.map(o => o.id)));
  return list.map(o => ({ ...o, items: items.filter(i => i.orderId === o.id) }));
}

export async function orderByToken(token: string): Promise<OrderWithItems | null> {
  const d = await dbOrNull();
  if (!d) {
    ensureMemSeed();
    const row = mem.orders.find(o => o.token === token);
    if (!row) return null;
    const [full] = await withItems([row]);
    return full;
  }
  const [row] = await d.select().from(orders).where(eq(orders.token, token)).limit(1);
  if (!row) return null;
  const [full] = await withItems([row]);
  return full;
}

export async function listOrders(): Promise<OrderWithItems[]> {
  const d = await dbOrNull();
  if (!d) {
    ensureMemSeed();
    const rows = [...mem.orders].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);
    return withItems(rows);
  }
  const rows = await d.select().from(orders).orderBy(desc(orders.createdAt), desc(orders.id));
  return withItems(rows);
}

/** Which status can follow which, per fulfilment. Cancel is allowed from any open status. */
export const NEXT_STATUS: Record<Fulfilment, Partial<Record<OrderStatus, OrderStatus>>> = {
  ship: { received: "packed", packed: "shipped" },
  pickup: { received: "packed", packed: "ready", ready: "picked_up" },
};
const OPEN: OrderStatus[] = ["received", "packed", "ready"];

async function setPiecesForOrder(orderId: number, from: Piece["status"][], to: Piece["status"]) {
  const d = await dbOrNull();
  if (!d) {
    const ids = mem.orderItems
      .filter(i => i.orderId === orderId)
      .map(i => i.pieceId)
      .filter((x): x is number => typeof x === "number");
    const now = new Date();
    for (const p of mem.pieces) {
      if (ids.includes(p.id) && from.includes(p.status)) {
        p.status = to;
        p.updatedAt = now;
      }
    }
    return;
  }
  const items = await d.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const ids = items.map(i => i.pieceId).filter((x): x is number => typeof x === "number");
  if (!ids.length) return;
  await d.update(pieces).set({ status: to }).where(and(inArray(pieces.id, ids), inArray(pieces.status, from)));
}

export async function setOrderStatus(id: number, status: OrderStatus, opts: { trackingNumber?: string } = {}) {
  const d = await dbOrNull();
  if (!d) {
    ensureMemSeed();
    const order = mem.orders.find(o => o.id === id);
    if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
    if (order.status === status) return order;
    const isCancel = status === "cancelled";
    const isNext = NEXT_STATUS[order.fulfilment][order.status] === status;
    if (!(isNext || (isCancel && OPEN.includes(order.status)))) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot move from ${order.status} to ${status}` });
    }
    const now = new Date();
    order.status = status;
    order.updatedAt = now;
    if (status === "packed") order.packedAt = now;
    if (status === "shipped") {
      order.shippedAt = now;
      if (opts.trackingNumber !== undefined) order.trackingNumber = opts.trackingNumber.trim() || null;
    }
    if (status === "ready") order.readyAt = now;
    if (status === "picked_up") order.pickedUpAt = now;
    if (status === "cancelled") order.cancelledAt = now;
    if (status === "shipped" || status === "picked_up") await setPiecesForOrder(id, ["reserved", "available"], "sold");
    if (status === "cancelled") await setPiecesForOrder(id, ["reserved"], "available");
    return order;
  }
  const [order] = await d.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
  if (order.status === status) return order;
  const isCancel = status === "cancelled";
  const isNext = NEXT_STATUS[order.fulfilment][order.status] === status;
  if (!(isNext || (isCancel && OPEN.includes(order.status)))) {
    throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot move from ${order.status} to ${status}` });
  }
  const now = new Date();
  const patch: Partial<Order> = { status };
  if (status === "packed") patch.packedAt = now;
  if (status === "shipped") {
    patch.shippedAt = now;
    if (opts.trackingNumber !== undefined) patch.trackingNumber = opts.trackingNumber.trim() || null;
  }
  if (status === "ready") patch.readyAt = now;
  if (status === "picked_up") patch.pickedUpAt = now;
  if (status === "cancelled") patch.cancelledAt = now;
  await d.update(orders).set(patch).where(eq(orders.id, id));
  if (status === "shipped" || status === "picked_up") await setPiecesForOrder(id, ["reserved", "available"], "sold");
  if (status === "cancelled") await setPiecesForOrder(id, ["reserved"], "available");
  const [fresh] = await d.select().from(orders).where(eq(orders.id, id)).limit(1);
  return fresh;
}

export async function setTracking(id: number, trackingNumber: string) {
  const d = await dbOrNull();
  if (!d) {
    ensureMemSeed();
    const order = mem.orders.find(o => o.id === id);
    if (order) {
      order.trackingNumber = trackingNumber.trim() || null;
      order.updatedAt = new Date();
    }
    return;
  }
  await d.update(orders).set({ trackingNumber: trackingNumber.trim() || null }).where(eq(orders.id, id));
}

export async function customerCancel(token: string) {
  const order = await orderByToken(token);
  if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
  if (order.status !== "received") {
    throw new TRPCError({ code: "BAD_REQUEST", message: "This order is already being packed. Message us and we'll sort it out." });
  }
  await setOrderStatus(order.id, "cancelled");
}

export async function customerUpdate(
  token: string,
  input: Pick<PlaceOrderInput, "fulfilment" | "address1" | "address2" | "city" | "state" | "zip">,
) {
  const d = await dbOrNull();
  const order = await orderByToken(token);
  if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
  if (order.status !== "received") {
    throw new TRPCError({ code: "BAD_REQUEST", message: "This order is already being packed. Message us and we'll sort it out." });
  }
  const shipping = shippingFor(input.fulfilment);
  if (!d) {
    const target = mem.orders.find(o => o.id === order.id);
    if (target) {
      Object.assign(target, {
        fulfilment: input.fulfilment,
        ...addressFields(input),
        shippingCents: shipping,
        totalCents: order.subtotalCents + shipping,
        updatedAt: new Date(),
      });
    }
    return;
  }
  await d
    .update(orders)
    .set({
      fulfilment: input.fulfilment,
      ...addressFields(input),
      shippingCents: shipping,
      totalCents: order.subtotalCents + shipping,
    })
    .where(eq(orders.id, order.id));
}
