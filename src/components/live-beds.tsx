import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ForkKnife, SealCheck, Snowflake, UsersThree } from "@phosphor-icons/react";
import { genderLabel, inr, type ListingCard } from "@/lib/roomsetu/map";
import { cardTitle, emptyTierLine, filterByTier, HOME_CITY, LIVE_BEDS_ID, mealsLabel, SHARE_TIERS, tierCounts, tierOf, type ShareTier } from "@/lib/roomsetu/home-redesign";
import { NoVerifiedBeds } from "@/components/city-onboarding";

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-paper";

const SEARCH_MANGALURU = {
  city: HOME_CITY,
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
};

/**
 * The one live beds section on the homepage (#live-beds), right under the hero. Each live Mangaluru bed shows
 * once, with a one tap sharing filter. Cards never say "Food" or show the old home food chip: Mud Home beds say "3 meals included"
 * (Rohith, 14 Dec 2026); other hosts show what they listed in their all-in price.
 */
export function LiveBeds({ rooms, waitlist }: { rooms: ListingCard[]; waitlist: boolean }) {
  const [tier, setTier] = useState<ShareTier>("All");
  const counts = tierCounts(rooms);
  const shown = filterByTier(rooms, tier);
  return (
    <section id={LIVE_BEDS_ID} className="scroll-mt-24 pt-8 sm:pt-12" aria-labelledby="live-beds-h" data-testid="live-beds">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-deep">
            <SealCheck size={16} weight="fill" aria-hidden /> Owner ID-checked
          </p>
          <h2 id="live-beds-h" className="mt-2 text-2xl font-semibold tracking-tight [text-wrap:balance] sm:text-3xl">
            Live beds in Mangaluru
          </h2>
          <p className="mt-1 max-w-[680px] text-sm text-muted [text-wrap:pretty]">
            Monthly price includes rent and bills. Tap a bed to see photos and send a free request.
          </p>
        </div>
        {waitlist || rooms.length === 0 ? null : (
          <Link to="/search" search={SEARCH_MANGALURU} className={"rounded-full text-sm font-semibold text-brand underline-offset-4 hover:underline " + FOCUS} data-testid="live-beds-all">
            See all beds →
          </Link>
        )}
      </div>

      {rooms.length === 0 ? (
        <NoVerifiedBeds />
      ) : (
        <>
          <div className="-mx-4 mt-4 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0">
            <div role="group" aria-label="Filter by room sharing" className="flex w-max gap-2" data-testid="tier-chips">
              {SHARE_TIERS.map((t) => {
                const active = t === tier;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTier(t)}
                    data-testid={"tier-" + t}
                    className={
                      "inline-flex h-10 items-center gap-1 rounded-full border px-4 text-sm font-semibold transition-[transform,background-color,color] duration-300 active:scale-[0.98] " +
                      EASE +
                      " " +
                      FOCUS +
                      " " +
                      (active ? "border-ink bg-ink text-card" : "border-line bg-card text-ink hover:bg-paper")
                    }
                  >
                    {t}
                    <span className={"tabular-nums " + (active ? "text-card/70" : "text-muted")}>{counts[t]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-line bg-card p-6 text-center" data-testid="tier-empty" aria-live="polite">
              <p className="text-base font-semibold [text-wrap:balance]">{emptyTierLine(tier)}</p>
              <button
                type="button"
                onClick={() => setTier("All")}
                className={"mt-4 inline-flex h-10 items-center rounded-full border border-line bg-card px-4 text-sm font-semibold transition-transform duration-300 hover:bg-paper active:scale-[0.98] " + EASE + " " + FOCUS}
              >
                Show all beds
              </button>
            </div>
          ) : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite" data-testid="live-bed-list">
              {shown.map((room) => (
                <li key={room.id} data-testid="live-bed">
                  <LiveBedCard room={room} waitlist={waitlist} />
                </li>
              ))}
            </ul>
          )}
          {rooms.some((r) => r.isDemo) ? <p className="mt-2 text-sm text-muted">Beds tagged Demo are samples so you can try the flow.</p> : null}
        </>
      )}
    </section>
  );
}

function LiveBedCard({ room, waitlist }: { room: ListingCard; waitlist: boolean }) {
  const [photoOk, setPhotoOk] = useState(true);
  const name = cardTitle(room.title);
  const tier = tierOf(room.title);
  const meals = room.meals ? mealsLabel(room.meals) : null;
  const ac = room.vibes?.includes("AC");
  const chips: { icon: typeof UsersThree | null; text: string }[] = [
    ...(tier ? [{ icon: UsersThree, text: tier }] : []),
    ...(ac ? [{ icon: Snowflake, text: "AC" }] : []),
    ...(room.genderPref && room.genderPref !== "ANY" ? [{ icon: null, text: genderLabel(room.genderPref) + " only" }] : []),
  ];
  const body = (
    <>
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-brand-soft sm:rounded-2xl">
        {room.photo && photoOk ? (
          <img src={room.photo} alt={name + " in " + (room.locality || room.city)} width={720} height={540} loading="lazy" decoding="async" className="h-full w-full object-cover" onError={() => setPhotoOk(false)} />
        ) : (
          <div className="flex h-full items-end p-3 text-base font-semibold text-brand-deep">{room.locality}</div>
        )}
        {room.verification === "VERIFIED" ? (
          <span className="absolute left-2 top-2 hidden items-center gap-1 rounded-full bg-card px-2 py-1 text-xs font-semibold text-brand-deep sm:inline-flex">
            <SealCheck size={14} weight="fill" aria-hidden /> Verified
          </span>
        ) : null}
        {room.isDemo ? <span className="absolute right-2 top-2 rounded-full bg-lime px-2 py-1 text-xs font-semibold text-[#14111f]">Demo</span> : null}
      </div>
      <div className="flex min-w-0 flex-col gap-2 sm:px-2 sm:pb-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-base font-semibold leading-snug [text-wrap:pretty]" data-testid="live-bed-title">{name}</h3>
          <p className="shrink-0 text-right">
            <span className="block text-lg font-semibold tabular-nums" data-testid="live-bed-price">{inr(room.rent)}</span>
            <span className="text-xs text-muted">/ month</span>
          </p>
        </div>
        <p className="text-sm text-muted">{[room.locality, room.city].filter(Boolean).join(", ")}</p>
        {chips.length ? (
          <ul className="flex flex-wrap gap-1" aria-label="Bed details">
            {chips.map((c) => (
              <li key={c.text} className="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-xs font-semibold">
                {c.icon ? <c.icon size={14} aria-hidden /> : null}
                {c.text}
              </li>
            ))}
          </ul>
        ) : null}
        {meals ? (
          <p className="inline-flex items-center gap-1 text-xs font-medium text-muted" data-testid="live-bed-meals">
            <ForkKnife size={14} aria-hidden /> {meals}
          </p>
        ) : null}
      </div>
    </>
  );
  const cls =
    "grid h-full grid-cols-[112px_1fr] gap-3 rounded-2xl border border-line bg-card p-2 transition-[transform,box-shadow] duration-300 hover:shadow-md active:scale-[0.98] sm:grid-cols-1 sm:rounded-3xl " +
    EASE +
    " " +
    FOCUS;
  return waitlist ? (
    <a href="#waitlist" className={cls} aria-label={name + ", " + inr(room.rent) + " a month. Join the waitlist to request it"}>{body}</a>
  ) : (
    <Link to="/listing/$id" params={{ id: room.id }} className={cls}>{body}</Link>
  );
}
