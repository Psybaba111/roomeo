import { adminBeforeLoad } from "@/lib/roomsetu/admin-gate-api";
import { pageHead } from "@/lib/seo";
import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { NeedAccount } from "@/components/need-account";
import { AdminFrame } from "@/components/admin-frame";
import { TestScopeToggle } from "@/components/test-scope-toggle";
import { errText } from "@/lib/ui-text";
import { adminRequests } from "@/lib/roomsetu/admin-api";
import { readableDate } from "@/lib/roomsetu/dates";
import { REASON_LABEL } from "@/lib/roomsetu/test-data";
import { requestAge, STATUS_LABEL, STATUS_STYLE } from "@/lib/roomsetu/request-view";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export const Route = createFileRoute("/admin/requests")({
  beforeLoad: adminBeforeLoad,
  validateSearch: (search: Record<string, unknown>): { test?: 1 } => ({ test: search.test === 1 || search.test === "1" ? 1 : undefined }),
  head: () => pageHead("Requests · Operator", { noindex: true }),
  component: () => (
    <NeedAccount next="/admin/requests">
      <Requests />
    </NeedAccount>
  ),
});

type Data = Awaited<ReturnType<typeof adminRequests>>;
const chip = "inline-flex h-10 shrink-0 items-center rounded-full px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

function Requests() {
  const { user } = useCurrentUserState();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const includeTest = search.test === 1;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("ALL");
  useEffect(() => {
    if (!user) return;
    setError("");
    void adminRequests({ data: { includeTest } })
      .then(setData)
      .catch((e) => setError(errText(e)));
  }, [user, includeTest]);
  const rows = data ? data.rows.filter((r) => status === "ALL" || r.status === status) : [];
  const now = new Date();
  return (
    <AdminFrame>
      <h1 className="font-display text-4xl [text-wrap:balance]">Requests</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted [text-wrap:pretty]">
        Every request from a seeker to a bed, newest first, for follow-up. Real requests only by default; test and sample ones are one tap away.
      </p>
      <div className="mt-4">
        <TestScopeToggle includeTest={includeTest} onChange={(next) => void navigate({ search: { test: next ? 1 : undefined }, replace: true })} />
      </div>
      {data ? (
        <p className="mt-3 text-sm text-muted [text-wrap:pretty]" data-testid="requests-scope-note">
          {includeTest
            ? `Showing all ${data.total.all} requests: ${data.total.real} real and ${data.total.test} test or sample.`
            : `Showing ${data.total.real} real request${data.total.real === 1 ? "" : "s"}. ${data.total.test} test or sample hidden.`}
        </p>
      ) : null}
      {error ? <p className="mt-3 text-sm text-danger" role="alert">{error}</p> : null}
      {!data && !error ? (
        <div className="mt-6 space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl border border-line bg-card motion-reduce:animate-none" />)}
        </div>
      ) : null}
      {data ? (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Filter by status">
          {["ALL", "PENDING", "ACCEPTED", "DECLINED", "WITHDRAWN"].map((s) => {
            const n = s === "ALL" ? Object.values(data.byStatus).reduce((a, b) => a + b, 0) : (data.byStatus[s] ?? 0);
            return (
              <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={`${chip} ${status === s ? "bg-ink text-card" : "border border-line bg-card"}`} data-testid={`status-${s}`}>
                {s === "ALL" ? "All" : STATUS_LABEL[s]} · {n}
              </button>
            );
          })}
        </div>
      ) : null}
      {data && !rows.length ? (
        <p className="mt-6 rounded-2xl border border-line bg-card p-4 text-sm text-muted" data-testid="requests-empty">
          {data.total.all === 0 ? "No requests yet." : includeTest || !data.total.test ? "No requests match this filter." : "No real requests match this filter. Test and sample requests are hidden."}
        </p>
      ) : null}
      <ul className="mt-2 space-y-3" data-testid="requests-list">
        {rows.map((r) => (
          <li key={r.id} className="rounded-2xl border border-line bg-card p-4" data-testid="request-row" data-test-request={r.isTest ? "1" : "0"}>
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 break-words font-semibold" data-testid="request-seeker">{r.seeker.name || "Unnamed seeker"}</p>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[r.status] ?? "bg-paper"}`} data-testid="request-status">
                {STATUS_LABEL[r.status] ?? r.status}
                {r.movedIn ? " · moved in" : ""}
              </span>
              {r.isTest ? (
                <span className="rounded-full border border-line px-2 py-0.5 text-xs font-medium text-muted" data-testid="request-test-badge" title={r.testReasons.map((x) => REASON_LABEL[x]).join(", ")}>
                  Test · {r.testReasons.map((x) => REASON_LABEL[x]).join(", ")}
                </span>
              ) : null}
            </div>
            <p className="mt-1 break-all text-sm text-muted">{[r.seeker.email, r.seeker.mobile].filter(Boolean).join(" · ") || "No contact on file"}</p>
            <p className="mt-3 text-sm">
              <Link to="/listing/$id" params={{ id: r.listingId }} className="font-medium underline-offset-2 hover:underline">{r.listingTitle}</Link>
            </p>
            <p className="text-sm text-muted">
              {[r.locality, r.city].filter(Boolean).join(", ")} · Owner {r.host.name || "unknown"}
              {r.listingStatus && r.listingStatus !== "ACTIVE" ? ` · bed ${r.listingStatus.toLowerCase()}` : ""}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div>
                <dt className="text-xs text-muted">Requested</dt>
                <dd className="tabular-nums" data-testid="request-requested">{readableDate(r.requestedAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Accepted</dt>
                <dd className="tabular-nums" data-testid="request-accepted">{r.acceptedAt ? readableDate(r.acceptedAt) : "—"}</dd>
              </div>
            </dl>
            {r.status === "PENDING" ? <p className="mt-2 text-xs font-medium text-brand" data-testid="request-age">{requestAge(r.requestedAt, now)}</p> : null}
            {r.note ? <p className="mt-2 break-words text-sm text-muted [text-wrap:pretty]">“{r.note}”</p> : null}
          </li>
        ))}
      </ul>
      {data?.truncated ? <p className="mt-3 text-xs text-muted">Showing the newest {data.rows.length}. Older requests are in the database.</p> : null}
    </AdminFrame>
  );
}
