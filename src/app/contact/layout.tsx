import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Start a project with Danish Syazwan: tell me about the website, online store or web app you have in mind.",
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    title: "Contact Danish Syazwan — Full-Stack Developer",
    description:
      "Start a project with Danish Syazwan: tell me about the website, online store or web app you have in mind.",
    url: "/contact",
    images: ["/og-image.jpg"],
  },
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
