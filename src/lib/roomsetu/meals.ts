/** Honest meals line for listing cards (homepage redesign, 12 Dec 2026). Pure and client-safe. */
export type MealsInfo = { kind: "optional"; addOnInr: number } | { kind: "included" } | { kind: "ask" } | { kind: "none" };

const inrNum = (s: string) => Number(s.replace(/,/g, ""));

/**
 * What the card may honestly say about meals, from what the host wrote. "Food available" alone never
 * becomes "meals included": Mud Home's meals are an optional +₹3,500/month add on, written in its description.
 */
export function mealsInfo(row: { food: boolean; mealsDesc?: string; mealsAllIn?: string }): MealsInfo {
  if (!row.food) return { kind: "none" };
  const desc = row.mealsDesc ?? "";
  const opt = /\b(?:meals?|food)\b[^.]{0,40}?\boptional\b[^.\d]{0,24}(?:₹|rs\.?|inr)\s?([\d,]{3,6})/i.exec(desc);
  if (opt) return { kind: "optional", addOnInr: inrNum(opt[1]) };
  if (/\boptional\b[^.]{0,20}\bmeals?\b/i.test(desc)) return { kind: "ask" };
  if (/\b(?:meals?|food|breakfast|lunch|dinner)\b/i.test(row.mealsAllIn ?? "")) return { kind: "included" };
  return { kind: "ask" };
}

export function mealsLabel(m: MealsInfo): string | null {
  if (m.kind === "optional") return "Meals optional (+₹" + m.addOnInr.toLocaleString("en-IN") + "/month)";
  if (m.kind === "included") return "Meals in all-in price";
  if (m.kind === "ask") return "Meals: ask the owner";
  return null;
}
