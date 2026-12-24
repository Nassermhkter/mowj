# Loose Thread Vintage · 3D Showroom Rack — plan

Marketplace template IM-01 (E-commerce). One vintage shop (Loose Thread Vintage, Austin, TX) sold through an
immersive 3D showroom. English (en-US) only. Effect family A · Showroom wall.

## Implementation approach

- Stack: web-db-user starter (React 19 + Vite + Tailwind 4, Express + tRPC 11, Drizzle MySQL, Manus OAuth).
- 3D: `three` + `@react-three/fiber` + `@react-three/drei`, loaded lazily with `React.lazy(() => import(...))`
  so the first paint is the poster image + live UI. Scene code lives in `client/src/scene/`.
- All brand/business content in `shared/brand.config.ts` (brand, contact, hours, pickup address, payment text,
  theme, SEO, walls + fixtures, the 25 seed pieces with their scene image, FAQs not needed). Theme colours are
  written to CSS variables at boot (`client/src/lib/theme.ts`).
- Pieces live in the DB (admin can add/edit); seeded from `brand.config.ts` when the table is empty, together
  with 12 sample orders in every status. Orders keep an item snapshot (title, price, image).
- One-of-one stock: `pieces.status` = available | reserved | sold. Placing an order reserves (transaction with
  a conditional UPDATE … WHERE status='available' so two buyers cannot get the same piece). Shipped / picked up
  → sold. Cancelled → available again.
- Bag: localStorage list of piece ids, revalidated against the live catalogue; unavailable pieces are flagged and
  excluded from checkout.
- Checkout `/checkout`: ship (flat $8) or local pickup → name, email, phone, address (ship only) → order saved →
  owner notification (`notifyOwner`) → redirect to private status page `/r/:token` (token = nanoid 24).
- Status page: live status (polls every 20 s), timeline received → packed → shipped (+ tracking) or
  received → packed → ready for pickup → picked up; customer can cancel or switch ship/pickup + edit address while
  "received"; contact links (WhatsApp prefilled, sms, tel, mailto).
- Admin `/admin`: Manus login; only `users.role === 'admin'` (platform owner via OWNER_OPEN_ID) passes
  `adminProcedure`. Orders by status with one-tap next status and tracking field; pieces by wall with add / edit
  (photo upload to storage, wall, measurements, price, status), mark sold. Upload detects transparency in the
  browser; opaque photos are shown in the scene as a photo printed on a hang tag.

## The scene (family A)

- A warm plaster gallery: four bays side by side along one back wall, separated by plaster piers, polished warm
  concrete floor, oak skirting. Camera stays frontal; the pill nav glides it bay to bay (~1.0 s, eased, slight
  dolly-out mid-move). One key light from upper left (directional, PCSS soft shadows, follows the active bay),
  a low warm fill, a small local Lightformer environment for brass reflections. No external HDR.
- Bays: Jackets (brass rail on two brackets, wordmark painted above, 10 jackets on oak hangers; drag / wheel /
  swipe slides them with inertia; pendulum sway driven by rail acceleration), Knits (oak cubbies 3×2 / 2×3 on
  phones, folded sweaters), Hats & Bags (oak pegboard with pegs), Boots (two slanted oak shelves with lips).
- Pieces: transparent WebP on bent planes (segmented PlaneGeometry, gentle bulge), alpha-test + custom depth
  material so shadows follow the silhouette, a soft contact-shadow sprite on the wall/shelf. Hover: sway + name
  label. Click: piece flies forward to centre at ~1.6× (left of centre on desktop, upper half on phones), others
  step back and a veil dims the wall, arrows go to neighbours, side panel / bottom sheet with era, measurements,
  tag size, condition, price, Add to bag. Sold / on-hold pieces carry a small tag and cannot be added.
- Budgets: DPR cap 1.75 desktop / 1.25 phone; textures 1024 px (512 on phones); shadow map 2048 / 1024;
  `frameloop="demand"`-style invalidation while idle, paused when hidden or off-screen.
- Fallback (`?still`, reduced motion, Save-Data, no WebGL2, context lost, any error): a DOM still showroom with
  the same walls, pieces, panel and bag. JS off: `<noscript>` poster with contact links.

## Project structure

- `shared/brand.config.ts` — every brand/business value and the scene content list.
- `drizzle/schema.ts` — users, pieces, orders, order_items.
- `server/db.ts` (queries), `server/seed.ts` (seed on empty), `server/routers.ts` (shop, order, admin routers).
- `client/src/pages/` — `Home` (showroom), `Checkout`, `OrderStatus`, `Admin`, `NotFound`.
- `client/src/scene/` — `Showroom3D.tsx` (lazy), room, fixtures, piece meshes, camera rig, textures.
- `client/src/components/shop/` — pill nav, piece panel, bag drawer, still showroom, top bar.
- `client/public/scene/` — piece images, textures, posters; `client/public/brand/` — logo + mark.
- `scripts/make-maps.py` — trims/centres cutouts, writes WebP (1024 + 512) and builds textures.
- `CUSTOMIZE.md`, `README.md`.

## Design

Style candidates (sampled from the tails):
1. Mid-century department-store display window, painted sign-writing, brass and oak (p≈0.07).
2. Swiss museum gallery with a vintage costume archive's hang-tag system (p≈0.05).
3. 1970s Texas western-wear boutique, tooled leather and saddle stitching (p≈0.04).

Chosen: **1 — mid-century shop interior with sign-painted wordmark**, kept quiet like a gallery.

- **Design Movement**: 1950s–60s American shop interiors (sign-painted wordmarks on plaster, brass rails, oak
  millwork) seen through a contemporary gallery's restraint.
- **Core Principles**: one wall at a time; the fixture is the interface; materials carry the richness (plaster,
  oak, brass, cloth), never decoration; text is big and rare.
- **Color Philosophy**: warm plaster #E7E2DA as the air of the room; oak #B98A5A and brass #B8964E as the only
  "furniture" colours; ink #1E1D1B for type and the active pill; rust #A4462B is reserved for meaning only —
  the Sold tag and the bag count — so it always reads as a signal.
- **Layout Paradigm**: a full-bleed 3D room; UI floats as frosted plaster-coloured glass: brand mark top left,
  bag top right, pill nav bottom centre, a single panel right (desktop) / bottom sheet (phone). Inner pages use a
  narrow off-centre column on the plaster ground with a hang-tag style summary.
- **Signature Elements**: the painted Fraunces wordmark on the wall; kraft hang tags with a brass eyelet (Sold,
  On hold, order number on the status page, opaque uploads); the brass rail line reused as a thin divider.
- **Interaction Philosophy**: things behave like objects — hangers swing, the rail coasts and settles, a chosen
  piece steps forward into the light, the bag count ticks in rust.
- **Animation**: camera glides 1.0 s cubic in-out; focus move 0.6 s with critically damped springs; sway is a
  damped pendulum (≈1.1 Hz, settles in ~2.5 s); UI panels slide 280 ms ease-out; nothing loops forever.
- **Typography System**: Fraunces (soft, wonky, display optical size) for the wordmark, headlines and prices;
  Inter for UI. Desktop body ≥18 px, phone ≥16 px, prices ≥40 px in the panel, buttons ≥56 px high.
- **Brand Essence**: an Austin vintage shop where every garment is the only one — calm, warm, exact.
  Personality: warm, exact, unhurried.
- **Brand Voice**: short, plain, a little dry. "Every piece, one of one." / "Held for you until we pack it."
- **Wordmark & Logo**: "Loose Thread" set in Fraunces (soft, high optical size) converted to paths; the mark is
  a hanger whose hook unwinds into a loose thread.
- **Signature Brand Color**: rust #A4462B (the Sold tag).
