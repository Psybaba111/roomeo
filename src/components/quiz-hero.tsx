import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { RoomieQuestion } from "@/components/roomie-question";
import { isComplete, ROOMIE_QUESTIONS, ROOMIE_TYPES, roomieTypeFor, type RoomieAnswers, type RoomieTypeKey } from "@/lib/roomsetu/roomie-quiz";
import { readRoomieDraft, vibeSearch, writeRoomieDraft } from "@/lib/roomsetu/roomie-draft";
import { trackQuiz } from "@/lib/roomsetu/track-quiz";
import { ROOMIE_TYPE_EVENT } from "@/components/waitlist-form";

const BEDS_SEARCH = (city: string) => ({ ...vibeSearch(city), sort: "recommended" });
const CONFETTI = Array.from({ length: 18 }, (_, i) => ["#c6f432", "#ff6aa9", "#ffcf5c", "#7ad7ff", "#ffffff"][i % 5]);

type Phase = { kind: "intro" } | { kind: "q"; i: number } | { kind: "won"; type: RoomieTypeKey };

/**
 * compact (homepage redesign, 12 Dec 2026): an optional secondary card below the live beds and How it works,
 * never the first screen. Same game, same tracking; only the frame and heading level change.
 *
 * Homepage hero when ROOMIE_QUIZ_ENABLED is on: the roomie quiz as a 2-minute game, played inline.
 * Works signed out (answers stay in this tab); sign-in + consent are only asked on /roomie-quiz to save.
 * "Just show me beds" is always on screen, so the quiz never stands between anyone and search.
 */
export function QuizHero({ city, waitlist = false, compact = false }: { city: string; waitlist?: boolean; compact?: boolean }) {
  const H = compact ? "h2" : "h1";
  const [phase, setPhase] = useState<Phase>({ kind: "intro" });
  const [answers, setAnswers] = useState<RoomieAnswers>({});

  useEffect(() => {
    const draft = readRoomieDraft();
    if (isComplete(draft)) {
      setAnswers(draft);
      setPhase({ kind: "won", type: roomieTypeFor(draft) });
    }
  }, []);

  function start() {
    trackQuiz("quiz_start", "home", city);
    setAnswers({});
    writeRoomieDraft({});
    setPhase({ kind: "q", i: 0 });
  }

  function pick(qi: number, optionId: string | null) {
    const q = ROOMIE_QUESTIONS[qi];
    const next = { ...answers };
    if (optionId) next[q.id] = optionId;
    else delete next[q.id];
    setAnswers(next);
    writeRoomieDraft(next);
    if (qi + 1 < ROOMIE_QUESTIONS.length) setPhase({ kind: "q", i: qi + 1 });
    else if (isComplete(next)) {
      trackQuiz("quiz_complete", "home", city);
      setPhase({ kind: "won", type: roomieTypeFor(next) });
      window.dispatchEvent(new Event(ROOMIE_TYPE_EVENT));
    } else setPhase({ kind: "q", i: ROOMIE_QUESTIONS.findIndex((x) => !x.optional && !next[x.id]) });
  }

  // Waitlist mode: search is hidden, so the escape hatch is the waitlist form further down the page.
  const skip = waitlist ? (
    <a
      href="#waitlist"
      className="inline-flex min-h-11 items-center gap-1 rounded-full px-1 text-base font-semibold text-white underline decoration-lime decoration-2 underline-offset-4 hover:text-lime"
      data-testid="hero-waitlist"
    >
      Skip the game, join the waitlist →
    </a>
  ) : (
    <Link
      to="/search"
      search={BEDS_SEARCH(city)}
      onClick={() => trackQuiz("quiz_skip", "home", city)}
      className="inline-flex min-h-11 items-center gap-1 rounded-full px-1 text-base font-semibold text-white underline decoration-lime decoration-2 underline-offset-4 hover:text-lime"
      data-testid="hero-skip"
    >
      Just show me beds →
    </Link>
  );

  return (
    <section
      className={compact ? "relative mt-12 overflow-hidden rounded-3xl bg-[#2a0a4a] p-6 text-white sm:p-8" : "relative left-1/2 w-screen -translate-x-1/2 overflow-hidden bg-[#2a0a4a] px-4 pb-12 pt-8 text-white"}
      data-testid="quiz-hero"
      data-variant={compact ? "card" : "hero"}
      aria-label={compact ? "Optional roomie type game" : undefined}
    >
      <div className={compact ? "relative max-w-xl" : "relative mx-auto max-w-xl"}>
        {phase.kind === "intro" ? (
          <div data-testid="quiz-hero-intro">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <span aria-hidden>🎮</span> {compact ? "Optional · " : ""}2-min game · no sign-up{city ? ` · ${city}` : ""}
            </p>
            <H className={compact ? "mt-4 text-3xl font-bold leading-tight tracking-tight [text-wrap:balance] sm:text-4xl" : "mt-4 text-[2.6rem] font-bold leading-[1.02] tracking-tight sm:text-6xl"}>
              What's your
              <br />
              <span className="text-lime">roomie type?</span>
            </H>
            <p className="mt-3 max-w-md text-base text-white/85">
              {waitlist
                ? "9 quick taps. Unlock one of 6 types, get a card to flex, and save your spot for beds you'd vibe in."
                : "9 quick taps. Unlock one of 6 types, see beds you'd vibe in, and get a card to flex."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2" aria-label="The six roomie types">
              {Object.values(ROOMIE_TYPES).map((t) => (
                <span key={t.key} className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: t.colors.bg, color: t.colors.ink, border: `1px solid ${t.colors.accent}` }}>
                  {t.emoji} {t.name}
                </span>
              ))}
            </div>
            {/* A real link, so a tap before hydration still lands on the full quiz page. */}
            <a
              href="/roomie-quiz"
              onClick={(e) => {
                e.preventDefault();
                start();
              }}
              className="mt-6 flex min-h-14 w-full items-center justify-center rounded-full bg-lime px-6 text-lg font-bold text-[#14111f] shadow-[0_6px_0_#7ea300] transition active:translate-y-1 active:shadow-[0_2px_0_#7ea300] motion-reduce:transition-none sm:w-auto"
              data-testid="hero-play"
            >
              Play · Q1 of 9 →
            </a>
            <div className="mt-3">{skip}</div>
            <p className="mt-4 text-xs text-white/70">Nothing's saved unless you choose to. Others only ever see a type, never your answers.</p>
          </div>
        ) : null}

        {phase.kind === "q" ? (
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-lime">Find your roomie type 🎮</p>
            <div className="mt-3 rounded-3xl bg-card p-5 text-ink shadow-xl">
              <RoomieQuestion i={phase.i} answers={answers} onPick={pick} onBack={() => setPhase(phase.i ? { kind: "q", i: phase.i - 1 } : { kind: "intro" })} />
            </div>
            <div className="mt-3 text-center">{skip}</div>
          </div>
        ) : null}

        {phase.kind === "won" ? <Won type={phase.type} city={city} onReplay={start} skip={skip} waitlist={waitlist} compact={compact} /> : null}
      </div>
    </section>
  );
}

function Won({ type, city, onReplay, skip, waitlist, compact = false }: { type: RoomieTypeKey; city: string; onReplay: () => void; skip: ReactNode; waitlist: boolean; compact?: boolean }) {
  const t = ROOMIE_TYPES[type];
  const H = compact ? "h2" : "h1";
  return (
    <div className="relative" data-testid="quiz-hero-won">
      <div className="pointer-events-none absolute inset-x-0 -top-6 z-20 h-72 overflow-hidden motion-reduce:hidden" aria-hidden>
        {CONFETTI.map((c, i) => (
          <span key={i} className="roomie-confetti absolute top-0 h-4 w-2.5 rounded-sm" style={{ left: `${3 + i * 5.4}%`, background: c, animationDelay: `${(i % 6) * 60}ms`, animationDuration: `${1000 + (i % 4) * 180}ms` }} />
        ))}
      </div>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-lime">🏆 Unlocked · 9 of 9</p>
      <div className="roomie-pop mt-3 rounded-3xl p-5 shadow-xl" style={{ background: t.colors.bg, color: t.colors.ink, border: `2px solid ${t.colors.accent}` }}>
        <p className="text-5xl" aria-hidden>
          {t.emoji}
        </p>
        <H className="mt-2 text-3xl font-bold leading-tight">You're a {t.name}</H>
        <p className="mt-1 font-semibold" style={{ color: t.colors.accent }}>
          {t.tagline}
        </p>
        <p className="mt-2 text-sm opacity-90">{t.blurb}</p>
      </div>
      {waitlist ? (
        <>
          <a
            href="#waitlist"
            className="mt-5 flex min-h-14 w-full items-center justify-center rounded-full bg-lime px-6 text-center text-lg font-bold text-[#14111f] shadow-[0_6px_0_#7ea300] transition active:translate-y-1 motion-reduce:transition-none"
            data-testid="hero-join-waitlist"
          >
            Join the waitlist as a {t.name} →
          </a>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link to="/roomie-quiz" className="flex min-h-12 items-center justify-center rounded-full bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25" data-testid="hero-share-card">
              Story card 📲
            </Link>
            <button type="button" onClick={onReplay} className="min-h-12 rounded-full bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25">
              Play again
            </button>
          </div>
          <p className="mt-3 text-xs text-white/70">Beds open soon. Your type is saved with your waitlist spot, so we can match you first.</p>
        </>
      ) : (
        <>
        <Link
          to="/search"
          search={vibeSearch(city)}
          onClick={() => trackQuiz("result_to_search", "home", city)}
          className="mt-5 flex min-h-14 w-full items-center justify-center rounded-full bg-lime px-6 text-lg font-bold text-[#14111f] shadow-[0_6px_0_#7ea300] transition active:translate-y-1 motion-reduce:transition-none"
          data-testid="hero-to-search"
        >
          Beds by Vibe match →
        </Link>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link to="/roomie-quiz" className="flex min-h-12 items-center justify-center rounded-full bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25" data-testid="hero-share-card">
            Story card + save 📲
          </Link>
          <button type="button" onClick={onReplay} className="min-h-12 rounded-full bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25">
            Play again
          </button>
        </div>
        <p className="mt-3 text-xs text-white/70">Vibe match needs your type saved (sign in, 1 tap). Until then you'll see all beds.</p>
        </>
      )}
      {waitlist ? null : <div className="mt-2">{skip}</div>}
    </div>
  );
}
