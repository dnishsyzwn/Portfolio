"use client";

import { useCallback, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AtSign, Github, Linkedin } from "lucide-react";
import { SHOW_CATALOGUE, SHOW_PRICING_LINKS } from "@/config/navigation";
import FooterGrain from "./FooterGrain";
import styles from "./Footer.module.css";
import { ArrowN, ArrowNE } from "@/components/Arrow";

/* Footer — the hero's grain world again, closing the page: a WebGL grain
   field that builds itself out of particles as you scroll in (FooterGrain),
   with the copy on the same column grid as the nav and hero, fading in as
   the build-up finishes. */

export default function Footer() {
  const pathname = usePathname();
  const footerRef = useRef<HTMLElement | null>(null);
  // Drive the copy's fade straight from the shader's build-up (no re-renders).
  const onReveal = useCallback((reveal: number) => {
    footerRef.current?.style.setProperty("--reveal", reveal.toFixed(3));
  }, []);

  if (pathname === "/catalogue") return null;

  // The contact page is the CTA's destination, so it gets a short footer:
  // no grain, no "Start a project" block, and no links it already shows.
  const compact = pathname === "/contact";

  return (
    <footer ref={footerRef} id="contact" className={compact ? `${styles.footer} ${styles.compact}` : styles.footer}>
      {!compact && <FooterGrain hostRef={footerRef} onReveal={onReveal} />}

      <div className={styles.content}>
        <div className={styles.topRow}>
          <div className={styles.brand}>
            <Link href="/" className={styles.brandName}>
              Dnish
              <br />
              Dev<span className={styles.dot} aria-hidden="true" />
            </Link>
            <p className={styles.muted}>
              Thoughtful development.
              <br />
              Exceptional digital experiences.
            </p>
          </div>

          <nav className={styles.navigation} aria-label="Footer navigation">
            <div className={styles.linkGroup}>
              <h2>(Explore)</h2>
              <Link href="/#work">Selected work</Link>
              <Link href="/#stack">Tech stack</Link>
              {SHOW_CATALOGUE && <Link href="/catalogue">3D catalogue</Link>}
              {SHOW_PRICING_LINKS && <Link href="/pricing">Pricing</Link>}
            </div>
            {!compact && (
              <div className={styles.linkGroup}>
                <h2>(Connect)</h2>
                <a href="https://github.com/dnishsyzwn" target="_blank" rel="noopener noreferrer"><Github className={styles.social} aria-hidden="true" />GitHub <ArrowNE /></a>
                <a href="https://www.linkedin.com/in/danish-syazwan-109725339/" target="_blank" rel="noopener noreferrer"><Linkedin className={styles.social} aria-hidden="true" />LinkedIn <ArrowNE /></a>
                <a href="https://www.threads.com/@dnishdev" target="_blank" rel="noopener noreferrer"><AtSign className={styles.social} aria-hidden="true" />Threads <ArrowNE /></a>
              </div>
            )}
          </nav>

          {!compact && <span className={styles.index}>4</span>}
        </div>

        {!compact && (
          <div className={styles.cta}>
            <p className={styles.ctaLine}>
              Have something
              <br />
              in mind?
            </p>
            <Link href="/contact" className={styles.ctaLink}>
              Start a project <span aria-hidden="true"><ArrowNE /></span>
            </Link>
          </div>
        )}

        <div className={styles.bottomRow}>
          <span>&copy; {new Date().getFullYear()} Danish Syazwan</span>
          <a href="#top" className={styles.toTop}>Back to top <ArrowN /></a>
        </div>
      </div>
    </footer>
  );
}
