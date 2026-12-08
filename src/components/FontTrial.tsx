"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Montserrat } from "next/font/google";
import "./FontTrial.css";

/* TRIAL: Montserrat on the home, contact and catalogue pages.
   To undo, set ENABLED to false. To remove it for good, delete this file,
   FontTrial.css and the two <FontTrial /> lines in app/layout.tsx. */
const ENABLED = true;

// "full" restyles font, weight and spacing. "family" swaps the font and weight
// only, for the catalogue, which already has its own spacing.
const PAGES: Record<string, "full" | "family"> = {
  "/": "full",
  "/contact": "full",
  "/catalogue": "family",
};

const montserrat = Montserrat({ subsets: ["latin"], display: "swap", preload: false });

export default function FontTrial() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const mode = ENABLED ? PAGES[pathname] : undefined;
    root.style.setProperty("--font-trial", montserrat.style.fontFamily);
    if (mode) root.setAttribute("data-font-trial", mode);
    else root.removeAttribute("data-font-trial");
  }, [pathname]);

  return null;
}
