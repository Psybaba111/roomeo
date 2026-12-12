// Small display helpers for /admin/requests (pure, node-testable).
export const STATUS_LABEL: Record<string, string> = { PENDING: "Pending", ACCEPTED: "Accepted", DECLINED: "Declined", WITHDRAWN: "Withdrawn" };
export const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-brand-soft text-brand-deep",
  ACCEPTED: "bg-pop-soft text-pop",
  DECLINED: "bg-danger-soft text-danger",
  WITHDRAWN: "bg-paper text-muted border border-line",
};

/** "Waiting 3 days" / "Waiting 5 hours" for a request nobody has answered yet. */
export function requestAge(requestedAt: string, now: Date = new Date()): string {
  const t = new Date(requestedAt).getTime();
  if (!Number.isFinite(t)) return "";
  const hours = Math.max(0, Math.floor((now.getTime() - t) / 3_600_000));
  if (hours < 1) return "Waiting under an hour";
  if (hours < 48) return `Waiting ${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.floor(hours / 24);
  return `Waiting ${days} days`;
}
