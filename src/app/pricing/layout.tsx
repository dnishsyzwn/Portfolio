import type { Metadata } from "next";
import { SHOW_PRICING_LINKS } from "@/config/navigation";

export const metadata: Metadata = {
  // Kept out of search results while the page is hidden from the site.
  robots: SHOW_PRICING_LINKS ? undefined : { index: false, follow: false },
  title: "My Pricing — Rates & Retainers",
  description:
    "Predictable software engineering pricing, monthly evolving maintenance retainers, and bespoke full-stack web applications by Danish Syazwan.",
  alternates: {
    canonical: "/pricing",
  },
  openGraph: {
    title: "My Pricing — Rates & Retainers | Danish Syazwan",
    description:
      "Predictable software engineering pricing, monthly evolving maintenance retainers, and bespoke full-stack web applications by Danish Syazwan.",
    url: "/pricing",
  },
};

export default function PricingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
