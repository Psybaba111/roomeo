/**
 * Click to chat on WhatsApp with the Roomeo team (Mud Home / Roomeo desk number). Pure and client safe.
 * Different from share.ts: whatsappShareUrl() opens "share this listing" (wa.me/?text=, no number); these open a
 * chat with us (wa.me/919380219117?text=). Brief: /workspace/roomeo-marketing-blitz/fix-brief.md items 1 and 8.
 */

/** wa.me number: country code + number, digits only. */
export const ROOMEO_WHATSAPP_NUMBER = "919380219117";
/** How the number is shown in copy. */
export const ROOMEO_WHATSAPP_DISPLAY = "+91 93802 19117";
/** schema.org telephone. */
export const ROOMEO_TELEPHONE = "+91-93802-19117";

const BASE = "https://wa.me/" + ROOMEO_WHATSAPP_NUMBER;

/** Chat link with a prefilled message (always URL encoded, so ₹, &, ? and # survive). */
export function whatsappChatUrl(text: string): string {
  const t = text.trim();
  return t ? BASE + "?text=" + encodeURIComponent(t) : BASE;
}

/** The bed name as people say it: Mud Home's "Name · bed · street" titles give the middle part. */
export function bedName(title: string): string {
  const parts = title.split("·").map((p) => p.trim()).filter(Boolean);
  return (parts.length >= 3 ? parts[1] : title.trim()).replace(/\s+/g, " ");
}

/** "Hi! I'm interested in the {title} (₹{price}/mo) on Roomeo: {listing URL}. Is it available?" */
export function listingWhatsappText(p: { title: string; priceInr: number; url: string }): string {
  const price = Math.round(p.priceInr).toLocaleString("en-IN");
  return "Hi! I'm interested in the " + bedName(p.title) + " (₹" + price + "/mo) on Roomeo: " + p.url + ". Is it available?";
}

/** Prefilled message on pages that are not about one bed. */
export const GENERIC_WHATSAPP_TEXT = "Hi! I found Roomeo and I'm looking for a PG bed in Mangaluru. Which beds are available?";

/** Owner message from the brief (item 8): owners fill in the blanks before sending. */
export const OWNER_WHATSAPP_TEXT = "Hi, I want to list my PG on Roomeo. Area: … Beds: … Price per bed: …";

export function listingWhatsappUrl(p: { title: string; priceInr: number; url: string }): string {
  return whatsappChatUrl(listingWhatsappText(p));
}
export const GENERIC_WHATSAPP_URL = whatsappChatUrl(GENERIC_WHATSAPP_TEXT);
export const OWNER_WHATSAPP_URL = whatsappChatUrl(OWNER_WHATSAPP_TEXT);

/** Where a tap came from, sent with wa_click as `source`. */
export type WaPlacement = "sticky" | "listing" | "owner" | "landing";

/**
 * Pages that show the sticky "Ask on WhatsApp" button: the public pages anyone can open signed out.
 * Account, chat, admin and verification pages never show it.
 */
const PUBLIC_EXACT = new Set(["/", "/search", "/pricing", "/room-wanted", "/list-your-bed", "/login", "/register", "/privacy", "/terms", "/refund-policy", "/roomie-quiz", "/waitlist", "/mud-home", "/pg-in-mangaluru", "/pg-near-bunder-mangaluru"]);
const PUBLIC_PREFIX = ["/listing/", "/r/"];

export function isPublicPath(path: string): boolean {
  const p = (path || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return PUBLIC_EXACT.has(p) || PUBLIC_PREFIX.some((x) => p.startsWith(x));
}
