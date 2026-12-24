import {
  double,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/** Manus login users. The project owner gets role "admin" (see CUSTOMIZE.md §8). */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const WALLS = ["jackets", "knits", "hats-bags", "boots"] as const;
export const PIECE_STATUSES = ["available", "reserved", "sold"] as const;
export const ORDER_STATUSES = ["received", "packed", "shipped", "ready", "picked_up", "cancelled"] as const;

export type MeasurementRow = { label: string; inches: number };

/** One-of-one pieces shown on the showroom walls. */
export const pieces = mysqlTable("pieces", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 96 }).notNull().unique(),
  wall: mysqlEnum("wall", WALLS).notNull(),
  title: varchar("title", { length: 120 }).notNull(),
  era: varchar("era", { length: 40 }).notNull(),
  tagSize: varchar("tagSize", { length: 40 }).notNull(),
  measurements: json("measurements").$type<MeasurementRow[]>().notNull(),
  condition: varchar("condition", { length: 200 }).notNull(),
  priceCents: int("priceCents").notNull(),
  imageUrl: varchar("imageUrl", { length: 512 }).notNull(),
  /** "cutout" = transparent picture hung as is; "photo" = opaque photo printed on a hang tag. */
  imageKind: mysqlEnum("imageKind", ["cutout", "photo"]).default("cutout").notNull(),
  scale: double("scale").default(1).notNull(),
  hangAt: double("hangAt").default(0).notNull(),
  status: mysqlEnum("status", PIECE_STATUSES).default("available").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Piece = typeof pieces.$inferSelect;
export type InsertPiece = typeof pieces.$inferInsert;

/** Checkout requests. `token` is the customer's private status link (/r/:token). */
export const orders = mysqlTable("orders", {
  id: int("id").autoincrement().primaryKey(),
  token: varchar("token", { length: 40 }).notNull().unique(),
  number: varchar("number", { length: 24 }).notNull().unique(),
  fulfilment: mysqlEnum("fulfilment", ["ship", "pickup"]).notNull(),
  status: mysqlEnum("status", ORDER_STATUSES).default("received").notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  address1: varchar("address1", { length: 160 }),
  address2: varchar("address2", { length: 160 }),
  city: varchar("city", { length: 80 }),
  state: varchar("state", { length: 2 }),
  zip: varchar("zip", { length: 10 }),
  note: varchar("note", { length: 400 }),
  subtotalCents: int("subtotalCents").notNull(),
  shippingCents: int("shippingCents").notNull(),
  totalCents: int("totalCents").notNull(),
  trackingNumber: varchar("trackingNumber", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  packedAt: timestamp("packedAt"),
  shippedAt: timestamp("shippedAt"),
  readyAt: timestamp("readyAt"),
  pickedUpAt: timestamp("pickedUpAt"),
  cancelledAt: timestamp("cancelledAt"),
});
export type Order = typeof orders.$inferSelect;
export type InsertOrder = typeof orders.$inferInsert;

/** What was in the order, copied at checkout so the order still reads right if the piece is edited later. */
export const orderItems = mysqlTable("order_items", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  pieceId: int("pieceId"),
  title: varchar("title", { length: 120 }).notNull(),
  era: varchar("era", { length: 40 }).notNull(),
  tagSize: varchar("tagSize", { length: 40 }).notNull(),
  priceCents: int("priceCents").notNull(),
  imageUrl: varchar("imageUrl", { length: 512 }),
});
export type OrderItem = typeof orderItems.$inferSelect;
export type InsertOrderItem = typeof orderItems.$inferInsert;

/** Small key/value table; records which sample-data version has been seeded. */
export const appMeta = mysqlTable("app_meta", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: varchar("value", { length: 255 }).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
