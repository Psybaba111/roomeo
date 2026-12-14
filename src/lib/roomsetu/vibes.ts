/** Vibe tags shown on cards. Derived only from facts the host entered, so they never overpromise. */
import { MUD_HOME_OWNER_ID } from "./featured-host.ts";
import { THREE_MEALS_LABEL } from "./meals.ts";

export type VibeSource = {
  wifi?: unknown;
  ac?: unknown;
  pets_allowed?: unknown;
  smoking_allowed?: unknown;
  food_available?: unknown;
  kitchen?: unknown;
  guest_policy?: unknown;
  description?: unknown;
  occupation_pref?: unknown;
  owner_id?: unknown;
  meals_all_in?: unknown;
  all_in_includes?: unknown;
};

const yes = (v: unknown) => v === true || v === "t" || v === "true" || v === 1;
const text = (v: unknown) => (typeof v === "string" ? v.toLowerCase() : "");

/**
 * Meals chip (14 Dec 2026): the old home food chip is gone. Mud Home beds, and hosts whose all-in price lists 3 meals, show
 * "3 meals included"; other all-in meals show "Meals in all-in price"; food with no details asks the owner.
 */
export const VIBES = ["WFH-friendly", "Pet ok", "Night owl", THREE_MEALS_LABEL, "Meals in all-in price", "Ask about meals", "Cook your own", "AC", "Smoke-free", "Student-friendly"] as const;
export type Vibe = (typeof VIBES)[number];

export function vibeTags(row: VibeSource, max = 3): Vibe[] {
  const words = `${text(row.description)} ${text(row.guest_policy)}`;
  const out: Vibe[] = [];
  if (yes(row.wifi)) out.push("WFH-friendly");
  if (yes(row.pets_allowed)) out.push("Pet ok");
  if (/\b(late|night|24x7|24\/7|no curfew|flexible hours)\b/.test(words)) out.push("Night owl");
  const allIn = `${text(row.meals_all_in)} ${text(row.all_in_includes)}`;
  if (String(row.owner_id ?? "") === MUD_HOME_OWNER_ID || /\b3 meals\b/.test(allIn)) out.push(THREE_MEALS_LABEL);
  else if (yes(row.food_available) && /\b(meals?|food|breakfast|lunch|dinner)\b/.test(allIn)) out.push("Meals in all-in price");
  else if (yes(row.food_available)) out.push("Ask about meals");
  else if (yes(row.kitchen)) out.push("Cook your own");
  if (yes(row.ac)) out.push("AC");
  if (row.smoking_allowed !== undefined && !yes(row.smoking_allowed)) out.push("Smoke-free");
  if (/student/.test(text(row.occupation_pref)) || /\bstudents?\b|college/.test(words)) out.push("Student-friendly");
  return out.slice(0, max);
}
