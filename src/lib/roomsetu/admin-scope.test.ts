// Operator desk: real-vs-test split for /admin Pulse and the /admin/requests list (12 Dec 2026 admin audit).
// PGlite with ZZ TEST / @example.com data only; nothing here touches a real database.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { testDb, migrationsDir } from "./pgtest.ts";
import { accountTestReasons, isTestAccount, isTestEmail, isTestName, isTestRequest, requestTestReasons, testAccountSql } from "./test-data.ts";
import { hiddenCounts, listRequests, overviewCounts } from "./admin-scope-db.ts";
import { scopeNote } from "./pulse-scope.ts";
import { requestAge } from "./request-view.ts";
import type { Sql } from "../db.ts";

const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

// ---------------------------------------------------------------- fixtures
type U = { id: string; name: string; email: string; demo?: boolean };
const USERS: U[] = [
  { id: "hostR", name: "Asha Owner", email: "asha.owner@gmail.com" },
  { id: "seekR", name: "Ravi Seeker", email: "ravi@gmail.com" },
  { id: "seek2", name: "Meera K", email: "meera@athiti.com" },
  { id: "seek3", name: "Contest Hostel", email: "c@notexample.com" }, // looks test-ish, is real
  { id: "hostRoh", name: "Rohith s Rao", email: "rohith.owner@gmail.com" },
  { id: "seekRoh", name: "rohith s rao", email: "rohith.seeker@gmail.com" },
  { id: "tHost", name: "Test Host", email: "host@roomeo.test" },
  { id: "tSeek", name: "Test Seeker", email: "seeker@roomeo.test" },
  { id: "zz", name: "ZZ TEST Pay Trial", email: "zz@example.com" },
  { id: "demoO", name: "Demo Owner", email: "demo.owner@gmail.com", demo: true },
];
const REAL_IDS = ["hostR", "seekR", "seek2", "seek3", "hostRoh", "seekRoh"];

async function seed() {
  const { pg, sql } = await testDb();
  await pg.exec(readFileSync(new URL("auth/0001_auth.sql", migrationsDir), "utf8"));
  for (const u of USERS) {
    await pg.query(`insert into "user" (id, name, email, "emailVerified") values ($1,$2,$3,true)`, [u.id, u.name, u.email]);
    await pg.query(`insert into profiles (user_id, full_name, mobile, is_demo) values ($1,$2,$3,$4)`, [u.id, u.name, "98" + String(USERS.indexOf(u)).padStart(8, "0"), Boolean(u.demo)]);
  }
  const city = (await pg.query<{ id: string }>(`select id from cities limit 1`)).rows[0].id;
  const listing = async (id: string, owner: string, demo = false, rent = 8999, status = "ACTIVE") => {
    await pg.query(`insert into properties (id, owner_id, title, property_type, address, city_id, pincode, lat, lng) values ($1,$2,'ZZ TEST house','PG','Kadri',$3,'575002',12.9,74.8)`, ["P-" + id, owner, city]);
    await pg.query(
      `insert into listings (id, property_id, owner_id, title, description, city_name, locality_name, monthly_rent, deposit, available_from, room_type, furnished, is_demo, status)
       values ($1,$2,$3,$4,'x','Bengaluru','HSR Layout',$5,$5,'2026-12-01','Shared room','Furnished',$6,$7)`,
      [id, "P-" + id, owner, "Bed " + id, rent, demo, status],
    );
  };
  await listing("LR", "hostR");
  await listing("LT", "tHost");
  await listing("LD", "hostR", true);
  await listing("LRoh", "hostRoh");
  const app = (id: string, listingId: string, seeker: string, host: string, status: string, created: string, updated = created) =>
    pg.query(`insert into applications (id, listing_id, seeker_id, host_id, note, status, created_at, updated_at) values ($1,$2,$3,$4,'ZZ TEST note',$5,$6,$7)`, [id, listingId, seeker, host, status, created, updated]);
  await app("A1", "LR", "seekR", "hostR", "PENDING", "2026-12-10T05:00:00Z");
  await app("A2", "LR", "seek2", "hostR", "ACCEPTED", "2026-12-01T05:00:00Z", "2026-12-02T09:30:00Z");
  await app("A3", "LR", "tSeek", "hostR", "PENDING", "2026-12-09T05:00:00Z");
  await app("A4", "LT", "seekR", "tHost", "PENDING", "2026-12-08T05:00:00Z");
  await app("A5", "LR", "zz", "hostR", "ACCEPTED", "2026-12-03T05:00:00Z", "2026-12-04T05:00:00Z");
  await app("A6", "LD", "seekR", "hostR", "PENDING", "2026-12-07T05:00:00Z");
  await app("A7", "LRoh", "seekRoh", "hostRoh", "WITHDRAWN", "2026-12-06T05:00:00Z", "2026-12-06T07:00:00Z");
  await app("A8", "LR", "seek3", "hostR", "DECLINED", "2026-11-20T05:00:00Z", "2026-11-21T05:00:00Z");
  await pg.query(`insert into payments (id, user_id, purpose, amount_inr, status, provider, ref, kind, listing_id) values
    ('P1','seekR','ZZ TEST fee',499,'CAPTURED','UPI','RMZZ1','CONTACT','LR'), ('P2','zz','ZZ TEST fee',499,'CAPTURED','UPI','RMZZ2','CONTACT','LR')`);
  await pg.query(`insert into conversations (id, listing_id) values ('C1','LR'), ('C2','LR')`);
  await pg.query(`insert into conversation_members (conversation_id, user_id) values ('C1','hostR'),('C1','seekR'),('C2','hostR'),('C2','tSeek')`);
  await pg.query(`insert into messages (id, conversation_id, sender_id, body) values ('M1','C1','seekR','hi'),('M2','C1','hostR','hello'),('M3','C2','tSeek','ZZ TEST')`);
  await pg.query(`insert into metric_events (id, kind) values ('E1','search'),('E2','search'),('E3','search')`);
  const rw = (id: string, user: string) =>
    pg.query(`insert into room_wanted (id, user_id, display_name, city, budget, room_pref, furnished_pref, food_pref, smoking_pref, pet_pref, bio) values ($1,$2,'x','Bengaluru',9000,'ANY','ANY','ANY','NO','NO','ZZ TEST')`, [id, user]);
  await rw("W1", "seekR");
  await rw("W2", "tSeek");
  await pg.query(`insert into reports (id, reporter_id, target_type, target_id, category) values ('R1','tSeek','LISTING','LR','ZZ TEST')`);
  return { pg, sql: sql as Sql };
}

// ---------------------------------------------------------------- the rules
describe("test / demo account rules", () => {
  test("test emails: QA domains, their subdomains and reserved TLDs; real domains are kept", () => {
    for (const e of ["a@roomeo.test", "A@ROOMEO.TEST", "zz@example.com", "x@qa.example.org", "x@example.net", "who@corp.test", "x@localhost", "x@foo.invalid"]) assert.equal(isTestEmail(e), true, e);
    for (const e of ["rohith@gmail.com", "ops@athiti.com", "x@notexample.com", "x@example.company", "x@myexample.com", "", null, undefined, "no-at-sign"]) assert.equal(isTestEmail(e), false, String(e));
  });

  test("test names: ZZ TEST*, Test Host / Seeker / User / Owner, Squad Seeker *; lookalikes are kept", () => {
    for (const n of ["ZZ TEST Pay Trial", "zz test", "Test Host", " test seeker ", "Test User 2", "Squad Seeker Two"]) assert.equal(isTestName(n), true, n);
    for (const n of ["Rohith s Rao", "Contest Hostel", "Testa Rao", "Test Hostel", "Squad Seekers Club", "", null]) assert.equal(isTestName(n), false, String(n));
  });

  test("reasons are explained, and real accounts have none", () => {
    assert.deepEqual(accountTestReasons({ name: "ZZ TEST Pay Trial", email: "zz@example.com" }), ["test_email", "test_name"]);
    assert.deepEqual(accountTestReasons({ name: "Test Host", email: "host@roomeo.test" }), ["test_email", "test_name"]);
    assert.deepEqual(accountTestReasons({ name: "Seeded", email: "s@gmail.com", isDemo: true }), ["demo_profile"]);
    assert.equal(isTestAccount({ name: "Ravi Seeker", email: "ravi@gmail.com" }), false);
    assert.equal(isTestAccount({ name: "Meera K", email: "meera@athiti.com", isDemo: false }), false);
  });

  test("requests: sample bed, test seeker, test owner, or the owner's own account", () => {
    const real = { id: "a", name: "Ravi", email: "r@gmail.com" };
    const owner = { id: "b", name: "Asha", email: "a@gmail.com" };
    assert.deepEqual(requestTestReasons({ seeker: real, host: owner }), []);
    assert.deepEqual(requestTestReasons({ seeker: real, host: owner, listingIsDemo: true }), ["demo_bed"]);
    assert.deepEqual(requestTestReasons({ seeker: { ...real, email: "x@roomeo.test" }, host: owner }), ["test_seeker"]);
    assert.deepEqual(requestTestReasons({ seeker: real, host: { ...owner, name: "Test Host" } }), ["test_host"]);
    assert.deepEqual(requestTestReasons({ seeker: { id: "c", name: "rohith s rao" }, host: { id: "d", name: "Rohith s Rao " } }), ["same_person"]);
    assert.equal(isTestRequest({ seeker: { id: "z", name: "" }, host: { id: "y", name: "" } }), false, "two nameless people are not the same person");
  });

  test("the SQL predicate agrees with the TypeScript rule on every fixture account (no drift)", async () => {
    const { pg } = await seed();
    const rows = (await pg.query<{ user_id: string; t: boolean }>(`select p.user_id, (${testAccountSql("p", "u")}) as t from profiles p left join "user" u on u.id = p.user_id`)).rows;
    assert.equal(rows.length, USERS.length);
    for (const r of rows) {
      const u = USERS.find((x) => x.id === r.user_id)!;
      assert.equal(r.t, isTestAccount({ name: u.name, email: u.email, isDemo: u.demo }), u.id);
    }
    assert.deepEqual(rows.filter((r) => !r.t).map((r) => r.user_id).sort(), [...REAL_IDS].sort());
    const orphan = (await pg.query<{ t: boolean }>(`select (${testAccountSql("p", "u")}) as t from profiles p left join "user" u on u.id = p.user_id where false`)).rows;
    assert.equal(orphan.length, 0);
  });

  test("a profile with no auth row is real unless its name or flag says otherwise (predicate never returns null)", async () => {
    const { pg } = await seed();
    await pg.query(`insert into profiles (user_id, full_name) values ('noauth','Plain Person'), ('noauth2','Test Host')`);
    const rows = (await pg.query<{ user_id: string; t: boolean | null }>(`select p.user_id, (${testAccountSql("p", "u")}) as t from profiles p left join "user" u on u.id = p.user_id where p.user_id like 'noauth%' order by 1`)).rows;
    assert.deepEqual(rows.map((r) => r.t), [false, true]);
  });
});

// ---------------------------------------------------------------- Pulse
describe("/admin Pulse: real vs all", () => {
  test("default (real) counts exclude test accounts, sample beds and the owner's own requests; all counts show everything", async () => {
    const { sql } = await seed();
    const { real, all } = await overviewCounts(sql);
    assert.equal(all.users, USERS.length);
    assert.equal(real.users, REAL_IDS.length);
    assert.equal(real.realUsers, REAL_IDS.length, "'real accounts' is the same in both views");
    assert.equal(all.applications, 8);
    assert.equal(real.applications, 3, "A1 + A2 + A8 only");
    assert.equal(all.accepted, 2);
    assert.equal(real.accepted, 1);
    assert.equal(real.conversion, 33);
    assert.equal(all.conversion, 25);
    assert.equal(real.indicatedGmv, 8999);
    assert.equal(all.indicatedGmv, 17998);
    assert.equal(all.activeListings, 4);
    assert.equal(real.activeListings, 2, "LR and LRoh; the test owner's bed and the sample bed are out");
    assert.equal(all.roomWanted, 2);
    assert.equal(real.roomWanted, 1);
    assert.equal(all.conversations, 2);
    assert.equal(real.conversations, 1);
    assert.equal(all.messages, 3);
    assert.equal(real.messages, 2);
    assert.equal(real.responseRate, 100);
    assert.equal(all.revenue, 998);
    assert.equal(real.revenue, 499);
    assert.equal(all.reports, 1);
    assert.equal(real.reports, 0);
  });

  test("searches are anonymous, so both views show the same number", async () => {
    const { sql } = await seed();
    const { real, all } = await overviewCounts(sql);
    assert.equal(real.searches, 3);
    assert.equal(all.searches, 3);
  });

  test("hidden = all - real, so the page can say exactly what was left out", async () => {
    const { sql } = await seed();
    const { real, all } = await overviewCounts(sql);
    const h = hiddenCounts(real, all);
    assert.equal(h.users, 4);
    assert.equal(h.applications, 5);
    assert.equal(h.accepted, 1);
    assert.equal(h.activeListings, 2);
    assert.equal(h.revenue, 499);
    assert.equal(scopeNote({ hidden: h }, false), "Left out as test or sample: 4 people, 2 live rooms, 1 room-wanted post, 5 requests, 1 accepted request, 1 conversation. Searches are anonymous, so they are counted in both views.");
    assert.equal(scopeNote({ hidden: h }, true), "Showing everything, including test accounts and sample rooms.");
    assert.match(scopeNote({ hidden: hiddenCounts(real, real) }, false), /^No test or sample data to leave out\./);
  });

  test("growth series and cities follow the same split", async () => {
    const { sql } = await seed();
    const { real, all } = await overviewCounts(sql);
    const sum = (rows: Array<{ listings: number; users: number; enquiries: number }>, k: "listings" | "users" | "enquiries") => rows.reduce((a, r) => a + r[k], 0);
    assert.equal(sum(all.series, "users"), USERS.length);
    assert.equal(sum(real.series, "users"), REAL_IDS.length);
    assert.equal(sum(all.series, "enquiries"), 8);
    assert.equal(sum(real.series, "enquiries"), 3);
    assert.equal(sum(real.series, "listings"), 2);
    assert.deepEqual(all.cities, [{ city: "Bengaluru", rooms: 4 }]);
    assert.deepEqual(real.cities, [{ city: "Bengaluru", rooms: 2 }]);
  });

  test("with nothing to hide the two views are identical; with no data at all nothing breaks", async () => {
    const { pg, sql } = await testDb();
    await pg.exec(readFileSync(new URL("auth/0001_auth.sql", migrationsDir), "utf8"));
    const e = await overviewCounts(sql as Sql);
    assert.deepEqual(e.real, e.all);
    assert.equal(e.real.applications, 0);
    assert.equal(e.real.conversion, 0);
    assert.equal(e.real.responseRate, 0);
    assert.deepEqual(e.real.cities, []);
  });
});

// ---------------------------------------------------------------- /admin/requests
describe("/admin/requests list", () => {
  test("defaults to real requests, newest first, with seeker, bed, owner, dates and status", async () => {
    const { sql } = await seed();
    const l = await listRequests(sql, {});
    assert.equal(l.includeTest, false);
    assert.deepEqual(l.rows.map((r) => r.id), ["A1", "A2", "A8"]);
    assert.deepEqual(l.total, { real: 3, test: 5, all: 8 });
    assert.deepEqual(l.byStatus, { PENDING: 1, ACCEPTED: 1, DECLINED: 1 });
    assert.equal(l.truncated, false);
    const a2 = l.rows[1];
    assert.equal(a2.seeker.name, "Meera K");
    assert.equal(a2.seeker.email, "meera@athiti.com");
    assert.match(a2.seeker.mobile, /^98\d+$/);
    assert.equal(a2.listingTitle, "Bed LR");
    assert.equal(a2.city, "Bengaluru");
    assert.equal(a2.locality, "HSR Layout");
    assert.equal(a2.host.name, "Asha Owner");
    assert.equal(a2.requestedAt, "2026-12-01T05:00:00Z");
    assert.equal(a2.acceptedAt, "2026-12-02T09:30:00Z");
    assert.equal(a2.status, "ACCEPTED");
    assert.equal(a2.isTest, false);
    assert.deepEqual(a2.testReasons, []);
  });

  test("accepted date is empty unless the request is accepted", async () => {
    const { sql } = await seed();
    const l = await listRequests(sql, { includeTest: true });
    for (const r of l.rows) assert.equal(r.acceptedAt === null, r.status !== "ACCEPTED", r.id);
    assert.equal(l.rows.find((r) => r.id === "A1")!.acceptedAt, null);
  });

  test("Include test/demo shows all 8, each test row says why it is test, and real rows stay unmarked", async () => {
    const { sql } = await seed();
    const l = await listRequests(sql, { includeTest: true });
    assert.equal(l.includeTest, true);
    assert.equal(l.rows.length, 8);
    const why = Object.fromEntries(l.rows.map((r) => [r.id, r.testReasons]));
    assert.deepEqual(why, {
      A1: [],
      A2: [],
      A3: ["test_seeker"],
      A4: ["test_host"],
      A5: ["test_seeker"],
      A6: ["demo_bed"],
      A7: ["same_person"],
      A8: [],
    });
    assert.deepEqual(l.byStatus, { PENDING: 4, ACCEPTED: 2, DECLINED: 1, WITHDRAWN: 1 });
  });

  test("the list and the Pulse agree on how many requests are real (SQL and TypeScript rules match)", async () => {
    const { sql } = await seed();
    const { real, all } = await overviewCounts(sql);
    const l = await listRequests(sql, {});
    assert.equal(l.total.real, real.applications);
    assert.equal(l.total.all, all.applications);
    const acc = (await listRequests(sql, { includeTest: true })).rows.filter((r) => r.status === "ACCEPTED" && !r.isTest).length;
    assert.equal(acc, real.accepted);
  });

  test("a long list is cut at the limit but the totals still cover everything", async () => {
    const { pg, sql } = await seed();
    for (let i = 0; i < 6; i++) await pg.query(`insert into applications (id, listing_id, seeker_id, host_id, status, created_at) values ($1,'LR','seekR','hostR','PENDING', now() - ($2 || ' minutes')::interval)`, ["B" + i, String(i + 1)]);
    const l = await listRequests(sql, { limit: 4 });
    assert.equal(l.rows.length, 4);
    assert.equal(l.truncated, true);
    assert.equal(l.total.real, 9);
  });

  test("moved-in is flagged and an empty database gives an empty, calm list", async () => {
    const { pg, sql } = await seed();
    await pg.query(`insert into move_ins (id, application_id, listing_id, seeker_id, owner_id, confirmed_at) values ('MI1','A2','LR','seek2','hostR', now())`);
    const l = await listRequests(sql, {});
    assert.equal(l.rows.find((r) => r.id === "A2")!.movedIn, true);
    assert.equal(l.rows.find((r) => r.id === "A1")!.movedIn, false);
    const empty = await testDb();
    await empty.pg.exec(readFileSync(new URL("auth/0001_auth.sql", migrationsDir), "utf8"));
    assert.deepEqual(await listRequests(empty.sql as Sql, {}), { includeTest: false, rows: [], total: { real: 0, test: 0, all: 0 }, byStatus: {}, truncated: false });
  });
});

describe("display helpers", () => {
  test("waiting time for a pending request", () => {
    const now = new Date("2026-12-12T10:00:00Z");
    assert.equal(requestAge("2026-12-12T09:40:00Z", now), "Waiting under an hour");
    assert.equal(requestAge("2026-12-12T09:00:00Z", now), "Waiting 1 hour");
    assert.equal(requestAge("2026-12-11T10:00:00Z", now), "Waiting 24 hours");
    assert.equal(requestAge("2026-12-08T10:00:00Z", now), "Waiting 4 days");
    assert.equal(requestAge("garbage", now), "");
  });
});

// ---------------------------------------------------------------- wiring (the API and routes can't run in node, so read their source)
describe("wiring: operator-only, real by default, linked from the desk", () => {
  const api = src("lib/roomsetu/admin-api.ts");
  const block = (name: string) => {
    const start = api.indexOf(`export const ${name} = createServerFn`);
    assert.ok(start >= 0, name);
    const next = api.indexOf("\nexport ", start + 10);
    return api.slice(start, next < 0 ? undefined : next);
  };

  test("adminOverview and adminRequests need a signed-in operator and default to real only", () => {
    for (const name of ["adminOverview", "adminRequests"]) {
      const b = block(name);
      assert.match(b, /\.middleware\(\[authMiddleware\]\)/, name);
      assert.match(b, /await assertAdmin\(sql, context\.userId\)/, name);
      assert.match(b, /includeTest: bool\(asRecord\(input\)\.includeTest\)/, `${name} defaults to false`);
    }
    assert.match(block("adminOverview"), /data\.includeTest \? all : real/);
    assert.match(block("adminOverview"), /hidden: hiddenCounts\(real, all\)/);
    assert.match(block("adminRequests"), /listRequests\(sql, \{ includeTest: data\.includeTest \}\)/);
  });

  test("/admin/requests is gated like every other /admin page and is in the nav", () => {
    const route = src("routes/admin.requests.tsx");
    assert.match(route, /createFileRoute\("\/admin\/requests"\)/);
    assert.match(route, /beforeLoad: adminBeforeLoad/);
    assert.match(route, /noindex: true/);
    assert.match(route, /const includeTest = search\.test === 1;/, "real only unless the link or toggle asks for test");
    assert.match(src("components/admin-frame.tsx"), /\["\/admin\/requests", "Requests"\]/);
  });

  test("Pulse starts on real only, has the switch, and its Requests card opens the list in the same scope", () => {
    const pulse = src("routes/admin.index.tsx");
    assert.match(pulse, /useState\(false\)/);
    assert.match(pulse, /<TestScopeToggle includeTest=\{includeTest\} onChange=\{setIncludeTest\} \/>/);
    assert.match(pulse, /adminOverview\(\{ data: \{ includeTest \} \}\)/);
    assert.match(pulse, /to="\/admin\/requests"/);
    assert.match(pulse, /search=\{\{ test: includeTest \? 1 : undefined \}\}/);
  });

  test("this change adds no migration and no env var", () => {
    const files = [src("lib/roomsetu/admin-scope-db.ts"), src("lib/roomsetu/test-data.ts")].join("\n");
    assert.doesNotMatch(files, /process\.env/);
    assert.doesNotMatch(files, /\b(insert into|update|delete from|alter table|create table|drop)\b/i);
  });
});
