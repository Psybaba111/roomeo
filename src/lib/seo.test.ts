import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SHARE_DESCRIPTION, listingHead, listingJsonLd, pageHead, robotsTxt, sitemapXml } from "./seo.ts";

const room = {
  id: "abc-123",
  title: "Sunny bed",
  locality: "HSR Layout",
  city: "Bengaluru",
  rent: 12000,
  roomType: "Shared room",
  availableFrom: "2026-11-01",
  description: "Near 27th Main",
  images: [{ url: "https://x/y.jpg" }],
  isDemo: false,
};

test("listing json-ld is a schema.org Offer in INR", () => {
  const ld = listingJsonLd(room);
  assert.equal(ld["@type"], "Offer");
  assert.equal(ld.price, 12000);
  assert.equal(ld.priceCurrency, "INR");
  assert.equal(ld.itemOffered.address.addressLocality, "HSR Layout");
});

test("listing head has title, og image, canonical; demo and held are noindex", () => {
  const h = listingHead(room);
  assert.ok(
    !listingHead({ ...room, held: false }).meta.some((m) => m.name === "robots"),
    "held:false is public",
  );
  assert.ok(h.meta.some((m) => m.title?.includes("HSR Layout")));
  assert.ok(h.meta.some((m) => m.property === "og:image"));
  assert.ok(!h.meta.some((m) => m.name === "robots"));
  assert.ok(listingHead({ ...room, isDemo: true }).meta.some((m) => m.name === "robots"));
  assert.ok(listingHead({ held: true }).meta.some((m) => m.name === "robots"));
  assert.equal(pageHead("Search").meta[0].title, "Search · roomeo");
});

test("sitemap escapes and lists listings", () => {
  const xml = sitemapXml(
    "https://roomeo.com",
    ["/", "/search"],
    [{ id: "a&b", updatedAt: "2026-10-01T00:00:00Z" }],
  );
  assert.ok(xml.includes("<loc>https://roomeo.com/search</loc>"));
  assert.ok(xml.includes("/listing/a&amp;b</loc><lastmod>2026-10-01</lastmod>"));
});

test("robots.txt points at the same base as the sitemap", () => {
  const out = robotsTxt("https://roomeo-eosin.vercel.app");
  assert.ok(out.includes("Sitemap: https://roomeo-eosin.vercel.app/sitemap.xml"));
  assert.ok(!out.includes("roomeo.com"));
  assert.ok(out.includes("Disallow: /admin"));
});

test("shared social/meta description: exact copy, no ₹ fee, used by site.json; listings keep their own", () => {
  assert.equal(SHARE_DESCRIPTION, "Real spare PG beds in Mangaluru, starting with Mud Home in Bunder. Dated photos, rent, bills and 3 meals a day in one price. Deposit paid straight to the owner.");
  assert.doesNotMatch(SHARE_DESCRIPTION, /Bengaluru/, "no city we have no beds in");
  assert.ok(!/₹/.test(SHARE_DESCRIPTION));
  const site = JSON.parse(readFileSync(new URL("./og/site.json", import.meta.url), "utf8"));
  assert.equal(site.description, SHARE_DESCRIPTION, "default og:/twitter:description injected on non-listing pages");
  const metas = pageHead("Pricing", { description: SHARE_DESCRIPTION }).meta;
  assert.ok(metas.some((m) => m.name === "description" && m.content === SHARE_DESCRIPTION));
  const head = listingHead(room);
  assert.ok(!JSON.stringify(head).includes(SHARE_DESCRIPTION), "listing meta is untouched");
  // /pricing and /room-wanted have their own descriptions since 14 Dec 2026 (brief item 9).
  for (const f of ["../routes/index.tsx", "../routes/squads.index.tsx", "../routes/__root.tsx"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.match(src, /SHARE_DESCRIPTION/, f);
  }
});

test("pageHead ships its own share card: og:image absolute, canonical + og:url when a path is given", async () => {
  const { pageHead: ph, SITE_URL, siteJsonLd } = await import("./seo.ts");
  const h = ph("Pricing", { description: "d", path: "/pricing" });
  const get = (k: string) => h.meta.find((m) => m.property === k || m.name === k)?.content;
  assert.equal(get("roomeo:og"), "page");
  assert.equal(get("og:image"), `${SITE_URL}/og.jpg`);
  assert.equal(get("og:description"), "d");
  assert.equal(get("og:url"), `${SITE_URL}/pricing`);
  assert.equal(get("twitter:card"), "summary_large_image");
  assert.deepEqual(h.links, [{ rel: "canonical", href: `${SITE_URL}/pricing` }]);
  assert.equal(h.meta.filter((m) => m.property === "og:description").length, 1);
  // Listing pages keep their own card only (no second og:image).
  const lh = ph("x", { share: false });
  assert.ok(!lh.meta.some((m) => m.property === "og:image"));
  const ld = siteJsonLd({ name: "Athiti", address: "Bunder" }, "https://example.com");
  assert.equal(ld[0]["@type"], "Organization");
  assert.equal(ld[1]["@type"], "WebSite");
  assert.ok(!JSON.stringify(ld).includes("@gmail"));
  // Rohith, 14 Dec 2026: Organization address is the city only.
  assert.deepEqual((ld[0] as { address: unknown }).address, { "@type": "PostalAddress", addressLocality: "Mangaluru", addressRegion: "Karnataka", addressCountry: "IN" });
  const full = JSON.stringify(siteJsonLd({ name: "Athiti Hospitality Services Private Limited", address: "62 MPT Road, Bunder, Mangaluru 575001, Karnataka, India" }));
  assert.ok(!/streetAddress|postalCode|MPT Road/.test(full), "no street address or PIN in the Roomeo schema");
  const home = readFileSync(new URL("../routes/index.tsx", import.meta.url), "utf8");
  assert.match(home, /siteJsonLd\(OPERATOR\)/);
});
