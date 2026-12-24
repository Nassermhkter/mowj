# Loose Thread Vintage · 3D Showroom Rack

A website template for a one-of-one vintage clothing shop. The home page is a calm 3D showroom with four walls (jackets on a brass rail, knits in oak cubbies, hats and bags on a pegboard, boots on a slanted shelf). Customers drag the rail, bring a piece forward, add it to the bag and check out for shipping or local pickup. Each order has a private status page, and the owner runs orders and stock at `/admin`.

**To make it your shop, read [CUSTOMIZE.md](./CUSTOMIZE.md).** Most changes happen in `shared/brand.config.ts`.

- `pnpm dev`: development server (port 3000)
- `pnpm build` / `pnpm start`: production build and server
- `pnpm check`: type check
- `pnpm db:push`: apply schema changes in `drizzle/schema.ts`

Stack: React 19, Vite, Tailwind 4, three.js with React Three Fiber, Express, tRPC and Drizzle (MySQL), Manus login for the owner.
