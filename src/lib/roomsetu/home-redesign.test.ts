// Homepage clarity redesign (Rohith, 12 Dec 2026: "Make it super intuitive and easy to navigate").
// Pure copy/data helpers plus source checks on the homepage, the shell nav and the live beds section.
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FEE_OFF, mentionsFeeAmount, type FeeView } from "./fee-copy.ts";
import {
  BENGALURU_NOTE,
  BOTH_SIDES_CHECKED,
  cardTitle,
  emptyTierLine,
  filterByTier,
  heroCopy,
  howItWorks,
  mealsInfo,
  mealsLabel,
  PRIMARY_NAV_MAX,
  primaryNav,
  pricingNavLabel,
  SHARE_TIERS,
  sharingCount,
  tierCounts,
  tierOf,
} from "./home-redesign.ts";
import { listingCard } from "./map.ts";

const ON: FeeView = { on: true, baseInr: 422.88, totalInr: 499 };
const src = (p: string) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
const home = src("routes/index.tsx");
const shell = src("components/shell.tsx");
const liveBeds = src("components/live-beds.tsx");

// Real prod titles on 12 Dec 2026 (4 Mud Home beds + the raw 5th listing 47d697f8, left untouched).
const TITLES = [
  "Mud Home Premium PG · 6-sharing AC bed for working men · MPT Road, Bunder",
  "Mud Home Premium PG · 4-sharing AC bed for working men · MPT Road, Bunder",
  "Mud Home Premium PG · 3-sharing AC bed for working men · MPT Road, Bunder",
  "Mud Home Premium PG · 2-sharing AC bed for working men · MPT Road, Bunder",
  "6 sharing ac room single beds attached bathroom and homecooked meals and washing machine drying area",
];
// Mud Home's live listing text still has the old meals sentence; cards must ignore it (Rohith, 14 Dec 2026).
const MUD_DESC = "₹5,999/mo for an AC bed, 6 to a room, for working guys. Meals are optional at +" + "₹3,500/mo 🍛 Want to see it first?";
const MUD_OWNER = "ZLgGbKRKvVbLOF164BxJwm8ZH0PSpc0a";

describe("top navigation", () => {
  test("at most 4 primary items: Browse beds, List a bed, How ₹499 works + the account slot", () => {
    const items = primaryNav(ON);
    assert.deepEqual(items.map((i) => i.label), ["Browse beds", "List a bed", "How ₹499 works"]);
    assert.ok(items.length + 1 <= PRIMARY_NAV_MAX);
    assert.deepEqual(items.map((i) => i.to), ["/search", "/list-your-bed", "/pricing"]);
    for (const i of items) assert.doesNotMatch(i.label, /squad/i);
  });
  test("pricing label follows the live fee; no amount while the fee is off", () => {
    assert.equal(pricingNavLabel(ON), "How ₹499 works");
    assert.equal(pricingNavLabel(FEE_OFF), "How pricing works");
    assert.equal(mentionsFeeAmount(pricingNavLabel(FEE_OFF)), false);
  });
  test("every nav target is a real route (no dead links)", () => {
    for (const r of ["search", "list-your-bed", "pricing", "login", "squads.index", "dashboard", "messages", "saved", "profile", "inbox", "admin.index"]) {
      assert.ok(src("routes/" + r + ".tsx").length > 0, r);
    }
  });
  test("shell: primary nav comes from primaryNav, Squads only in the account menu and footer", () => {
    assert.match(shell, /primaryNav\(asFeeView\(rootFee\)\)/);
    const header = shell.slice(shell.indexOf('<header'), shell.indexOf("</header>"));
    assert.doesNotMatch(header, /Squads/);
    assert.match(shell, /data-testid="footer-squads"/);
    assert.match(shell, /\{ label: "Squads", to: "\/squads" as const \}/);
    const bottom = shell.slice(shell.indexOf('data-testid="bottom-nav"'));
    assert.doesNotMatch(bottom, /Squads/);
    assert.match(bottom, /grid-cols-5/);
  });
  test("shell: Sign in when signed out; Inbox + account menu (with Operator desk for admins) when signed in", () => {
    assert.match(shell, /<SignedOut>\s*<Link to="\/login"[^>]*data-testid="nav-sign-in"/);
    assert.match(shell, /data-testid="nav-header-inbox"/);
    assert.match(shell, /<AccountMenu isOperator=\{isOperator\} \/>/);
    assert.match(shell, /\{ label: "Operator desk", to: "\/admin" as const \}/);
    assert.match(shell, /adminGateCheck\(\)/);
  });
  test("shell: 390px mobile gets a menu toggle and a full height panel; skip link + current page marked", () => {
    assert.match(shell, /data-testid="menu-toggle"/);
    assert.match(shell, /aria-expanded=\{menuOpen\}/);
    assert.match(shell, /fixed inset-0 z-50[^"]*backdrop-blur-xl md:hidden/);
    assert.match(shell, /Math\.min\(i \* 60, 400\)/);
    assert.match(shell, /translate-y-6 opacity-0/);
    assert.match(shell, /Skip to content/);
    assert.match(shell, /aria-current/);
    assert.match(shell, /ease-\[cubic-bezier\(0\.22,1,0\.36,1\)\]/);
    assert.match(shell, /motion-reduce:/);
  });
});

describe("marketplace hero", () => {
  test("exact copy with the fee on", () => {
    const c = heroCopy(ON);
    assert.equal(c.eyebrow, "Mangaluru Pilot · Both sides ID-checked");
    assert.equal(c.headline, "Verified PG & spare beds. Zero broker fee.");
    assert.equal(
      c.sub,
      "Browse real AC beds in Mangaluru, chat directly with verified owners, and pay your deposit straight to them. Flat ₹499 once (GST incl.) only when your stay goes ahead.",
    );
    assert.equal(c.primaryCta, "Browse Mangaluru beds →");
    assert.equal(c.secondaryCta, "List a spare bed free");
    assert.deepEqual(c.trust, ["Free to browse & request", "Flat ₹499 once on move-in", "Deposit goes straight to owner", "Hosts & seekers both ID-checked"]);
  });
  test("no fee amount anywhere in the hero while the fee is off", () => {
    const c = heroCopy(FEE_OFF);
    for (const line of [c.sub, ...c.trust]) assert.equal(mentionsFeeAmount(line), false, line);
    assert.doesNotMatch(c.sub + c.trust.join(" "), /₹/);
  });
  test("homepage renders it: browse CTA scrolls to #live-beds, list CTA goes to /list-your-bed, old single PG headline gone", () => {
    assert.match(home, /<Hero fee=\{fee\} \/>/);
    assert.match(home, /href=\{"#" \+ LIVE_BEDS_ID\} onClick=\{\(e\) => scrollToId\(e, LIVE_BEDS_ID\)\}[^>]*data-testid="hero-browse"/);
    assert.match(home, /<Link to="\/list-your-bed" className=\{btnSecondary\} data-testid="hero-list">/);
    assert.match(home, /behavior: reduce \? "auto" : "smooth"/);
    assert.match(home, /data-testid="hero-trust"/);
    assert.doesNotMatch(home + liveBeds, /Mud Home, Bunder, Mangaluru/);
    assert.match(home, /\[text-wrap:balance\]/);
    assert.match(home, /max-w-\[680px\]/);
  });
});

describe("live Mangaluru beds", () => {
  test("sharing tier read from real titles, including the raw 5th listing", () => {
    assert.deepEqual(TITLES.map(sharingCount), [6, 4, 3, 2, 6]);
    assert.deepEqual(TITLES.map(tierOf), ["6-share", "4-share", "3-share", "2-share", "6-share"]);
    assert.equal(tierOf("Single room near Hampankatta"), null);
    assert.equal(tierOf("5 sharing room"), null, "no chip for 5, so it only shows under All");
  });
  test("chips: All, 6-share, 4-share, 3-share, 2-share with counts; filter and empty state", () => {
    assert.deepEqual([...SHARE_TIERS], ["All", "6-share", "4-share", "3-share", "2-share"]);
    const rooms = TITLES.map((title) => ({ title }));
    assert.deepEqual(tierCounts(rooms), { All: 5, "6-share": 2, "4-share": 1, "3-share": 1, "2-share": 1 });
    assert.equal(filterByTier(rooms, "All").length, 5);
    assert.equal(filterByTier(rooms, "6-share").length, 2);
    assert.equal(filterByTier(rooms.slice(0, 1), "2-share").length, 0);
    assert.match(emptyTierLine("2-share"), /No 2-share beds are live right now/);
  });
  test("meals: every Mud Home bed says 3 meals included; food alone never becomes 'included'", () => {
    const mud = mealsInfo({ food: true, mealsDesc: MUD_DESC, mealsAllIn: "", mudHome: true });
    assert.deepEqual(mud, { kind: "three_included" });
    assert.equal(mealsLabel(mud), "3 meals included");
    assert.equal(mealsLabel(mealsInfo({ food: false, mudHome: true })), "3 meals included");
    assert.doesNotMatch(String(mealsLabel(mud)), /optional|3,500/i);
    assert.equal(mealsLabel(mealsInfo({ food: true, mealsDesc: "A big 400 sw feet 6 sharing ac room", mealsAllIn: "Rent 3 meals wifi water All amenities" })), "Meals in all-in price");
    assert.equal(mealsLabel(mealsInfo({ food: true, mealsDesc: "Clean room", mealsAllIn: "" })), "Meals: ask the owner");
    assert.equal(mealsLabel(mealsInfo({ food: false, mealsDesc: MUD_DESC })), null);
    assert.equal(mealsLabel(mealsInfo({ food: true, mealsDesc: MUD_DESC, mealsAllIn: "" })), "Meals: ask the owner", "not Mud Home: the old optional text is not trusted either way");
  });
  test("listing cards carry the meals info from the card query", () => {
    const card = listingCard({ id: "x", owner_id: MUD_OWNER, title: TITLES[0], food_available: true, ac: true, meals_desc: MUD_DESC, meals_all_in: "" });
    assert.deepEqual(card.meals, { kind: "three_included" });
    assert.ok(card.vibes.includes("3 meals included"));
    assert.ok(!(card.vibes as string[]).includes("Ghar ka khana"));
    // The duplicate 47d697f8 (another account) keeps its own all-in label.
    const dup = listingCard({ id: "47d697f8-7c35-4fe9-95ff-9d566949652e", owner_id: "4J01CKkIWEUqigAmHYwXQnRtPIAu8tZ6", title: TITLES[4], food_available: true, meals_desc: "A big 400 sw feet 6 sharing ac room", meals_all_in: "Rent 3 meals wifi water All amenities" });
    assert.equal(mealsLabel(dup.meals!), "Meals in all-in price");
    assert.match(src("lib/roomsetu/public-api.ts"), /l\.id, l\.owner_id, l\.title/);
    assert.match(src("lib/roomsetu/public-api.ts"), /left\(l\.description, 400\) as meals_desc, l\.all_in_includes as meals_all_in/);
  });
  test("card titles: Mud Home's bed part, raw titles shown as written with a capital first letter", () => {
    assert.equal(cardTitle(TITLES[0]), "6-sharing AC bed for working men");
    assert.equal(cardTitle(TITLES[4]).slice(0, 18), "6 sharing ac room ");
    assert.equal(cardTitle("single bed near KMC"), "Single bed near KMC");
  });
  test("homepage shows the beds once, right under the hero, with no Food / Ghar ka khana / Swipe karo labels", () => {
    assert.equal(home.match(/<LiveBeds /g)?.length, 1);
    assert.ok(home.indexOf("<Hero ") < home.indexOf("<LiveBeds "), "beds right after the hero");
    assert.doesNotMatch(home, /MudHomeBeds|BedCarousel|Fresh beds/);
    assert.match(home, /getHome\(\{ data: \{ city: HOME_CITY \} \}\)/);
    for (const s of [home, liveBeds]) {
      assert.doesNotMatch(s, /swipe karo/i);
      assert.doesNotMatch(s, /Ghar ka khana"?\s*</);
      assert.doesNotMatch(s, />\s*Food\s*</);
      assert.doesNotMatch(s, /room\.vibes\.map/);
    }
    assert.match(liveBeds, /id=\{LIVE_BEDS_ID\}/);
    assert.match(liveBeds, /aria-pressed=\{active\}/);
    assert.match(liveBeds, /data-testid="tier-empty"/);
    assert.match(liveBeds, /mealsLabel\(room\.meals\)/);
  });
});

describe("how it works", () => {
  test("renter and owner steps, plain language, owner CTA", () => {
    const h = howItWorks(ON);
    assert.deepEqual(h.renter.steps, [
      "Browse & request free",
      "Chat directly with the verified owner",
      "Move in — pay deposit to owner and ₹499 once to Roomeo only if the stay goes ahead",
    ]);
    assert.deepEqual(h.owner.steps, [
      "List free & verify ID once",
      "Get direct requests from ID-checked renters",
      "Collect deposit & rent directly, pay ₹499 once only after money reaches you (zero commission %)",
    ]);
    assert.deepEqual(h.owner.cta, { label: "List your spare bed free →", to: "/list-your-bed" });
    assert.match(BOTH_SIDES_CHECKED, /hosts and seekers are ID-checked/i);
  });
  test("owner flat fee wins when the owner fee model is on; no amounts while everything is off", () => {
    const withOwner = { ...ON, owner: { on: true, flatInr: 299 } } as unknown as FeeView;
    assert.match(howItWorks(withOwner).owner.steps[2], /₹299 once/);
    const off = howItWorks(FEE_OFF);
    for (const s of [...off.renter.steps, ...off.owner.steps]) assert.equal(mentionsFeeAmount(s), false, s);
  });
  test("homepage: tabbed switcher on mobile, side by side from md, owner CTA link", () => {
    assert.match(home, /id=\{HOW_IT_WORKS_ID\}/);
    assert.match(home, /role="tablist"[^>]*md:hidden/);
    assert.match(home, /aria-selected=\{side === s\}/);
    assert.match(home, /"hidden md:flex"/);
    assert.match(home, /data-testid="how-owner-cta"/);
    assert.match(home, /data-testid="both-sides-checked"/);
  });
});

describe("quiz demoted, Bengaluru dead end removed", () => {
  test("roomie quiz is a compact card after the live beds and How it works", () => {
    const quiz = home.indexOf("<QuizHero");
    assert.ok(quiz > home.indexOf("<LiveBeds ") && quiz > home.indexOf("<HowItWorksSection "), "quiz below beds + how it works");
    assert.match(home, /<QuizHero city=\{HOME_CITY\} waitlist=\{waitlist\} compact \/>/);
    const q = src("components/quiz-hero.tsx");
    assert.match(q, /compact \? "h2" : "h1"/);
    assert.match(q, /data-variant=\{compact \? "card" : "hero"\}/);
    assert.match(q, /trackQuiz\("quiz_start"/, "game still wired");
  });
  test("no Bengaluru neighbourhood block or Search Bengaluru button; one quiet note linking to /list-your-bed", () => {
    assert.doesNotMatch(home, /BengaluruOnboarding|Search Bengaluru|getCityOnboarding/);
    assert.equal(BENGALURU_NOTE.text, "Expanding to Bengaluru soon — own a bed there?");
    assert.equal(BENGALURU_NOTE.link, "List early");
    assert.match(home, /data-testid="blr-note"[\s\S]{0,200}<Link to="\/list-your-bed"/);
    assert.ok(home.indexOf('data-testid="blr-note"') > home.indexOf("<QuizHero"), "note sits at the bottom");
  });
});
