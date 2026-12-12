// Copy for the migration notices on /admin/commissions (12 Dec 2026 admin audit). Pure, so node tests can run it.
//
// While OWNER_FEE_ENABLED is off the owner success fee is not running, so a missing migration (0027, or 0032 / 0033 for
// deposit marks) is nothing to act on yet: it gets a calm, muted note. Only when the fee is ON and the tables are
// missing is it a real problem, and that stays the red warning.

export type NoticeTone = "neutral" | "danger";
export type Notice = { tone: NoticeTone; text: string };

/** Notice above the commission list. null = nothing to say. */
export function commissionsNotice(p: { migrated: boolean; feeOn: boolean }): Notice | null {
  if (p.migrated) return null;
  if (!p.feeOn) {
    return {
      tone: "neutral",
      text: "Owner success fee is currently OFF (OWNER_FEE_ENABLED is off). Migration 0027 can stay deferred until you turn the owner fee on.",
    };
  }
  return { tone: "danger", text: "Migration 0027 isn't applied on this database yet." };
}

/** Notice above the deposit marks. null = nothing to say (the marks are ready). */
export function depositMarksNotice(p: { ready: boolean; feeOn: boolean }): Notice | null {
  if (p.ready) return null;
  if (!p.feeOn) {
    return {
      tone: "neutral",
      text: "Deposit marks aren't active while the owner success fee is OFF (OWNER_FEE_ENABLED is off). Migrations 0032 and 0033 can stay deferred until you turn the owner fee on.",
    };
  }
  return { tone: "danger", text: "Migrations 0032 and 0033 aren't applied on this database yet, so deposit marks are off." };
}

export const NOTICE_CLASS: Record<NoticeTone, string> = { neutral: "text-muted", danger: "text-danger" };
