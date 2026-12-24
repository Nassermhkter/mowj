import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { ORDER_STATUSES, PIECE_STATUSES, WALLS } from "../drizzle/schema";
import { getSessionCookieOptions } from "./_core/cookies";
import { notifyOwner } from "./_core/notification";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import {
  customerCancel,
  customerUpdate,
  listOrders,
  listPieces,
  orderByToken,
  PiecesUnavailableError,
  placeOrder,
  savePiece,
  setOrderStatus,
  setPieceStatus,
  setTracking,
} from "./shop";
import { storagePut } from "./storage";
import { brand } from "../shared/brand.config";

const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

const addressInput = {
  address1: z.string().max(160).optional(),
  address2: z.string().max(160).optional(),
  city: z.string().max(80).optional(),
  state: z.string().max(2).optional(),
  zip: z.string().max(10).optional(),
};

const fulfilmentInput = z
  .object({ fulfilment: z.enum(["ship", "pickup"]), ...addressInput })
  .superRefine((v, ctx) => {
    if (v.fulfilment !== "ship") return;
    if (!v.address1?.trim()) ctx.addIssue({ code: "custom", path: ["address1"], message: "Street address is required" });
    if (!v.city?.trim()) ctx.addIssue({ code: "custom", path: ["city"], message: "City is required" });
    if (!/^[A-Za-z]{2}$/.test(v.state?.trim() ?? "")) ctx.addIssue({ code: "custom", path: ["state"], message: "Use the 2-letter state" });
    if (!/^\d{5}(-\d{4})?$/.test(v.zip?.trim() ?? "")) ctx.addIssue({ code: "custom", path: ["zip"], message: "ZIP looks off" });
  });

const tokenInput = z.object({ token: z.string().min(10).max(40) });

const shopRouter = router({
  catalog: publicProcedure.query(async () => {
    try {
      const rows = await listPieces();
      return rows.map(({ createdAt: _c, updatedAt: _u, ...p }) => p);
    } catch (error) {
      // Keep the public showroom readable on a fresh Vercel deployment before
      // its persistent MySQL connection has been configured. Admin and checkout
      // still require the database and are never simulated.
      console.warn("[Catalog] Persistent database unavailable; serving read-only brand seed", error);
      return brand.pieces.map((p, index) => ({
        id: index + 1,
        slug: p.slug,
        wall: p.wall,
        title: p.title,
        era: p.era,
        tagSize: p.tagSize,
        measurements: p.measurements,
        condition: p.condition,
        priceCents: Math.round(p.price * 100),
        imageUrl: p.image,
        imageKind: "cutout" as const,
        scale: p.scale ?? 1,
        hangAt: p.hangAt ?? 0,
        status: p.status ?? "available",
        sortOrder: index + 1,
      }));
    }
  }),
});

const orderRouter = router({
  place: publicProcedure
    .input(
      z
        .object({
          pieceIds: z.array(z.number().int().positive()).min(1).max(20),
          name: z.string().trim().min(2).max(120),
          email: z.string().trim().email().max(320),
          phone: z.string().trim().min(7).max(40),
          note: z.string().max(400).optional(),
        })
        .and(fulfilmentInput),
    )
    .mutation(async ({ input }) => {
      try {
        const order = await placeOrder(input);
        const full = await orderByToken(order.token);
        const lines = (full?.items ?? []).map(i => `• ${i.title} (${i.era}, tag ${i.tagSize}) — ${money(i.priceCents)}`).join("\n");
        const how =
          order.fulfilment === "ship"
            ? `Ship to ${order.address1}${order.address2 ? `, ${order.address2}` : ""}, ${order.city}, ${order.state} ${order.zip}`
            : "Local pickup";
        await notifyOwner({
          title: `New order ${order.number} · ${money(order.totalCents)}`,
          content: `${order.name} · ${order.email} · ${order.phone}\n${how}\n\n${lines}\n\nTotal ${money(order.totalCents)}${order.note ? `\nNote: ${order.note}` : ""}\n\nOpen /admin to pack it.`,
        }).catch(err => console.warn("[Order] owner notification failed", err));
        return { token: order.token, number: order.number };
      } catch (err) {
        if (err instanceof PiecesUnavailableError) {
          throw new TRPCError({ code: "CONFLICT", message: `unavailable:${err.pieceIds.join(",")}` });
        }
        throw err;
      }
    }),

  byToken: publicProcedure.input(tokenInput).query(async ({ input }) => {
    const order = await orderByToken(input.token);
    if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
    const { id: _id, ...rest } = order;
    return rest;
  }),

  cancel: publicProcedure.input(tokenInput).mutation(async ({ input }) => {
    await customerCancel(input.token);
    const order = await orderByToken(input.token);
    if (order) {
      await notifyOwner({
        title: `Order ${order.number} cancelled by the customer`,
        content: `${order.name} cancelled ${order.number}. The pieces are back on the wall.`,
      }).catch(() => undefined);
    }
    return { ok: true } as const;
  }),

  update: publicProcedure
    .input(tokenInput.and(fulfilmentInput))
    .mutation(async ({ input }) => {
      await customerUpdate(input.token, input);
      return { ok: true } as const;
    }),
});

const measurementInput = z
  .array(z.object({ label: z.string().trim().min(1).max(40), inches: z.number().min(0).max(200) }))
  .max(8);

const adminRouter = router({
  orders: adminProcedure.query(() => listOrders()),
  setStatus: adminProcedure
    .input(z.object({ id: z.number().int(), status: z.enum(ORDER_STATUSES), trackingNumber: z.string().max(64).optional() }))
    .mutation(({ input }) => setOrderStatus(input.id, input.status, { trackingNumber: input.trackingNumber })),
  setTracking: adminProcedure
    .input(z.object({ id: z.number().int(), trackingNumber: z.string().max(64) }))
    .mutation(async ({ input }) => {
      await setTracking(input.id, input.trackingNumber);
      return { ok: true } as const;
    }),
  pieces: adminProcedure.query(() => listPieces()),
  savePiece: adminProcedure
    .input(
      z.object({
        id: z.number().int().optional(),
        wall: z.enum(WALLS),
        title: z.string().trim().min(2).max(120),
        era: z.string().trim().min(2).max(40),
        tagSize: z.string().trim().min(1).max(40),
        measurements: measurementInput,
        condition: z.string().trim().min(2).max(200),
        priceCents: z.number().int().min(0).max(1_000_000),
        imageUrl: z.string().trim().min(1).max(512),
        imageKind: z.enum(["cutout", "photo"]),
        scale: z.number().min(0.3).max(3),
        hangAt: z.number().min(0).max(0.9),
        status: z.enum(PIECE_STATUSES),
      }),
    )
    .mutation(({ input }) => savePiece(input)),
  setPieceStatus: adminProcedure
    .input(z.object({ id: z.number().int(), status: z.enum(PIECE_STATUSES) }))
    .mutation(async ({ input }) => {
      await setPieceStatus(input.id, input.status);
      return { ok: true } as const;
    }),
  uploadImage: adminProcedure
    .input(
      z.object({
        fileName: z.string().max(120),
        contentType: z.enum(["image/png", "image/webp", "image/jpeg"]),
        base64: z.string().max(14_000_000),
      }),
    )
    .mutation(async ({ input }) => {
      const ext = input.contentType.split("/")[1].replace("jpeg", "jpg");
      const safe =
        input.fileName
          .toLowerCase()
          .replace(/\.[a-z0-9]+$/, "")
          .replace(/[^a-z0-9]+/g, "-")
          .slice(0, 48) || "piece";
      const { url } = await storagePut(`pieces/${safe}.${ext}`, Buffer.from(input.base64, "base64"), input.contentType);
      return { url };
    }),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  shop: shopRouter,
  order: orderRouter,
  admin: adminRouter,
});

export type AppRouter = typeof appRouter;
