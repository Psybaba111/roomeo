import { Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle, ForkKnife, MapPin, Receipt, SealCheck, Snowflake, UsersThree } from "@phosphor-icons/react";
import { Shell } from "@/components/shell";
import { TaglineReveal } from "@/components/tagline-reveal";
import { WhatsappButton } from "@/components/whatsapp-cta";
import { genderLabel, type ListingCard } from "@/lib/roomsetu/map";
import { asFeeView } from "@/lib/roomsetu/fee-copy";
import { tierOf } from "@/lib/roomsetu/home-redesign";
import { bedTypes, feeExplainer, inrText, LANDMARKS, landingCopy, landingFaq, MEALS_LINE, MEALS_SENTENCE, PRICE_COVERS, type LandingPath } from "@/lib/roomsetu/mud-home";

type Bed = ListingCard & { updatedAt: string };
export type LandingData = { fee: unknown; beds: Bed[] };

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-paper";
const LINK = "inline-flex items-center gap-1 rounded-full text-base font-semibold text-brand underline-offset-4 transition-opacity duration-300 hover:underline " + FOCUS;
const SEARCH_MANGALURU = { city: "Mangaluru", locality: "", maxRent: "", roomType: "", furnished: "", gender: "", food: "", kind: "", sort: "recommended", q: "", availableBy: "" };

/**
 * Server rendered landing page for /pg-in-mangaluru, /pg-near-bunder-mangaluru and /mud-home (14 Dec 2026).
 * Bed types and prices come from the live listing data in the loader; fee lines from the live fee setting.
 * Order (landing-page-design A2): hero, beds, tagline reveal, what you pay, where it is, FAQ, final CTA.
 */
export function LandingPage({ path, data }: { path: LandingPath; data: LandingData }) {
  const fee = asFeeView(data.fee);
  const copy = landingCopy(path, data.beds);
  const beds = bedTypes(data.beds.map((b) => ({ ...b, updatedAt: b.updatedAt })));
  const byId = new Map(data.beds.map((b) => [b.id, b]));
  const pay = feeExplainer(fee);
  const faq = landingFaq(fee);
  const heroPhoto = beds.find((b) => b.photo)?.photo ?? null;
  return (
    <Shell>
      <section className="grid gap-8 pb-4 pt-8 sm:pt-16 lg:grid-cols-12 lg:items-center" aria-labelledby="lp-h" data-testid="landing-hero">
        <div className="lg:col-span-7">
          <p className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold text-ink">
            <SealCheck size={16} weight="fill" className="text-brand" aria-hidden /> Owner ID checked · Mangaluru pilot
          </p>
          <h1
            id="lp-h"
            className="mt-4 max-w-[680px] bg-gradient-to-r from-[#000000] to-[#666666] bg-clip-text pb-1 text-4xl font-semibold tracking-tight text-transparent [text-wrap:balance] sm:text-6xl dark:from-[#FFFFFF] dark:to-[#9B9B9B]"
          >
            {copy.h1}
          </h1>
          <p className="mt-4 max-w-[680px] text-base text-muted [text-wrap:pretty] sm:text-lg" data-testid="landing-sub">
            {copy.sub}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
            <WhatsappButton label="Ask on WhatsApp" />
            <a href="#beds" className={LINK} data-testid="landing-see-beds">
              See beds and prices <ArrowRight size={18} aria-hidden />
            </a>
          </div>
          <ul className="mt-6 grid grid-cols-1 gap-2 text-sm font-medium sm:flex sm:flex-wrap sm:gap-x-6" aria-label="What you get">
            {["Rent and bills in one price", MEALS_LINE, "Deposit goes straight to the owner"].filter(Boolean).map((t) => (
              <li key={t} className="inline-flex items-center gap-2">
                <CheckCircle size={18} weight="fill" className="shrink-0 text-brand" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </div>
        {heroPhoto ? (
          <div className="overflow-hidden rounded-3xl border border-line bg-brand-soft lg:col-span-5">
            <img src={heroPhoto} alt="A room at Mud Home Premium PG, Bunder" width={960} height={720} decoding="async" fetchPriority="high" className="aspect-[4/3] w-full object-cover" />
          </div>
        ) : null}
      </section>

      <section id="beds" className="mt-16 scroll-mt-24" aria-labelledby="beds-h" data-testid="landing-beds">
        <h2 id="beds-h" className="text-2xl font-semibold tracking-tight [text-wrap:balance] sm:text-3xl">
          {path === "/mud-home" ? "Every bed type at Mud Home" : "Live beds and prices"}
        </h2>
        <p className="mt-2 max-w-[680px] text-sm text-muted [text-wrap:pretty]">
          Monthly price covers {PRICE_COVERS}. Tap a bed for photos and a free request.
        </p>
        {beds.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-line bg-card p-6" data-testid="landing-empty">
            <p className="text-lg font-semibold [text-wrap:balance]">No beds are live right now</p>
            <p className="mt-2 text-sm text-muted [text-wrap:pretty]">Ask on WhatsApp and we will tell you as soon as one opens up.</p>
            <WhatsappButton label="Ask on WhatsApp" className="mt-4" />
          </div>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="landing-bed-list">
            {beds.map((b) => {
              const card = byId.get(b.id);
              const tier = tierOf(b.title);
              const chips = [
                ...(tier ? [{ icon: UsersThree, text: tier }] : []),
                ...(card?.vibes?.includes("AC") ? [{ icon: Snowflake, text: "AC" }] : []),
                ...(card?.genderPref && card.genderPref !== "ANY" ? [{ icon: null, text: genderLabel(card.genderPref) + " only" }] : []),
              ];
              return (
                <li key={b.id} data-testid="landing-bed">
                  <Link
                    to="/listing/$id"
                    params={{ id: b.id }}
                    className={"flex h-full flex-col gap-3 rounded-3xl border border-line bg-card p-2 transition-[transform,box-shadow] duration-300 hover:shadow-md active:scale-[0.98] " + EASE + " " + FOCUS}
                  >
                    <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-brand-soft">
                      {b.photo ? <img src={b.photo} alt={b.name} width={720} height={540} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : null}
                    </div>
                    <div className="flex flex-1 flex-col gap-2 px-2 pb-2">
                      <h3 className="text-base font-semibold [text-wrap:pretty]" data-testid="landing-bed-name">{b.name.charAt(0).toUpperCase() + b.name.slice(1)}</h3>
                      <p>
                        <span className="text-2xl font-semibold tabular-nums" data-testid="landing-bed-price">{inrText(b.rent)}</span>
                        <span className="text-sm text-muted"> / month</span>
                      </p>
                      {b.deposit > 0 ? <p className="text-sm text-muted">Deposit {inrText(b.deposit)}, paid to the owner</p> : null}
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
                      {MEALS_LINE ? (
                        <p className="inline-flex items-center gap-1 text-xs font-medium text-muted" data-testid="landing-bed-meals">
                          <ForkKnife size={14} aria-hidden /> {MEALS_LINE}
                        </p>
                      ) : null}
                      <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold text-brand">
                        See photos and request <ArrowRight size={16} aria-hidden />
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {path === "/pg-in-mangaluru" ? (
          <Link to="/search" search={SEARCH_MANGALURU} className={"mt-4 " + LINK} data-testid="landing-all-beds">
            See every live bed in Mangaluru <ArrowRight size={18} aria-hidden />
          </Link>
        ) : path !== "/mud-home" ? (
          <Link to="/mud-home" className={"mt-4 " + LINK}>
            More about Mud Home Premium PG <ArrowRight size={18} aria-hidden />
          </Link>
        ) : null}
      </section>

      <section className="mt-16" aria-label="Our promise">
        <TaglineReveal lines={["Rent and deposit go straight to the owner.", "No broker's month, ever."]} />
      </section>

      <section className="mt-16" aria-labelledby="pay-h" data-testid="landing-pay">
        <h2 id="pay-h" className="text-2xl font-semibold tracking-tight [text-wrap:balance] sm:text-3xl">What you pay</h2>
        <div className={"mt-4 grid gap-4" + (MEALS_LINE ? " md:grid-cols-2" : "")}>
          <article className="rounded-3xl border border-line bg-card p-6" data-testid="landing-fee">
            <Receipt size={28} weight="duotone" className="text-brand" aria-hidden />
            <h3 className="mt-2 text-xl font-semibold [text-wrap:balance]">{pay.title}</h3>
            <p className="mt-2 text-base text-muted [text-wrap:pretty]">{pay.renter}</p>
            <p className="mt-2 text-sm text-muted [text-wrap:pretty]">{pay.owner}</p>
            <Link to="/pricing" className={"mt-4 " + LINK + " text-sm"}>
              How pricing works <ArrowRight size={16} aria-hidden />
            </Link>
          </article>
          {MEALS_LINE ? (
            <article className="rounded-3xl border border-line bg-card p-6" data-testid="landing-meals">
              <ForkKnife size={28} weight="duotone" className="text-brand" aria-hidden />
              <h3 className="mt-2 text-xl font-semibold [text-wrap:balance]">{MEALS_LINE}</h3>
              <p className="mt-2 text-base text-muted [text-wrap:pretty]">{MEALS_SENTENCE}, together with rent and bills. No separate meal bill.</p>
            </article>
          ) : null}
        </div>
      </section>

      <section className="mt-16" aria-labelledby="where-h" data-testid="landing-landmarks">
        <h2 id="where-h" className="text-2xl font-semibold tracking-tight [text-wrap:balance] sm:text-3xl">Where it is</h2>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">
          {LANDMARKS.map(([k, v]) => (
            <li key={k} className="rounded-3xl border border-line bg-card p-4">
              <MapPin size={24} weight="duotone" className="text-brand" aria-hidden />
              <p className="mt-2 text-lg font-semibold">{k}</p>
              <p className="mt-1 text-sm text-muted [text-wrap:pretty]">{v}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16" aria-labelledby="faq-h" data-testid="landing-faq">
        <h2 id="faq-h" className="text-2xl font-semibold tracking-tight [text-wrap:balance] sm:text-3xl">Questions people ask</h2>
        <div className="mt-4 flex flex-col gap-2">
          {faq.map(([q, a]) => (
            <details key={q} className="group rounded-2xl border border-line bg-card p-4">
              <summary className={"cursor-pointer list-none rounded-lg text-base font-semibold [text-wrap:balance] " + FOCUS}>{q}</summary>
              <p className="mt-2 text-sm text-muted [text-wrap:pretty]">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-16 rounded-3xl border border-line bg-card p-6 sm:p-8" aria-labelledby="final-h">
        <h2 id="final-h" className="max-w-[680px] text-2xl font-semibold tracking-tight [text-wrap:balance] sm:text-3xl">
          Want to see a bed first?
        </h2>
        <p className="mt-2 max-w-[680px] text-base text-muted [text-wrap:pretty]">Ask on WhatsApp and we will set up a visit. No account needed to ask.</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <WhatsappButton label="Ask on WhatsApp" />
          <a href="#beds" className={LINK}>
            See beds and prices <ArrowRight size={18} aria-hidden />
          </a>
        </div>
      </section>
    </Shell>
  );
}
