/**
 * Sample data. Runs once at server start: if the `pieces` table is empty and the seed marker is
 * missing, it copies the pieces from shared/brand.config.ts and adds 12 sample orders in every
 * status, all in one transaction, then records the marker in `app_meta`.
 * To start clean: see CUSTOMIZE.md §7.
 */
import { eq, sql } from "drizzle-orm";
import { brand } from "../shared/brand.config";
import { appMeta, InsertOrder, orderItems, orders, pieces } from "../drizzle/schema";
import { getDb } from "./db";

const SEED_KEY = "sample-data";
const SEED_VERSION = "v1";

type SampleOrder = {
  daysAgo: number;
  hour: number;
  minute: number;
  fulfilment: "ship" | "pickup";
  status: InsertOrder["status"];
  name: string;
  email: string;
  phone: string;
  address?: { address1: string; address2?: string; city: string; state: string; zip: string };
  /** slugs of pieces in the catalogue … */
  slugs?: string[];
  /** … or pieces sold before the current stock (kept as a snapshot only). */
  past?: { title: string; era: string; tagSize: string; price: number }[];
  tracking?: string;
  note?: string;
};

const SAMPLE_ORDERS: SampleOrder[] = [
  {
    daysAgo: 30, hour: 13, minute: 12, fulfilment: "pickup", status: "picked_up",
    name: "Rosa Delgado", email: "rosa.delgado@example.com", phone: "(555) 010-0187",
    past: [{ title: "Navy Wool Pea Coat", era: "1960s", tagSize: "38", price: 140 }],
  },
  {
    daysAgo: 27, hour: 19, minute: 40, fulfilment: "ship", status: "shipped",
    name: "Jonah Whitfield", email: "jonah.w@example.com", phone: "(555) 010-0163",
    address: { address1: "2214 N Talman Ave", address2: "Apt 2", city: "Chicago", state: "IL", zip: "60647" },
    past: [{ title: "Pearl-Snap Western Shirt", era: "1970s", tagSize: "M", price: 58 }],
    tracking: "9405 5036 9930 0451 2210 87",
  },
  {
    daysAgo: 24, hour: 10, minute: 5, fulfilment: "ship", status: "cancelled",
    name: "Priya Raman", email: "priya.raman@example.com", phone: "(555) 010-0129",
    address: { address1: "88 Linden St", city: "Somerville", state: "MA", zip: "02143" },
    slugs: ["denim-trucker"], note: "Ordered the wrong size, sorry!",
  },
  {
    daysAgo: 21, hour: 21, minute: 18, fulfilment: "ship", status: "shipped",
    name: "Daniel Reyes", email: "dreyes@example.com", phone: "(555) 010-0114",
    address: { address1: "4120 Alcott St", city: "Denver", state: "CO", zip: "80211" },
    slugs: ["black-leather-moto"], tracking: "9405 5036 9930 0462 7781 05",
  },
  {
    daysAgo: 18, hour: 16, minute: 30, fulfilment: "pickup", status: "picked_up",
    name: "Lucía Herrera", email: "lucia.herrera@example.com", phone: "(555) 010-0176",
    slugs: ["black-engineer-boots"],
  },
  {
    daysAgo: 15, hour: 8, minute: 52, fulfilment: "ship", status: "shipped",
    name: "Avery Lin", email: "avery.lin@example.com", phone: "(555) 010-0151",
    address: { address1: "1530 SE Clinton St", city: "Portland", state: "OR", zip: "97202" },
    past: [{ title: "Plaid Wool Overshirt", era: "1970s", tagSize: "L", price: 68 }],
    tracking: "9405 5036 9930 0475 3392 61",
  },
  {
    daysAgo: 12, hour: 12, minute: 44, fulfilment: "pickup", status: "cancelled",
    name: "Theo Marsh", email: "theo.marsh@example.com", phone: "(555) 010-0138",
    slugs: ["cream-aran"],
  },
  {
    daysAgo: 6, hour: 18, minute: 9, fulfilment: "ship", status: "packed",
    name: "Maya Okafor", email: "maya.okafor@example.com", phone: "(555) 010-0192",
    address: { address1: "730 Bedford Ave", address2: "Unit 4F", city: "Brooklyn", state: "NY", zip: "11206" },
    slugs: ["olive-wool-cpo"],
  },
  {
    daysAgo: 4, hour: 20, minute: 27, fulfilment: "ship", status: "packed",
    name: "Sam Castellano", email: "sam.castellano@example.com", phone: "(555) 010-0145",
    address: { address1: "312 W 31st St", city: "Austin", state: "TX", zip: "78705" },
    slugs: ["rust-shetland", "olive-field-bag"],
  },
  {
    daysAgo: 3, hour: 11, minute: 15, fulfilment: "pickup", status: "ready",
    name: "Nora Fitzgerald", email: "nora.fitz@example.com", phone: "(555) 010-0108",
    slugs: ["rust-desert-boots"], note: "I'll come by Saturday afternoon.",
  },
  {
    daysAgo: 1, hour: 14, minute: 3, fulfilment: "ship", status: "received",
    name: "Eli Brennan", email: "eli.brennan@example.com", phone: "(555) 010-0119",
    address: { address1: "5617 Vickery Blvd", city: "Dallas", state: "TX", zip: "75206" },
    slugs: ["cream-cord-cap"],
  },
  {
    daysAgo: 0, hour: 9, minute: 41, fulfilment: "pickup", status: "received",
    name: "Marcus Bell", email: "marcus.bell@example.com", phone: "(555) 010-0170",
    slugs: ["black-wool-fedora"],
  },
];

function at(daysAgo: number, hour: number, minute: number, plusHours = 0) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  // never in the future: today's sample orders land a little before "now"
  const base = Math.min(d.getTime(), Date.now() - 40 * 60_000);
  return new Date(Math.min(base + plusHours * 3600_000, Date.now() - 60_000));
}

const randomToken = () => {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < 24; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
};

export async function ensureSeed() {
  const db = await getDb();
  if (!db) {
    console.warn("[Seed] Database not available; skipping sample data");
    return;
  }
  const [marker] = await db.select().from(appMeta).where(eq(appMeta.key, SEED_KEY)).limit(1);
  if (marker) return;
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(pieces);
  if (Number(count) > 0) {
    await db.insert(appMeta).values({ key: SEED_KEY, value: "skipped-existing-data" });
    return;
  }

  await db.transaction(async tx => {
    const order = new Map<string, number>();
    for (const [i, p] of brand.pieces.entries()) {
      order.set(p.wall, (order.get(p.wall) ?? 0) + 1);
      await tx.insert(pieces).values({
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
        sortOrder: order.get(p.wall) ?? i,
      });
    }
    const all = await tx.select().from(pieces);
    const bySlug = new Map(all.map(p => [p.slug, p]));

    for (const [n, o] of SAMPLE_ORDERS.entries()) {
      const items = [
        ...(o.slugs ?? []).map(slug => {
          const p = bySlug.get(slug);
          if (!p) throw new Error(`[Seed] unknown piece ${slug}`);
          return { pieceId: p.id, title: p.title, era: p.era, tagSize: p.tagSize, priceCents: p.priceCents, imageUrl: p.imageUrl };
        }),
        ...(o.past ?? []).map(p => ({
          pieceId: null,
          title: p.title,
          era: p.era,
          tagSize: p.tagSize,
          priceCents: Math.round(p.price * 100),
          imageUrl: null,
        })),
      ];
      const subtotal = items.reduce((s, i) => s + i.priceCents, 0);
      const shipping = o.fulfilment === "ship" ? brand.fulfilment.shipping.priceCents : brand.fulfilment.pickup.priceCents;
      const created = at(o.daysAgo, o.hour, o.minute);
      const reached = (s: string) => {
        const path = o.fulfilment === "ship" ? ["received", "packed", "shipped"] : ["received", "packed", "ready", "picked_up"];
        return o.status !== "cancelled" && path.indexOf(o.status as string) >= path.indexOf(s);
      };
      const [ins] = await tx
        .insert(orders)
        .values({
          token: randomToken(),
          number: `${brand.orderPrefix}-${1001 + n}`,
          fulfilment: o.fulfilment,
          status: o.status,
          name: o.name,
          email: o.email,
          phone: o.phone,
          address1: o.address?.address1 ?? null,
          address2: o.address?.address2 ?? null,
          city: o.address?.city ?? null,
          state: o.address?.state ?? null,
          zip: o.address?.zip ?? null,
          note: o.note ?? null,
          subtotalCents: subtotal,
          shippingCents: shipping,
          totalCents: subtotal + shipping,
          trackingNumber: o.tracking ?? null,
          createdAt: created,
          packedAt: reached("packed") ? at(o.daysAgo, o.hour, o.minute, 20) : null,
          shippedAt: reached("shipped") ? at(o.daysAgo, o.hour, o.minute, 30) : null,
          readyAt: reached("ready") ? at(o.daysAgo, o.hour, o.minute, 22) : null,
          pickedUpAt: reached("picked_up") ? at(o.daysAgo, o.hour, o.minute, 50) : null,
          cancelledAt: o.status === "cancelled" ? at(o.daysAgo, o.hour, o.minute, 5) : null,
        })
        .$returningId();
      await tx.insert(orderItems).values(items.map(i => ({ ...i, orderId: ins.id })));
    }
    await tx.insert(appMeta).values({ key: SEED_KEY, value: SEED_VERSION });
  });
  console.log(`[Seed] Added ${brand.pieces.length} pieces and ${SAMPLE_ORDERS.length} sample orders`);
}
