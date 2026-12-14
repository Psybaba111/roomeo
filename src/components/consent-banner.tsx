import { useEffect, useState } from "react";
import { buildTrackingEnv, trackingConfig } from "@/lib/analytics/config";
import { CONSENT_EVENT, CONSENT_OPEN_EVENT, readConsent, shouldShowBanner, writeConsent, type ConsentChoice } from "@/lib/analytics/consent";
import { btnSmall } from "@/components/ui-tokens";

const btnSolid = (bg: string) => btnSmall.replace("border border-line bg-card", `${bg} text-card`);

/**
 * Cookie choice (DPDP-style). Client-only: renders nothing on the server or where no tracker would run
 * (localhost, dev builds), so it never shifts layout or blocks first paint. "Cookie settings" in the footer reopens it.
 * 14 Dec 2026: a compact one line bar ("OK" = Accept, "Settings" opens the same Reject / Accept choice), so on a
 * 390px phone it never covers the bottom nav or the main CTA. Nothing is tracked until a choice is made, and what
 * each choice stores and sends is unchanged. Reject (essential only) is one tap inside Settings.
 */
export function ConsentBanner() {
  const [open, setOpen] = useState(false);
  const [tracked, setTracked] = useState(false);
  const [settings, setSettings] = useState(false);
  useEffect(() => {
    const cfg = trackingConfig(buildTrackingEnv(), window.location.hostname);
    const on = Boolean(cfg.ga || cfg.pixel);
    setTracked(on);
    let rec = null;
    try {
      rec = readConsent(window.localStorage);
    } catch {
      /* storage blocked */
    }
    setOpen(shouldShowBanner(cfg, rec));
    const reopen = () => setOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, []);
  if (!open) return null;
  const choose = (choice: ConsentChoice) => {
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      /* blocked */
    }
    const rec = writeConsent(storage, choice);
    window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: rec }));
    setOpen(false);
  };
  return (
    <div
      role="dialog"
      aria-label="Cookie choice"
      data-testid="consent-banner"
      className="consent-bar fixed inset-x-2 z-[45] mx-auto max-w-xl rounded-2xl border border-line bg-card px-3 py-2 shadow-lg"
    >
      {/* Compact one line bar at 390px (14 Dec 2026): it sits above the bottom nav and any sticky request bar. */}
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-xs text-ink [text-wrap:pretty]">
          {tracked ? "Analytics cookies only if you tap OK." : "Essential cookies keep you signed in."}
        </p>
        <button
          type="button"
          className={btnSmall + " h-10 shrink-0 px-3"}
          aria-expanded={settings}
          aria-controls="consent-settings"
          data-testid="consent-settings"
          onClick={() => setSettings((v) => !v)}
        >
          Settings
        </button>
        <button type="button" className={btnSolid("bg-brand") + " h-10 shrink-0 px-4"} data-testid="consent-accept" onClick={() => choose("granted")}>
          OK
        </button>
      </div>
      {settings ? (
        <div id="consent-settings" className="mt-2 border-t border-line pt-2" data-testid="consent-settings-panel">
          <p className="text-xs text-muted [text-wrap:pretty]">
            Essential ones keep you signed in.{tracked ? " Analytics cookies only if you Accept." : ""} No ad tracking without it. Change it any time in Cookie settings.{" "}
            <a href="/privacy#cookies" className="font-semibold text-brand underline-offset-4 hover:underline">
              Privacy
            </a>
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" className={btnSolid("bg-ink")} data-testid="consent-reject" onClick={() => choose("denied")}>
              Reject (essential only)
            </button>
            <button type="button" className={btnSolid("bg-brand")} data-testid="consent-accept-full" onClick={() => choose("granted")}>
              Accept
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Footer link that reopens the banner. */
export function CookieSettingsLink({ className = "" }: { className?: string }) {
  return (
    <button type="button" className={`hover:underline ${className}`} data-testid="cookie-settings" onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}>
      Cookie settings
    </button>
  );
}
