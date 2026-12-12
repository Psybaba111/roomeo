// Copy for the line under the Real / Include-test switch on /admin (pure, node-testable).
import type { HiddenCounts } from "./admin-scope-db.ts";

const HIDDEN_LABELS: Array<[keyof HiddenCounts, string, string]> = [
  ["users", "person", "people"],
  ["activeListings", "live room", "live rooms"],
  ["roomWanted", "room-wanted post", "room-wanted posts"],
  ["applications", "request", "requests"],
  ["accepted", "accepted request", "accepted requests"],
  ["conversations", "conversation", "conversations"],
];

/** What the real view leaves out, or a reminder that everything is showing. */
export function scopeNote(data: { hidden: HiddenCounts }, includeTest: boolean): string {
  if (includeTest) return "Showing everything, including test accounts and sample rooms.";
  const parts = HIDDEN_LABELS.filter(([k]) => data.hidden[k] > 0).map(([k, one, many]) => `${data.hidden[k]} ${data.hidden[k] === 1 ? one : many}`);
  const anon = "Searches are anonymous, so they are counted in both views.";
  return parts.length ? `Left out as test or sample: ${parts.join(", ")}. ${anon}` : `No test or sample data to leave out. ${anon}`;
}
