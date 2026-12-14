/** /list-your-bed copy (14 Dec 2026): Mangaluru, not Bengaluru, and the ₹ owner line from the live fee setting. Pure. */
import { type FeeView } from "./fee-copy.ts";
import { ownerFeeInr } from "./home-redesign.ts";

export type ListYourBedCopy = { title: string; description: string; body: string; feeLine: string };

export function listYourBedCopy(f: FeeView): ListYourBedCopy {
  const o = ownerFeeInr(f);
  return {
    // pageHead adds " · roomeo": "List your PG bed free in Mangaluru · roomeo".
    title: "List your PG bed free in Mangaluru",
    description: o
      ? `Own a PG or spare bed in Mangaluru? List free, we check your ID, you pay ₹${o} once only after the deposit and rent advance reach you.`
      : "Own a PG or spare bed in Mangaluru? List free, we check your ID, and there is no Roomeo fee right now.",
    body: "We're onboarding PG and spare bed owners in Mangaluru now. Send your bed in two minutes; it goes live once the roomeo team has checked your ID.",
    feeLine: o
      ? `Free to list. You pay ₹${o} once (GST included) only after you've received the deposit and rent advance. No commission, no cut of rent.`
      : "Free to list. No Roomeo fee right now. No commission, no cut of rent.",
  };
}
