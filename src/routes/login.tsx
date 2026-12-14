import { LOGIN_DESCRIPTION, pageHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { AuthPanel } from "@/components/auth-panel";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/login")({
  // Not a search landing page: noindex, but with its own description and canonical.
  head: () => pageHead("Sign in", { description: LOGIN_DESCRIPTION, path: "/login", noindex: true }),
  component: () => (
    <Shell>
      <AuthPanel mode="login" />
    </Shell>
  ),
});
