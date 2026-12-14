import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { CookieSettingsLink } from "@/components/consent-banner";
import { Link, useRouterState } from "@tanstack/react-router";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { BookmarkSimple as Bookmark, CaretDown, House as Home, List, ChatCircle as MessageCircle, MagnifyingGlass as Search, Tray, UserCircle as UserRound, X } from "@phosphor-icons/react";
import { SignedIn, SignedOut } from "@/lib/auth/gates";
import { authEnabled, signOut } from "@/lib/auth/client";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import { ThemeToggle } from "@/components/theme-toggle";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getInboxSummary } from "@/lib/roomsetu/owner-inbox-api";
import { inboxBadgeLabel } from "@/lib/roomsetu/owner-inbox";
import { adminGateCheck } from "@/lib/roomsetu/admin-gate-api";
import { asFeeView } from "@/lib/roomsetu/fee-copy";
import { primaryNav, type NavItem } from "@/lib/roomsetu/home-redesign";
import { sendLead } from "@/lib/analytics/ga4";
import { WhatsappFab, type WaListing } from "@/components/whatsapp-cta";
import { isPublicPath } from "@/lib/roomsetu/whatsapp";

/** Owner flag + badge for the nav. Quietly off when signed out or on error. */
function useOwnerInbox(path: string) {
  const { user } = useCurrentUserState();
  const [state, setState] = useState({ isOwner: false, badge: 0 });
  useEffect(() => {
    if (!user) {
      setState({ isOwner: false, badge: 0 });
      return;
    }
    let live = true;
    const pull = () =>
      void getInboxSummary()
        .then((s) => live && setState({ isOwner: s.isOwner, badge: s.badge }))
        .catch(() => undefined);
    pull();
    const t = setInterval(pull, 30000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [user, path]);
  return state;
}

/** Operators see "Operator desk" in the account menu. Asked once per signed-in session; quietly false on error. */
function useIsOperator() {
  const { user } = useCurrentUserState();
  const [isOperator, setIsOperator] = useState(false);
  useEffect(() => {
    if (!user) {
      setIsOperator(false);
      return;
    }
    let live = true;
    void adminGateCheck()
      .then((r) => live && setIsOperator(r.to === null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [user]);
  return isOperator;
}

const EMPTY_SEARCH = {
  city: "",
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

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-card";
const PRESS = "active:scale-[0.98]";

const tab = (active: boolean) =>
  "flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold " + (active ? "text-brand" : "text-ink");

function isActive(item: NavItem, path: string) {
  if (item.key === "beds") return path.startsWith("/search");
  if (item.key === "list") return path.startsWith("/list-your-bed") || path.startsWith("/create-listing");
  return path.startsWith("/pricing");
}

function NavLink({ item, path, className, style, onClick }: { item: NavItem; path: string; className: string; style?: CSSProperties; onClick?: () => void }) {
  const active = isActive(item, path);
  const common = { className, style, onClick, "aria-current": active ? ("page" as const) : undefined, "data-testid": "nav-" + item.key };
  if (item.to === "/search") return <Link to="/search" search={EMPTY_SEARCH} {...common}>{item.label}</Link>;
  return <Link to={item.to} {...common}>{item.label}</Link>;
}

const subscribeToNothing = () => () => {};

/** Account destinations, shared by the desktop menu and the mobile panel. Squads lives here, not in the primary nav. */
function accountLinks(isOperator: boolean) {
  return [
    { label: "Dashboard", to: "/dashboard" as const },
    { label: "Messages", to: "/messages" as const },
    { label: "Saved beds", to: "/saved" as const },
    { label: "Profile", to: "/profile" as const },
    { label: "Squads", to: "/squads" as const },
    ...(isOperator ? [{ label: "Operator desk", to: "/admin" as const }] : []),
  ];
}

function useSignOut() {
  const gateSession = useSyncExternalStore(subscribeToNothing, hasGateSessionMarker, () => false);
  const [signingOut, setSigningOut] = useState(false);
  const canSignOut = authEnabled && !gateSession;
  const run = () => {
    setSigningOut(true);
    void signOut().catch(() => setSigningOut(false));
  };
  return { canSignOut, signingOut, run };
}

function AccountMenu({ isOperator }: { isOperator: boolean }) {
  const { user } = useCurrentUserState();
  const out = useSignOut();
  if (!user) return null;
  const label = user.displayName ?? user.primaryEmail ?? "Account";
  const item = "flex h-10 cursor-pointer select-none items-center rounded-lg px-3 text-sm font-medium outline-none transition-colors duration-200 data-[highlighted]:bg-paper";
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={"inline-flex h-10 items-center gap-2 rounded-full border border-line bg-card pl-1 pr-3 text-sm font-semibold transition-transform duration-300 " + EASE + " " + FOCUS + " " + PRESS}
        data-testid="account-menu"
        aria-label={"Account menu for " + label}
      >
        {user.profileImageUrl ? (
          <img src={user.profileImageUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
        ) : (
          <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-deep" aria-hidden>
            {label.charAt(0).toUpperCase()}
          </span>
        )}
        <span className="max-w-32 truncate">{label}</span>
        <CaretDown size={14} aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className="z-50 min-w-52 rounded-2xl border border-line bg-card p-2 text-ink shadow-xl">
          {accountLinks(isOperator).map((l) => (
            <DropdownMenu.Item key={l.to} asChild>
              {l.to === "/messages" ? (
                <Link to="/messages" search={{ thread: "" }} className={item}>{l.label}</Link>
              ) : (
                <Link to={l.to} className={item}>{l.label}</Link>
              )}
            </DropdownMenu.Item>
          ))}
          {out.canSignOut ? (
            <>
              <DropdownMenu.Separator className="my-2 h-px bg-line" />
              <DropdownMenu.Item className={item} disabled={out.signingOut} onSelect={out.run}>
                {out.signingOut ? "Signing out…" : "Sign out"}
              </DropdownMenu.Item>
            </>
          ) : null}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Full height mobile panel. Links rise 24px and fade in reading order, 60ms apart, capped at 400ms. */
function MobileMenu({ open, onClose, items, path, isOperator }: { open: boolean; onClose: () => void; items: NavItem[]; path: string; isOperator: boolean }) {
  const { user } = useCurrentUserState();
  const out = useSignOut();
  const panel = useRef<HTMLDivElement>(null);
  // Mount first, then switch to the entered state on the next frame so the links can animate in.
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (!open) {
      setEntered(false);
      return;
    }
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    panel.current?.querySelector<HTMLElement>("a,button")?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  const extra = user ? accountLinks(isOperator) : [];
  const delay = (i: number) => ({ transitionDelay: entered ? Math.min(i * 60, 400) + "ms" : "0ms" });
  const rise = "transition-[transform,opacity] duration-500 " + EASE + " motion-reduce:translate-y-0 motion-reduce:transition-opacity " + (entered ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0");
  const big = "flex min-h-14 items-center rounded-2xl px-4 text-2xl font-semibold transition-colors duration-200 hover:bg-paper aria-[current=page]:text-brand " + FOCUS + " " + rise;
  const small = "flex min-h-12 items-center rounded-2xl px-4 text-base font-medium text-muted transition-colors duration-200 hover:bg-paper hover:text-ink " + FOCUS + " " + rise;
  return (
    <div
      id="mobile-menu"
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      hidden={!open}
      className="fixed inset-0 z-50 overflow-y-auto bg-card/95 px-4 pb-8 pt-20 backdrop-blur-xl md:hidden"
      data-testid="mobile-menu"
    >
      <nav aria-label="Menu links">
        <ul className="flex flex-col gap-2">
          {items.map((it, i) => (
            <li key={it.key}>
              <NavLink item={it} path={path} className={big} style={delay(i)} onClick={onClose} />
            </li>
          ))}
        </ul>
        <div className="my-4 h-px bg-line" />
        <ul className="flex flex-col gap-1">
          {extra.map((l, i) => (
            <li key={l.to}>
              {l.to === "/messages" ? (
                <Link to="/messages" search={{ thread: "" }} className={small} style={delay(items.length + i)} onClick={onClose}>{l.label}</Link>
              ) : (
                <Link to={l.to} className={small} style={delay(items.length + i)} onClick={onClose}>{l.label}</Link>
              )}
            </li>
          ))}
          {user ? (
            out.canSignOut ? (
              <li>
                <button type="button" disabled={out.signingOut} onClick={out.run} className={small + " w-full text-left disabled:opacity-40"} style={delay(items.length + extra.length)}>
                  {out.signingOut ? "Signing out…" : "Sign out"}
                </button>
              </li>
            ) : null
          ) : (
            <li>
              <Link to="/login" className={small} style={delay(items.length)} onClick={onClose}>Sign in</Link>
            </li>
          )}
        </ul>
      </nav>
    </div>
  );
}

/** `whatsapp`: the bed this page is about, so the sticky "Ask on WhatsApp" button names it in the prefilled message. */
export function Shell({ children, whatsapp = null }: { children: ReactNode; whatsapp?: WaListing | null }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const rootFee = useRouterState({ select: (s) => s.matches.find((m) => m.routeId === "__root__")?.loaderData });
  const items = primaryNav(asFeeView(rootFee));
  const owner = useOwnerInbox(path);
  const isOperator = useIsOperator();
  const badge = inboxBadgeLabel(owner.badge);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [path]);
  const pill = "inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition-[transform,opacity] duration-300 " + EASE + " " + FOCUS + " " + PRESS;
  const navLink = "rounded-full px-3 py-2 text-sm font-semibold text-ink transition-colors duration-200 hover:bg-paper hover:text-brand aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand-deep " + FOCUS;
  return (
    <div className="min-h-screen overflow-x-hidden bg-paper text-ink">
      <a href="#main" className="sr-only z-[60] rounded-full bg-ink px-4 py-2 text-sm font-semibold text-card focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <header className="sticky top-0 z-[55] px-2 pt-2 sm:px-4" data-testid="site-header">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 rounded-full border border-line bg-card/85 pl-4 pr-2 shadow-sm backdrop-blur-md">
          <Link to="/" className={"rounded-full font-display text-xl font-bold tracking-tight text-brand " + FOCUS} aria-label="roomeo home">
            roomeo
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex" data-testid="primary-nav">
            {items.map((it) => (
              <NavLink key={it.key} item={it} path={path} className={navLink} />
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex">
              <ThemeToggle />
            </span>
            <SignedOut>
              <Link to="/login" className={pill + " bg-ink text-card hover:opacity-90"} data-testid="nav-sign-in">
                Sign in
              </Link>
            </SignedOut>
            <SignedIn>
              {owner.isOwner ? (
                <Link to="/inbox" className={pill + " border border-line bg-card hover:opacity-80"} data-testid="nav-header-inbox">
                  Inbox{badge ? " · " + badge : ""}
                </Link>
              ) : null}
              <span className="hidden md:inline-flex">
                <AccountMenu isOperator={isOperator} />
              </span>
            </SignedIn>
            <button
              type="button"
              className={"relative grid h-10 w-10 place-items-center rounded-full border border-line bg-card md:hidden " + FOCUS + " " + PRESS}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((v) => !v)}
              data-testid="menu-toggle"
            >
              <List size={20} aria-hidden className={"absolute transition-[transform,opacity] duration-300 " + EASE + " " + (menuOpen ? "rotate-90 opacity-0" : "rotate-0 opacity-100")} />
              <X size={20} aria-hidden className={"absolute transition-[transform,opacity] duration-300 " + EASE + " " + (menuOpen ? "rotate-0 opacity-100" : "-rotate-90 opacity-0")} />
            </button>
          </div>
        </div>
      </header>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} items={items} path={path} isOperator={isOperator} />
      <main id="main" className="mx-auto max-w-6xl px-4 pb-6 pt-0 md:pb-6">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-28 pt-4 text-xs text-muted md:pb-10" data-testid="site-footer">
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <Link to="/privacy" className="hover:underline">Privacy</Link>
          <Link to="/terms" className="hover:underline">Terms</Link>
          <Link to="/refund-policy" className="hover:underline" data-testid="footer-refund-policy">Refund policy</Link>
          <Link to="/pricing" className="hover:underline">Pricing</Link>
          <Link to="/squads" className="hover:underline" data-testid="footer-squads">Squads</Link>
          <CookieSettingsLink />
          <a
            href="https://wa.me/919380219117"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
            data-testid="footer-whatsapp"
            onClick={() => sendLead("whatsapp", { type: "footer" })}
          >
            WhatsApp us: +91 93802 19117
          </a>
          <span>© 2026 Athiti Hospitality Services Pvt Ltd</span>
        </p>
      </footer>
      {isPublicPath(path) && !menuOpen ? <WhatsappFab listing={whatsapp} /> : null}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur md:hidden"
        data-testid="bottom-nav"
      >
        <ul className="grid grid-cols-5">
          <li>
            <Link to="/" className={tab(path === "/")}>
              <Home className="h-5 w-5" aria-hidden />
              Home
            </Link>
          </li>
          <li>
            <Link to="/search" search={EMPTY_SEARCH} className={tab(path.startsWith("/search"))}>
              <Search className="h-5 w-5" aria-hidden />
              Beds
            </Link>
          </li>
          <li>
            <Link to="/messages" search={{ thread: "" }} className={tab(path.startsWith("/messages"))}>
              <MessageCircle className="h-5 w-5" aria-hidden />
              Messages
            </Link>
          </li>
          <li>
            {owner.isOwner ? (
              <Link to="/inbox" className={tab(path.startsWith("/inbox"))} data-testid="nav-inbox">
                <span className="relative">
                  <Tray className="h-5 w-5" aria-hidden />
                  {badge ? (
                    <span
                      className="absolute -right-3 -top-2 min-w-5 rounded-full bg-brand px-1 text-center text-xs leading-5 text-card"
                      data-testid="inbox-badge"
                      aria-label={badge + " things waiting"}
                    >
                      {badge}
                    </span>
                  ) : null}
                </span>
                Inbox
              </Link>
            ) : (
              <Link to="/saved" className={tab(path.startsWith("/saved"))}>
                <Bookmark className="h-5 w-5" aria-hidden />
                Saved
              </Link>
            )}
          </li>
          <li>
            <Link to="/profile" className={tab(path.startsWith("/profile"))}>
              <UserRound className="h-5 w-5" aria-hidden />
              Profile
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}
