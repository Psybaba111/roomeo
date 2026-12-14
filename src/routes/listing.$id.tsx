import { RoomieOccupants } from "@/components/roomie-sections";
import { asFeeView, feeUnderPrice, lockedLocationLine } from "@/lib/roomsetu/fee-copy";
import { TrialNightsBooking, TrialNightsLink } from "@/components/trial-nights";
import { MESSAGE_CTA, ctaDisabled, isAlreadyRequested, requestCtaLabel, requestFeeNote, requestSentLine, viewerSignedIn } from "@/lib/roomsetu/booking-cta";
import { listingHead } from "@/lib/seo";
import { ContactGate } from "@/components/contact-gate";
import { sendLead } from "@/lib/analytics/ga4";
import { trackEvent } from "@/lib/analytics/client";
import { SquadShortlistButton } from "@/components/squad-shortlist-button";
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { SealCheck as BadgeCheck, BookmarkSimple, ChatCircleDots } from "@phosphor-icons/react";
import { Shell } from "@/components/shell";
import { waitlistBeforeLoad } from "@/lib/roomsetu/waitlist-api";
import { errText, safeNext } from "@/lib/ui-text";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getListing } from "@/lib/roomsetu/public-api";
import {
  applyToListing,
  fileReport,
  openConversation,
  saveListing,
  unsaveListing,
  savedIds,
} from "@/lib/roomsetu/account-api";
import { REPORT_CATEGORIES } from "@/lib/roomsetu/constants";
import { genderLabel, inr, cardPhoto, whenLabel } from "@/lib/roomsetu/map";
import { ShareButtons } from "@/components/share-buttons";
import { depositTerms, headlinePrice, photoDateLabel } from "@/lib/roomsetu/trust";
import { SITE_URL } from "@/lib/seo";
import { WhatsappListingCta, type WaListing } from "@/components/whatsapp-cta";

export const Route = createFileRoute("/listing/$id")({
  // ROOMEO_WAITLIST_MODE: signed-out visitors go to /waitlist; signed-in people keep listing pages (flag off: no-op).
  beforeLoad: () => waitlistBeforeLoad("listing"),
  loader: ({ params }) => getListing({ data: params.id }),
  head: ({ loaderData }) => listingHead(loaderData),
  component: ListingPage,
  notFoundComponent: GoneListing,
  errorComponent: ({ error }) => (
    <Shell>
      <h1 className="font-display text-4xl">Room unavailable</h1>
      <p className="mt-3 max-w-md text-muted">{errText(error)}</p>
      <Link
        to="/"
        className="mt-6 inline-flex h-12 items-center rounded-lg bg-ink px-4 font-semibold text-card shadow-[0_4px_0_var(--color-brand)]"
      >
        Back to beds →
      </Link>
    </Shell>
  ),
});

function GoneListing() {
  return (
    <Shell>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">404</p>
      <h1 className="mt-2 font-display text-4xl">This bed isn't available anymore</h1>
      <p className="mt-3 max-w-md text-muted">
        Someone grabbed it or the owner took it down. Plenty more beds where that came from.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex h-12 items-center rounded-lg bg-ink px-4 font-semibold text-card shadow-[0_4px_0_var(--color-brand)]"
      >
        Back to beds →
      </Link>
    </Shell>
  );
}

function ListingPage() {
  const room = Route.useLoaderData();
  if (room.held) {
    return (
      <Shell>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">
          Not public yet
        </p>
        <h1 className="mt-2 text-4xl">This bed stays hidden</h1>
        <p className="mt-3 max-w-md text-muted">
          The owner has to pass the identity check before anyone else can open this bed.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex h-12 items-center rounded-lg bg-ink px-4 font-semibold text-card shadow-[0_4px_0_var(--color-brand)]"
        >
          Back to beds →
        </Link>
      </Shell>
    );
  }
  return <ListingBody room={room} />;
}

type LoadedRoom = Extract<Awaited<ReturnType<typeof getListing>>, { held: false }>;

function ListingBody({ room }: { room: LoadedRoom }) {
  const { user, isPending } = useCurrentUserState();
  const [photo, setPhoto] = useState(0);
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [category, setCategory] = useState<string>(REPORT_CATEGORIES[0]);
  const [requesting, setRequesting] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const navigate = useNavigate();
  // Server-resolved viewer first, so the CTA is right on first paint (no loading label); the client session takes over once loaded.
  const signedIn = viewerSignedIn(Boolean(room.viewer?.signedIn), { isPending, signedIn: Boolean(user) });
  const isOwnerView = isPending ? Boolean(room.viewer?.isOwner) : user?.id === room.ownerId;
  const cta = { requesting, signedIn };
  const feeView = asFeeView(room.fee);
  const busy = ctaDisabled(cta) || messaging;

  function goSignIn() {
    sessionStorage.setItem("roomsetu-next", `/listing/${room.id}`);
    window.location.href = "/login";
  }

  /** Secondary action: open the chat without sending a bed request. Contact gates still apply server-side. */
  function messageOwner() {
    if (messaging || requesting) return;
    if (!signedIn) return goSignIn();
    setMessaging(true);
    setError("");
    setMessage("");
    void openConversation({ data: { listingId: room.id, roomWantedId: "", withUserId: "" } })
      .then((c) => {
        sendLead("chat", { listingId: room.id, type: "message_owner" });
        return navigate({ to: "/messages", search: { thread: c.id } });
      })
      .catch((e) => {
        setError(errText(e));
        setMessaging(false);
      });
  }

  /** The one CTA: send the request (existing action, same notifications), then open the chat with the owner. */
  function requestBed() {
    if (!signedIn) return goSignIn();
    if (requesting || messaging) return;
    setRequesting(true);
    setError("");
    setMessage("");
    void (async () => {
      try {
        await applyToListing({ data: { id: room.id, note: "" } });
        // A new request only (not "you already asked"); the server logs the same step in funnel_events.
        trackEvent("request_submitted", { listing_id: room.id, city: room.city });
      } catch (e) {
        const msg = errText(e);
        if (!isAlreadyRequested(msg)) {
          setError(msg);
          setRequesting(false);
          return;
        }
      }
      try {
        const convo = await openConversation({ data: { listingId: room.id, roomWantedId: "", withUserId: "" } });
        sendLead("chat", { listingId: room.id, type: "request_bed" });
        trackEvent("request_sent", { method: "request_bed", listing_id: room.id, city: room.city });
        await navigate({ to: "/messages", search: { thread: convo.id } });
      } catch (e) {
        setMessage(requestSentLine(errText(e)));
        setRequesting(false);
      }
    })();
  }

  // Booking funnel: one listing_view per page open (GA4 only; views are not counted in the database).
  useEffect(() => {
    trackEvent("listing_view", { listing_id: room.id, city: room.city });
  }, [room.id, room.city]);

  useEffect(() => {
    if (!user) return;
    void savedIds()
      .then((ids) => setSaved(ids.includes(room.id)))
      .catch(() => undefined);
  }, [user, room.id]);

  async function act(fn: () => Promise<unknown>, ok: string) {
    setError("");
    try {
      await fn();
      setMessage(ok);
    } catch (e) {
      setError(errText(e));
    }
  }

  const img = room.images[photo] ?? room.images[0];
  // Ask on WhatsApp (no account needed): prefilled with this bed's name, the price shown above and its link.
  const wa: WaListing = { id: room.id, title: room.title, priceInr: headlinePrice(room.rent, room.trust.allInInr).amount, url: `${SITE_URL}/listing/${room.id}` };
  const facts = [
    ["Room", room.roomType],
    ["Furnished", room.furnished],
    ["Deposit", inr(room.deposit)],
    ["Available", whenLabel(room.availableFrom)],
    ["Stay", `${room.minStay}–${room.maxStay ?? "open"} mo`],
    ["People here", String(room.occupants)],
    ["For", genderLabel(room.genderPref)],
    ["Occupation", room.occupationPref === "ANY" ? "Anyone" : room.occupationPref],
  ];

  return (
    <Shell whatsapp={wa}>
      <div data-funnel-listing={room.id} data-funnel-city={room.city} className="contents">
      {room.onlyYou ? (
        <p className="mb-6 rounded-[14px] border border-line bg-card p-4 text-sm shadow-[6px_6px_0_var(--color-brand)]">
          Only you can see this bed. It stays hidden from everyone else until your identity check
          passes.{" "}
          <Link to="/verification" className="font-semibold text-brand">
            Pass the check →
          </Link>
        </p>
      ) : null}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <div className="overflow-hidden rounded-3xl border border-line bg-brand-soft">
            {img ? (
              <img
                src={cardPhoto(img.url, 960) ?? img.url}
                alt=""
                width={960}
                height={720}
                decoding="async"
                fetchPriority="high"
                className="aspect-[4/3] w-full object-cover"
              />
            ) : (
              <div className="aspect-[4/3]" />
            )}
          </div>
          {img && photoDateLabel(img.uploadedAt) ? (
            <p className="mt-2 text-xs text-muted" data-testid="photo-date">
              {photoDateLabel(img.uploadedAt)}
            </p>
          ) : null}
          {room.trust.videoTourUrl ? (
            <a href={room.trust.videoTourUrl} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex h-10 items-center rounded-full border border-line px-4 text-sm font-semibold" data-testid="video-tour-link">
              ▶ Watch the video tour
            </a>
          ) : null}
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {room.images.map((image, i) => (
              <button
                key={image.url + i}
                type="button"
                onClick={() => setPhoto(i)}
                className={`h-16 w-20 shrink-0 overflow-hidden rounded-xl border ${i === photo ? "border-brand" : "border-line"}`}
              >
                <img
                  src={cardPhoto(image.url, 160) ?? image.url}
                  alt={image.category}
                  width={160}
                  height={128}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">{img?.category}</p>
        </div>
        <div className="min-w-0 lg:col-span-5">
          <div className="flex flex-wrap gap-2">
            {room.verification === "VERIFIED" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-1 text-xs font-semibold text-brand-deep">
                <BadgeCheck className="h-3.5 w-3.5" /> Verified
              </span>
            ) : (
              <span className="rounded-full bg-paper px-2 py-1 text-xs font-semibold text-muted">
                Not verified yet
              </span>
            )}
            {room.isDemo ? (
              <span className="rounded-full bg-marigold-soft px-2 py-1 text-xs font-semibold text-ink">
                Demo
              </span>
            ) : null}
            {room.tier !== "FREE" ? (
              <span className="rounded-full bg-paper px-2 py-1 text-xs font-semibold">
                {room.tier}
              </span>
            ) : null}
          </div>
          <h1 className="mt-3 font-display text-3xl leading-tight break-words [text-wrap:balance] md:text-4xl">{room.title}</h1>
          <p className="mt-2 text-muted">
            {room.locality}, {room.city} · {room.propertyType}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Vibe">
            {(room.vibes ?? []).map((v) => (
              <li
                key={v}
                className="rounded-full bg-pop-soft px-2 py-1 text-xs font-semibold text-pop"
              >
                {v}
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <div className="flex items-start gap-2">
              <ShareButtons compact room={{ ...room, allInInr: room.trust.allInInr }} url={`${SITE_URL}/listing/${room.id}`} />
              <button
                type="button"
                aria-label={saved ? "Saved. Tap to remove" : "Save this bed"}
                aria-pressed={saved}
                data-testid="save-icon"
                className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${saved ? "border-brand bg-brand-soft text-brand" : "border-line bg-card"}`}
                onClick={() => {
                  if (!signedIn) {
                    sessionStorage.setItem("roomsetu-next", `/listing/${room.id}`);
                    window.location.href = "/login";
                    return;
                  }
                  void act(
                    async () => {
                      if (saved) {
                        await unsaveListing({ data: room.id });
                        setSaved(false);
                      } else {
                        await saveListing({ data: room.id });
                        setSaved(true);
                      }
                    },
                    saved ? "Removed from saved" : "Saved 💾",
                  );
                }}
              >
                <BookmarkSimple size={22} weight={saved ? "fill" : "regular"} aria-hidden="true" />
              </button>
            </div>
          </div>
          <p className="mt-4 text-4xl font-semibold tabular-nums text-trust" data-testid="headline-price">
            {inr(headlinePrice(room.rent, room.trust.allInInr).amount)}{" "}
            <span className="text-lg font-medium text-muted">/ month{room.trust.allInInr ? " all-in" : ""}</span>
          </p>
          {room.trust.allInInr ? (
            <p className="mt-1 text-sm text-muted" data-testid="all-in-includes">
              Includes {room.trust.allInIncludes}. Rent alone {inr(room.rent)}.
            </p>
          ) : null}
          <div className="mt-4 rounded-3xl bg-ink p-4 text-card">
            <p className="text-sm font-semibold text-brand">To move in</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {inr(room.rent)} rent + {inr(room.deposit)} deposit
            </p>
            <p className="mt-1 text-sm text-brand-soft">
              Rent and deposit are paid directly to the owner. Roomeo never holds your deposit and takes no cut.
            </p>
            <p className="mt-2 text-sm font-semibold" data-testid="deposit-terms">
              {depositTerms(room.deposit)}
            </p>
          </div>
          <p className="mt-3 text-sm font-medium [text-wrap:pretty]" data-testid="fee-line">
            {feeUnderPrice(feeView)}.{" "}
            <Link to="/pricing" className="font-semibold text-brand">How pricing works</Link>
          </p>
          <div id="contact" className="mt-4 flex scroll-mt-24 flex-col gap-2">
            <div className="grid gap-2 sm:grid-cols-[3fr_2fr]">
              <button
                type="button"
                disabled={busy}
                aria-busy={requesting}
                className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand text-base font-semibold text-card transition-transform hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 active:scale-[0.98] disabled:opacity-60"
                data-testid="request-bed"
                onClick={requestBed}
              >
                <ChatCircleDots size={22} aria-hidden="true" />
                {requestCtaLabel(cta)}
              </button>
              {isOwnerView ? null : <button
                type="button"
                disabled={busy}
                aria-busy={messaging}
                className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full border border-line bg-card text-base font-semibold text-ink transition-transform active:scale-[0.98] disabled:opacity-60"
                data-testid="message-owner-secondary"
                onClick={messageOwner}
              >
                {messaging ? "Opening chat…" : MESSAGE_CTA}
              </button>}
            </div>
            <p className="text-center text-sm text-muted [text-wrap:pretty]" data-testid="request-fee-note">
              {requestFeeNote(feeView)}. Opens a chat with the owner right away.
            </p>
            {isOwnerView ? null : (
              <div className="flex flex-col gap-1" data-testid="wa-listing">
                <WhatsappListingCta listing={wa} />
                <p className="text-center text-xs text-muted">No account needed to ask.</p>
              </div>
            )}
            {user ? <ContactGate listingId={room.id} isDemo={room.isDemo} hideOpen /> : null}
            {user ? <SquadShortlistButton listingId={room.id} /> : null}
            <TrialNightsLink listingId={room.id} />
          </div>
          {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
          {message ? <p className="mt-3 text-sm text-brand-deep">{message}</p> : null}
          <p className="mt-4 text-sm text-muted">
            Phone numbers stay hidden. {room.views} people have opened this room.
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <p className="text-lg">{room.description}</p>
          <dl className="grid grid-cols-2 gap-3">
            {facts.map(([k, v]) => (
              <div key={k} className="rounded-2xl border border-line bg-card p-3">
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h2 className="font-display text-2xl">In the house</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {room.amenities.map((a) => (
                <li
                  key={a}
                  className="rounded-full bg-brand-soft px-3 py-1 text-sm text-brand-deep"
                >
                  {a}
                </li>
              ))}
            </ul>
            <ul className="mt-4 space-y-1 text-sm text-muted">
              <li>
                {room.smoking ? "Smoking allowed" : "No smoking"} ·{" "}
                {room.pets ? "Pets considered" : "No pets"}
              </li>
              <li>{room.guestPolicy}</li>
              <li>
                Age: {room.agePref}. {room.roommatePref}
              </li>
            </ul>
          </div>
          <RoomieOccupants listingId={room.id} />
          <div>
            <h2 className="text-2xl font-semibold">The room</h2>
            <p className="mt-2 text-sm text-muted">
              Want to see it first? Ping us in chat and we'll set up a quick visit.
            </p>
          </div>
          <div data-testid="location-box">
            <h2 className="text-2xl font-semibold">Where it is</h2>
            {room.exactLocation ? (
              <div className="mt-2 rounded-2xl border border-line bg-card p-4" data-testid="location-unlocked">
                <p className="text-sm font-semibold">📍 {room.exactLocation.address}{room.exactLocation.address.includes(room.exactLocation.pincode) ? "" : `, ${room.exactLocation.pincode}`}</p>
                {room.exactLocation.mapsUrl ? (
                  <a
                    href={room.exactLocation.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex h-12 items-center rounded-full bg-brand px-4 text-sm font-semibold text-card"
                  >
                    Open in Google Maps
                  </a>
                ) : null}
              </div>
            ) : (
              <div className="mt-2 rounded-2xl border border-dashed border-line bg-card p-4" data-testid="location-locked">
                <p className="text-sm font-semibold">
                  {room.locality}, {room.city}
                </p>
                <p className="mt-1 text-sm text-muted">{lockedLocationLine(asFeeView(room.fee))}</p>
                {room.locationLock && (room.locationLock.signed || room.locationLock.paid) ? (
                  <p className="mt-2 text-xs text-muted">
                    {room.locationLock.signed ? "Agreement signed ✅" : "Agreement not signed yet"} ·{" "}
                    {asFeeView(room.fee).on
                      ? room.locationLock.paid ? "Fee paid ✅" : "Fee not confirmed yet"
                      : "Waiting for the other side to sign"}
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </div>
        <aside className="lg:col-span-5">
          <div id="trial" className="scroll-mt-24">
            <TrialNightsBooking listingId={room.id} />
          </div>
          <div className="rounded-3xl border border-line bg-card p-4">
            <p className="text-sm text-muted">Host</p>
            <h2 className="font-display text-2xl">{room.host.name}</h2>
            <p className="mt-1 text-sm text-muted">
              {room.host.occupation || "Occupation hidden"}
              {room.host.city ? ` · ${room.host.city}` : ""} · since {room.host.since}
            </p>
            {room.host.isDemo ? null : room.host.identitySource === "DIGILOCKER" ? (
              <p className="mt-2 text-sm font-semibold text-brand">Checked with DigiLocker</p>
            ) : room.host.identitySource === "STAFF" ? (
              <p className="mt-2 text-sm text-muted">Passed by the desk. Not a government check.</p>
            ) : (
              <p className="mt-2 text-sm text-muted">Identity not checked yet</p>
            )}
            <p className="mt-3">{room.host.about}</p>
            {room.host.isDemo ? (
              <p className="mt-3 text-sm text-muted">
                Sample host. A quick reply is sent so you can see messaging. It is not a live
                person.
              </p>
            ) : null}
            {room.host.lastSeen ? (
              <p className="mt-2 text-xs text-muted">
                Last active {room.host.lastSeen.slice(0, 16).replace("T", " ")}
              </p>
            ) : null}
          </div>
          <div className="mt-4">
            <button
              type="button"
              className="text-sm font-semibold text-danger"
              onClick={() => setReportOpen((v) => !v)}
            >
              Report this listing
            </button>
            {reportOpen ? (
              <form
                className="mt-3 space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!signedIn) {
                    sessionStorage.setItem("roomsetu-next", safeNext(`/listing/${room.id}`));
                    window.location.href = "/login";
                    return;
                  }
                  void act(
                    () =>
                      fileReport({
                        data: { targetType: "LISTING", targetId: room.id, category, note },
                      }),
                    "Report filed for review",
                  );
                }}
              >
                <select
                  className="h-12 w-full rounded-xl border border-line bg-paper px-3"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {REPORT_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <textarea
                  className="w-full rounded-xl border border-line bg-paper p-3"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="What looks wrong?"
                />
                <button
                  className="h-11 rounded-full bg-ink px-4 text-sm font-semibold text-card"
                  type="submit"
                >
                  Send report
                </button>
              </form>
            ) : null}
          </div>
          <Link
            to="/search"
            search={{
              city: room.city,
              locality: "",
              maxRent: "",
              roomType: "",
              furnished: "",
              gender: "",
              food: "",
              kind: "",
              sort: "recommended",
              q: "",
              availableBy: "",
            }}
            className="mt-6 inline-block text-sm font-semibold text-brand"
          >
            More rooms in {room.city}
          </Link>
        </aside>
      </div>
      <div className="h-24 md:hidden" aria-hidden="true" />
      <div
        className="fixed inset-x-0 bottom-16 z-20 border-t border-line bg-card/95 px-4 py-2 backdrop-blur md:hidden"
        data-testid="sticky-cta"
        data-sticky-cta
      >
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold tabular-nums">
              {inr(headlinePrice(room.rent, room.trust.allInInr).amount)}
              <span className="text-xs font-medium text-muted"> / month</span>
            </p>
            <p className="truncate text-xs text-muted" data-testid="sticky-fee-note">{requestFeeNote(feeView, true)}</p>
          </div>
          <button
            type="button"
            disabled={busy}
            aria-busy={requesting}
            data-testid="sticky-request-bed"
            className="h-12 shrink-0 rounded-full bg-brand px-4 text-base font-semibold text-card transition-transform duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 active:scale-[0.98] disabled:opacity-60"
            onClick={requestBed}
          >
            {requestCtaLabel(cta, true)}
          </button>
        </div>
      </div>
      </div>
    </Shell>
  );
}
