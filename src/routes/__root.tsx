import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import appCss from "../styles.css?url";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { SHARE_DESCRIPTION } from "@/lib/seo";
import { NotFoundPage } from "@/components/not-found";
import { Ga4Analytics } from "@/components/ga4-analytics";
import { ConsentBanner } from "@/components/consent-banner";
import { FunnelTracking } from "@/components/funnel-tracking";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "roomeo · spare PG beds for working professionals" },
      { name: "description", content: SHARE_DESCRIPTION },
      { name: "theme-color", content: "var(--color-brand)" },
    ],
    scripts: [{ children: THEME_INIT_SCRIPT }],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icons/icon-192.png" },
      { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
    ],
  }),
  notFoundComponent: NotFoundPage,
  component: () => (
    <html lang="en" className="antialiased" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <Ga4Analytics />
        <ConsentBanner />
        <AuthProvider>
          <FunnelTracking />
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
