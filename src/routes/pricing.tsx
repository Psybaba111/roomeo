import { CalendarCheck, ChatCircleDots, HandCoins, Receipt, ShieldCheck, VideoCamera } from "@phosphor-icons/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead, pricingDescription } from "@/lib/seo";
import { Shell } from "@/components/shell";
import { TaglineReveal } from "@/components/tagline-reveal";
import { btnPrimary, btnSecondary, card } from "@/components/ui-tokens";
import { TRIAL_CREDIT_WINDOW_DAYS, TRIAL_FEE_INR, TRIAL_MAX_NIGHTS, TRIAL_MIN_NIGHTS, trialFeeBreakdown } from "@/lib/roomsetu/trial-nights";
import { asFeeView, pricingCopy, pricingTrialCreditBullet } from "@/lib/roomsetu/fee-copy";
import { getFeeView } from "@/lib/roomsetu/pricing-api";

const tf = trialFeeBreakdown();

const TRIAL = { feeInr: TRIAL_FEE_INR, windowDays: TRIAL_CREDIT_WINDOW_DAYS };

export const Route = createFileRoute("/pricing")({
  loader: () => getFeeView(),
  head: ({ loaderData }) =>
    pageHead(pricingCopy(asFeeView(loaderData), TRIAL).headTitle, {
      description: pricingDescription(asFeeView(loaderData)),
      path: "/pricing",
    }),
  component: Pricing,
});

const EMPTY_SEARCH = { city: "", locality: "", maxRent: "", roomType: "", furnished: "", gender: "", food: "", kind: "", sort: "recommended", q: "", availableBy: "" };

const TRUST_PROMISES: { icon: React.ReactNode; title: string; body: string }[] = [
  { icon: <CalendarCheck size={24} aria-hidden="true" />, title: "Dated photos", body: "Every photo shows when it was uploaded. No 2019 pics of a room that looks nothing like that now." },
  { icon: <VideoCamera size={24} aria-hidden="true" />, title: "Video tours", body: "Owners can add a walk-through video, so you see the actual room before you visit." },
  { icon: <Receipt size={24} aria-hidden="true" />, title: "One clear price", body: "Rent + wifi + power in one monthly number, with what's included spelled out. Each bed says whether meals are included: Mud Home includes 3 meals a day." },
  { icon: <HandCoins size={24} aria-hidden="true" />, title: "Deposit shown, never held", body: "The deposit is on the listing before you pay a rupee. You pay it directly to the owner. Roomeo never holds it." },
];

function Pricing() {
  const fee = asFeeView(Route.useLoaderData());
  const copy = pricingCopy(fee, TRIAL);
  const creditBullet = pricingTrialCreditBullet(fee, TRIAL_FEE_INR, TRIAL_CREDIT_WINDOW_DAYS);
  const [costFaq, ...feeFaqs] = copy.faq;
  const faq: [string, string][] = [
    costFaq,
    ["Do I pay to message an owner?", "No. Verify your phone once (keeps bots and spam out) and message as many owners as you want."],
    ["Does Roomeo hold my deposit?", "No. Roomeo shows the deposit on the listing, but you pay it directly to the owner. Roomeo never holds or refunds deposits, and never takes a cut of rent."],
    ...feeFaqs.filter(([q]) => !q.startsWith("Why ")),
    ["Is food included at Mud Home Premium PG?", "Yes. 3 meals a day are included in every bed price, together with rent + bills: ₹5,999 (6-sharing), ₹6,999 (4-sharing), ₹7,999 (3-sharing) or ₹8,999 (2-sharing) per bed per month. AC beds for working men on MPT Road, Bunder."],
    ...feeFaqs.filter(([q]) => q.startsWith("Why ")),
    ["What if the owner doesn't return my deposit?", "The deposit is between you and the owner. Report the owner from the listing and repeat offenders get removed."],
  ];
  return (
    <Shell>
      <section className="pt-16 pb-12 text-center">
        <p className="text-sm font-semibold text-brand">Pricing</p>
        <h1 className="mx-auto mt-4 max-w-[680px] bg-gradient-to-r from-[#000000] to-[#666666] bg-clip-text text-4xl font-semibold tracking-tight text-transparent [text-wrap:balance] md:text-5xl dark:from-[#FFFFFF] dark:to-[#9B9B9B]">
          {copy.h1}
        </h1>
        <p className="mx-auto mt-4 max-w-[680px] text-lg text-muted [text-wrap:pretty]">
          {copy.sub}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <Link to="/search" search={EMPTY_SEARCH} className={btnPrimary} data-testid="pricing-cta">
            Find a bed
          </Link>
          <Link to="/create-listing" className={btnSecondary}>
            List your bed
          </Link>
        </div>
      </section>

      <section aria-labelledby="free-h" className="py-12">
        <h2 id="free-h" className="text-3xl font-semibold tracking-tight [text-wrap:balance]">What it costs</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2" data-testid="free-plans">
          <div className={card} data-testid="plan">
            <p className="flex items-center gap-2 text-base font-semibold"><ChatCircleDots size={24} aria-hidden="true" /> Renters</p>
            <p className="mt-4 text-4xl font-semibold tabular-nums">{copy.planPrice}</p>
            <p className="mt-1 text-sm text-muted">{copy.planNote}</p>
            <ul className="mt-4 space-y-2 text-sm">
              <li>Search, map and listing pages</li>
              <li>Unlimited owner chats after a quick phone check</li>
              <li>Save beds, apply, find a squad</li>
            </ul>
          </div>
          <div className={card} data-testid="plan">
            <p className="flex items-center gap-2 text-base font-semibold"><ShieldCheck size={24} aria-hidden="true" /> Owners</p>
            <p className="mt-4 text-4xl font-semibold tabular-nums">{copy.planPrice}</p>
            <p className="mt-1 text-sm text-muted">{copy.planNote}</p>
            <ul className="mt-4 space-y-2 text-sm">
              <li>List every bed free</li>
              <li>Free ID check and Verified badge</li>
              <li>Chats only from phone-verified renters</li>
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="trial-h" className="py-12" data-testid="pricing-trial">
        <h2 id="trial-h" className="text-3xl font-semibold tracking-tight [text-wrap:balance]">Try a bed first: trial nights</h2>
        <div className={`${card} mt-6`}>
          <p className="text-4xl font-semibold tabular-nums">₹{TRIAL_FEE_INR} per booking</p>
          <p className="mt-1 text-sm text-muted">GST included (₹{tf.base.toFixed(2)} + ₹{tf.gst.toFixed(2)} GST), once per booking, not per night</p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm">
            <li>Owners choose to offer it. Look for "Try a trial night" on the room page.</li>
            <li>Stay {TRIAL_MIN_NIGHTS} to {TRIAL_MAX_NIGHTS} nights at the owner's nightly price, paid directly to the owner. Roomeo never holds it.</li>
            <li>Pay the ₹{TRIAL_FEE_INR} by UPI and enter the UTR. Your trial is confirmed once Roomeo approves the payment. The ₹{TRIAL_FEE_INR} is non-refundable.</li>
            <li>Carry a photo ID. The owner checks it when you arrive.</li>
            {creditBullet ? <li>{creditBullet}</li> : <li>After your trial, pay your monthly rent straight to the owner.</li>}
          </ul>
        </div>
      </section>

      <TaglineReveal id="tagline" lines={copy.tagline} />

      <section aria-labelledby="trust-h" className="py-12">
        <h2 id="trust-h" className="text-3xl font-semibold tracking-tight">The Roomeo trust kit</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-3" data-testid="trust-kit">
          {TRUST_PROMISES.map((t) => (
            <li key={t.title} className={card}>
              <p className="flex items-center gap-2 text-lg font-semibold">{t.icon} {t.title}</p>
              <p className="mt-2 text-sm text-muted [text-wrap:pretty]">{t.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="faq-h" className="py-12">
        <h2 id="faq-h" className="text-3xl font-semibold tracking-tight">Questions</h2>
        <div className="mt-8 space-y-2">
          {faq.map(([q, a]) => (
            <details key={q} className={card}>
              <summary className="cursor-pointer text-base font-semibold">{q}</summary>
              <p className="mt-2 text-sm text-muted [text-wrap:pretty]">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </Shell>
  );
}
