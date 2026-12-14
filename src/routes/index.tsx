import { asFeeView, type FeeView } from "@/lib/roomsetu/fee-copy";
import { CalendarCheck, ChatCircle, CheckCircle, Flag, MapPin, Receipt, ShieldCheck } from "@phosphor-icons/react";
import { pageHead, SHARE_DESCRIPTION, siteJsonLd } from "@/lib/seo";
import { OPERATOR } from "@/lib/legal";
import { lazy, Suspense, useState, type MouseEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { LiveBeds } from "@/components/live-beds";
import { getHome } from "@/lib/roomsetu/public-api";
import { getRoomieQuizFlag } from "@/lib/roomsetu/roomie-quiz-api";
import { getWaitlistMode } from "@/lib/roomsetu/waitlist-api";
import { btnPrimary, btnSecondary } from "@/components/ui-tokens";
import { BENGALURU_NOTE, BOTH_SIDES_CHECKED, heroCopy, HOME_CITY, HOW_IT_WORKS_ID, howItWorks, LIVE_BEDS_ID, type HowSide } from "@/lib/roomsetu/home-redesign";

/**
 * Homepage, redesigned for clarity (Rohith, 12 Dec 2026: "Make it super intuitive and easy to navigate").
 * Order: marketplace hero → live Mangaluru beds (once, with sharing chips) → renter / owner How it works →
 * safety → the optional roomie type game (only when ROOMIE_QUIZ_ENABLED) → a one line Bengaluru note.
 * Waitlist mode (ROOMEO_WAITLIST_MODE) keeps its waitlist form; bed cards then point at it.
 */
// Below the fold and behind flags: their code loads on its own, after the hero and live beds (brief item 10).
const QuizHero = lazy(() => import("@/components/quiz-hero").then((m) => ({ default: m.QuizHero })));
const WaitlistSection = lazy(() => import("@/components/waitlist-form").then((m) => ({ default: m.WaitlistSection })));

export const Route = createFileRoute("/")({
  head: () => ({
    ...pageHead("Spare PG beds for working professionals", {
      description: SHARE_DESCRIPTION,
      path: "/",
    }),
    scripts: [{ type: "application/ld+json", children: JSON.stringify(siteJsonLd(OPERATOR)) }],
  }),
  loader: async () => {
    const [home, flag, wl] = await Promise.all([
      getHome({ data: { city: HOME_CITY } }),
      getRoomieQuizFlag().catch(() => ({ enabled: false })),
      getWaitlistMode().catch(() => ({ enabled: false })),
    ]);
    return { home, quiz: flag.enabled, waitlist: wl.enabled };
  },
  component: Home,
});

const TRUST: [typeof ShieldCheck, string, string][] = [
  [ShieldCheck, "ID + phone checked", "Hosts and seekers verify phone and ID. A bed goes live only after the owner's ID check."],
  [CalendarCheck, "Dated photos + video tours", "See when each photo was taken. Watch the room before you visit."],
  [Receipt, "One clear price", "Rent + bills in one number, and each bed says whether meals are included (Mud Home: 3 a day). Deposit goes straight to the owner."],
  [MapPin, "Address stays private", "Exact address only after the owner says yes."],
  [ChatCircle, "Chat inside roomeo", "Your number stays hidden till you're ready."],
  [Flag, "Report in one tap", "Something feels off? Flag it. A real person reviews it."],
];

function scrollToId(e: MouseEvent<HTMLAnchorElement>, id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", "#" + id);
}

function Home() {
  const data = Route.useLoaderData({ select: (d) => d.home });
  const quiz = Route.useLoaderData({ select: (d) => d.quiz });
  const waitlist = Route.useLoaderData({ select: (d) => d.waitlist });
  const fee = asFeeView(data.fee);
  return (
    <Shell>
      <Hero fee={fee} />
      <LiveBeds rooms={data.listings} waitlist={waitlist} />
      {waitlist ? (
        <Suspense fallback={<div className="mt-16 h-64 animate-pulse rounded-3xl bg-card motion-reduce:animate-none" aria-hidden />}>
          <WaitlistSection city={HOME_CITY} />
        </Suspense>
      ) : null}
      <HowItWorksSection fee={fee} />
      <section className="mt-16" aria-labelledby="safe">
        <h2 id="safe" className="text-2xl font-semibold tracking-tight [text-wrap:balance] sm:text-3xl">
          Safe by default, not as an add-on
        </h2>
        <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TRUST.map(([Icon, k, v]) => (
            <li key={k} className="rounded-3xl border border-line bg-card p-4">
              <Icon size={28} weight="duotone" className="text-brand" aria-hidden />
              <p className="mt-2 text-lg font-semibold">{k}</p>
              <p className="mt-1 text-sm text-muted [text-wrap:pretty]">{v}</p>
            </li>
          ))}
        </ul>
      </section>
      {quiz || waitlist ? (
        <Suspense fallback={<div className="mt-16 h-64 animate-pulse rounded-3xl bg-card motion-reduce:animate-none" aria-hidden />}>
          <QuizHero city={HOME_CITY} waitlist={waitlist} compact />
        </Suspense>
      ) : null}
      <p className="mt-16 text-sm text-muted [text-wrap:pretty]" data-testid="blr-note">
        {BENGALURU_NOTE.text}{" "}
        <Link to="/list-your-bed" className="font-semibold text-brand underline-offset-4 hover:underline">
          {BENGALURU_NOTE.link}
        </Link>
      </p>
    </Shell>
  );
}

function Hero({ fee }: { fee: FeeView }) {
  const c = heroCopy(fee);
  return (
    <section className="pb-4 pt-8 sm:pt-16" aria-labelledby="hero-h" data-testid="home-hero">
      <p className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold text-ink" data-testid="hero-eyebrow">
        <ShieldCheck size={16} weight="fill" className="text-brand" aria-hidden /> {c.eyebrow}
      </p>
      <h1
        id="hero-h"
        className="mt-4 max-w-[680px] bg-gradient-to-r from-[#000000] to-[#666666] bg-clip-text pb-1 text-4xl font-semibold tracking-tight text-transparent [text-wrap:balance] sm:text-6xl dark:from-[#FFFFFF] dark:to-[#9B9B9B]"
      >
        {c.headline}
      </h1>
      <p className="mt-4 max-w-[680px] text-base text-muted [text-wrap:pretty] sm:text-lg" data-testid="hero-sub">
        {c.sub}
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center">
        <a href={"#" + LIVE_BEDS_ID} onClick={(e) => scrollToId(e, LIVE_BEDS_ID)} className={btnPrimary} data-testid="hero-browse">
          {c.primaryCta}
        </a>
        <Link to="/list-your-bed" className={btnSecondary} data-testid="hero-list">
          {c.secondaryCta}
        </Link>
      </div>
      <ul className="mt-6 grid grid-cols-1 gap-2 text-sm font-medium sm:flex sm:flex-wrap sm:gap-x-6" aria-label="What you get" data-testid="hero-trust">
        {c.trust.map((t) => (
          <li key={t} className="inline-flex items-center gap-2">
            <CheckCircle size={18} weight="fill" className="shrink-0 text-brand" aria-hidden />
            {t}
          </li>
        ))}
      </ul>
    </section>
  );
}

const SIDES: HowSide[] = ["renter", "owner"];

function HowItWorksSection({ fee }: { fee: FeeView }) {
  const how = howItWorks(fee);
  const [side, setSide] = useState<HowSide>("renter");
  return (
    <section id={HOW_IT_WORKS_ID} className="mt-16 scroll-mt-24" aria-labelledby="how-h" data-testid="how-it-works">
      <p className="text-xs font-semibold uppercase tracking-widest text-brand">How it works</p>
      <h2 id="how-h" className="mt-2 text-2xl font-semibold tracking-tight [text-wrap:balance] sm:text-3xl">
        Three steps, whichever side you&apos;re on
      </h2>
      <p className="mt-1 max-w-[680px] text-sm text-muted [text-wrap:pretty]" data-testid="both-sides-checked">
        {BOTH_SIDES_CHECKED}
      </p>
      <div role="tablist" aria-label="Choose your side" className="mt-4 inline-flex rounded-full border border-line bg-card p-1 md:hidden" data-testid="how-tabs">
        {SIDES.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            id={"how-tab-" + s}
            aria-selected={side === s}
            aria-controls={"how-panel-" + s}
            onClick={() => setSide(s)}
            className={
              "h-10 rounded-full px-4 text-sm font-semibold transition-[transform,background-color,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " +
              (side === s ? "bg-ink text-card" : "text-ink hover:bg-paper")
            }
          >
            {how[s].tab}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {SIDES.map((s) => (
          <article
            key={s}
            id={"how-panel-" + s}
            role="tabpanel"
            aria-labelledby={"how-tab-" + s}
            className={(side === s ? "flex" : "hidden md:flex") + " flex-col rounded-3xl border border-line bg-card p-6"}
            data-testid={"how-" + s}
          >
            <h3 className="text-xl font-semibold">{how[s].title}</h3>
            <ol className="mt-4 flex flex-col gap-4">
              {how[s].steps.map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-deep" aria-hidden>
                    {i + 1}
                  </span>
                  <p className="pt-1 text-base [text-wrap:pretty]">{step}</p>
                </li>
              ))}
            </ol>
            {how[s].cta ? (
              <Link to={how[s].cta.to} className={"mt-6 self-start " + btnPrimary} data-testid="how-owner-cta">
                {how[s].cta.label}
              </Link>
            ) : (
              <a href={"#" + LIVE_BEDS_ID} onClick={(e) => scrollToId(e, LIVE_BEDS_ID)} className={"mt-6 self-start " + btnSecondary} data-testid="how-renter-cta">
                See live beds
              </a>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
