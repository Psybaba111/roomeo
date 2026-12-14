/** Honest meals line for listing cards (homepage redesign 12 Dec 2026; Mud Home meals 14 Dec 2026). Pure and client-safe. */
export type MealsInfo = { kind: "three_included" } | { kind: "included" } | { kind: "ask" } | { kind: "none" };

/** Mud Home (Rohith, 14 Dec 2026 7:50 PM IST): 3 meals a day are included in every bed price. */
export const THREE_MEALS_LABEL = "3 meals included";

/**
 * What a card may honestly say about meals. Mud Home beds always include 3 meals a day (confirmed by Rohith on
 * 14 Dec 2026, whatever the older listing text says). For other hosts, meals count as included only when the host
 * listed them in the all-in price; "food available" alone never becomes "included".
 */
export function mealsInfo(row: { food: boolean; mealsDesc?: string; mealsAllIn?: string; mudHome?: boolean }): MealsInfo {
  if (row.mudHome) return { kind: "three_included" };
  if (!row.food) return { kind: "none" };
  if (/\b(?:meals?|food|breakfast|lunch|dinner)\b/i.test(row.mealsAllIn ?? "")) return { kind: "included" };
  return { kind: "ask" };
}

export function mealsLabel(m: MealsInfo): string | null {
  if (m.kind === "three_included") return THREE_MEALS_LABEL;
  if (m.kind === "included") return "Meals in all-in price";
  if (m.kind === "ask") return "Meals: ask the owner";
  return null;
}
