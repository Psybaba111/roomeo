// One definition of "test / demo account" for the operator desk (12 Dec 2026 admin audit).
// /admin Pulse and /admin/requests both use it, so real traction is never mixed with seeded or QA data.
// Pure module with relative imports: node tests run it directly, and the SQL predicate is generated from the SAME
// lists, so the TypeScript check and the SQL check cannot drift apart (a PGlite parity test enforces it).

/** Email domains used only for QA / demo accounts (a subdomain of these counts too). */
export const TEST_EMAIL_DOMAINS = ["roomeo.test", "example.com", "example.net", "example.org"] as const;
/** Reserved top-level labels (RFC 2606): an address ending in one of these can never be a real person. */
export const TEST_EMAIL_TLDS = ["test", "example", "invalid", "localhost"] as const;
/** Display names used by QA accounts. A name matches when it equals the prefix or starts with it plus a space. */
export const TEST_NAME_PREFIXES = ["zz test", "test host", "test seeker", "test user", "test owner", "squad seeker"] as const;

export type AccountFacts = { id?: string | null; name?: string | null; email?: string | null; isDemo?: boolean | null };
export type AccountReason = "demo_profile" | "test_email" | "test_name";

const norm = (v: string | null | undefined) => String(v ?? "").replace(/^ +| +$/g, "").toLowerCase();

export function emailDomain(email: string | null | undefined): string {
  const parts = norm(email).split("@");
  return parts.length > 1 ? parts[1] : "";
}

export function isTestEmail(email: string | null | undefined): boolean {
  const dom = emailDomain(email);
  if (!dom) return false;
  if ((TEST_EMAIL_DOMAINS as readonly string[]).some((d) => dom === d || dom.endsWith("." + d))) return true;
  return (TEST_EMAIL_TLDS as readonly string[]).includes(dom.split(".").pop() ?? "");
}

export function isTestName(name: string | null | undefined): boolean {
  const n = norm(name);
  return n !== "" && TEST_NAME_PREFIXES.some((p) => n === p || n.startsWith(p + " "));
}

/** Why an account counts as test / demo (empty array = a real account). */
export function accountTestReasons(a: AccountFacts): AccountReason[] {
  const out: AccountReason[] = [];
  if (a.isDemo) out.push("demo_profile");
  if (isTestEmail(a.email)) out.push("test_email");
  if (isTestName(a.name)) out.push("test_name");
  return out;
}

export const isTestAccount = (a: AccountFacts): boolean => accountTestReasons(a).length > 0;

export type RequestFacts = { listingIsDemo?: boolean | null; seeker: AccountFacts; host: AccountFacts };
export type RequestReason = "demo_bed" | "test_seeker" | "test_host" | "same_person";

/**
 * Why a request counts as test / demo. "same_person" = the seeker and the owner are the same human (same account, or
 * the same display name): an owner testing their own bed. It is shown as a reason so ops can see why it was hidden.
 */
export function requestTestReasons(r: RequestFacts): RequestReason[] {
  const out: RequestReason[] = [];
  if (r.listingIsDemo) out.push("demo_bed");
  if (isTestAccount(r.seeker)) out.push("test_seeker");
  if (isTestAccount(r.host)) out.push("test_host");
  const sameId = Boolean(r.seeker.id) && r.seeker.id === r.host.id;
  const sameName = norm(r.seeker.name) !== "" && norm(r.seeker.name) === norm(r.host.name);
  if (sameId || sameName) out.push("same_person");
  return out;
}

export const isTestRequest = (r: RequestFacts): boolean => requestTestReasons(r).length > 0;

export const REASON_LABEL: Record<AccountReason | RequestReason, string> = {
  demo_profile: "Sample profile",
  test_email: "Test email",
  test_name: "Test name",
  demo_bed: "Sample bed",
  test_seeker: "Test seeker",
  test_host: "Test owner",
  same_person: "Owner's own account",
};

const lit = (s: string) => {
  if (!/^[a-z0-9. %-]+$/.test(s)) throw new Error("unsafe test-data literal");
  return "'" + s + "'";
};

/**
 * SQL boolean (never null) for "this profile row is a test / demo account". `p` is the profiles alias and `u` the
 * Better Auth "user" alias (left-joined, so a missing user row just has no email). Built only from the constants above.
 */
export function testAccountSql(p: string, u: string): string {
  const dom = `lower(split_part(coalesce(${u}.email, ''), '@', 2))`;
  const name = `lower(btrim(coalesce(${p}.full_name, '')))`;
  const domains = TEST_EMAIL_DOMAINS.map(lit).join(", ");
  const subs = TEST_EMAIL_DOMAINS.map((d) => lit("%." + d)).join(", ");
  const tlds = TEST_EMAIL_TLDS.map(lit).join(", ");
  const names = TEST_NAME_PREFIXES.map(lit).join(", ");
  const nameLike = TEST_NAME_PREFIXES.map((x) => lit(x + " %")).join(", ");
  return `coalesce(${p}.is_demo, false)
    or (${dom} <> '' and (${dom} = any(array[${domains}]) or ${dom} like any(array[${subs}]) or regexp_replace(${dom}, '^.*\\.', '') = any(array[${tlds}])))
    or (${name} = any(array[${names}]) or ${name} like any(array[${nameLike}]))`;
}
