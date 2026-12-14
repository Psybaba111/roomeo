/**
 * Mangaluru landing pages and the Mud Home page (14 Dec 2026, brief items 4 and 5). Pure, client safe copy built
 * from live listing data and the live fee setting, so no price or fee here can go stale.
 */
import { type FeeView } from "./fee-copy.ts";
import { renterFeeInr, ownerFeeInr, sharingCount } from "./home-redesign.ts";
import { bedName } from "./whatsapp.ts";

export const LANDING_PATHS = ["/pg-in-mangaluru", "/pg-near-bunder-mangaluru", "/mud-home"] as const;
export type LandingPath = (typeof LANDING_PATHS)[number];

/**
 * Meals at Mud Home (Rohith, 14 Dec 2026 7:50 PM IST): 3 meals a day are included in every bed price.
 * One shared place for the wording on the landing pages, /mud-home, their FAQ and the Hostel schema.
 * Set MEALS_LINE to "" to hide every meals line at once.
 */
export const MEALS_LINE: string = "3 meals included";
/** Sentence form, used in sub lines, FAQ and schema. */
export const MEALS_SENTENCE: string = MEALS_LINE ? "3 meals a day are included in the price" : "";
/** "rent and bills" or "rent, bills and 3 meals a day", for "… in one price" lines. */
export const PRICE_COVERS: string = MEALS_LINE ? "rent, bills and 3 meals a day" : "rent and bills";

export type LandingBed = { id: string; title: string; rent: number; deposit: number; photo: string | null; updatedAt?: string };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const inrText = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/** Lowest live price, or null when nothing is live. */
export function lowestRent(beds: { rent: number }[]): number | null {
  const r = beds.map((b) => b.rent).filter((n) => n > 0);
  return r.length ? Math.min(...r) : null;
}

/** Bed types, most people per room first (cheapest first), each with its live price and deposit. */
export function bedTypes(beds: LandingBed[]): Array<LandingBed & { name: string; sharing: number | null }> {
  return beds
    .map((b) => ({ ...b, name: bedName(b.title), sharing: sharingCount(b.title) }))
    .sort((a, b) => (b.sharing ?? 0) - (a.sharing ?? 0) || a.rent - b.rent);
}

/** Latest updatedAt of the beds (sitemap lastmod), as YYYY-MM-DD, or "" when unknown. */
export function latestUpdate(beds: { updatedAt?: string }[]): string {
  const d = beds.map((b) => String(b.updatedAt ?? "").slice(0, 10)).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)).sort();
  return d.length ? d[d.length - 1] : "";
}

/** The fee explainer, from the live fee setting (no amount when the fee is off). */
export function feeExplainer(f: FeeView): { title: string; renter: string; owner: string } {
  const r = renterFeeInr(f);
  const o = ownerFeeInr(f);
  return {
    title: r ? `${inrText(r)} once, only if you move in` : "No Roomeo fee for renters right now",
    renter: r
      ? `Browsing, requesting and chatting are free. You pay Roomeo ${inrText(r)} once (GST included) only when your stay goes ahead. No brokerage, no cut of rent.`
      : "Browsing, requesting and chatting are free, and there is no Roomeo fee for renters right now. No brokerage, no cut of rent.",
    owner: o
      ? `Rent and deposit go straight to the owner. Owners pay ${inrText(o)} once, only after the deposit and rent advance reach them.`
      : "Rent and deposit go straight to the owner. Owners list free.",
  };
}

/** Plain landmarks (text only, no map tiles). */
export const LANDMARKS: readonly [string, string][] = [
  ["MPT Road, Bunder", "The house is on MPT Road in Bunder. The exact address is shared once the owner says yes."],
  ["Near Hampankatta", "Hampankatta, the city centre with its bus stops, shops and offices, is a short ride away."],
  ["Near the old port", "The old Mangaluru port and the Bunder market area are close by."],
];

/** FAQ shown on the page and sent as FAQPage schema (same text). */
export function landingFaq(f: FeeView): [string, string][] {
  const r = renterFeeInr(f);
  return [
    ["How does the deposit work?", "You pay the deposit straight to the owner, never to Roomeo. Each bed shows its deposit before you request it, and the exact terms are in the agreement you both sign."],
    ["Who gets ID checked?", "Both sides. The owner's ID is checked before a bed goes live, and renters verify their phone and ID before they chat with an owner."],
    ["Can I visit before I decide?", "Yes. Ask on WhatsApp or send a free request on Roomeo and we will set up a visit. Visiting costs nothing."],
    ...(MEALS_LINE ? ([["Are meals included?", "Yes. 3 meals a day are included in every bed price at Mud Home, together with rent and bills."]] as [string, string][]) : []),
    [
      "What does Roomeo charge?",
      r ? `Nothing to browse, request or chat. ${inrText(r)} once (GST included), only when your stay goes ahead. No brokerage.` : "Nothing for renters right now. Browsing, requesting and chatting are free. No brokerage.",
    ],
  ];
}

export type LandingCopy = { path: LandingPath; title: string; description: string; h1: string; sub: string };

/** "2, 3, 4 and 6 sharing" from the live titles, or "" when titles don't say. */
export function sharingList(beds: { title: string }[]): string {
  const n = [...new Set(beds.map((b) => sharingCount(b.title)).filter((x): x is number => x !== null))].sort((a, b) => a - b);
  if (!n.length) return "";
  return (n.length === 1 ? String(n[0]) : n.slice(0, -1).join(", ") + " and " + n[n.length - 1]) + " sharing";
}

/** Title (without the " · roomeo" suffix pageHead adds), description, H1 and sub line per page. */
export function landingCopy(path: LandingPath, beds: { rent: number; title: string }[]): LandingCopy {
  const low = lowestRent(beds);
  const sharing = sharingList(beds);
  const forMen = sharing ? " " + sharing.charAt(0).toUpperCase() + sharing.slice(1) + " for working men." : " For working men.";
  const from = low ? ` · AC beds from ${inrText(low)}` : "";
  const fromText = low ? ` from ${inrText(low)} a month` : "";
  if (path === "/pg-in-mangaluru")
    return {
      path,
      title: `PG in Mangaluru for working men${from}`,
      description: `ID checked AC PG beds in Mangaluru${fromText}. ${cap(PRICE_COVERS)} in one price, deposit paid straight to the owner. Ask on WhatsApp or request free.`,
      h1: "AC PG beds in Mangaluru for working men",
      sub: `Live beds at Mud Home Premium PG in Bunder${fromText}, ${PRICE_COVERS} in one price.`,
    };
  if (path === "/pg-near-bunder-mangaluru")
    return {
      path,
      title: `PG near Bunder, Mangaluru${from}`,
      description: `AC PG beds on MPT Road, Bunder, near Hampankatta${fromText}.${forMen}${MEALS_LINE ? " " + MEALS_SENTENCE + "." : ""} Owner ID checked.`,
      h1: "AC PG beds for working men in Bunder, Mangaluru",
      sub: `On MPT Road, near Hampankatta and the old port. Beds${fromText}, ${PRICE_COVERS} in one price.`,
    };
  return {
    path,
    title: `Mud Home Premium PG, Bunder Mangaluru${from}`,
    description: `Every bed type at Mud Home Premium PG on MPT Road, Bunder${fromText}. AC rooms for working men, ${PRICE_COVERS} in one price, deposit paid straight to the owner.`,
    h1: "Mud Home Premium PG, Bunder",
    sub: `AC beds for working men on MPT Road, Bunder${fromText}. ${cap(PRICE_COVERS)} in one price.`,
  };
}

