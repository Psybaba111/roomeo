import { WhatsappLogo } from "@phosphor-icons/react";
import { trackEvent } from "@/lib/analytics/client";
import { GENERIC_WHATSAPP_URL, listingWhatsappUrl, OWNER_WHATSAPP_URL, type WaPlacement } from "@/lib/roomsetu/whatsapp";

/** Context for a WhatsApp tap on a bed page: the prefilled message names the bed, its price and its link. */
export type WaListing = { id: string; title: string; priceInr: number; url: string };

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532d] focus-visible:ring-offset-2 focus-visible:ring-offset-paper";
/** Dark WhatsApp green with white text (7.4:1 contrast), the same green the share link used before. */
const GREEN = "bg-[#14532d] text-white hover:bg-[#166534]";

function onTap(placement: WaPlacement, listingId?: string) {
  // utm_source / utm_medium / utm_campaign of the visit are added by trackEvent from the stored first touch.
  trackEvent("wa_click", { source: placement, ...(listingId ? { listing_id: listingId } : {}) });
}

export function waHref(listing?: WaListing | null): string {
  return listing ? listingWhatsappUrl({ title: listing.title, priceInr: listing.priceInr, url: listing.url }) : GENERIC_WHATSAPP_URL;
}

/**
 * Sticky "Ask on WhatsApp" button, bottom right on every public page. It sits above the bottom nav, above a page's
 * own sticky request bar and above the cookie bar (CSS vars in styles.css), so it never covers the main CTA.
 */
export function WhatsappFab({ listing }: { listing?: WaListing | null }) {
  return (
    <a
      href={waHref(listing)}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="wa-fab"
      data-wa="chat"
      aria-label={listing ? "Ask about this bed on WhatsApp" : "Ask Roomeo on WhatsApp"}
      onClick={() => onTap("sticky", listing?.id)}
      className={"wa-fab fixed right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-lg transition-[transform,opacity] duration-300 active:scale-[0.98] md:right-6 " + GREEN + " " + EASE + " " + FOCUS}
    >
      <WhatsappLogo size={22} weight="fill" aria-hidden />
      Ask on WhatsApp
    </a>
  );
}

/** Second CTA under the price on a bed page. The in-app request stays the main action. */
export function WhatsappListingCta({ listing }: { listing: WaListing }) {
  return (
    <a
      href={waHref(listing)}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="wa-listing-cta"
      data-wa="chat"
      onClick={() => onTap("listing", listing.id)}
      className={"inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-2 text-base font-semibold transition-[transform,opacity] duration-300 active:scale-[0.98] " + GREEN + " " + EASE + " " + FOCUS}
    >
      <WhatsappLogo size={22} weight="fill" aria-hidden />
      Ask about this bed on WhatsApp
    </a>
  );
}

/** Owners who'd rather not fill a form: send photos and details on WhatsApp. Works signed out. */
export function WhatsappOwnerButton({ className = "" }: { className?: string }) {
  return (
    <a
      href={OWNER_WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="wa-owner"
      data-wa="chat"
      onClick={() => onTap("owner")}
      className={"inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 py-2 text-base font-semibold transition-[transform,opacity] duration-300 active:scale-[0.98] " + GREEN + " " + EASE + " " + FOCUS + " " + className}
    >
      <WhatsappLogo size={22} weight="fill" aria-hidden />
      Or WhatsApp us your PG photos
    </a>
  );
}

/** A plain WhatsApp button for landing pages (generic or bed specific message). */
export function WhatsappButton({ label, listing, className = "" }: { label: string; listing?: WaListing | null; className?: string }) {
  return (
    <a
      href={waHref(listing)}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="wa-landing"
      data-wa="chat"
      onClick={() => onTap("landing", listing?.id)}
      className={"inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 py-2 text-base font-semibold transition-[transform,opacity] duration-300 active:scale-[0.98] " + GREEN + " " + EASE + " " + FOCUS + " " + className}
    >
      <WhatsappLogo size={22} weight="fill" aria-hidden />
      {label}
    </a>
  );
}
