"use client";

import { useEffect, useState } from "react";
import { lockPageScroll } from "@/lib/scroll-lock";
import Wordmark from "./Wordmark";
import styles from "./Preloader.module.css";

/* Intro screen, once per visit: the hero's wordmark fills in as the counter
   runs, then the page transition's pixel dissolve wipes it away. */

const DURATION_MS = 1600;
const HOLD_MS = 200;
const SEEN_KEY = "portfolio_has_seen_preloader";

export default function Preloader() {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0); // 0 → 1
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    // Skip for reduced-motion preferences, and after the first visit.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try { if (sessionStorage.getItem(SEEN_KEY)) return; } catch { /* Storage may be unavailable in private browsing. */ }

    setNarrow(window.innerWidth < 768);
    setVisible(true);
    const releaseScroll = lockPageScroll();
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = performance.now();

    const done = () => {
      setVisible(false);
      try { sessionStorage.setItem(SEEN_KEY, "true"); } catch { /* The intro still completes without storage. */ }
      releaseScroll();
    };

    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / DURATION_MS));
      setProgress(1 - Math.pow(1 - t, 2.2));
      if (t < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      timer = setTimeout(() => {
        // PageTransition covers the screen, calls `done`, then reveals the page.
        // If it can't (no WebGL), nothing cancels the event, so finish here.
        const unhandled = window.dispatchEvent(new CustomEvent("portfolio:dissolve", { detail: done, cancelable: true }));
        if (unhandled) done();
      }, HOLD_MS);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      if (timer !== undefined) clearTimeout(timer);
      releaseScroll();
    };
  }, []);

  if (!visible) return null;

  // Matches where GrainHero draws its wordmark: 84% wide at 49% height
  // (86% at 50% on phones).
  const width = narrow ? 86 : 84;
  const left = (100 - width) / 2;
  const word = {
    x: "50%",
    y: narrow ? "50%" : "49%",
    textAnchor: "middle" as const,
    dominantBaseline: "central" as const,
    textLength: `${width}%`,
    lengthAdjust: "spacingAndGlyphs" as const,
  };
  const percent = Math.round(progress * 100);

  return (
    <div className={styles.preloader} role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <Wordmark className={styles.logo} />

      <div className={`${styles.about} ${styles.text}`} aria-hidden="true">
        <p>Danish Syazwan</p>
        <p>Full-Stack Developer</p>
      </div>

      <svg className={styles.word} aria-hidden="true">
        <text {...word} className={styles.base}>DNISHDEV</text>
      </svg>
      <svg className={styles.word} style={{ clipPath: `inset(0 ${100 - left - width * progress}% 0 0)` }} aria-hidden="true">
        <text {...word} className={styles.fill}>DNISHDEV</text>
      </svg>

      <p className={`${styles.status} ${styles.text}`} aria-hidden="true">(Loading)</p>
      <p className={styles.count} aria-hidden="true">{percent}</p>
      <div className={styles.line} style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
    </div>
  );
}
