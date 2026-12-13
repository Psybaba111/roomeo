/**
 * Homepage clarity redesign (Rohith, 12 Dec 2026: "Make it super intuitive and easy to navigate").
 * Pure, client-safe copy and data helpers for the marketplace hero, the live beds section, the
 * renter/owner "How it works" switcher and the top navigation. Every fee amount comes from the live
 * fee setting (FeeView), never a hard-coded number, so the page stays honest if the fee changes.
 */
import { ownerOf, type FeeView } from "./fee-copy.ts";

/** The city the homepage shows live beds for while we pilot. */
export const HOME_CITY = "Mangaluru";

/** Anchors on the homepage the nav and hero CTAs point at. */
export const LIVE_BEDS_ID = "live-beds";
export const HOW_IT_WORKS_ID = "how-it-works";

/** Fee each side pays, GST included, or 0 when no Roomeo fee applies to that side. */
export function renterFeeInr(f: FeeView): number {
  return f.on ? f.totalInr : 0;
}
export function ownerFeeInr(f: FeeView): number {
  const o = ownerOf(f);
  if (o.on && o.flatInr > 0) return o.flatInr;
  return f.on ? f.totalInr : 0;
}

/** Top nav pricing item: "How ₹499 works" while the fee is on, plain otherwise. */
export function pricingNavLabel(f: FeeView): string {
  const fee = renterFeeInr(f) || ownerFeeInr(f);
  return fee ? "How ₹" + fee + " works" : "How pricing works";
}

export type NavItem = { key: "beds" | "list" | "pricing"; label: string; to: "/search" | "/list-your-bed" | "/pricing" };

/**
 * Primary top nav: at most 4 plain items. These three plus the account slot ("Sign in", or the
 * account menu with Inbox when signed in). Squads lives in the account menu and footer instead.
 */
export function primaryNav(f: FeeView): NavItem[] {
  return [
    { key: "beds", label: "Browse beds", to: "/search" },
    { key: "list", label: "List a bed", to: "/list-your-bed" },
    { key: "pricing", label: pricingNavLabel(f), to: "/pricing" },
  ];
}
export const PRIMARY_NAV_MAX = 4;

export type HeroCopy = {
  eyebrow: string;
  headline: string;
  sub: string;
  primaryCta: string;
  secondaryCta: string;
  trust: [string, string, string, string];
};

export function heroCopy(f: FeeView): HeroCopy {
  const fee = renterFeeInr(f);
  return {
    eyebrow: "Mangaluru Pilot · Both sides ID-checked",
    headline: "Verified PG & spare beds. Zero broker fee.",
    sub:
      "Browse real AC beds in Mangaluru, chat directly with verified owners, and pay your deposit straight to them. " +
      (fee ? "Flat ₹" + fee + " once (GST incl.) only when your stay goes ahead." : "No Roomeo fee for renters right now."),
    primaryCta: "Browse Mangaluru beds →",
    secondaryCta: "List a spare bed free",
    trust: [
      "Free to browse & request",
      fee ? "Flat ₹" + fee + " once on move-in" : "No Roomeo fee for renters",
      "Deposit goes straight to owner",
      "Hosts & seekers both ID-checked",
    ],
  };
}

export type HowSide = "renter" | "owner";
export type HowItWorks = { tab: string; title: string; steps: [string, string, string]; cta?: { label: string; to: "/list-your-bed" } };

export function howItWorks(f: FeeView): Record<HowSide, HowItWorks> {
  const rFee = renterFeeInr(f);
  const oFee = ownerFeeInr(f);
  return {
    renter: {
      tab: "I need a bed",
      title: "For renters",
      steps: [
        "Browse & request free",
        "Chat directly with the verified owner",
        rFee
          ? "Move in — pay deposit to owner and ₹" + rFee + " once to Roomeo only if the stay goes ahead"
          : "Move in — pay your deposit straight to the owner, with no Roomeo fee right now",
      ],
    },
    owner: {
      tab: "I have a bed",
      title: "For owners",
      steps: [
        "List free & verify ID once",
        "Get direct requests from ID-checked renters",
        oFee
          ? "Collect deposit & rent directly, pay ₹" + oFee + " once only after money reaches you (zero commission %)"
          : "Collect deposit & rent directly, with no Roomeo fee right now (zero commission %)",
      ],
      cta: { label: "List your spare bed free →", to: "/list-your-bed" },
    },
  };
}

export const BOTH_SIDES_CHECKED = "Both hosts and seekers are ID-checked before they can chat.";

/** One-tap sharing filter on the live beds section. */
export const SHARE_TIERS = ["All", "6-share", "4-share", "3-share", "2-share"] as const;
export type ShareTier = (typeof SHARE_TIERS)[number];

/**
 * How many people share the room, read from the listing title the way hosts write it
 * ("6-sharing AC bed", "6 sharing ac room", "3 share"). Null when the title doesn't say.
 */
export function sharingCount(title: string): number | null {
  const m = /\b(\d{1,2})\s*[- ]?\s*(?:sharing|share|sharer|seater)\b/i.exec(title);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= 12 ? n : null;
}

export function tierOf(title: string): ShareTier | null {
  const n = sharingCount(title);
  const t = n ? (n + "-share") : "";
  return (SHARE_TIERS as readonly string[]).includes(t) ? (t as ShareTier) : null;
}

export function filterByTier<T extends { title: string }>(rooms: T[], tier: ShareTier): T[] {
  return tier === "All" ? rooms : rooms.filter((r) => tierOf(r.title) === tier);
}

/** Count per tier so empty chips can say so. */
export function tierCounts<T extends { title: string }>(rooms: T[]): Record<ShareTier, number> {
  const out = Object.fromEntries(SHARE_TIERS.map((t) => [t, 0])) as Record<ShareTier, number>;
  out.All = rooms.length;
  for (const r of rooms) {
    const t = tierOf(r.title);
    if (t) out[t] += 1;
  }
  return out;
}

export function emptyTierLine(tier: ShareTier): string {
  return tier === "All" ? "No beds are live in Mangaluru right now." : "No " + tier + " beds are live right now. Try another option or see all beds.";
}

export { mealsInfo, mealsLabel, type MealsInfo } from "./meals.ts";

/** Card title: Mud Home's "Name · bed · street" titles show the bed part; others show as written, first letter capitalised. */
export function cardTitle(title: string): string {
  const parts = title.split("·").map((p) => p.trim()).filter(Boolean);
  const t = parts.length >= 3 ? parts[1] : title.trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

export const BENGALURU_NOTE = { text: "Expanding to Bengaluru soon — own a bed there?", link: "List early" } as const;
