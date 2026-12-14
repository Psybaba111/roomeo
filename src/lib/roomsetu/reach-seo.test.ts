// WhatsApp contact, Mangaluru landing pages and SEO fixes (14 Dec 2026, brief /workspace/roomeo-marketing-blitz/fix-brief.md).
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FEE_OFF, type FeeView } from "./fee-copy.ts";
import { bedName, GENERIC_WHATSAPP_URL, isPublicPath, listingWhatsappText, listingWhatsappUrl, OWNER_WHATSAPP_TEXT, OWNER_WHATSAPP_URL, ROOMEO_TELEPHONE, whatsappChatUrl } from "./whatsapp.ts";
import { bedTypes, feeExplainer, LANDING_PATHS, landingCopy, landingFaq, latestUpdate, lowestRent, MEALS_LINE, sharingList } from "./mud-home.ts";
import { listYourBedCopy } from "./list-your-bed-copy.ts";
import { sitemapPages } from "./sitemap-pages.ts";
import { citySearchPaths } from "./cities.ts";
import { absoluteUrl, faqJsonLd, listingJsonLd, LOGIN_DESCRIPTION, mudHomeHostelJsonLd, pageHead, priceRangeOf, pricingDescription, ROOM_WANTED_DESCRIPTION, searchCanonicalPath, sitemapXml, SITE_URL } from "../seo.ts";
import { landingHead } from "../landing-head.ts";
import { TRACK_EVENTS, eventParams, trackEvent, type TrackWindow } from "../analytics/events.ts";

const ON: FeeView = { on: true, baseInr: 422.88, totalInr: 499 };
const src = (p: string) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
const MUD = [
  { id: "76075a48-597e-4ac0-818f-682ff0401fc7", title: "Mud Home Premium PG · 6-sharing AC bed for working men · MPT Road, Bunder", rent: 5999, deposit: 5999, photo: "/api/img/aaadc347-6303-43d2-bef0-6c950c9853b8", updatedAt: "2026-11-09 18:39:39+00" },
  { id: "d5e6e518-516a-444b-a555-372e859159b0", title: "Mud Home Premium PG · 4-sharing AC bed for working men · MPT Road, Bunder", rent: 6999, deposit: 6999, photo: "/api/img/97ce2584", updatedAt: "2026-11-09 18:39:59+00" },
  { id: "b9e6c158-2a1e-4784-b42e-b541e2f660db", title: "Mud Home Premium PG · 3-sharing AC bed for working men · MPT Road, Bunder", rent: 7999, deposit: 7999, photo: null, updatedAt: "2026-11-09 18:40:15+00" },
  { id: "e139bd64-4794-435b-a0d4-9096075e1974", title: "Mud Home Premium PG · 2-sharing AC bed for working men · MPT Road, Bunder", rent: 8999, deposit: 8999, photo: null, updatedAt: "2026-11-10 08:00:00+00" },
];
const noHyphenInSentence = (s: string) => assert.doesNotMatch(s.replace(/\d+-shar(e|ing)/g, ""), /[a-z]-[a-z]/i, s);

describe("WhatsApp link builder", () => {
  test("listing message: bed name, price and link, URL encoded to our number", () => {
    const text = listingWhatsappText({ title: MUD[0].title, priceInr: 5999, url: "https://roomeo-eosin.vercel.app/listing/76075a48" });
    assert.equal(text, "Hi! I'm interested in the 6-sharing AC bed for working men (₹5,999/mo) on Roomeo: https://roomeo-eosin.vercel.app/listing/76075a48. Is it available?");
    const url = listingWhatsappUrl({ title: MUD[0].title, priceInr: 5999, url: "https://roomeo-eosin.vercel.app/listing/76075a48" });
    assert.ok(url.startsWith("https://wa.me/919380219117?text="));
    assert.equal(decodeURIComponent(url.split("?text=")[1]), text);
    assert.doesNotMatch(url.split("?text=")[1], /[ ₹?&#:/]/, "special characters are encoded");
  });
  test("special characters survive, empty text gives the bare chat link", () => {
    const u = whatsappChatUrl("Rent & deposit? #1 ₹5,999");
    assert.equal(u, "https://wa.me/919380219117?text=Rent%20%26%20deposit%3F%20%231%20%E2%82%B95%2C999");
    assert.equal(whatsappChatUrl("  "), "https://wa.me/919380219117");
    assert.equal(bedName("single bed near KMC"), "single bed near KMC");
  });
  test("generic and owner messages", () => {
    assert.match(decodeURIComponent(GENERIC_WHATSAPP_URL), /^https:\/\/wa\.me\/919380219117\?text=Hi! .*Mangaluru/);
    assert.equal(OWNER_WHATSAPP_TEXT, "Hi, I want to list my PG on Roomeo. Area: … Beds: … Price per bed: …");
    assert.equal(decodeURIComponent(OWNER_WHATSAPP_URL.split("?text=")[1]), OWNER_WHATSAPP_TEXT);
    for (const t of [GENERIC_WHATSAPP_URL, OWNER_WHATSAPP_URL]) assert.doesNotMatch(decodeURIComponent(t), /meal|food/i);
  });
  test("sticky button only on public pages", () => {
    for (const p of ["/", "/search", "/listing/abc", "/pricing", "/list-your-bed", "/mud-home", "/pg-in-mangaluru", "/pg-near-bunder-mangaluru", "/login", "/pricing/"]) assert.ok(isPublicPath(p), p);
    for (const p of ["/admin", "/dashboard", "/messages", "/inbox", "/profile", "/verification", "/applications", "/saved"]) assert.ok(!isPublicPath(p), p);
  });
  test("wa_click is a tracked event with listing id + source; utm comes from the first touch", () => {
    assert.ok((TRACK_EVENTS as readonly string[]).includes("wa_click"));
    assert.deepEqual(eventParams({ listing_id: MUD[0].id, source: "listing" }), { listing_id: MUD[0].id, source: "listing" });
    const calls: unknown[][] = [];
    const w: TrackWindow = { __roomeoGaEvents: true, gtag: ((...a: unknown[]) => calls.push(a)) as TrackWindow["gtag"], location: { pathname: "/listing/x" }, localStorage: { getItem: () => JSON.stringify({ utm_source: "instagram" }), setItem: () => undefined } };
    trackEvent("wa_click", { listing_id: MUD[0].id, source: "sticky" }, w);
    assert.deepEqual(calls[0], ["event", "wa_click", { listing_id: MUD[0].id, source: "sticky", utm_source: "instagram" }]);
  });
  test("components: sticky button in the shell, listing CTA under the price, share link relabelled, request flow kept", () => {
    const shell = src("components/shell.tsx");
    assert.match(shell, /isPublicPath\(path\) && !menuOpen \? <WhatsappFab listing=\{whatsapp\} \/>/);
    const listing = src("routes/listing.$id.tsx");
    assert.match(listing, /<Shell whatsapp=\{wa\}>/);
    assert.ok(listing.indexOf('data-testid="headline-price"') < listing.indexOf("<WhatsappListingCta"));
    assert.match(listing, /data-testid="request-bed"/);
    assert.match(listing, /onClick=\{requestBed\}/);
    assert.match(listing, /data-sticky-cta/);
    const share = src("components/share-buttons.tsx");
    assert.match(share, /Share listing/);
    assert.match(share, /aria-label="Share this listing on WhatsApp"/);
    assert.match(src("styles.css"), /\.wa-fab \{\n {2}bottom: calc\(var\(--bottom-stack\) \+ var\(--consent-h\) \+ 0\.75rem\)/);
  });
});

describe("cookie bar", () => {
  test("compact OK / Settings bar above the bottom stack; Reject still available, same consent writes", () => {
    const c = src("components/consent-banner.tsx");
    assert.match(c, /consent-bar fixed/);
    assert.match(c, />\s*OK\s*</);
    assert.match(c, />\s*Settings\s*</);
    assert.match(c, /choose\("denied"\)/);
    assert.match(c, /choose\("granted"\)/);
    assert.match(src("styles.css"), /\.consent-bar \{\n {2}bottom: calc\(var\(--bottom-stack\) \+ 0\.5rem\)/);
  });
});

describe("landing pages and /mud-home", () => {
  test("titles, H1 and descriptions from live prices; mud home title as briefed", () => {
    assert.equal(landingCopy("/mud-home", MUD).title, "Mud Home Premium PG, Bunder Mangaluru · AC beds from ₹5,999");
    assert.equal(pageHead(landingCopy("/mud-home", MUD).title).meta[0].title, "Mud Home Premium PG, Bunder Mangaluru · AC beds from ₹5,999 · roomeo");
    assert.equal(landingCopy("/pg-near-bunder-mangaluru", MUD).h1, "AC PG beds for working men in Bunder, Mangaluru");
    assert.equal(landingCopy("/mud-home", [{ title: "x", rent: 6500 }]).title, "Mud Home Premium PG, Bunder Mangaluru · AC beds from ₹6,500");
    assert.equal(landingCopy("/mud-home", []).title, "Mud Home Premium PG, Bunder Mangaluru");
    assert.equal(lowestRent(MUD), 5999);
    assert.equal(sharingList(MUD), "2, 3, 4 and 6 sharing");
    assert.deepEqual(bedTypes(MUD).map((b) => b.rent), [5999, 6999, 7999, 8999]);
    const ds = LANDING_PATHS.map((p) => landingCopy(p, MUD).description);
    assert.equal(new Set(ds).size, 3, "unique descriptions");
    for (const p of LANDING_PATHS) {
      const c = landingCopy(p, MUD);
      for (const s of [c.h1, c.sub, c.description]) noHyphenInSentence(s);
    }
  });
  test("meals: 3 meals included on every page, no optional / +₹3,500 wording", () => {
    assert.equal(MEALS_LINE, "3 meals included");
    for (const p of LANDING_PATHS) {
      const all = JSON.stringify(landingCopy(p, MUD)) + JSON.stringify(landingFaq(ON));
      assert.match(all, /3 meals a day/);
      assert.doesNotMatch(all, /optional|3,500/i);
    }
    const page = src("components/landing-page.tsx");
    assert.doesNotMatch(page, /optional|3,500|priced separately/i);
    assert.match(page, /\{MEALS_LINE\}/);
  });
  test("fee explainer follows the live fee setting", () => {
    assert.match(feeExplainer(ON).title, /₹499 once/);
    assert.doesNotMatch(JSON.stringify(feeExplainer(FEE_OFF)), /₹/);
    assert.doesNotMatch(JSON.stringify(landingFaq(FEE_OFF)), /₹4/);
  });
  test("head: canonical, og:url, real photo og:image, Hostel + FAQPage schema", () => {
    for (const p of LANDING_PATHS) {
      const h = landingHead(p, { fee: ON, beds: MUD });
      assert.ok(h.links.some((l) => l.rel === "canonical" && l.href === SITE_URL + p));
      assert.ok(h.meta.some((m) => m.property === "og:url" && m.content === SITE_URL + p));
      assert.ok(h.meta.some((m) => m.property === "og:image" && m.content === SITE_URL + "/api/img/aaadc347-6303-43d2-bef0-6c950c9853b8"));
      assert.ok(!h.meta.some((m) => m.name === "robots"));
      const [hostel, faq] = h.scripts.map((s) => JSON.parse(s.children));
      assert.equal(hostel["@type"], "Hostel");
      assert.equal(faq["@type"], "FAQPage");
      assert.ok(faq.mainEntity.some((q: { name: string }) => /deposit/i.test(q.name)));
      assert.ok(faq.mainEntity.some((q: { name: string }) => /ID/.test(q.name)));
      assert.ok(faq.mainEntity.some((q: { name: string }) => /visit/i.test(q.name)));
    }
    const empty = landingHead("/mud-home", { fee: FEE_OFF, beds: [] });
    assert.ok(empty.meta.some((m) => m.property === "og:image" && m.content.endsWith("/og.jpg")));
  });
  test("Hostel node: name, address, telephone, priceRange from live prices, AC + meals, /mud-home url", () => {
    const h = mudHomeHostelJsonLd(MUD, ROOMEO_TELEPHONE, "https://x.app", "3 meals a day included");
    assert.equal(h.name, "Mud Home Premium PG");
    assert.equal(h.telephone, "+91-93802-19117");
    assert.equal(h.url, "https://x.app/mud-home");
    assert.equal(h.priceRange, "₹5,999–₹8,999 per bed per month");
    assert.equal(h.address.streetAddress, "MPT Road, Bunder");
    assert.deepEqual(h.amenityFeature.map((a) => a.name), ["Air conditioning", "3 meals a day included"]);
    assert.deepEqual(h.image, ["https://x.app/api/img/aaadc347-6303-43d2-bef0-6c950c9853b8", "https://x.app/api/img/97ce2584"]);
    assert.equal(priceRangeOf([]), null);
    assert.equal(mudHomeHostelJsonLd([], ROOMEO_TELEPHONE).priceRange, undefined);
    assert.equal(faqJsonLd([["Q", "A"]]).mainEntity[0].acceptedAnswer.text, "A");
  });
  test("routes are server rendered from the listing loader", () => {
    for (const p of LANDING_PATHS) {
      const r = src("routes" + p + ".tsx");
      assert.match(r, /loader: \(\) => getMudHomeBeds\(\)/);
      assert.ok(r.includes('landingHead("' + p + '"'), p);
    }
    assert.match(src("lib/roomsetu/public-api.ts"), /export async function mudHomeBeds[\s\S]*FEATURED_SQL_WHERE/);
  });
});

describe("sitemap", () => {
  test("landing pages with lastmod; no Bengaluru search URL", () => {
    const xml = sitemapXml("https://x.app", sitemapPages("2026-11-10"), []);
    for (const p of LANDING_PATHS) assert.ok(xml.includes("<url><loc>https://x.app" + p + "</loc><lastmod>2026-11-10</lastmod></url>"), p);
    assert.ok(xml.includes("<loc>https://x.app/search?city=Mangaluru</loc>"));
    assert.doesNotMatch(xml, /Bengaluru/);
    assert.deepEqual(citySearchPaths(), ["/search?city=Mangaluru"]);
    assert.equal(latestUpdate(MUD), "2026-11-10");
    assert.match(src("routes/sitemap[.]xml.ts"), /sitemapPages\(lastmod\)/);
  });
});

describe("/list-your-bed", () => {
  test("Mangaluru title, description and body; ₹ follows the fee setting", () => {
    const c = listYourBedCopy(ON);
    assert.equal(c.title, "List your PG bed free in Mangaluru");
    assert.equal(c.description, "Own a PG or spare bed in Mangaluru? List free, we check your ID, you pay ₹499 once only after the deposit and rent advance reach you.");
    assert.match(c.body, /Mangaluru/);
    const off = listYourBedCopy(FEE_OFF);
    assert.doesNotMatch(off.description + off.feeLine, /₹/);
    const route = src("routes/list-your-bed.tsx");
    assert.doesNotMatch(route, /Bengaluru|₹499/);
    assert.match(route, /<WhatsappOwnerButton \/>/);
    assert.ok(route.indexOf("<WhatsappOwnerButton") < route.indexOf('data-testid="lyb-signin"'), "visible before sign in");
    assert.match(route, /useState\("Mangaluru"\)/);
  });
});

describe("meta, canonical and noindex", () => {
  test("unique descriptions for /pricing, /room-wanted, /login", () => {
    assert.equal(pricingDescription(ON), "₹499 once, GST included, per side. No brokerage, no cut of rent. Deposit goes straight to the owner.");
    assert.doesNotMatch(pricingDescription(FEE_OFF), /₹/);
    assert.equal(new Set([pricingDescription(ON), ROOM_WANTED_DESCRIPTION, LOGIN_DESCRIPTION]).size, 3);
    assert.match(src("routes/pricing.tsx"), /description: pricingDescription\(/);
    assert.match(src("routes/room-wanted.tsx"), /description: ROOM_WANTED_DESCRIPTION, path: "\/room-wanted"/);
  });
  test("/login is noindex with canonical", () => {
    assert.match(src("routes/login.tsx"), /pageHead\("Sign in", \{ description: LOGIN_DESCRIPTION, path: "\/login", noindex: true \}\)/);
    const h = pageHead("Sign in", { description: LOGIN_DESCRIPTION, path: "/login", noindex: true });
    assert.ok(h.meta.some((m) => m.name === "robots" && m.content.startsWith("noindex")));
    assert.ok(h.links.some((l) => l.rel === "canonical" && l.href.endsWith("/login")));
  });
  test("search canonical has no empty params", () => {
    assert.equal(searchCanonicalPath("Mangaluru"), "/search?city=Mangaluru");
    assert.equal(searchCanonicalPath(""), "/search");
    assert.match(src("routes/search.tsx"), /path: searchCanonicalPath\(city\)/);
    assert.match(src("routes/search.tsx"), /stripSearchParams\(SEARCH_DEFAULTS\)/);
  });
  test("listing JSON-LD images are absolute; data: photos dropped", () => {
    const ld = listingJsonLd({ id: "a", title: "t", locality: "Bunder", city: "Mangaluru", rent: 5999, roomType: "Bed", availableFrom: "", description: "", images: [{ url: "/api/img/abc" }, { url: "data:image/jpeg;base64,xx" }, { url: "https://cdn.x/y.jpg" }], isDemo: false });
    assert.deepEqual(ld.image, [SITE_URL + "/api/img/abc", "https://cdn.x/y.jpg"]);
    assert.equal(absoluteUrl("api/img/z", "https://x.app/"), "https://x.app/api/img/z");
  });
});

describe("home page chunks", () => {
  test("roomie quiz and waitlist load lazily below the fold", () => {
    const home = src("routes/index.tsx");
    assert.match(home, /const QuizHero = lazy\(/);
    assert.match(home, /const WaitlistSection = lazy\(/);
    assert.doesNotMatch(home, /import \{ QuizHero \}|import \{ WaitlistSection \}/);
  });
});
