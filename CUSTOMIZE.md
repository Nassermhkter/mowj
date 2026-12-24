# Customize Loose Thread Vintage

This template is a one-of-one vintage shop whose home page is a 3D showroom: four walls (a brass jacket rail, oak knit cubbies, a hat-and-bag pegboard, a slanted boot shelf). Customers drag the rail, tap a piece to bring it forward, add it to the bag and check out (ship flat $8 or pick up). Each order gets a private status page at `/r/<token>`. The owner runs everything from `/admin`.

Almost everything you will change lives in **`shared/brand.config.ts`**.

## 1. Quick swap table

| What to change | File | Field |
| --- | --- | --- |
| Shop name, short name, wall lettering | `shared/brand.config.ts` | `name`, `shortName`, `wordmark.line1/line2` |
| Hero line, tagline | `shared/brand.config.ts` | `heroHeadline`, `tagline` |
| Order number prefix (LT-1001) | `shared/brand.config.ts` | `orderPrefix` |
| Phone, WhatsApp, email, Instagram | `shared/brand.config.ts` | `contact.*` |
| Shop address and hours | `shared/brand.config.ts` | `shop.*` |
| Shipping price, carrier, tracking link, pickup text | `shared/brand.config.ts` | `fulfilment.shipping`, `fulfilment.pickup` |
| Payment text, Venmo / Zelle handles | `shared/brand.config.ts` | `payment.*` |
| Status page headlines | `shared/brand.config.ts` | `statusHeadlines.*` |
| Colours and fonts | `shared/brand.config.ts` | `theme.colors`, `theme.fonts` |
| Page title and description (SEO) | `shared/brand.config.ts` | `seo.title`, `seo.description` |
| Walls (labels, fixture, measurement labels) | `shared/brand.config.ts` | `walls[]` |
| Starting stock (first run only) | `shared/brand.config.ts` | `pieces[]` |
| Effect on / off and strength | `shared/brand.config.ts` | `effect.*` |
| Logo and favicon | `client/public/brand/` | `logo.svg`, `mark.svg`, `favicon.svg`, `mark.png` |
| Scene pictures and textures | `client/public/scene/` | `pieces/`, `textures/`, `poster-*.webp` |
| Sample orders | `server/seed.ts` | `SAMPLE_ORDERS` |

## 2. Replace the logo

The wordmark and the hanger mark are drawn by `scripts/make-logo.py`. Usage: `python3 scripts/make-logo.py "Your Shop"` (needs `pip install fonttools pillow cairosvg`). It writes `logo.svg`, `mark.svg`, `favicon.svg`, `mark.png` and `apple-touch-icon.png` into `client/public/brand/`. To use your own artwork instead, drop SVG files with the same names into that folder. The app icon shown by Manus is `logoUrl` in `app.config.ts`: upload a square PNG of your mark and paste its public URL there.

## 3. Colours and fonts

`theme.colors` in `shared/brand.config.ts` becomes CSS variables on load (`--plaster`, `--oak`, `--brass`, `--ink`, `--rust`, …). The 3D room reads the same values for walls, floor, oak and brass, so one edit recolours both the pages and the scene. Fonts: change `theme.fonts.display` / `ui` and the Google Fonts link in `googleFontsHref`. The lettering painted on the 3D walls uses the static font files in `client/public/fonts/` (`fraunces-wall.ttf`, `fraunces-wall-italic.ttf`); replace them with TTF files of your display font, keeping the names or updating `theme.fonts.wall` / `wallItalic`.

## 4. Business info and lists

Contact, address, hours, shipping, pickup and payment text are all in `shared/brand.config.ts` and appear on the Visit panel, checkout, the status page and the admin contact buttons. Contact buttons are plain links (`tel:`, `sms:`, `https://wa.me/…`, `mailto:`), prefilled with the order number where it helps.

`walls[]` sets the four walls. Each wall has a `label` (bottom pill nav), an optional painted `sign`, a `fixture` (`rail`, `cubbies`, `pegboard`, `slanted-shelf`), the measurement labels the admin form suggests, and `pieceHeight` (real size of one picture in metres, used to scale the pictures). `pieces[]` is only the starting stock: it is copied into the database the first time the server starts with an empty `pieces` table. After that, add, edit, price and mark pieces sold in `/admin` → Pieces.

## 5. Replace scene pictures and rebuild them

Every picture of the scene is in `client/public/scene/`:

- `pieces/<prefix>-<name>.webp` (1024 px) and `<prefix>-<name>-sm.webp` (512 px, used on phones). Prefix: `j-` jackets, `k-` knits, `h-` hats, `b-` bags, `s-` boots (shoes).
- `textures/` plaster, oak, floor, pegboard and kraft textures.
- `poster-desktop.webp`, `poster-mobile.webp`: still pictures of the room shown instantly while 3D loads.

**Easiest way (no code):** in `/admin` → Pieces → Edit → Replace, upload a photo. A PNG / WebP with a transparent background hangs on the wall as a cut-out; any other photo hangs as a photo on a kraft hang tag. The "Size on the wall" and "Peg position" sliders fine-tune it.

**To replace the built-in pictures:** shoot or generate each piece on a plain background, cut it out to a transparent PNG (any background remover), put the PNGs in one folder named by the piece (for example `j-rust-cord-blazer.png`) and run:

```
python3 scripts/make-maps.py --src <folder of transparent PNGs>   # trims, centres on the hook, bleeds edges, writes 1024 + 512 px WebP
python3 scripts/make-maps.py --textures                            # rebuilds the wall / oak / floor / pegboard / kraft textures
python3 scripts/make-posters.py http://localhost:3000              # re-renders the two posters from the running dev server
```

Then point `image` of the piece in `pieces[]` at the new file. Keep one look for all pieces: same light, same angle, plain background.

## 6. Turn the effect off or tone it down

`effect` in `shared/brand.config.ts`:

- `enabled: false` always shows the still showroom (a calm, fully working wall of pictures).
- `sway` 0–1: how much pieces swing on hover and when the rail stops (0 = none).
- `shadows`: `"soft"`, `"basic"` (cheaper) or `"off"`.
- `focusDim` 0–0.6: how much the room dims behind an opened piece.
- `glideSeconds`: camera move between walls.

Add `?still` to any address to see the still version. It is also used automatically with JavaScript off, `prefers-reduced-motion`, Save-Data, no WebGL2, a lost graphics context or any error. Phones get a lighter scene (lower pixel ratio, smaller shadow maps, the half-size `-sm` pictures).

## 7. Edit or clear the sample data

On the first start with an empty database the server adds the 25 pieces from `pieces[]` and the 12 sample orders in `server/seed.ts` (every status: received, packed, shipped, ready, picked up, cancelled), then writes the marker `sample-data` into the `app_meta` table so it never runs again.

- Edit pieces in `/admin`. Sample orders can be moved along or cancelled there too.
- To start clean: in the Manus Database panel, empty `order_items`, `orders` and `pieces` (in that order). Keep the `sample-data` row in `app_meta`, otherwise the samples come back on the next start. Then add your own pieces in `/admin`.
- To re-seed: empty those three tables and delete the `sample-data` row in `app_meta`, then restart.

## 8. Owner dashboard and login

`/admin` uses Manus login. Only the project owner gets in: on sign-in the owner's account is given the `admin` role automatically; anyone else who signs in sees an "owner only" page. Customers never need an account. To let a second person in, sign them in once, then set their `role` to `admin` in the `users` table (Database panel).

The dashboard has two tabs. **Orders**: filter by status, one tap moves an order to the next step (packed → shipped / ready → picked up), a tracking number field (shipping marks the pieces sold), contact buttons, the customer's page and cancel (pieces go back on the wall). **Pieces**: grouped by wall, Available / Reserved / Sold in one tap, and an editor for photo, wall, name, era, tag size, price, measurements and condition. Every new order sends a Manus owner notification.

## 9. Optional integrations (ask Manus)

- **Online payment:** "Add Stripe checkout to the order step and mark orders paid." Today checkout saves the order and the shop sends a Venmo / Zelle request or takes payment at pickup.
- **Email or SMS updates:** "Email the customer their status link when an order is placed and when it ships." Today the customer keeps the private link and can copy it.
- **Custom domain:** "Connect my domain shop.example.com to this site."

## 10. File map

```
shared/brand.config.ts        brand, business info, walls, starting stock, theme, SEO, effect switches
client/public/brand/          logo.svg, mark.svg, favicon.svg, mark.png
client/public/scene/          piece pictures, textures, posters (all replaceable)
client/public/fonts/          font files for the lettering painted on the 3D walls
client/src/pages/             Home (showroom), Checkout, OrderStatus (/r/:token), Admin, NotFound
client/src/scene/             the 3D room: Room, Fixtures, Piece, Showroom3D, layout, materials
client/src/components/shop/   top bar, wall nav, piece panel, bag, visit panel, still showroom, forms
client/src/lib/               bag, catalog, effect switches / fallback, formatting, order labels
server/shop.ts                orders, reservations, stock rules
server/routers.ts             API for the shop and the owner dashboard
server/seed.ts                sample pieces and orders (first run only)
drizzle/schema.ts             database tables
scripts/make-maps.py          prepare piece pictures and textures
scripts/make-posters.py       re-render the still posters
scripts/make-logo.py          draw the logo files
```
