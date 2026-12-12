// Operator desk data with a real-vs-test split (12 Dec 2026 admin audit): the /admin Pulse counts and the per-request
// list at /admin/requests. Pure SQL with relative imports so node tests can run it on PGlite.
//
// Every Pulse number is computed twice in one round trip: `all` (everything in the database) and `real`
// (test / demo accounts, sample beds and owners' own test requests removed). The page defaults to `real` and can
// switch to `all`; `hidden` is the difference, so real traction is never masked and nothing is silently dropped.
import type { Sql } from "../db.ts";
import { bool, num, str } from "./map.ts";
import { requestTestReasons, testAccountSql, type RequestReason } from "./test-data.ts";

const TEST_USERS = testAccountSql("p", "u");
const TU = "select p.user_id from profiles p left join \"user\" u on u.id = p.user_id where " + TEST_USERS;
export const IS_TU = (col: string) => `${col} in (select user_id from tu)`;

/** A request is test when its bed is a sample, either side is a test account, or the seeker is the owner. */
const REQ_CTE = `req as (
  select a.id, a.status, a.created_at, a.updated_at, l.monthly_rent,
    (coalesce(l.is_demo, false) or ${IS_TU("a.seeker_id")} or ${IS_TU("a.host_id")}
      or a.seeker_id = a.host_id
      or (btrim(coalesce(sp.full_name, '')) <> '' and lower(btrim(sp.full_name)) = lower(btrim(coalesce(hp.full_name, ''))))) as is_test
  from applications a
  join listings l on l.id = a.listing_id
  left join profiles sp on sp.user_id = a.seeker_id
  left join profiles hp on hp.user_id = a.host_id)`;
/** `with tu (...), req (...)`: the one real-vs-test definition. /admin/funnel prepends it too, so its counts follow Pulse. */
export const PRELUDE = `with tu as (${TU}), ${REQ_CTE}`;

const CONV_TEST = `(coalesce(l.is_demo, false) or exists (select 1 from conversation_members cm where cm.conversation_id = c.id and ${IS_TU("cm.user_id")}))`;
const LISTING_TEST = `(l.is_demo or ${IS_TU("l.owner_id")})`;

type Metric = { key: string; from: string; where?: string; test: string; agg?: string };
const METRICS: Metric[] = [
  { key: "users", from: "profiles p", test: IS_TU("p.user_id") },
  { key: "new_users", from: "profiles p", where: "p.created_at > now() - interval '7 days'", test: IS_TU("p.user_id") },
  { key: "active_users", from: "profiles p", where: "p.last_seen > now() - interval '7 days'", test: IS_TU("p.user_id") },
  { key: "verified_hosts", from: "profiles p", where: "p.verification_status = 'VERIFIED'", test: IS_TU("p.user_id") },
  { key: "suspensions", from: "profiles p", where: "p.account_status = 'SUSPENDED'", test: IS_TU("p.user_id") },
  { key: "listings", from: "listings l", where: "l.status <> 'REMOVED'", test: LISTING_TEST },
  { key: "active_listings", from: "listings l", where: "l.status = 'ACTIVE'", test: LISTING_TEST },
  { key: "rooms_occupied", from: "listings l", where: "l.status = 'OCCUPIED'", test: LISTING_TEST },
  { key: "duplicates", from: "listings l", where: "l.possible_duplicate = true", test: LISTING_TEST },
  { key: "paid_listings", from: "listings l", where: "l.listing_tier <> 'FREE' and l.status = 'ACTIVE'", test: LISTING_TEST },
  { key: "avg_rent", from: "listings l", where: "l.status = 'ACTIVE'", test: LISTING_TEST, agg: "round(avg(l.monthly_rent))" },
  { key: "avg_deposit", from: "listings l", where: "l.status = 'ACTIVE'", test: LISTING_TEST, agg: "round(avg(l.deposit))" },
  { key: "room_wanted", from: "room_wanted w", where: "w.status = 'ACTIVE'", test: `(w.is_demo or ${IS_TU("w.user_id")})` },
  { key: "pending_verification", from: "trust_checks t", where: "t.status = 'PENDING'", test: IS_TU("t.user_id") },
  { key: "applications", from: "req r", test: "r.is_test" },
  { key: "accepted", from: "req r", where: "r.status = 'ACCEPTED'", test: "r.is_test" },
  { key: "indicated_gmv", from: "req r", where: "r.status = 'ACCEPTED'", test: "r.is_test", agg: "coalesce(sum(r.monthly_rent), 0)" },
  { key: "conversations", from: "conversations c left join listings l on l.id = c.listing_id", test: CONV_TEST },
  {
    key: "both_sides",
    from: "conversations c left join listings l on l.id = c.listing_id",
    where: "(select count(distinct m.sender_id) from messages m where m.conversation_id = c.id) >= 2",
    test: CONV_TEST,
  },
  { key: "messages", from: "messages m join conversations c on c.id = m.conversation_id left join listings l on l.id = c.listing_id", test: `(${CONV_TEST} or ${IS_TU("m.sender_id")})` },
  { key: "matches", from: "matches mt", test: IS_TU("mt.user_id") },
  { key: "reports", from: "reports rp", test: IS_TU("rp.reporter_id") },
  { key: "open_reports", from: "reports rp", where: "rp.status in ('OPEN','REVIEWING')", test: IS_TU("rp.reporter_id") },
  { key: "fraud_flags", from: "reports rp", where: "rp.fraud_flag = true", test: IS_TU("rp.reporter_id") },
  { key: "revenue", from: "payments pay", where: "pay.status = 'CAPTURED'", test: IS_TU("pay.user_id"), agg: "coalesce(sum(pay.amount_inr), 0)" },
  // Searches carry no user id (anonymous), so they cannot be split: the same number shows in both views.
  { key: "searches", from: "metric_events me", where: "me.kind = 'search'", test: "false" },
];

function metricSql(m: Metric): string {
  const agg = m.agg ?? "count(*)";
  const w = m.where ? `where ${m.where}` : "";
  const wReal = `where ${m.where ? `${m.where} and ` : ""}not coalesce(${m.test}, false)`;
  return `(select ${agg}::int from ${m.from} ${w}) as ${m.key}_all, (select ${agg}::int from ${m.from} ${wReal}) as ${m.key}_real`;
}

export type OverviewScope = "real" | "all";
export type OverviewCounts = ReturnType<typeof shape>;

function shape(raw: Record<string, unknown>, scope: OverviewScope, series: Array<{ week: string; listings: number; users: number; enquiries: number }>, cities: Array<{ city: string; rooms: number }>) {
  const g = (k: string) => num(raw[`${k}_${scope}`]);
  const apps = g("applications");
  const accepted = g("accepted");
  const active = g("active_listings");
  const convos = g("conversations");
  return {
    users: g("users"),
    newUsers: g("new_users"),
    activeUsers: g("active_users"),
    listings: g("listings"),
    activeListings: active,
    roomsAvailable: active,
    roomsOccupied: g("rooms_occupied"),
    roomWanted: g("room_wanted"),
    verifiedHosts: g("verified_hosts"),
    pendingVerification: g("pending_verification"),
    applications: apps,
    accepted,
    conversations: convos,
    messages: g("messages"),
    matches: g("matches"),
    openReports: g("open_reports"),
    reports: g("reports"),
    suspensions: g("suspensions"),
    duplicates: g("duplicates"),
    fraudFlags: g("fraud_flags"),
    indicatedGmv: g("indicated_gmv"),
    revenue: g("revenue"),
    paidListings: g("paid_listings"),
    searches: g("searches"),
    realUsers: num(raw.users_real),
    avgRent: g("avg_rent"),
    avgDeposit: g("avg_deposit"),
    conversion: apps ? Math.round((accepted / apps) * 100) : 0,
    enquiryRate: active ? Math.round((convos / active) * 100) : 0,
    responseRate: convos ? Math.round((g("both_sides") / convos) * 100) : 0,
    series,
    cities,
  };
}

type WeekRow = { week: string; n_all: unknown; n_real: unknown };

/** Pulse numbers for both scopes. `hidden` (see `hiddenCounts`) is what the real view leaves out. */
export async function overviewCounts(sql: Sql): Promise<Record<OverviewScope, OverviewCounts>> {
  const raw = (await sql.query<Record<string, unknown>>(`${PRELUDE} select ${METRICS.map(metricSql).join(",\n")}`))[0] ?? {};
  const weekly = (from: string, createdAt: string, test: string) =>
    sql.query<WeekRow>(
      `${PRELUDE} select to_char(date_trunc('week', ${createdAt}), 'YYYY-MM-DD') as week, count(*)::int as n_all,
         (count(*) filter (where not coalesce(${test}, false)))::int as n_real from ${from} group by 1 order by 1`,
    );
  const [lw, uw, ew, cities] = await Promise.all([
    weekly("listings l", "l.created_at", LISTING_TEST),
    weekly("profiles p", "p.created_at", IS_TU("p.user_id")),
    weekly("req r", "r.created_at", "r.is_test"),
    sql.query<{ city: string; n_all: unknown; n_real: unknown }>(
      `${PRELUDE} select l.city_name as city, count(*)::int as n_all, (count(*) filter (where not coalesce(${LISTING_TEST}, false)))::int as n_real
         from listings l where l.status = 'ACTIVE' group by 1 order by n_all desc`,
    ),
  ]);
  const build = (scope: OverviewScope) => {
    const k = scope === "all" ? "n_all" : "n_real";
    const map = new Map<string, { week: string; listings: number; users: number; enquiries: number }>();
    const put = (rows: WeekRow[], field: "listings" | "users" | "enquiries") => {
      for (const r of rows) {
        const n = num(r[k]);
        const cur = map.get(r.week) ?? { week: r.week, listings: 0, users: 0, enquiries: 0 };
        cur[field] = n;
        map.set(r.week, cur);
      }
    };
    put(lw, "listings");
    put(uw, "users");
    put(ew, "enquiries");
    const series = [...map.values()].filter((w) => w.listings || w.users || w.enquiries || scope === "all").sort((a, b) => a.week.localeCompare(b.week));
    const cityRows = cities.map((c) => ({ city: str(c.city), rooms: num(c[k]) })).filter((c) => c.rooms > 0 || scope === "all").sort((a, b) => b.rooms - a.rooms);
    return shape(raw, scope, series, cityRows);
  };
  return { real: build("real"), all: build("all") };
}

/** Keys of the counts that are plain numbers we show as "N hidden" (averages and percentages don't subtract). */
const HIDDEN_KEYS = ["users", "newUsers", "activeUsers", "listings", "activeListings", "roomWanted", "verifiedHosts", "pendingVerification", "applications", "accepted", "conversations", "messages", "openReports", "revenue", "indicatedGmv"] as const;
export type HiddenCounts = Record<(typeof HIDDEN_KEYS)[number], number>;

export function hiddenCounts(real: OverviewCounts, all: OverviewCounts): HiddenCounts {
  const out = {} as HiddenCounts;
  for (const k of HIDDEN_KEYS) out[k] = Math.max(0, all[k] - real[k]);
  return out;
}

// ---------------------------------------------------------------- per-request list

export const REQUEST_STATUSES = ["PENDING", "ACCEPTED", "DECLINED", "WITHDRAWN"] as const;
export const REQUEST_LIST_LIMIT = 200;

export type RequestRow = {
  id: string;
  status: string;
  requestedAt: string;
  acceptedAt: string | null;
  movedIn: boolean;
  note: string;
  listingId: string;
  listingTitle: string;
  city: string;
  locality: string;
  listingStatus: string;
  seeker: { id: string; name: string; email: string; mobile: string };
  host: { id: string; name: string; email: string; mobile: string };
  testReasons: RequestReason[];
  isTest: boolean;
};

export type RequestList = {
  includeTest: boolean;
  rows: RequestRow[];
  /** Requests in the whole database, split real / test (independent of the toggle and of the row limit). */
  total: { real: number; test: number; all: number };
  /** Per-status counts for what the page is showing (real only, or everything when test is included). */
  byStatus: Record<string, number>;
  truncated: boolean;
};

/**
 * Every request, newest first, for ops follow-up. Real requests by default; `includeTest` adds the test / demo ones
 * (each row carries the reasons it counts as test, so nothing is hidden without a visible explanation).
 */
export async function listRequests(sql: Sql, opts: { includeTest?: boolean; limit?: number } = {}): Promise<RequestList> {
  const includeTest = Boolean(opts.includeTest);
  const limit = Math.min(500, Math.max(1, opts.limit ?? REQUEST_LIST_LIMIT));
  const rows = await sql.query<Record<string, unknown>>(
    `select a.id, a.status, a.note, to_char(a.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at, to_char(a.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as updated_at,
            a.listing_id, l.title, l.city_name, l.locality_name, l.status as listing_status, coalesce(l.is_demo, false) as listing_demo,
            exists (select 1 from move_ins m where m.application_id = a.id and m.confirmed_at is not null) as moved_in,
            a.seeker_id, sp.full_name as seeker_name, su.email as seeker_email, coalesce(nullif(sp.phone_e164, ''), sp.mobile, '') as seeker_mobile, coalesce(sp.is_demo, false) as seeker_demo,
            a.host_id, hp.full_name as host_name, hu.email as host_email, coalesce(nullif(hp.phone_e164, ''), hp.mobile, '') as host_mobile, coalesce(hp.is_demo, false) as host_demo
     from applications a
     join listings l on l.id = a.listing_id
     left join profiles sp on sp.user_id = a.seeker_id left join "user" su on su.id = a.seeker_id
     left join profiles hp on hp.user_id = a.host_id left join "user" hu on hu.id = a.host_id
     order by a.created_at desc`,
  );
  const all: RequestRow[] = rows.map((r) => {
    const seeker = { id: str(r.seeker_id), name: str(r.seeker_name), email: str(r.seeker_email), mobile: str(r.seeker_mobile) };
    const host = { id: str(r.host_id), name: str(r.host_name), email: str(r.host_email), mobile: str(r.host_mobile) };
    const testReasons = requestTestReasons({
      listingIsDemo: bool(r.listing_demo),
      seeker: { ...seeker, isDemo: bool(r.seeker_demo) },
      host: { ...host, isDemo: bool(r.host_demo) },
    });
    const status = str(r.status);
    return {
      id: str(r.id),
      status,
      requestedAt: str(r.created_at),
      // Only setApplication changes a request's status, and it stamps updated_at, so this is when it was accepted.
      acceptedAt: status === "ACCEPTED" ? str(r.updated_at) : null,
      movedIn: bool(r.moved_in),
      note: str(r.note),
      listingId: str(r.listing_id),
      listingTitle: str(r.title),
      city: str(r.city_name),
      locality: str(r.locality_name),
      listingStatus: str(r.listing_status),
      seeker,
      host,
      testReasons,
      isTest: testReasons.length > 0,
    };
  });
  const test = all.filter((r) => r.isTest).length;
  const shown = includeTest ? all : all.filter((r) => !r.isTest);
  const byStatus: Record<string, number> = {};
  for (const r of shown) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
  return {
    includeTest,
    rows: shown.slice(0, limit),
    total: { real: all.length - test, test, all: all.length },
    byStatus,
    truncated: shown.length > limit,
  };
}

