import { createFileRoute } from "@tanstack/react-router";
import { LandingPage } from "@/components/landing-page";
import { getMudHomeBeds } from "@/lib/roomsetu/public-api";
import { landingHead } from "@/lib/landing-head";

/** Server rendered landing page (brief items 4 and 5): live Mud Home beds and prices from the listing data. */
export const Route = createFileRoute("/pg-in-mangaluru")({
  loader: () => getMudHomeBeds(),
  head: ({ loaderData }) => landingHead("/pg-in-mangaluru", loaderData),
  component: Page,
});

function Page() {
  const data = Route.useLoaderData();
  return <LandingPage path="/pg-in-mangaluru" data={data} />;
}
