/**
 * Loose Thread Vintage — the ONE file to edit when re-branding this template.
 *
 * Everything brand- or business-specific lives here: name, logo, contact, hours,
 * shipping / pickup / payment text, theme colours and fonts, SEO, the four walls of
 * the showroom, the seed pieces (and which scene picture belongs to each), and the
 * effect switches. Components read from this file; colours become CSS variables.
 *
 * Pieces listed here are only the SEED: they are copied into the database the first
 * time the server starts with an empty `pieces` table. After that the shop owner
 * edits pieces in /admin.
 */

export type WallId = "jackets" | "knits" | "hats-bags" | "boots";
export type FixtureKind = "rail" | "cubbies" | "pegboard" | "slanted-shelf";
export type PieceStatus = "available" | "reserved" | "sold";
export type Measurement = { label: string; inches: number };

export type WallConfig = {
  id: WallId;
  /** Pill nav label. */
  label: string;
  /** Painted on the wall above the fixture (jackets wall shows the wordmark instead). */
  sign?: string;
  fixture: FixtureKind;
  /** Suggested measurement labels in the admin form for pieces on this wall. */
  measureLabels: string[];
  /** Real-world height (m) of one piece's picture on this wall (the scene scales pictures to it). */
  pieceHeight: number;
};

export type SeedPiece = {
  slug: string;
  wall: WallId;
  title: string;
  era: string;
  tagSize: string;
  measurements: Measurement[];
  condition: string;
  price: number; // USD
  /** Scene picture in client/public/scene/pieces/ (transparent WebP; a `-sm` copy is used on phones). */
  image: string;
  status?: PieceStatus;
  /** Multiplies the wall's pieceHeight for this one picture (e.g. a cap is smaller than a cattleman). */
  scale?: number;
  /** Where the piece hangs from, as a fraction of picture height from the top (0 = top edge). */
  hangAt?: number;
};

const jackets = ["Pit to pit", "Length", "Sleeve"];

export const brand = {
  name: "لوس ثريد فينتاج",
  shortName: "لوس ثريد",
  /** Painted on the jackets wall (kept Latin to match /fonts/fraunces-wall.ttf). */
  wordmark: { line1: "Loose", line2: "Thread" },
  heroHeadline: "كل قطعة فريدة، واحدة فقط.",
  tagline: "ملابس فينتاج أصلية وفريدة من نوعها.",
  orderPrefix: "LT",

  logo: {
    wordmark: "/brand/logo.svg",
    mark: "/brand/mark.svg",
    favicon: "/brand/favicon.svg",
  },

  contact: {
    phoneDisplay: "+967 770 000 142",
    phoneE164: "+967770000142",
    /** WhatsApp number, digits only with country code. */
    whatsapp: "967770000142",
    email: "hello@loosethread.example.com",
    instagram: "https://instagram.com/loosethread.example",
  },

  shop: {
    street: "شارع حدة",
    city: "صنعاء",
    state: "اليمن",
    zip: "00967",
    hours: [
      { days: "السبت – الأربعاء", time: "10 ص – 9 م" },
      { days: "الخميس", time: "11 ص – 10 م" },
      { days: "الجمعة", time: "مغلق" },
    ],
  },

  fulfilment: {
    shipping: {
      label: "توصيل وشحن",
      priceCents: 800,
      detail: "تجهيز وشحن خلال يومي عمل.",
      /** {tracking} is replaced with the tracking number. Leave "" to show the number only. */
      trackingUrl: "",
      carrier: "شركة الشحن",
    },
    pickup: {
      label: "استلام من المتجر",
      priceCents: 0,
      detail: "من مقر المتجر مباشرة. يتم حجز الطلب لمدة 7 أيام.",
    },
  },

  payment: {
    headline: "لا حاجة للدفع الإلكتروني الآن.",
    /** Shown at checkout and on the status page, per delivery choice. */
    ship: "نرسل لك تفاصيل الدفع أو التحويل عند تجهيز طلبك (أو الدفع عند الاستلام).",
    pickup: "الدفع في المتجر عند الاستلام، نقداً أو بالتحويل المحلي.",
    venmo: "الكريمي / جيب / ون كاش",
    zelle: "pay@loosethread.example.com",
  },

  /** Big headline on the customer's status page (/r/:token), per order status. */
  statusHeadlines: {
    received: "تم استلام طلبك.",
    packed: "تم تجهيز وتغليف طلبك.",
    shipped: "طلبك في الطريق إليك.",
    ready: "طلبك جاهز للاستلام.",
    picked_up: "تم الاستلام. ملبوس العافية!",
    cancelled: "تم إلغاء الطلب.",
  },

  theme: {
    colors: {
      plaster: "#E7E2DA",
      plasterDeep: "#D9D2C7",
      paper: "#F4F1EC",
      oak: "#B98A5A",
      oakDeep: "#8E6337",
      brass: "#B8964E",
      ink: "#1E1D1B",
      inkSoft: "#57524B",
      rust: "#A4462B",
      kraft: "#CDB08A",
      floor: "#C9C1B5",
    },
    fonts: {
      display: "Cairo",
      ui: "Cairo",
      googleFontsHref:
        "https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,300..800,0..100,0..1&display=swap",
      /** Static Fraunces instances used for the lettering painted on the 3D walls. */
      wall: "/fonts/fraunces-wall.ttf",
      wallItalic: "/fonts/fraunces-wall-italic.ttf",
    },
  },

  seo: {
    title: "لوس ثريد فينتاج — ملابس فينتاج فريدة وأصلية",
    description:
      "تجوّل في صالة عرض لوس ثريد فينتاج: جاكيتات، صوفيات، قبعات، حقائب وأحذية فينتاج أصلية بالريال اليمني والدولار.",
  },

  /** Switches for the 3D showroom. See CUSTOMIZE.md §6. */
  effect: {
    /** false = always show the still (non-3D) showroom. */
    enabled: true,
    /** 0 … 1: how much pieces swing on hover and when the rail stops. */
    sway: 1,
    /** "soft" = smooth blurred shadows, "basic" = cheaper sharper shadows, "off" = none. */
    shadows: "soft" as "soft" | "basic" | "off",
    /** 0 … 0.6: how much the wall dims behind an opened piece. */
    focusDim: 0.26,
    /** Seconds for the camera to glide between walls. */
    glideSeconds: 1.05,
  },

  scene: {
    poster: { desktop: "/scene/poster-desktop.webp", mobile: "/scene/poster-mobile.webp" },
    textures: {
      plaster: "/scene/textures/plaster.webp",
      oak: "/scene/textures/oak.webp",
      floor: "/scene/textures/floor.webp",
      pegboard: "/scene/textures/pegboard.webp",
      kraft: "/scene/textures/kraft.webp",
    },
  },

  walls: [
    { id: "jackets", label: "الجاكيتات", fixture: "rail", measureLabels: jackets, pieceHeight: 1.12 },
    { id: "knits", label: "الصوفيات", sign: "Knits", fixture: "cubbies", measureLabels: jackets, pieceHeight: 0.34 },
    {
      id: "hats-bags",
      label: "القبعات والحقائب",
      sign: "Hats & Bags",
      fixture: "pegboard",
      measureLabels: ["Inside circumference", "Brim", "Width", "Height", "Strap drop"],
      pieceHeight: 0.42,
    },
    {
      id: "boots",
      label: "الأحذية",
      sign: "Boots",
      fixture: "slanted-shelf",
      measureLabels: ["Insole", "Shaft height", "Outsole width"],
      pieceHeight: 0.44,
    },
  ] as WallConfig[],

  pieces: [
    // ── Jackets: brass rail ─────────────────────────────────────────────
    {
      slug: "rust-suede-trucker", wall: "jackets", title: "Rust Suede Trucker", era: "1970s", tagSize: "M",
      measurements: [{ label: "Pit to pit", inches: 21 }, { label: "Length", inches: 25 }, { label: "Sleeve", inches: 25 }],
      condition: "Soft nap, light wear at the cuffs, every snap works.", price: 185,
      image: "/scene/pieces/j-rust-suede-trucker.webp",
    },
    {
      slug: "olive-field-jacket", wall: "jackets", title: "Olive Field Jacket", era: "1980s", tagSize: "Medium Regular",
      measurements: [{ label: "Pit to pit", inches: 23 }, { label: "Length", inches: 30 }, { label: "Sleeve", inches: 25 }],
      condition: "Evenly faded, original zipper, one neat mend on the left pocket.", price: 120,
      image: "/scene/pieces/j-olive-m65.webp", scale: 0.99,
    },
    {
      slug: "cream-cord-ranch", wall: "jackets", title: "Cream Cord Ranch Jacket", era: "1970s", tagSize: "40",
      measurements: [{ label: "Pit to pit", inches: 22 }, { label: "Length", inches: 26 }, { label: "Sleeve", inches: 25.5 }],
      condition: "Sherpa collar full and clean, faint mark inside the hem.", price: 145,
      image: "/scene/pieces/j-cream-cord-ranch.webp",
    },
    {
      slug: "denim-trucker", wall: "jackets", title: "Mid-Blue Denim Trucker", era: "1990s", tagSize: "L",
      measurements: [{ label: "Pit to pit", inches: 23 }, { label: "Length", inches: 24 }, { label: "Sleeve", inches: 24.5 }],
      condition: "Natural fades, no holes, copper buttons.", price: 95,
      image: "/scene/pieces/j-denim-trucker.webp", scale: 0.85,
    },
    {
      slug: "black-leather-moto", wall: "jackets", title: "Black Leather Moto", era: "1980s", tagSize: "42",
      measurements: [{ label: "Pit to pit", inches: 21.5 }, { label: "Length", inches: 24 }, { label: "Sleeve", inches: 25.5 }],
      condition: "Broken in, no tears, lining replaced.", price: 210,
      image: "/scene/pieces/j-black-leather-moto.webp", scale: 0.89, status: "sold",
    },
    {
      slug: "rust-cord-blazer", wall: "jackets", title: "Rust Corduroy Blazer", era: "1970s", tagSize: "40R",
      measurements: [{ label: "Pit to pit", inches: 21 }, { label: "Length", inches: 30 }, { label: "Sleeve", inches: 25 }],
      condition: "Wale still deep, tiny pull by the back vent.", price: 88,
      image: "/scene/pieces/j-rust-cord-blazer.webp", scale: 0.9,
    },
    {
      slug: "olive-wool-cpo", wall: "jackets", title: "Olive Wool CPO", era: "1960s", tagSize: "M",
      measurements: [{ label: "Pit to pit", inches: 22 }, { label: "Length", inches: 29 }, { label: "Sleeve", inches: 24.5 }],
      condition: "Heavy melton, two small moth nicks mended by hand.", price: 98,
      image: "/scene/pieces/j-olive-wool-cpo.webp", scale: 0.9, status: "reserved",
    },
    {
      slug: "cream-canvas-chore", wall: "jackets", title: "Cream Canvas Chore Coat", era: "1980s", tagSize: "L",
      measurements: [{ label: "Pit to pit", inches: 23.5 }, { label: "Length", inches: 29 }, { label: "Sleeve", inches: 24 }],
      condition: "Soft faded canvas, a fleck of paint on the hem.", price: 132,
      image: "/scene/pieces/j-cream-canvas-chore.webp", scale: 0.85,
    },
    {
      slug: "indigo-chore-coat", wall: "jackets", title: "Indigo Chore Coat", era: "1980s", tagSize: "M",
      measurements: [{ label: "Pit to pit", inches: 22.5 }, { label: "Length", inches: 27 }, { label: "Sleeve", inches: 24.5 }],
      condition: "Cord collar worn soft, the indigo is still strong.", price: 118,
      image: "/scene/pieces/j-denim-chore.webp", scale: 0.82,
    },
    {
      slug: "black-nylon-bomber", wall: "jackets", title: "Black Nylon Bomber", era: "1990s", tagSize: "L",
      measurements: [{ label: "Pit to pit", inches: 24 }, { label: "Length", inches: 25 }, { label: "Sleeve", inches: 25 }],
      condition: "Lining clean, the zip runs smooth.", price: 76,
      image: "/scene/pieces/j-black-nylon-bomber.webp", scale: 0.98,
    },

    // ── Knits: oak cubbies ──────────────────────────────────────────────
    {
      slug: "cream-aran", wall: "knits", title: "Cream Aran Fisherman", era: "1970s", tagSize: "M",
      measurements: [{ label: "Pit to pit", inches: 22 }, { label: "Length", inches: 26 }, { label: "Sleeve", inches: 22 }],
      condition: "Thick wool, cables crisp, no holes.", price: 110,
      image: "/scene/pieces/k-cream-aran.webp",
    },
    {
      slug: "rust-shetland", wall: "knits", title: "Rust Shetland Crew", era: "1980s", tagSize: "M",
      measurements: [{ label: "Pit to pit", inches: 20.5 }, { label: "Length", inches: 25 }, { label: "Sleeve", inches: 24 }],
      condition: "Light pilling under the arms, otherwise bright.", price: 78,
      image: "/scene/pieces/k-rust-shetland.webp", status: "reserved",
    },
    {
      slug: "olive-shawl-cardigan", wall: "knits", title: "Olive Shawl Cardigan", era: "1960s", tagSize: "L",
      measurements: [{ label: "Pit to pit", inches: 22.5 }, { label: "Length", inches: 27 }, { label: "Sleeve", inches: 23.5 }],
      condition: "Leather buttons all original.", price: 95,
      image: "/scene/pieces/k-olive-shawl-cardigan.webp",
    },
    {
      slug: "blue-cable-knit", wall: "knits", title: "Denim-Blue Cable Knit", era: "1990s", tagSize: "XL",
      measurements: [{ label: "Pit to pit", inches: 25 }, { label: "Length", inches: 27 }, { label: "Sleeve", inches: 23 }],
      condition: "Washed soft cotton, faint fade on the shoulders.", price: 64,
      image: "/scene/pieces/k-blue-cable.webp",
    },
    {
      slug: "brown-fair-isle", wall: "knits", title: "Brown Fair Isle Yoke", era: "1970s", tagSize: "M",
      measurements: [{ label: "Pit to pit", inches: 21 }, { label: "Length", inches: 25 }, { label: "Sleeve", inches: 24.5 }],
      condition: "Yoke colours bright, small darn at the right cuff.", price: 88,
      image: "/scene/pieces/k-fairisle.webp",
    },
    {
      slug: "black-mohair-cardigan", wall: "knits", title: "Black Mohair Cardigan", era: "1980s", tagSize: "S",
      measurements: [{ label: "Pit to pit", inches: 20 }, { label: "Length", inches: 23 }, { label: "Sleeve", inches: 23 }],
      condition: "Fluffy halo intact, every button there.", price: 92,
      image: "/scene/pieces/k-black-mohair.webp", scale: 0.98,
    },

    // ── Hats & Bags: oak pegboard ──────────────────────────────────────
    {
      slug: "tan-felt-cattleman", wall: "hats-bags", title: "Tan Felt Cattleman", era: "1970s", tagSize: "7 ¼",
      measurements: [{ label: "Inside circumference", inches: 22.75 }, { label: "Brim", inches: 3.75 }],
      condition: "Felt clean, sweatband supple, holds its shape.", price: 120,
      image: "/scene/pieces/h-tan-cattleman.webp", scale: 0.7, hangAt: 0.3,
    },
    {
      slug: "cognac-saddle-bag", wall: "hats-bags", title: "Cognac Saddle Bag", era: "1970s", tagSize: "One size",
      measurements: [{ label: "Width", inches: 10 }, { label: "Height", inches: 9 }, { label: "Strap drop", inches: 23 }],
      condition: "Deep patina, the buckle closes cleanly.", price: 135,
      image: "/scene/pieces/b-saddle-bag.webp", scale: 1.61, hangAt: 0,
    },
    {
      slug: "cream-cord-cap", wall: "hats-bags", title: "Cream Cord Cap", era: "1990s", tagSize: "Adjustable",
      measurements: [{ label: "Inside circumference", inches: 22.5 }, { label: "Brim", inches: 2.75 }],
      condition: "Strapback, faint line inside the band.", price: 38,
      image: "/scene/pieces/h-cream-cord-cap.webp", scale: 0.6, hangAt: 0.24, status: "reserved",
    },
    {
      slug: "olive-field-bag", wall: "hats-bags", title: "Olive Field Bag", era: "1980s", tagSize: "One size",
      measurements: [{ label: "Width", inches: 12 }, { label: "Height", inches: 10 }, { label: "Strap drop", inches: 21 }],
      condition: "Canvas faded, leather trim freshly oiled.", price: 72,
      image: "/scene/pieces/b-olive-field-bag.webp", scale: 1.6, hangAt: 0, status: "reserved",
    },
    {
      slug: "black-wool-fedora", wall: "hats-bags", title: "Black Wool Fedora", era: "1960s", tagSize: "7 ⅛",
      measurements: [{ label: "Inside circumference", inches: 22.5 }, { label: "Brim", inches: 2.25 }],
      condition: "Grosgrain band intact, a little dust on the felt.", price: 85,
      image: "/scene/pieces/h-black-fedora.webp", scale: 0.63, hangAt: 0.28, status: "reserved",
    },

    // ── Boots: slanted shelf ───────────────────────────────────────────
    {
      slug: "tan-cowboy-boots", wall: "boots", title: "Tan Stitched Cowboy Boots", era: "1980s", tagSize: "9½ D",
      measurements: [{ label: "Insole", inches: 11 }, { label: "Shaft height", inches: 12 }, { label: "Outsole width", inches: 3.75 }],
      condition: "Resoled once, the shafts stand on their own.", price: 240,
      image: "/scene/pieces/s-tan-cowboy.webp", scale: 0.98,
    },
    {
      slug: "black-engineer-boots", wall: "boots", title: "Black Engineer Boots", era: "1970s", tagSize: "10 D",
      measurements: [{ label: "Insole", inches: 11.25 }, { label: "Shaft height", inches: 11 }, { label: "Outsole width", inches: 4 }],
      condition: "Oiled leather, heels half worn.", price: 195,
      image: "/scene/pieces/s-black-engineer.webp", status: "sold", scale: 0.94,
    },
    {
      slug: "rust-desert-boots", wall: "boots", title: "Rust Suede Desert Boots", era: "1990s", tagSize: "9",
      measurements: [{ label: "Insole", inches: 10.75 }, { label: "Shaft height", inches: 5 }, { label: "Outsole width", inches: 3.75 }],
      condition: "Crepe soles have life left, suede freshly brushed.", price: 88,
      image: "/scene/pieces/s-rust-desert.webp", status: "reserved", scale: 0.47,
    },
    {
      slug: "brown-lug-hikers", wall: "boots", title: "Brown Lug-Sole Hikers", era: "1970s", tagSize: "8½",
      measurements: [{ label: "Insole", inches: 10.5 }, { label: "Shaft height", inches: 6 }, { label: "Outsole width", inches: 4 }],
      condition: "Red laces original, lugs still deep.", price: 110,
      image: "/scene/pieces/s-brown-hiker.webp", scale: 0.55,
    },
  ] as SeedPiece[],
};

export type Brand = typeof brand;

export const wallById = (id: string) => brand.walls.find(w => w.id === id);

export function shopAddressLine() {
  const s = brand.shop;
  return `${s.street}, ${s.city}, ${s.state} ${s.zip}`;
}
