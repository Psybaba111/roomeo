// /admin/funnel follows the same real-vs-test rule as /admin Pulse and /admin/requests, and /admin/commissions only shouts
// about a missing migration when the owner fee is ON (12 Dec 2026 admin follow-up).
// PGlite with ZZ TEST / @example.com data only; nothing here touches a real database.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { testDb, migrationsDir } from "./pgtest.ts";
import { funnelCounts, funnelTables, nudgeCounts, recordFunnelEvent } from "./funnel-db.ts";
import { funnelScopeNote, withHidden, type FunnelStepKey, type FunnelWindow } from "./funnel-steps.ts";
import { hiddenCounts, overviewCounts } from "./admin-scope-db.ts";
import { commissionsNotice, depositMarksNotice, NOTICE_CLASS } from "./commission-notice.ts";
import type { Sql } from "../db.ts";

const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const by = (w: FunnelWindow) => Object.fromEntries(w.steps.map((s) => [s.key, s.count])) as Record<FunnelStepKey, number | null>;

type U = { id: string; name: string; email: string; demo?: boolean };
const USERS: U[] = [
  { id: "hostR", name: "Asha Owner", email: "asha.owner@gmail.com" },
  { id: "seekR", name: "Ravi Seeker", email: "ravi@gmail.com" },
  { id: "seek2", name: "Meera K", email: "meera@athiti.com" },
  { id: "seek3", name: "Contest Hostel", email: "c@notexample.com" }, // looks test-ish, is real
  { id: "hostRoh", name: "Rohith s Rao", email: "rohith.owner@gmail.com" },
  { id: "seekRoh", name: "rohith s rao", email: "rohith.seeker@gmail.com" }, // the owner testing their own bed
  { id: "tHost", name: "Test Host", email: "host@roomeo.test" },
  { id: "tSeek", name: "Test Seeker", email: "seeker@roomeo.test" },
  { id: "zz", name: "ZZ TEST Pay Trial", email: "zz@example.com" },
  { id: "demoO", name: "Demo Owner", email: "demo.owner@gmail.com", demo: true },
];

/** Everything is created "now", so it falls inside both the 7 and the 30 day windows. */
async function seed() {
  const { pg, sql } = await testDb();
  await pg.exec(readFileSync(new URL("auth/0001_auth.sql", migrationsDir), "utf8"));
  for (const u of USERS) {
    await pg.query(`insert into "user" (id, name, email, "emailVerified") values ($1,$2,$3,true)`, [u.id, u.name, u.email]);
    await pg.query(`insert into profiles (user_id, full_name, mobile, is_demo) values ($1,$2,$3,$4)`, [u.id, u.name, "98" + String(USERS.indexOf(u)).padStart(8, "0"), Boolean(u.demo)]);
  }
  const city = (await pg.query<{ id: string }>(`select id from cities limit 1`)).rows[0].id;
  const listing = async (id: string, owner: string, demo = false) => {
    await pg.query(`insert into properties (id, owner_id, title, property_type, address, city_id, pincode, lat, lng) values ($1,$2,'ZZ TEST house','PG','Kadri',$3,'575002',12.9,74.8)`, ["P-" + id, owner, city]);
    await pg.query(
      `insert into listings (id, property_id, owner_id, title, description, city_name, locality_name, monthly_rent, deposit, available_from, room_type, furnished, is_demo, status)
       values ($1,$2,$3,$4,'x','Bengaluru','HSR Layout',8999,8999,'2026-12-01','Shared room','Furnished',$5,'ACTIVE')`,
      [id, "P-" + id, owner, "Bed " + id, demo],
    );
  };
  await listing("LR", "hostR");
  await listing("LT", "tHost");
  await listing("LD", "hostR", true);
  await listing("LRoh", "hostRoh");
  const app = (id: string, listingId: string, seeker: string, host: string, status: string) =>
    pg.query(`insert into applications (id, listing_id, seeker_id, host_id, note, status) values ($1,$2,$3,$4,'ZZ TEST note',$5)`, [id, listingId, seeker, host, status]);
  await app("A1", "LR", "seekR", "hostR", "PENDING"); // real
  await app("A2", "LR", "seek2", "hostR", "ACCEPTED"); // real
  await app("A3", "LR", "tSeek", "hostR", "PENDING"); // test seeker
  await app("A4", "LT", "seekR", "tHost", "PENDING"); // test owner
  await app("A5", "LR", "zz", "hostR", "ACCEPTED"); // test seeker (@example.com, ZZ TEST)
  await app("A6", "LD", "seekR", "hostR", "PENDING"); // sample bed
  await app("A7", "LRoh", "seekRoh", "hostRoh", "DECLINED"); // owner's own test request
  await app("A8", "LR", "seek3", "hostR", "DECLINED"); // real (lookalike name and domain)
  await pg.query(`insert into payments (id, user_id, purpose, amount_inr, status, provider, ref, kind, listing_id) values
    ('P1','seekR','ZZ TEST fee',499,'PAID','UPI','RMZZ1','SUCCESS_FEE','LR'), ('P2','zz','ZZ TEST fee',499,'PAID','UPI','RMZZ2','SUCCESS_FEE','LR')`);
  await pg.query(`insert into move_ins (id, application_id, listing_id, seeker_id, owner_id, confirmed_at) values
    ('M1','A2','LR','seek2','hostR',now()), ('M2','A5','LR','zz','hostR',now())`);
  await pg.query(`insert into squad_move_ins (id, squad_request_id, squad_id, listing_id, owner_id, confirmed_at) values
    ('SQ1','SR1','S1','LR','hostR',now()), ('SQ2','SR2','S2','LT','tHost',now())`);
  await pg.query(`insert into metric_events (id, kind) values ('E1','search'),('E2','search'),('E3','search')`);
  await recordFunnelEvent(sql, { kind: "request_submitted", refId: "A1", listingId: "LR", userId: "seekR" });
  await recordFunnelEvent(sql, { kind: "request_submitted", refId: "A3", listingId: "LR", userId: "tSeek" });
  await recordFunnelEvent(sql, { kind: "owner_responded", refId: "A5", listingId: "LR" }); // no user id: only its request marks it test
  await pg.query(`insert into owner_nudges (application_id, owner_id, listing_id, status, reason) values ('A1','hostR','LR','HELD','x'), ('A3','hostR','LR','HELD','x'), ('A4','tHost','LT','SENT','')`);
  return { pg, sql: sql as Sql };
}

describe("/admin/funnel: real only by default, same rule as Pulse", () => {
  test("real view leaves out test accounts, sample beds, QA names/domains and owners' own requests; include-test shows all", async () => {
    const { sql } = await seed();
    const real = by(await funnelCounts(sql, 30));
    const explicitReal = by(await funnelCounts(sql, 30, undefined, { includeTest: false }));
    const all = by(await funnelCounts(sql, 30, undefined, { includeTest: true }));
    assert.deepEqual(real, explicitReal, "real is the default");
    assert.equal(real.request_submitted, 3, "A1, A2, A8");
    assert.equal(all.request_submitted, 8);
    assert.equal(real.owner_responded, 2, "A2 accepted, A8 declined");
    assert.equal(all.owner_responded, 4, "adds A5 accepted and A7 declined");
    assert.equal(real.request_accepted, 1);
    assert.equal(all.request_accepted, 2);
    assert.equal(real.payment_completed, 1, "the zz@example.com payment is test");
    assert.equal(all.payment_completed, 2);
    assert.equal(real.moved_in, 2, "one move-in + one squad move-in on a real owner's bed");
    assert.equal(all.moved_in, 4);
    assert.equal(real.search, 3, "searches are anonymous: same in both views");
    assert.equal(all.search, 3);
    assert.equal(real.listing_view, null, "GA4 only");
    assert.equal(all.whatsapp_click, null, "GA4 only");
  });

  test("a real move-in with no request id is not dropped by the real filter", async () => {
    const { pg, sql } = await seed();
    await pg.query(`insert into move_ins (id, application_id, listing_id, seeker_id, owner_id, confirmed_at) values ('M3',null,'LR','seekR','hostR',now())`);
    assert.equal(by(await funnelCounts(sql, 7)).moved_in, 3);
  });

  test("funnel counts match Pulse's real-only counts, and the hidden counts match Pulse's", async () => {
    const { sql } = await seed();
    const pulse = await overviewCounts(sql);
    const hidden = hiddenCounts(pulse.real, pulse.all);
    const real = await funnelCounts(sql, 30, undefined, { includeTest: false });
    const all = await funnelCounts(sql, 30, undefined, { includeTest: true });
    assert.equal(by(real).request_submitted, pulse.real.applications);
    assert.equal(by(real).request_accepted, pulse.real.accepted);
    assert.equal(by(all).request_submitted, pulse.all.applications);
    assert.equal(by(all).request_accepted, pulse.all.accepted);
    assert.equal(by(real).search, pulse.real.searches);
    const w = withHidden(real, real, all);
    assert.equal(w.hidden?.request_submitted, hidden.applications);
    assert.equal(w.hidden?.request_accepted, hidden.accepted);
    assert.equal(w.hidden?.listing_view, undefined, "GA4-only steps have nothing to hide");
  });

  test("the event log and the owner reminders follow the same rule", async () => {
    const { sql } = await seed();
    const tables = await funnelTables(sql);
    const real = await funnelCounts(sql, 7, tables, { includeTest: false });
    const all = await funnelCounts(sql, 7, tables, { includeTest: true });
    const logged = (w: FunnelWindow, k: FunnelStepKey) => w.steps.find((s) => s.key === k)?.logged;
    assert.equal(logged(real, "request_submitted"), 1);
    assert.equal(logged(all, "request_submitted"), 2);
    assert.equal(logged(real, "owner_responded"), 0, "A5 is a test request even though the event has no user id");
    assert.equal(logged(all, "owner_responded"), 1);
    assert.deepEqual(await nudgeCounts(sql, 7, tables), { HELD: 1, SENDING: 0, SENT: 0, FAILED: 0, SKIPPED: 0 });
    assert.deepEqual(await nudgeCounts(sql, 7, tables, { includeTest: true }), { HELD: 2, SENDING: 0, SENT: 1, FAILED: 0, SKIPPED: 0 });
  });

  test("an empty database gives zeros in both views", async () => {
    const { sql } = await testDb();
    for (const includeTest of [false, true]) assert.ok((await funnelCounts(sql as Sql, 7, undefined, { includeTest })).steps.every((s) => s.count === null || s.count === 0));
  });

  test("scope note says what is left out, or that everything shows", async () => {
    const { sql } = await seed();
    const real = await funnelCounts(sql, 30, undefined, { includeTest: false });
    const all = await funnelCounts(sql, 30, undefined, { includeTest: true });
    const note = funnelScopeNote(withHidden(real, real, all), false);
    assert.match(note, /test accounts \(QA email domains and QA names\), sample profiles and beds, and owners' own test requests/);
    assert.match(note, /5 requests/);
    assert.match(note, /1 accepted request\b/);
    assert.match(note, /Searches are anonymous/);
    assert.match(funnelScopeNote(withHidden(all, real, all), true), /Showing everything/);
    assert.match(funnelScopeNote({ hidden: {} }, false), /Nothing in this window needed leaving out/);
  });

  test("the page, API and SQL share Pulse's definition instead of keeping their own", () => {
    const route = src("routes/admin.funnel.tsx");
    assert.match(route, /validateSearch/);
    assert.match(route, /TestScopeToggle/);
    assert.match(route, /adminFunnel\(\{ data: \{ includeTest \} \}\)/);
    assert.match(route, /funnel-scope-note/);
    assert.match(src("lib/roomsetu/funnel-api.ts"), /includeTest: bool\(/);
    const db = src("lib/roomsetu/funnel-db.ts");
    assert.match(db, /import \{ IS_TU, PRELUDE \} from "\.\/admin-scope-db\.ts"/);
    for (const own of ["roomeo.test", "example.com", "zz test", "test host"]) assert.ok(!db.includes(own), "funnel-db must not keep its own test list: " + own);
    const counts = db.slice(db.indexOf("export async function funnelCounts"), db.indexOf("// ---------------------------------------------------------------- owner nudge"));
    assert.ok(counts.length > 500 && !/is_demo = false/.test(counts), "demo beds go through the shared rule, not a private one");
  });
});

describe("/admin/commissions: calm note while the owner fee is off", () => {
  test("fee OFF: a missing migration 0027 is a neutral, muted note", () => {
    const n = commissionsNotice({ migrated: false, feeOn: false });
    assert.equal(n?.tone, "neutral");
    assert.match(n?.text ?? "", /Owner success fee is currently OFF \(OWNER_FEE_ENABLED is off\)\. Migration 0027 can stay deferred until you turn the owner fee on\./);
    assert.equal(NOTICE_CLASS.neutral, "text-muted");
    assert.ok(!NOTICE_CLASS[n!.tone].includes("danger"));
  });

  test("fee ON and migration 0027 missing: still the red warning", () => {
    const n = commissionsNotice({ migrated: false, feeOn: true });
    assert.deepEqual(n, { tone: "danger", text: "Migration 0027 isn't applied on this database yet." });
    assert.equal(NOTICE_CLASS.danger, "text-danger");
  });

  test("nothing is shown once the tables exist, fee on or off", () => {
    assert.equal(commissionsNotice({ migrated: true, feeOn: false }), null);
    assert.equal(commissionsNotice({ migrated: true, feeOn: true }), null);
    assert.equal(depositMarksNotice({ ready: true, feeOn: false }), null);
    assert.equal(depositMarksNotice({ ready: true, feeOn: true }), null);
  });

  test("deposit marks: neutral while the fee is off, red when it is on", () => {
    const off = depositMarksNotice({ ready: false, feeOn: false });
    assert.equal(off?.tone, "neutral");
    assert.match(off?.text ?? "", /Migrations 0032 and 0033 can stay deferred/);
    assert.deepEqual(depositMarksNotice({ ready: false, feeOn: true }), { tone: "danger", text: "Migrations 0032 and 0033 aren't applied on this database yet, so deposit marks are off." });
  });

  test("the page uses the notices and no longer hard-codes a red migration warning", () => {
    const route = src("routes/admin.commissions.tsx");
    assert.match(route, /commissionsNotice\(\{ migrated: data\.migrated, feeOn: st\.active \}\)/);
    assert.match(route, /depositMarksNotice\(\{ ready: marks\.ready, feeOn: st\.active \}\)/);
    assert.ok(!/text-danger">Migration 0027/.test(route));
    assert.ok(!/text-danger" data-testid="admin-deposit-not-ready"/.test(route));
  });
});
