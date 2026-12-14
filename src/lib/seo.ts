function envBase(): string {
  const vite = import.meta.env?.VITE_SITE_URL as string | undefined;
  const proc =
    typeof process !== "undefined" ? process.env : ({} as Record<string, string | undefined>);
  const vercel = proc.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${proc.VERCEL_PROJECT_PRODUCTION_URL}`
    : "";
  return vite || proc.VITE_SITE_URL || proc.BETTER_AUTH_URL || vercel || "http://localhost:3000";
}

/** Single public base URL for canonical links, sitemap and robots.txt. */
export const SITE_URL = envBase().replace(/\/+$/, "");

export function robotsTxt(base: string): string {
  const disallow = [
    "/admin",
    "/admin/",
    "/dashboard",
    "/messages",
    "/applications",
    "/profile",
    "/verification",
  ];
  return [
    "User-agent: *",
    "Allow: /",
    ...disallow.map((d) => `Disallow: ${d}`),
    "",
    `Sitemap: ${base}/sitemap.xml`,
    "",
  ].join("\n");
}

/** Shared description for the home/marketing pages' meta + social previews (no ₹ fee, no city we have no beds in). */
export const SHARE_DESCRIPTION =
  "Real spare PG beds in Mangaluru, starting with Mud Home in Bunder. Dated photos, rent, bills and 3 meals a day in one price. Deposit paid straight to the owner.";

/** /room-wanted meta description. */
export const ROOM_WANTED_DESCRIPTION = "People looking for a PG bed or a room to share, with their budget, area and move in date. Have a spare bed? Message them free on Roomeo.";

/** /login meta description (the page itself is noindex). */
export const LOGIN_DESCRIPTION = "Sign in to Roomeo to request ID checked PG beds, chat with owners and manage your listing.";

/** /pricing meta description, from the live fee setting (brief item 9; no amount while the fee is off). */
export function pricingDescription(f: { on: boolean; totalInr: number }): string {
  return f.on && f.totalInr > 0
    ? `₹${f.totalInr} once, GST included, per side. No brokerage, no cut of rent. Deposit goes straight to the owner.`
    : "No Roomeo fee right now. No brokerage, no cut of rent. Deposit goes straight to the owner.";
}

/** Site share card (public/og.jpg, 1200x630, no fee on it). */
export const SHARE_IMAGE_PATH = "/og.jpg";

type PageHeadOpts = { description?: string; noindex?: boolean; path?: string; share?: boolean; image?: { url: string; alt: string; type?: string; width?: number; height?: number } };

/** Absolute URL for a path on this site ("/api/img/x" -> "https://…/api/img/x"). Inline data: URLs are dropped (null). */
export function absoluteUrl(url: string, base = SITE_URL): string | null {
  const u = String(url || "").trim();
  if (!u || u.startsWith("data:")) return null;
  if (/^https?:\/\//i.test(u)) return u;
  return base.replace(/\/+$/, "") + (u.startsWith("/") ? u : "/" + u);
}

/**
 * Title + description, plus (unless `share: false`) our own og:/twitter: tags with an absolute og:image, so
 * the platform injector keeps them (it drops og:image on *.vercel.app hosts). `path` adds canonical + og:url.
 */
export function pageHead(title: string, opts: PageHeadOpts = {}) {
  const full = `${title} · roomeo`;
  const meta: Array<Record<string, string>> = [
    { title: full },
    { property: "og:title", content: full },
  ];
  if (opts.description)
    meta.push(
      { name: "description", content: opts.description },
      { property: "og:description", content: opts.description },
    );
  if (opts.noindex) meta.push({ name: "robots", content: "noindex, nofollow" });
  const links: Array<Record<string, string>> = [];
  if (opts.share !== false) {
    const description = opts.description ?? SHARE_DESCRIPTION;
    if (!opts.description) meta.push({ property: "og:description", content: description });
    const own = opts.image ? absoluteUrl(opts.image.url) : null;
    const image = own ?? `${SITE_URL}${SHARE_IMAGE_PATH}`;
    const imgMeta: Array<Record<string, string>> = own
      ? [
          { property: "og:image", content: image },
          ...(opts.image?.type ? [{ property: "og:image:type", content: opts.image.type }] : []),
          ...(opts.image?.width ? [{ property: "og:image:width", content: String(opts.image.width) }] : []),
          ...(opts.image?.height ? [{ property: "og:image:height", content: String(opts.image.height) }] : []),
          { property: "og:image:alt", content: opts.image?.alt ?? full },
        ]
      : [
          { property: "og:image", content: image },
          { property: "og:image:type", content: "image/jpeg" },
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
          { property: "og:image:alt", content: "roomeo.com: find a place to belong" },
        ];
    meta.push(
      OWN_OG_META,
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "roomeo" },
      ...imgMeta,
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: full },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: image },
    );
  }
  if (opts.path !== undefined) {
    const url = `${SITE_URL}${opts.path === "/" ? "/" : opts.path}`;
    links.push({ rel: "canonical", href: url });
    if (opts.share !== false) meta.push({ property: "og:url", content: url });
  }
  return { meta, links };
}

/** Basic structured data for the home page: who runs Roomeo, and the site. */
export function siteJsonLd(op: { name: string; address?: string }, base = SITE_URL) {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Roomeo",
      legalName: op.name,
      url: `${base}/`,
      logo: `${base}/favicon.svg`,
      // Rohith, 14 Dec 2026: Roomeo shows the city only, no street address or PIN.
      address: { "@type": "PostalAddress", addressLocality: "Mangaluru", addressRegion: "Karnataka", addressCountry: "IN" },
    },
    { "@context": "https://schema.org", "@type": "WebSite", name: "Roomeo", url: `${base}/` },
  ];
}

/** Marks a page that ships its own og:/twitter: tags so the platform head injector keeps them. */
export const OWN_OG_META = { name: "roomeo:og", content: "page" } as const;

export function listingOgImageUrl(id: string, base = SITE_URL): string {
  return `${base}/api/og/listing/${encodeURIComponent(id)}.jpg`;
}

export function listingShareMeta(p: { title: string; description: string; url: string; image: string }): Array<Record<string, string>> {
  return [
    OWN_OG_META,
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "roomeo" },
    { property: "og:url", content: p.url },
    { property: "og:image", content: p.image },
    { property: "og:image:type", content: "image/jpeg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: p.title },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: `${p.title} · roomeo` },
    { name: "twitter:description", content: p.description },
    { name: "twitter:image", content: p.image },
  ];
}

type ListingSeo = {
  id: string;
  title: string;
  locality: string;
  city: string;
  rent: number;
  roomType: string;
  availableFrom: string;
  description: string;
  images: { url: string }[];
  isDemo: boolean;
};

export function listingJsonLd(room: ListingSeo) {
  const url = `${SITE_URL}/listing/${room.id}`;
  return {
    "@context": "https://schema.org",
    "@type": "Offer",
    url,
    name: room.title,
    description: room.description.slice(0, 300),
    price: room.rent,
    priceCurrency: "INR",
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      price: room.rent,
      priceCurrency: "INR",
      unitText: "MONTH",
    },
    availability: "https://schema.org/InStock",
    availabilityStarts: room.availableFrom || undefined,
    // Absolute URLs only: Google ignores relative ones ("/api/img/…"); inline data: photos are left out.
    image: room.images.map((i) => absoluteUrl(i.url)).filter((u): u is string => Boolean(u)).slice(0, 5),
    itemOffered: {
      "@type": "Accommodation",
      name: `${room.roomType} in ${room.locality}`,
      address: {
        "@type": "PostalAddress",
        addressLocality: room.locality,
        addressRegion: room.city,
        addressCountry: "IN",
      },
    },
  };
}

export function listingHead(room: (ListingSeo & { held?: false }) | { held: true } | undefined) {
  if (!room) return pageHead("Bed not available", { noindex: true });
  if (room.held === true) return pageHead("Bed not public yet", { noindex: true });
  const title = `${room.roomType} in ${room.locality} · ₹${room.rent.toLocaleString("en-IN")}/mo`;
  const description = `${room.title}. ${room.roomType} in ${room.locality}, ${room.city} for ₹${room.rent.toLocaleString("en-IN")} a month. Request it free, no broker's month.`;
  const head = pageHead(title, { description, noindex: room.isDemo, share: false });
  // Always our own share card (photo + all-in price + area + badge). Listing photos are data URLs that chat apps can't fetch.
  const image = listingOgImageUrl(room.id);
  const url = `${SITE_URL}/listing/${room.id}`;
  head.meta.push(...listingShareMeta({ title, description, url, image }));
  return {
    ...head,
    links: [{ rel: "canonical", href: `${SITE_URL}/listing/${room.id}` }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(listingJsonLd(room)) }],
  };
}

export type SitemapPage = string | { path: string; lastmod?: string };

export function sitemapXml(
  base: string,
  staticPaths: SitemapPage[],
  listings: { id: string; updatedAt: string }[],
): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const urls = [
    ...staticPaths.map((p) => {
      const page = typeof p === "string" ? { path: p } : p;
      const lastmod = page.lastmod && /^\d{4}-\d{2}-\d{2}/.test(page.lastmod) ? `<lastmod>${esc(page.lastmod.slice(0, 10))}</lastmod>` : "";
      return `<url><loc>${esc(base + page.path)}</loc>${lastmod}</url>`;
    }),
    ...listings.map(
      (l) =>
        `<url><loc>${esc(`${base}/listing/${l.id}`)}</loc>${l.updatedAt ? `<lastmod>${esc(l.updatedAt.slice(0, 10))}</lastmod>` : ""}</url>`,
    ),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/** Canonical for a search page: just the city (no empty filter params), or plain /search. */
export function searchCanonicalPath(city: string): string {
  const c = String(city || "").trim();
  return c ? `/search?city=${encodeURIComponent(c)}` : "/search";
}

/** FAQPage schema from plain question / answer pairs (the same text the page shows). */
export function faqJsonLd(faq: readonly (readonly [string, string])[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
}

/** Mud Home Premium PG, the Mangaluru pilot house. Address is the street and area only; the door number stays private. */
export const MUD_HOME = {
  name: "Mud Home Premium PG",
  path: "/mud-home",
  streetAddress: "MPT Road, Bunder",
  locality: "Mangaluru",
  region: "Karnataka",
  postalCode: "575001",
} as const;

/** "₹5,999–₹8,999 per bed per month" from live prices; null when no bed is live. */
export function priceRangeOf(rents: number[]): string | null {
  const r = rents.filter((n) => Number.isFinite(n) && n > 0);
  if (!r.length) return null;
  const f = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
  const lo = Math.min(...r);
  const hi = Math.max(...r);
  return (lo === hi ? f(lo) : f(lo) + "–" + f(hi)) + " per bed per month";
}

/**
 * Hostel (a LodgingBusiness) node for Mud Home Premium PG: name, address, telephone, priceRange from the live bed
 * prices, AC as an amenity and the /mud-home page as its url. Separate from the Roomeo Organization node.
 */
export function mudHomeHostelJsonLd(beds: { rent: number; photo?: string | null }[], telephone: string, base = SITE_URL, mealsIncluded = "") {
  const priceRange = priceRangeOf(beds.map((b) => b.rent));
  const images = beds.map((b) => (b.photo ? absoluteUrl(b.photo, base) : null)).filter((u): u is string => Boolean(u)).slice(0, 5);
  return {
    "@context": "https://schema.org",
    "@type": "Hostel",
    name: MUD_HOME.name,
    url: `${base}${MUD_HOME.path}`,
    telephone,
    address: {
      "@type": "PostalAddress",
      streetAddress: MUD_HOME.streetAddress,
      addressLocality: MUD_HOME.locality,
      addressRegion: MUD_HOME.region,
      postalCode: MUD_HOME.postalCode,
      addressCountry: "IN",
    },
    ...(priceRange ? { priceRange } : {}),
    ...(images.length ? { image: images } : {}),
    amenityFeature: [
      { "@type": "LocationFeatureSpecification", name: "Air conditioning", value: true },
      ...(mealsIncluded ? [{ "@type": "LocationFeatureSpecification", name: mealsIncluded, value: true }] : []),
    ],
  };
}
