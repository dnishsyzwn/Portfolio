import type { Metadata } from "next";
import "./globals.css";
import Topbar from "@/components/Topbar";
import Footer from "@/components/Footer";
import ArchitecturalGrid from "@/components/ArchitecturalGrid";
import SvgChromeFilters from "@/components/SvgChromeFilters";
import SmoothScroll from "@/components/SmoothScroll";
import Preloader, { INTRO_GATE_SCRIPT } from "@/components/Preloader";
import PageTransition from "@/components/PageTransition";
import FontTrial from "@/components/FontTrial";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://danishsyazwan.vercel.app";
const description =
  "Full-stack developer in Malaysia building websites, online stores and web apps with Next.js, React and WordPress.";
// A new file name, so social apps fetch it instead of their cached old preview.
const shareImage = "/og-image.jpg";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Danish Syazwan — Full-Stack Developer",
    template: "%s | Danish Syazwan",
  },
  description,
  keywords: [
    "Danish Syazwan",
    "Full-Stack Developer",
    "Web Developer Malaysia",
    "Website Design Malaysia",
    "E-commerce Developer",
    "Next.js",
    "React",
    "TypeScript",
    "WordPress",
    "WooCommerce",
  ],
  authors: [{ name: "Danish Syazwan", url: "https://github.com/dnishsyzwn" }],
  creator: "Danish Syazwan",
  publisher: "Danish Syazwan",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_MY",
    url: siteUrl,
    title: "Danish Syazwan — Full-Stack Developer",
    description,
    siteName: "Danish Syazwan Portfolio",
    images: [
      {
        url: shareImage,
        width: 1200,
        height: 630,
        alt: "Danish Syazwan — Full-Stack Developer Portfolio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Danish Syazwan — Full-Stack Developer",
    description,
    images: [shareImage],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=3", sizes: "16x16 32x32 48x48" },
      { url: "/icon-192.png?v=3", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.ico?v=3",
    apple: "/apple-icon.png?v=3",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ProfilePage",
      "@id": `${siteUrl}/#profilepage`,
      url: siteUrl,
      name: "Danish Syazwan — Full-Stack Developer",
      dateCreated: "2024-01-01T00:00:00.000Z",
      dateModified: "2026-12-08T00:00:00.000Z",
      mainEntity: {
        "@type": "Person",
        "@id": `${siteUrl}/#person`,
        name: "Danish Syazwan",
        alternateName: "dnishsyzwn",
        jobTitle: "Full-Stack Developer",
        description,
        url: siteUrl,
        image: `${siteUrl}${shareImage}`,
        sameAs: [
          "https://github.com/dnishsyzwn",
          "https://www.linkedin.com/in/danish-syazwan-109725339/",
          "https://www.threads.com/@dnishdev",
        ],
        knowsAbout: [
          "Full-Stack Development",
          "Web Development",
          "E-commerce",
          "Next.js",
          "React",
          "TypeScript",
          "Node.js",
          "WordPress",
          "WooCommerce",
        ],
      },
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: "Danish Syazwan Portfolio",
      description,
      publisher: {
        "@id": `${siteUrl}/#person`,
      },
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="lenis lenis-smooth" suppressHydrationWarning>
      <body className="relative bg-white text-navy font-sans selection:bg-[#c8e4f8] selection:text-[#1b4c78]">
        {/* JSON-LD Structured Data for Google Rich Results & Knowledge Graph */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* Home intro: decide before the first paint whether it plays, so the
            page never shows underneath it (or flashes it on repeat visits). */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_GATE_SCRIPT }} />
        <noscript>
          <style>{".intro-overlay{display:none!important}"}</style>
        </noscript>
        <Preloader />

        {/* SVG Specular Lighting Filters for Liquid Chrome Typography */}
        <SvgChromeFilters />

        {/* Faint Architectural Swiss Grid Lines */}
        <ArchitecturalGrid />

        {/* Lenis Smooth Inertia Scrolling */}
        <SmoothScroll>
          <Topbar />
          <main className="relative z-10">
            <PageTransition>{children}</PageTransition>
          </main>
          <Footer />
          <FontTrial />
        </SmoothScroll>
      </body>
    </html>
  );
}
