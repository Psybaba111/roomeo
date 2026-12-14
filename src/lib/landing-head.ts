/** Head (title, meta, canonical, og:image, JSON-LD) for the Mangaluru landing pages and /mud-home. Pure. */
import { faqJsonLd, mudHomeHostelJsonLd, pageHead } from "./seo.ts";
import { asFeeView } from "./roomsetu/fee-copy.ts";
import { landingCopy, landingFaq, MEALS_SENTENCE, type LandingPath } from "./roomsetu/mud-home.ts";
import { ROOMEO_TELEPHONE } from "./roomsetu/whatsapp.ts";

type Beds = { fee: unknown; beds: { title: string; rent: number; photo: string | null }[] } | undefined;

export function landingHead(path: LandingPath, data: Beds) {
  const beds = data?.beds ?? [];
  const copy = landingCopy(path, beds);
  const photo = beds.find((b) => b.photo)?.photo ?? null;
  const head = pageHead(copy.title, {
    description: copy.description,
    path,
    // A real room photo (served from /api/img/<id>, made absolute); the site card when no bed is live.
    image: photo ? { url: photo, alt: "A room at Mud Home Premium PG, Bunder, Mangaluru" } : undefined,
  });
  return {
    ...head,
    scripts: [
      { type: "application/ld+json", children: JSON.stringify(mudHomeHostelJsonLd(beds, ROOMEO_TELEPHONE, undefined, MEALS_SENTENCE ? "3 meals a day included" : "")) },
      { type: "application/ld+json", children: JSON.stringify(faqJsonLd(landingFaq(asFeeView(data?.fee)))) },
    ],
  };
}
