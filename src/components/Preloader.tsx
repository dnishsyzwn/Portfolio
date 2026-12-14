"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { lockPageScroll } from "@/lib/scroll-lock";
import Wordmark from "./Wordmark";
import styles from "./Preloader.module.css";

/* Home-page intro, once per visit:
     1. columns of project shots scroll past each other: the centre and outer
        columns travel up, the two between them travel down, slowing as their
        gaps close into a grid
     2. the centre column's last arrival, stopping dead centre, is the hero
        itself (live, scaled down into a tile)
     3. the grid zooms in until the hero tile fills the screen, at which point
        it simply *is* the hero and the overlay goes away
   The centre tile is a hole in the overlay (its huge box-shadow is the dark
   backdrop) and the hero section underneath is transformed to sit exactly in it.
   The overlay is in the server HTML so it covers the page from the first paint.
   An inline script in the layout sets html[data-intro="skip"] before paint when
   it shouldn't play (repeat visit, reduced motion, not the home page), and CSS
   hides it then. Frames are written straight to the DOM (no React renders). */

const SEEN_KEY = "portfolio_has_seen_preloader";

/** Runs before paint (inline in the layout): decides whether the intro plays. */
export const INTRO_GATE_SCRIPT = `(function(){var d=document.documentElement;try{if(location.pathname!=="/"||matchMedia("(prefers-reduced-motion: reduce)").matches||sessionStorage.getItem("${SEEN_KEY}"))d.dataset.intro="skip"}catch(e){}})();`;

const IMAGES = [
  "jati", "streetwear", "sofeena", "autodetail", "syncuid", "cover",
  "car-rental", "stu", "1tusk", "gocarry", "devdash",
].map((name) => `/preloader/${name}.webp`);

const COLS = [-2, -1, 0, 1, 2];
const ROWS = [-2, -1, 0, 1, 2];

// Which way each column travels: 1 = up (enters from the bottom), -1 = down.
const DIR = [1, -1, 1, -1, 1];

// Timeline (ms). The zoom starts while the columns are still settling, so the
// two movements blend into one instead of stopping and starting again.
const TRAVEL_MS = 2900;      // a column's scroll into place
const COL_DELAY = [140, 70, 0, 70, 140];
const PITCH_MS = 3000;       // vertical gaps close over this long
const ZOOM_START = 2050;
const ZOOM_MS = 1900;
const DRIFT_ZOOM = 1.14;     // how far the grid creeps in while it's still moving…
const DRIFT_MS = 2600;       // …over this long, from the very start
const LANDED = ZOOM_START + ZOOM_MS; // the hero tile now fills the screen
const LOAD_TIMEOUT_MS = 2500;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** CSS-style cubic-bezier easing (x1, y1, x2, y2), solved by bisection. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}
// Eases in gently, runs, then a long glide to rest.
const easeTravel = cubicBezier(0.6, 0, 0.12, 1);
// Gaps close on a softer curve so they don't fight the travel.
const easePitch = cubicBezier(0.45, 0, 0.2, 1);
// Zoom: a slow lift-off and a long, gentle landing.
const easeZoom = cubicBezier(0.55, 0, 0.05, 1);
// Creep: starts from rest and keeps a steady, unhurried pace.
const easeDrift = cubicBezier(0.4, 0, 0.6, 1);
// Motion blur: px of vertical blur per px/ms of column speed, and its cap.
const BLUR_PER_SPEED = 2.2;
const BLUR_MAX = 7;

type Tile = { c: number; r: number; src: string | null; center: boolean };

// Shots near the centre are dealt first so the ring around the hero never repeats.
const TILES: Tile[] = (() => {
  const tiles = COLS.flatMap((c) => ROWS.map((r) => ({ c, r })));
  const order = tiles
    .filter((t) => t.c !== 0 || t.r !== 0)
    .map((t, i) => ({ ...t, d: Math.abs(t.c) * 1.1 + Math.abs(t.r) * 1.4 + ((i * 7) % 5) * 0.08 }))
    .sort((a, b) => a.d - b.d);
  // Deal shots out in reveal order: each takes the least-used image that no
  // neighbour (or the tile mirrored across the centre) already shows.
  const assigned = new Map<string, number>([["0:0", -1]]);
  const uses = IMAGES.map(() => 0);
  for (const { c, r } of order) {
    const taken = new Set<number>();
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
      const n = assigned.get(`${c + dc}:${r + dr}`);
      if (n !== undefined) taken.add(n);
    }
    const mirror = assigned.get(`${-c}:${r}`);
    if (mirror !== undefined) taken.add(mirror);
    let pick = 0;
    for (let i = 1; i < IMAGES.length; i++) {
      if ((taken.has(pick) && !taken.has(i)) || (!taken.has(i) && uses[i] < uses[pick])) pick = i;
    }
    uses[pick]++;
    assigned.set(`${c}:${r}`, pick);
  }

  return tiles.map(({ c, r }) => {
    const center = c === 0 && r === 0;
    return { c, r, center, src: center ? null : IMAGES[assigned.get(`${c}:${r}`)!] };
  });
})();

export default function Preloader() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(true);
  const gridRef = useRef<HTMLDivElement>(null);
  const tileRefs = useRef<(HTMLDivElement | null)[]>([]);
  const countRef = useRef<HTMLParagraphElement>(null);
  const chromeRef = useRef<HTMLDivElement>(null);
  const blurRefs = useRef<(SVGFEGaussianBlurElement | null)[]>([]);

  useEffect(() => {
    const html = document.documentElement;
    if (html.dataset.intro) {
      setVisible(false);
      return;
    }

    const releaseScroll = lockPageScroll();
    window.scrollTo(0, 0);
    // The hero section that the centre tile shows.
    const hero = document.querySelector<HTMLElement>("#top > section");
    if (hero) hero.style.transformOrigin = "0 0";
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const resetHero = () => {
      if (!hero) return;
      hero.style.transform = "";
      hero.style.transformOrigin = "";
    };

    const done = () => {
      resetHero();
      html.dataset.intro = "done";
      try { sessionStorage.setItem(SEEN_KEY, "true"); } catch { /* The intro still completes without storage. */ }
      releaseScroll();
      setVisible(false);
    };

    const run = () => {
      if (cancelled) return;
      const vw = window.innerWidth;
      const vh = hero?.offsetHeight || window.innerHeight;
      const narrow = vw < 768;
      const W = narrow ? vw * 0.58 : vw * 0.232;
      const H = W * 0.625;
      const heroH = (W * vh) / vw; // the centre tile keeps the screen's shape, so the hero fits it exactly
      const pitchX = W + (narrow ? vw * 0.05 : vw * 0.019);
      const pitchFrom = H * 3.2;
      const pitchTo = H * 1.14;
      // Each column starts with its first tile (the far end, row ±2) just off
      // screen on the side it enters from, and settles with a slight stagger.
      const enter = vh / 2 + H / 2 + 2 * pitchFrom;
      const startOff = DIR.map((d, ci) => d * (enter + (ci === 2 ? 0 : vh * 0.06)));
      const endOff = [-H * 0.1, H * 0.14, 0, H * 0.14, -H * 0.1];
      const zoomTo = vw / W; // centre tile becomes exactly the screen

      TILES.forEach((tile, i) => {
        const el = tileRefs.current[i];
        if (!el) return;
        el.style.width = `${W}px`;
        el.style.height = `${tile.center ? heroH : H}px`;
      });

      const start = performance.now();
      let last = start;
      const prevY = startOff.slice();
      const blur = COLS.map(() => 0);
      const blurOn = COLS.map(() => false);
      const tick = (now: number) => {
        const t = now - start;
        const dt = Math.max(1, now - last);
        last = now;
        const pitch = lerp(pitchFrom, pitchTo, easePitch(clamp01(t / PITCH_MS)));
        // A slow creep in from the start, which the main zoom then takes over from.
        // Scale in log space: equal steps *feel* equal, so it doesn't rush at the start.
        const drift = Math.log(DRIFT_ZOOM) * easeDrift(clamp01(t / DRIFT_MS));
        const zoom = Math.exp(lerp(drift, Math.log(zoomTo), easeZoom(clamp01((t - ZOOM_START) / ZOOM_MS))));

        // Vertical motion blur from each column's speed (smoothed), skipped when slow.
        COLS.forEach((_, ci) => {
          const glide = easeTravel(clamp01((t - COL_DELAY[ci]) / TRAVEL_MS));
          const y = lerp(startOff[ci], endOff[ci], glide);
          const speed = Math.abs(y - prevY[ci]) / dt;
          prevY[ci] = y;
          blur[ci] += (Math.min(BLUR_MAX, speed * BLUR_PER_SPEED) - blur[ci]) * 0.35;
          const on = blur[ci] > 0.35;
          if (on) blurRefs.current[ci]?.setAttribute("stdDeviation", `0 ${blur[ci].toFixed(2)}`);
          if (on !== blurOn[ci]) {
            blurOn[ci] = on;
            TILES.forEach((tile, i) => {
              const el = tileRefs.current[i];
              if (el && !tile.center && tile.c + 2 === ci) el.style.filter = on ? `url(#intro-blur-${ci})` : "";
            });
          }
        });

        TILES.forEach((tile, i) => {
          const el = tileRefs.current[i];
          if (!el) return;
          const ci = tile.c + 2;
          const glide = easeTravel(clamp01((t - COL_DELAY[ci]) / TRAVEL_MS));
          // Rows clear the taller centre tile in the middle column.
          const rowGap = tile.c === 0 && tile.r !== 0 ? Math.sign(tile.r) * Math.max(0, (heroH - H) / 2) : 0;
          const y = lerp(startOff[ci], endOff[ci], glide) + tile.r * pitch + rowGap;
          const x = tile.c * pitchX;
          const h = tile.center ? heroH : H;
          el.style.transform = `translate3d(${x - W / 2}px, ${y - h / 2}px, 0)`;

          if (tile.center) {
            // Put the hero exactly where this tile lands on screen (grid is scaled about the centre).
            if (hero) {
              const s = (W * zoom) / vw;
              const left = vw / 2 + (x - W / 2) * zoom;
              const top = vh / 2 + (y - h / 2) * zoom;
              hero.style.transform = `translate3d(${left}px, ${top}px, 0) scale(${s})`;
            }
          }
        });

        if (gridRef.current) gridRef.current.style.transform = `scale(${zoom})`;
        if (chromeRef.current) chromeRef.current.style.opacity = `${1 - clamp01((t - ZOOM_START - 300) / 500)}`;
        if (countRef.current) countRef.current.textContent = `${Math.round(clamp01(t / LANDED) * 100)}`;

        if (t < LANDED) {
          frame = requestAnimationFrame(tick);
          return;
        }
        done();
      };
      frame = requestAnimationFrame(tick);
    };

    // Start once the images are in (they're small), or after a timeout regardless.
    const loads = IMAGES.map(
      (src) => new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => resolve();
        img.src = src;
      }),
    );
    timer = setTimeout(() => {
      timer = undefined;
      run();
    }, LOAD_TIMEOUT_MS);
    Promise.all(loads).then(() => {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      run();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (timer !== undefined) clearTimeout(timer);
      resetHero();
      releaseScroll();
    };
  }, []);

  if (!visible || pathname !== "/") return null;

  return (
    <div className={`${styles.preloader} intro-overlay`} role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100}>
      {/* One vertical-only blur per column, driven by its speed. */}
      <svg className={styles.filters} aria-hidden="true">
        <defs>
          {COLS.map((_, ci) => (
            <filter key={ci} id={`intro-blur-${ci}`} x="0" y="-15%" width="100%" height="130%" colorInterpolationFilters="sRGB">
              <feGaussianBlur ref={(el) => { blurRefs.current[ci] = el; }} stdDeviation="0 0" />
            </filter>
          ))}
        </defs>
      </svg>

      <div ref={gridRef} className={styles.grid} aria-hidden="true">
        {TILES.map((tile, i) => (
          <div
            key={`${tile.c}:${tile.r}`}
            ref={(el) => { tileRefs.current[i] = el; }}
            className={`${styles.tile} ${tile.center ? styles.window : ""}`}
            style={{ transform: "translate3d(0, 200vh, 0)" }}
          >
            <div className={styles.inner}>
              {tile.src && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tile.src} alt="" draggable={false} />
              )}
            </div>
          </div>
        ))}
      </div>

      <div ref={chromeRef} className={styles.chrome} aria-hidden="true">
        <Wordmark className={styles.logo} />
        <p className={styles.status}>(Loading)</p>
        <p ref={countRef} className={styles.count}>0</p>
      </div>
    </div>
  );
}
