import type { SitemapPage } from "../seo.ts";
import { citySearchPaths } from "./cities.ts";
import { LANDING_PATHS } from "./mud-home.ts";

/** Static pages in the sitemap (no Bengaluru search page while it is parked). Landing pages get a lastmod. */
export function sitemapPages(landingLastmod: string): SitemapPage[] {
  return [
    "/",
    "/search",
    ...citySearchPaths(),
    ...LANDING_PATHS.map((path) => (landingLastmod ? { path, lastmod: landingLastmod } : path)),
    "/room-wanted",
    "/list-your-bed",
    "/pricing",
    "/privacy",
    "/terms",
    "/refund-policy",
  ];
}

