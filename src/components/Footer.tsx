"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { SHOW_PRICING_LINKS } from "@/config/navigation";
import styles from "./Footer.module.css";

export default function Footer() {
  const pathname = usePathname();
  if (pathname === "/catalogue") return null;

  return (
    <footer id="contact" className={styles.footer}>
      <Image src="/footer-lake.png" alt="" fill sizes="100vw" quality={90} className={styles.landscape} />
      <div className={styles.shade} aria-hidden="true" />
      {/* A lightly weathered paper edge, inspired by the reference. */}
      <svg className={styles.paperEdge} viewBox="0 0 1440 180" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="footer-paper-edge" x="-5%" y="-20%" width="110%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035 0.18" numOctaves="3" seed="8" />
            <feDisplacementMap in="SourceGraphic" scale="12" />
          </filter>
        </defs>
        <path d="M-30-30H1470V137C1390 151 1350 125 1280 126S1170 99 1100 111 1020 132 950 118 876 133 802 120 724 125 655 104 568 95 510 76 436 63 389 82 319 100 259 88 173 106 124 99 41 117-30 109Z" fill="white" filter="url(#footer-paper-edge)" />
      </svg>
      <div className={styles.content}>
        <div className={styles.topRow}>
          <div className={styles.brand}>
            <Link href="/" className={styles.brandName}>
              <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <path d="M8 5h9a11 11 0 0 1 0 22H8V5Z" stroke="currentColor" strokeWidth="2" />
                <path d="M3 11h14a5 5 0 0 1 0 10H3M12 2v28" stroke="currentColor" strokeWidth="2" />
              </svg>
              <span>Danish Syazwan</span>
            </Link>
            <p>Thoughtful development.<br />Exceptional digital experiences.</p>
          </div>
          <nav className={styles.navigation} aria-label="Footer navigation">
            <div className={styles.linkGroup}>
              <h2>Explore</h2>
              <Link href="/#work">Selected work</Link>
              <Link href="/#services">Services</Link>
              <Link href="/#stack">Tech stack</Link>
              {SHOW_PRICING_LINKS && <Link href="/pricing">Pricing</Link>}
            </div>
            <div className={styles.linkGroup}>
              <h2>Connect</h2>
              <a href="https://github.com/dnishsyzwn" target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight /></a>
              <a href="https://www.linkedin.com/in/danish-syazwan-109725339/" target="_blank" rel="noopener noreferrer">LinkedIn <ArrowUpRight /></a>
              <a href="https://www.threads.com/@dnishdev" target="_blank" rel="noopener noreferrer">Threads <ArrowUpRight /></a>
              <Link href="/contact">Contact <ArrowUpRight /></Link>
            </div>
          </nav>
        </div>
        <p className={styles.copyright}>&copy; {new Date().getFullYear()} Danish Syazwan. All rights reserved.</p>
      </div>
    </footer>
  );
}
