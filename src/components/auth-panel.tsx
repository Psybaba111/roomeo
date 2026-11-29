import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { authClient, signIn } from "@/lib/auth/client";
import { currentUtm, queueEventForNextPage } from "@/lib/analytics/client";
import { saveSignupUtm } from "@/lib/analytics/attribution-api";
import { useSignInProviders } from "@/lib/auth/use-sign-in-providers";
import { listCities } from "@/lib/roomsetu/public-api";
import { control } from "@/components/cards";
import { errText, safeNext } from "@/lib/ui-text";


const BEARER_KEY = "grok-auth.bearer-token";

async function remember(token?: string | null) {
  if (!token) return;
  sessionStorage.setItem(BEARER_KEY, token);
  await authClient.getSession();
}

export function AuthPanel({ mode }: { mode: "login" | "register" }) {
  const providers = useSignInProviders();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mobile, setMobile] = useState("");
  const [city, setCity] = useState("Mangaluru");
  const [intent, setIntent] = useState("BOTH");
  const [cities, setCities] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const picked = sessionStorage.getItem("roomsetu-intent");
    if (picked === "LOOKING" || picked === "OFFERING" || picked === "BOTH") setIntent(picked);
    void listCities()
      .then((rows) => setCities(rows.map((r) => r.name)))
      .catch(() => undefined);
  }, []);

  async function finish() {
    const raw = sessionStorage.getItem("roomsetu-next");
    // No explicit target: land on /inbox (owners stay, everyone else bounces to /dashboard).
    const next = raw ? safeNext(raw) : "/inbox";
    sessionStorage.removeItem("roomsetu-next");
    window.location.assign(next);
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-display text-4xl">{mode === "login" ? "Welcome back" : "Let's find your bed 🛏️"}</h1>
      <p className="mt-2 text-muted">
        {mode === "login" ? "Use email, Google, or X." : "Takes a minute. Real spare beds, no broker's month."}
      </p>
      <form
        className="mt-6 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          void (async () => {
            try {
              if (mode === "register") {
                const result = await authClient.signUp.email({ email, password, name });
                if (result.error) throw new Error(result.error.message || "Could not create the account");
                await remember((result.data as { token?: string } | null)?.token);
                sessionStorage.setItem("roomsetu-extra", JSON.stringify({ mobile, city, intent }));
                sessionStorage.removeItem("roomsetu-intent");
                // finish() does a full page load, which would drop GA's batched hit: the next page sends it.
                queueEventForNextPage("sign_up", { method: "email", city: city.trim() });
                // Wait briefly so the page load doesn't cancel the UTM save (never blocks sign-up for more than 1.5 s).
                await Promise.race([saveSignupUtm({ data: currentUtm() }).catch(() => undefined), new Promise((r) => setTimeout(r, 1500))]);
              } else {
                const result = await authClient.signIn.email({ email, password });
                if (result.error) throw new Error(result.error.message || "Could not sign in");
                await remember((result.data as { token?: string } | null)?.token);
              }
              await finish();
            } catch (err) {
              setError(errText(err));
              setBusy(false);
            }
          })();
        }}
      >
        {mode === "register" ? (
          <>
            <input className={control} placeholder="Your name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
            <input className={control} placeholder="Mobile (10 digits)" type="tel" inputMode="numeric" autoComplete="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} required />
            <input className={control} list="signup-cities" placeholder="Your city" aria-label="City" maxLength={60} value={city} onChange={(e) => setCity(e.target.value)} />
            <datalist id="signup-cities">
              {cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <select className={control} aria-label="I am" value={intent} onChange={(e) => setIntent(e.target.value)}>
              <option value="LOOKING">Looking for a room</option>
              <option value="OFFERING">Offering a room</option>
              <option value="BOTH">Both</option>
            </select>
          </>
        ) : null}
        <input className={control} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={control} type="password" placeholder="Password (8+ characters)" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <button type="submit" disabled={busy} className="h-12 w-full rounded-full bg-brand font-semibold text-card disabled:opacity-60">
          {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
        </button>
      </form>
      {providers.length ? <div className="my-4 text-center text-sm text-muted">or</div> : null}
      <div className="space-y-2">
        {providers.map((p) => (
          <button
            key={p.id}
            type="button"
            className="h-12 w-full rounded-full border border-line bg-card font-semibold"
            onClick={() => {
              // Keep the owner's place: /list-your-bed (or a listing) sets roomsetu-next before sending them here.
              const raw = sessionStorage.getItem("roomsetu-next");
              const next = raw ? safeNext(raw) : "/inbox";
              void signIn(p.id, { callbackURL: next, errorCallbackURL: mode === "login" ? "/login" : "/register" }).catch((err) => setError(errText(err)));
            }}
          >
            Continue with {p.label}
          </button>
        ))}
      </div>
      {mode === "register" ? (
        <p className="mt-6 text-sm text-muted">
          Operators are added by the Roomeo team. Nobody becomes an operator just by signing up.
        </p>
      ) : null}
      <p className={`${mode === "register" ? "mt-2" : "mt-6"} text-sm text-muted`}>
        {mode === "login" ? (
          <>
            New here? <Link to="/register" className="font-semibold text-brand">Create an account</Link>
          </>
        ) : (
          <>
            Already have one? <Link to="/login" className="font-semibold text-brand">Sign in</Link>
          </>
        )}
      </p>
      <p className="mt-4 text-xs text-muted" data-testid="auth-legal">
        By continuing you agree to our <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy policy</Link>.
      </p>
    </div>
  );
}
