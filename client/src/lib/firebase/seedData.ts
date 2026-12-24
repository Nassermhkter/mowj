import { brand } from "@shared/brand.config";
import type { CategoryId, MeasurementRow, ProductStatus } from "./types";

export interface SeedProductDef {
  id: string;
  slug: string;
  category: CategoryId;
  title: string;
  description: string;
  era: string;
  tagSize: string;
  measurements: MeasurementRow[];
  condition: string;
  price: number;
  compareAtPrice?: number | null;
  imageUrl: string;
  gallery: string[];
  status: ProductStatus;
  featured: boolean;
  scale: number;
  hangAt: number;
  sortOrder: number;
}

const originalDescriptions: Record<string, string> = {
  "rust-suede-trucker": "Classic 1970s split cowhide trucker jacket in a warm rust tone. Unlined body with brass shank snaps and dual welt pockets that have broken in beautifully over decades of wear.",
  "olive-field-jacket": "Heavyweight 1980s cotton-sateen M-65 field jacket with stowable hood, brass zipper, and storm cuffs. Faded evenly to a soft sage-olive patina.",
  "cream-cord-ranch": "Wide-wale cream corduroy ranch jacket lined with plush sherpa fleece. Features snap front closure, angled handwarmer pockets, and a generous western yoke.",
  "denim-trucker": "Mid-weight 1990s Type III denim trucker jacket washed down to a classic mid-blue fade. Bar-tacked cuffs, copper rivets, and crisp contrast stitching.",
  "black-leather-moto": "Substantial 1980s steerhide motorcycle jacket with asymmetric YKK zip, quilted satin lining replaced cleanly, and zippered gusset cuffs.",
  "rust-cord-blazer": "Tailored 1970s two-button rust corduroy blazer with structured shoulders, flap hip pockets, and single rear vent. Soft plush wale throughout.",
  "olive-wool-cpo": "Dense 1960s US Navy-inspired melton wool CPO overshirt jacket in deep olive drab. Anchor-embossed buttons and twin button-flap chest pockets.",
  "cream-canvas-chore": "Utility-cut 1980s duck canvas French-style chore coat in natural undyed cream. Three patch pockets and mellowed bone buttons.",
  "indigo-chore-coat": "True 1980s indigo workwear chore coat featuring a contrasting brown corduroy collar and sturdy riveted pocket corners.",
  "black-nylon-bomber": "Clean 1990s MA-1 style flight bomber in matte jet-black nylon with knit rib collar, cuffs, and utility sleeve pocket.",
  "cream-aran": "Hand-loomed 1970s Irish Aran fisherman sweater in unbleached ecru wool. Crisp honeycomb and diamond cable stitching from hem to neck.",
  "rust-shetland": "Shaggy-brushed 1980s Scottish Shetland wool crew neck in burnt rust. Warm, lightweight, and easy to layer under chore coats.",
  "olive-shawl-cardigan": "Chunky 1960s ribbed shawl-collar cardigan knitted from thick olive merino blend with original braided leather football buttons.",
  "blue-cable-knit": "Relaxed 1990s washed cotton cable-knit crewneck in faded chambray blue. Ideal transitional weight with dropped shoulders.",
  "brown-fair-isle": "Heritage 1970s Shetland wool pullover featuring a geometric Fair Isle yoke in cream, ochre, and cocoa tones.",
  "black-mohair-cardigan": "Soft-halo 1980s brushed mohair-blend V-neck cardigan in charcoal black with tonal smoke buttons and deep side pockets.",
  "tan-felt-cattleman": "Authentic 1970s wool-felt cowboy hat shaped with a classic cattleman crease, narrow grosgrain ribbon band, and supple leather sweatband.",
  "cognac-saddle-bag": "Structured 1970s full-grain leather crossbody saddle bag finished with a rich cognac patina, solid brass buckle, and adjustable strap.",
  "cream-cord-cap": "Six-panel 1990s fine-wale corduroy strapback cap in warm ivory. Soft unstructured crown with vintage brass slide adjuster.",
  "olive-field-bag": "Heavy waxed-canvas 1980s messenger field bag trimmed in oiled chestnut bridle leather with reinforced storm flap.",
  "black-wool-fedora": "Timeless 1960s teardrop wool fedora in deep black finished with a wide tonal grosgrain ribbon and satin liner.",
  "tan-cowboy-boots": "Classic 1980s western cowboy boots crafted in supple tan calfskin with multi-row flame stitching, stacked heel, and freshly resoled leather outsoles.",
  "black-engineer-boots": "Heavy-duty 1970s oiled black leather engineer boots with dual roller buckles, Goodyear welted sole, and rounded vintage toe box.",
  "rust-desert-boots": "Iconic 1990s ankle-height suede desert chukka boots in warm rust atop natural crepe soles with clean blind eyelets.",
  "brown-lug-hikers": "Rugged 1970s alpine leather hiking boots with padded ankle collar, brass D-ring speed lacing, red cotton laces, and deep Vibram-style lugs.",
};

const originalFeatured = new Set([
  "rust-suede-trucker",
  "cream-cord-ranch",
  "cream-aran",
  "tan-felt-cattleman",
  "cognac-saddle-bag",
  "tan-cowboy-boots",
]);

// Build the original 25 products directly from brand.config.ts (never deleted or replaced)
const ORIGINAL_25: SeedProductDef[] = brand.pieces.map((p, index) => {
  const wallOrder = brand.pieces.slice(0, index + 1).filter(x => x.wall === p.wall).length;
  return {
    id: p.slug,
    slug: p.slug,
    category: p.wall,
    title: p.title,
    description: originalDescriptions[p.slug] ?? `One-of-one ${p.era} vintage ${p.title.toLowerCase()}. ${p.condition}`,
    era: p.era,
    tagSize: p.tagSize,
    measurements: p.measurements,
    condition: p.condition,
    price: p.price,
    compareAtPrice: null,
    imageUrl: p.image,
    gallery: [p.image],
    status: p.status ?? "available",
    featured: originalFeatured.has(p.slug),
    scale: p.scale ?? 1,
    hangAt: p.hangAt ?? 0,
    sortOrder: wallOrder,
  };
});

// 9 additional demonstration vintage records (34 total) distributed across all 4 categories,
// using existing local studio WebP images so there are zero broken URLs.
const EXTRA_DEMO_9: SeedProductDef[] = [
  {
    id: "archive-tobacco-suede-jacket",
    slug: "archive-tobacco-suede-jacket",
    category: "jackets",
    title: "Tobacco Western Suede Coat",
    description: "Archival demonstration listing reusing the studio trucker cutout. 1970s brushed western suede jacket with pointed yokes and horn buttons — ready for its custom photograph.",
    era: "1970s",
    tagSize: "L",
    measurements: [{ label: "Pit to pit", inches: 22.5 }, { label: "Length", inches: 26 }, { label: "Sleeve", inches: 25.5 }],
    condition: "Supple suede body with soft collar fade; all original buttons secure.",
    price: 175,
    compareAtPrice: 215,
    imageUrl: "/scene/pieces/j-rust-suede-trucker.webp",
    gallery: ["/scene/pieces/j-rust-suede-trucker.webp"],
    status: "available",
    featured: false,
    scale: 0.94,
    hangAt: 0,
    sortOrder: 11,
  },
  {
    id: "archive-selvedge-work-jacket",
    slug: "archive-selvedge-work-jacket",
    category: "jackets",
    title: "Faded Indigo Work Jacket",
    description: "Archival demonstration listing reusing the studio chore coat cutout. Heavyweight 1980s cotton twill utility coat softened by years of ranch wear.",
    era: "1980s",
    tagSize: "XL",
    measurements: [{ label: "Pit to pit", inches: 24.5 }, { label: "Length", inches: 28 }, { label: "Sleeve", inches: 25 }],
    condition: "Even honeycombing along sleeves, clean interior pocket bags.",
    price: 128,
    compareAtPrice: null,
    imageUrl: "/scene/pieces/j-denim-chore.webp",
    gallery: ["/scene/pieces/j-denim-chore.webp"],
    status: "available",
    featured: false,
    scale: 0.84,
    hangAt: 0,
    sortOrder: 12,
  },
  {
    id: "archive-oatmeal-fisherman-knit",
    slug: "archive-oatmeal-fisherman-knit",
    category: "knits",
    title: "Oatmeal Mock-Neck Wool Knit",
    description: "Archival demonstration listing reusing the studio Aran knit cutout. Dense 1970s speckled oatmeal wool jumper with reinforced saddle shoulders.",
    era: "1970s",
    tagSize: "L",
    measurements: [{ label: "Pit to pit", inches: 23 }, { label: "Length", inches: 27 }, { label: "Sleeve", inches: 23.5 }],
    condition: "Clean wool loft throughout with minor softness at cuffs.",
    price: 102,
    compareAtPrice: null,
    imageUrl: "/scene/pieces/k-cream-aran.webp",
    gallery: ["/scene/pieces/k-cream-aran.webp"],
    status: "available",
    featured: false,
    scale: 0.96,
    hangAt: 0,
    sortOrder: 7,
  },
  {
    id: "archive-forest-cardigan-sweater",
    slug: "archive-forest-cardigan-sweater",
    category: "knits",
    title: "Forest Ribbed Cabin Cardigan",
    description: "Archival demonstration listing reusing the studio shawl cardigan cutout. Warm 1960s heavy-gauge wool cardigan built for cold mornings.",
    era: "1960s",
    tagSize: "M",
    measurements: [{ label: "Pit to pit", inches: 21.5 }, { label: "Length", inches: 26 }, { label: "Sleeve", inches: 23 }],
    condition: "Great vintage structure, tiny hand-darn on left elbow.",
    price: 94,
    compareAtPrice: 120,
    imageUrl: "/scene/pieces/k-olive-shawl-cardigan.webp",
    gallery: ["/scene/pieces/k-olive-shawl-cardigan.webp"],
    status: "available",
    featured: false,
    scale: 0.98,
    hangAt: 0,
    sortOrder: 8,
  },
  {
    id: "archive-waxed-canvas-satchel",
    slug: "archive-waxed-canvas-satchel",
    category: "hats-bags",
    title: "Army Duck Dispatch Satchel",
    description: "Archival demonstration listing reusing the studio field bag cutout. 1970s military-surplus canvas dispatch bag with heavy brass buckles.",
    era: "1970s",
    tagSize: "One size",
    measurements: [{ label: "Width", inches: 13 }, { label: "Height", inches: 10.5 }, { label: "Strap drop", inches: 22 }],
    condition: "Crisp canvas patina, clean interior divider pockets.",
    price: 82,
    compareAtPrice: null,
    imageUrl: "/scene/pieces/b-olive-field-bag.webp",
    gallery: ["/scene/pieces/b-olive-field-bag.webp"],
    status: "available",
    featured: false,
    scale: 1.52,
    hangAt: 0,
    sortOrder: 6,
  },
  {
    id: "archive-ivory-mechanics-cap",
    slug: "archive-ivory-mechanics-cap",
    category: "hats-bags",
    title: "Ivory Pleated Corduroy Cap",
    description: "Archival demonstration listing reusing the studio cord cap cutout. 1980s mid-profile corduroy cap with contrast green underbrim.",
    era: "1980s",
    tagSize: "Adjustable",
    measurements: [{ label: "Inside circumference", inches: 22.75 }, { label: "Brim", inches: 2.75 }],
    condition: "Freshly steam-cleaned with crisp sweatband.",
    price: 42,
    compareAtPrice: null,
    imageUrl: "/scene/pieces/h-cream-cord-cap.webp",
    gallery: ["/scene/pieces/h-cream-cord-cap.webp"],
    status: "available",
    featured: false,
    scale: 0.58,
    hangAt: 0.24,
    sortOrder: 7,
  },
  {
    id: "archive-roper-leather-boots",
    slug: "archive-roper-leather-boots",
    category: "boots",
    title: "Chestnut Roper Boots",
    description: "Archival demonstration listing reusing the studio cowboy boot cutout. Low-heel 1990s leather roper boots built for all-day walking in Austin heat.",
    era: "1990s",
    tagSize: "10 D",
    measurements: [{ label: "Insole", inches: 11.25 }, { label: "Shaft height", inches: 10.5 }, { label: "Outsole width", inches: 3.9 }],
    condition: "Supple vamp creases, heels replaced recently.",
    price: 215,
    compareAtPrice: 260,
    imageUrl: "/scene/pieces/s-tan-cowboy.webp",
    gallery: ["/scene/pieces/s-tan-cowboy.webp"],
    status: "available",
    featured: false,
    scale: 0.92,
    hangAt: 0,
    sortOrder: 5,
  },
  {
    id: "archive-sierra-trail-hikers",
    slug: "archive-sierra-trail-hikers",
    category: "boots",
    title: "Sierra Lace-to-Toe Hikers",
    description: "Archival demonstration listing reusing the studio hiker boot cutout. 1970s full-grain brown mountain boots with gusseted tongue.",
    era: "1970s",
    tagSize: "9½ D",
    measurements: [{ label: "Insole", inches: 10.9 }, { label: "Shaft height", inches: 6.25 }, { label: "Outsole width", inches: 4.1 }],
    condition: "Conditioned leather uppers, original heavy lugged soles.",
    price: 124,
    compareAtPrice: null,
    imageUrl: "/scene/pieces/s-brown-hiker.webp",
    gallery: ["/scene/pieces/s-brown-hiker.webp"],
    status: "available",
    featured: false,
    scale: 0.56,
    hangAt: 0,
    sortOrder: 6,
  },
  {
    id: "archive-suede-chukka-boots",
    slug: "archive-suede-chukka-boots",
    category: "boots",
    title: "Terracotta Crepe Chukkas",
    description: "Archival demonstration listing reusing the studio desert boot cutout. Soft unlined 1980s suede chukka boots with natural plantation crepe soles.",
    era: "1980s",
    tagSize: "8½",
    measurements: [{ label: "Insole", inches: 10.5 }, { label: "Shaft height", inches: 5 }, { label: "Outsole width", inches: 3.7 }],
    condition: "Brushed suede clean and vibrant, laces replaced.",
    price: 96,
    compareAtPrice: null,
    imageUrl: "/scene/pieces/s-rust-desert.webp",
    gallery: ["/scene/pieces/s-rust-desert.webp"],
    status: "available",
    featured: false,
    scale: 0.48,
    hangAt: 0,
    sortOrder: 7,
  },
];

export const SEED_PRODUCTS: SeedProductDef[] = [...ORIGINAL_25, ...EXTRA_DEMO_9];

export const DEFAULT_STORE_SETTINGS = {
  storeName: brand.name,
  storeDescription: brand.tagline,
  contactEmail: brand.contact.email,
  contactPhone: brand.contact.phoneDisplay,
  whatsapp: brand.contact.whatsapp,
  instagram: brand.contact.instagram,
  shippingPrice: brand.fulfilment.shipping.priceCents / 100,
  pickupEnabled: true,
  shippingEnabled: true,
  currency: "YER",
  announcement: "تشكيلة فينتاج جديدة متوفرة الآن — الأسعار بالريال اليمني والدولار.",
};

export function buildSeedProductsAsModels(): import("./types").Product[] {
  const now = new Date();
  return SEED_PRODUCTS.map(p => ({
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
    createdAt: now,
    updatedAt: now,
  }));
}

export interface SeedOrderDef {
  token: string;
  orderNumber: string;
  customerName: string;
  email: string;
  phone: string;
  fulfilment: "ship" | "pickup";
  shippingAddress: {
    address1: string;
    address2?: string | null;
    city: string;
    state: string;
    zip: string;
  } | null;
  productIds: string[];
  status: "received" | "packed" | "shipped" | "ready" | "picked_up" | "cancelled";
  trackingNumber: string | null;
  customerNote: string | null;
}

export const SEED_ORDERS: SeedOrderDef[] = [
  {
    token: "demoLtvOrder2026Alpha001",
    orderNumber: `${brand.orderPrefix}-2612-1041`,
    customerName: "Maya Al-Hassan",
    email: "maya.demo@example.com",
    phone: "(512) 555-0148",
    fulfilment: "ship",
    shippingAddress: {
      address1: "1408 South Congress Ave",
      address2: "Apt 3B",
      city: "Austin",
      state: "TX",
      zip: "78704",
    },
    productIds: ["denim-trucker", "cream-cord-cap"],
    status: "received",
    trackingNumber: null,
    customerNote: "Please include a paper hang tag — it's a birthday gift.",
  },
  {
    token: "demoLtvOrder2026Bravo002",
    orderNumber: `${brand.orderPrefix}-2612-1042`,
    customerName: "Omar Farouk",
    email: "omar.demo@example.com",
    phone: "(512) 555-0192",
    fulfilment: "pickup",
    shippingAddress: null,
    productIds: ["olive-field-jacket"],
    status: "ready",
    trackingNumber: null,
    customerNote: "Picking up Friday afternoon around 4 pm.",
  },
  {
    token: "demoLtvOrder2026Charl003",
    orderNumber: `${brand.orderPrefix}-2612-1043`,
    customerName: "Layla Brooks",
    email: "layla.demo@example.com",
    phone: "(212) 555-0164",
    fulfilment: "ship",
    shippingAddress: {
      address1: "88 Bedford Street",
      city: "New York",
      state: "NY",
      zip: "10014",
    },
    productIds: ["cream-aran", "cognac-saddle-bag"],
    status: "packed",
    trackingNumber: null,
    customerNote: null,
  },
  {
    token: "demoLtvOrder2026Delta004",
    orderNumber: `${brand.orderPrefix}-2612-1039`,
    customerName: "Noah Carter",
    email: "noah.demo@example.com",
    phone: "(503) 555-0117",
    fulfilment: "ship",
    shippingAddress: {
      address1: "2315 NW Flanders St",
      city: "Portland",
      state: "OR",
      zip: "97210",
    },
    productIds: ["rust-suede-trucker"],
    status: "shipped",
    trackingNumber: "9400111899562834001923",
    customerNote: null,
  },
  {
    token: "demoLtvOrder2026Echo0005",
    orderNumber: `${brand.orderPrefix}-2612-1034`,
    customerName: "Hannah Rivera",
    email: "hannah.demo@example.com",
    phone: "(512) 555-0183",
    fulfilment: "pickup",
    shippingAddress: null,
    productIds: ["tan-cowboy-boots"],
    status: "picked_up",
    trackingNumber: null,
    customerNote: "Loved these on the shelf!",
  },
  {
    token: "demoLtvOrder2026Foxtr006",
    orderNumber: `${brand.orderPrefix}-2612-1028`,
    customerName: "David Kim",
    email: "david.demo@example.com",
    phone: "(415) 555-0130",
    fulfilment: "ship",
    shippingAddress: {
      address1: "742 Valencia St",
      city: "San Francisco",
      state: "CA",
      zip: "94110",
    },
    productIds: ["black-nylon-bomber"],
    status: "cancelled",
    trackingNumber: null,
    customerNote: "Needed a larger chest measurement — cancelled before packing.",
  },
];

