import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { assertAdmin } from "@/lib/roomsetu/admin-api";
import { funnelCounts, funnelTables, handoffEventsFor, nudgeCounts } from "@/lib/roomsetu/funnel-db";
import { withHidden } from "@/lib/roomsetu/funnel-steps";
import { bool } from "@/lib/roomsetu/map";
import { whatsappNotifyEnabled, NOTIFY_EVENTS } from "@/lib/roomsetu/mappstore";

/**
 * Admin funnel (/admin/funnel): step counts for the last 7 and 30 days. GA4 can't be queried from here (no GA Data
 * API credentials), so the counts come from DB state; the funnel_events log (migration 0034) is shown beside them
 * when it exists. Listing views and WhatsApp taps live in GA4 only. Real accounts only by default (the same rule as /admin
 * Pulse and /admin/requests, test-data.ts); `includeTest` shows everything, and `hidden` says what the real view leaves out.
 */
export const adminFunnel = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => ({ includeTest: bool(input && typeof input === "object" ? (input as Record<string, unknown>).includeTest : false) }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await assertAdmin(sql, context.userId);
    const tables = await funnelTables(sql);
    const real = { includeTest: false };
    const every = { includeTest: true };
    const [week, month, weekAll, monthAll, nudgesWeek, nudgesMonth] = await Promise.all([
      funnelCounts(sql, 7, tables, real),
      funnelCounts(sql, 30, tables, real),
      funnelCounts(sql, 7, tables, every),
      funnelCounts(sql, 30, tables, every),
      nudgeCounts(sql, 7, tables, data),
      nudgeCounts(sql, 30, tables, data),
    ]);
    return {
      tables,
      includeTest: data.includeTest,
      windows: [withHidden(data.includeTest ? weekAll : week, week, weekAll), withHidden(data.includeTest ? monthAll : month, month, monthAll)],
      nudges: { week: nudgesWeek, month: nudgesMonth },
      whatsappOn: whatsappNotifyEnabled(),
      nudgeTemplateSet: Boolean(process.env[NOTIFY_EVENTS.ownerNudge]?.trim()),
    };
  });

/** The signed-in person's own server-logged steps (payment completed, moved in) for their browser to send to GA4 once. */
export const myFunnelHandoff = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => handoffEventsFor(await getSql(), context.userId));
