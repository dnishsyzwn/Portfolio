"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

/* ─────────────────────────────────────────────────────────────────────────
   Stack — tool cards laid out like a sunflower head (a golden-angle spiral)
   that slowly turns, with a small caption and pill held still in the middle.
     · inner cards sit deep and small, outer ones large, all leaning inwards
     · the orbit tilts a little with the pointer
     · each card is tinted with its tool's brand colour; hovering one lifts
       it, lights its border and glow, shows its category and slows the
       orbit so it can be read
   Card transforms are computed each frame (written
   straight to the DOM), and the loop only runs while the section is on screen.
───────────────────────────────────────────────────────────────────────── */

const DEVICON = "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons";

interface Tool {
  name: string;
  group: string;
  color: string; // brand colour, used for the card's tint, glow and accents
  logo?: string;
}

const SIMPLE = "https://cdn.simpleicons.org";

const TOOLS: Tool[] = [
  { name: "Next.js", group: "Frontend", color: "#e5e5e5", logo: `${SIMPLE}/nextdotjs/white` },
  { name: "TypeScript", group: "Frontend", color: "#3178c6", logo: `${DEVICON}/typescript/typescript-original.svg` },
  { name: "React & React Native", group: "Frontend", color: "#61dafb", logo: `${DEVICON}/react/react-original.svg` },
  { name: "Tailwind CSS", group: "Frontend", color: "#38bdf8", logo: `${DEVICON}/tailwindcss/tailwindcss-original.svg` },
  { name: "JavaScript", group: "Frontend", color: "#f7df1e", logo: `${DEVICON}/javascript/javascript-original.svg` },
  { name: "HTML", group: "Frontend", color: "#e34f26", logo: `${DEVICON}/html5/html5-original.svg` },
  { name: "CSS", group: "Frontend", color: "#2965f1", logo: `${DEVICON}/css3/css3-original.svg` },
  { name: "Laravel", group: "Backend", color: "#ff2d20", logo: `${DEVICON}/laravel/laravel-original.svg` },
  { name: "PHP", group: "Backend", color: "#8892bf", logo: `${DEVICON}/php/php-original.svg` },
  { name: "Spring Boot", group: "Backend", color: "#6db33f", logo: `${DEVICON}/spring/spring-original.svg` },
  { name: "Java", group: "Backend", color: "#f89820", logo: `${DEVICON}/java/java-original.svg` },
  { name: "Node.js", group: "Backend", color: "#5fa04e", logo: `${DEVICON}/nodejs/nodejs-original.svg` },
  { name: "ASP.NET", group: "Backend", color: "#7b5cf5", logo: `${DEVICON}/dot-net/dot-net-original.svg` },
  { name: "C#", group: "Backend", color: "#a179dc", logo: `${DEVICON}/csharp/csharp-original.svg` },
  { name: "C++", group: "Backend", color: "#3f8fd6", logo: `${DEVICON}/cplusplus/cplusplus-original.svg` },
  { name: "WordPress", group: "CMS & E-commerce", color: "#3c9cd8", logo: `${SIMPLE}/wordpress/white` },
  { name: "WooCommerce", group: "CMS & E-commerce", color: "#9b6bd6", logo: `${DEVICON}/woocommerce/woocommerce-original.svg` },
  { name: "Shopify", group: "CMS & E-commerce", color: "#95bf47", logo: `${SIMPLE}/shopify` },
  { name: "MySQL", group: "Data & Tools", color: "#4479a1", logo: `${DEVICON}/mysql/mysql-original.svg` },
  { name: "MongoDB", group: "Data & Tools", color: "#47a248", logo: `${DEVICON}/mongodb/mongodb-original.svg` },
  { name: "Firebase", group: "Data & Tools", color: "#ffca28", logo: `${DEVICON}/firebase/firebase-original.svg` },
  { name: "Git & GitHub", group: "Data & Tools", color: "#f05032", logo: `${DEVICON}/git/git-original.svg` },
  { name: "Postman", group: "Data & Tools", color: "#ff6c37", logo: `${DEVICON}/postman/postman-original.svg` },
];

const GROUPS = Array.from(new Set(TOOLS.map((t) => t.group)));

const FONT = { fontFamily: '"Inter Tight", var(--font-sans)' };
const EASE = [0.22, 1, 0.36, 1] as const;

/* ── Ring layout ──────────────────────────────────────────────────────────
   Cards sit in evenly spaced concentric rings, like a sunflower head seen
   from above: each ring holds as many cards as fit its circumference, so
   the spacing stays even, and every ring is turned a little further than
   the one inside it so the rings line up into soft spiral arms. Inner rings
   sit deeper in z, so cards are small round the message and large at the
   rim, each leaning towards the centre. The whole head turns slowly. */
const PERSPECTIVE = 900;
const DEPTH = 0; // how much deeper the inner ring sits than the rim (0 = all cards on one level)
const TIP = 28; // degrees each card leans towards the centre at the rim
const PLANE_TILT = 24; // degrees the whole plane leans back (top further away)
// On-screen scale of a ring at a given spread, from its depth.
const depthAt = (spread: number) => -Math.max(0, 1 - spread) * DEPTH;
const scaleAt = (spread: number) => PERSPECTIVE / (PERSPECTIVE - depthAt(spread));
// Every tool appears exactly once, shared out over two rings (inner to
// outer). Counts must add up to the number of tools.
type Ring = { spread: number; count: number };
const RINGS: Ring[] = [
  { spread: 0.52, count: 9 },
  { spread: 1.0, count: 14 },
];
// Phones: the screen is too narrow for rings to nest without crossing, so
// every tool rides one tall square track of small chips round the message.
const RINGS_MOBILE: Ring[] = [{ spread: 1.0, count: 23 }];
const MOBILE_QUERY = "(max-width: 639px)";
const CHIP_W = 100; // phone card size (px), matches the max-sm: classes below
const CHIP_H = 34;
const TWIST = 0.35; // radians each ring is turned relative to the one inside
const PLANE_TILT_MOBILE = 12; // a gentler lean on phones keeps the near cards from blowing up
const layout = (rings: Ring[]) =>
  rings.flatMap(({ spread, count }, r) =>
    Array.from({ length: count }, (_, i) => ({ ring: r, f: i / count + (r * TWIST) / (Math.PI * 2), angle: (i / count) * Math.PI * 2 + r * TWIST, spread })),
  );
/** A point on a rectangular track (half-size hw × hh), a 0–1 fraction of
 *  the way round, clockwise from the top-left corner. Distance along the
 *  track is counted in chip widths across and chip heights down, so wide,
 *  short chips sit evenly whether they're on a side or the top. Returns
 *  -1…1 units. */
function squarePoint(hw: number, hh: number, f: number) {
  const across = (2 * hw) / CHIP_W;
  const down = (2 * hh) / CHIP_H;
  let s = (((f % 1) + 1) % 1) * 2 * (across + down);
  if (s < across) return { ux: -1 + (2 * s) / across, uy: -1 };
  s -= across;
  if (s < down) return { ux: 1, uy: -1 + (2 * s) / down };
  s -= down;
  if (s < across) return { ux: 1 - (2 * s) / across, uy: 1 };
  s -= across;
  return { ux: -1, uy: 1 - (2 * s) / down };
}
// 7 is coprime with 23: a mixed order, each tool once. Slot i always shows
// the same tool; only where the slot sits changes between layouts.
const SLOT_TOOLS = TOOLS.map((_, i) => TOOLS[(i * 7) % TOOLS.length]);

const ORBIT_SECONDS = 120; // one full turn
const SLOW = 0.15; // speed factor while a card is hovered

function Card({ tool }: { tool: Tool }) {
  const [logoOk, setLogoOk] = useState(true);
  const initials = tool.name.replace(/[^A-Za-z0-9#+ ]/g, "").split(" ").map((w) => w[0]).join("").slice(0, 2);
  // Everything coloured reads from --c, so each card takes its tool's brand colour.
  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[3px] border p-[clamp(10px,1vw,14px)] max-sm:flex-row max-sm:items-center max-sm:justify-start max-sm:gap-2 max-sm:px-2 max-sm:py-0 transition-[transform,border-color,box-shadow] duration-300 ease-out [border-color:color-mix(in_srgb,var(--c)_38%,transparent)] [box-shadow:0_18px_40px_rgba(0,0,0,0.55),0_0_0_rgba(0,0,0,0)] group-hover/slot:scale-[1.1] group-hover/slot:[border-color:var(--c)] group-hover/slot:[box-shadow:0_18px_40px_rgba(0,0,0,0.55),0_0_36px_color-mix(in_srgb,var(--c)_55%,transparent)]"
      style={{
        ["--c" as string]: tool.color,
        background:
          "radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, var(--c) 34%, transparent) 0%, transparent 60%), linear-gradient(160deg, #161616 0%, #0b0b0b 100%)",
      }}
    >
      {/* Soft colour bloom in the far corner */}
      <span
        className="pointer-events-none absolute -bottom-8 -right-8 h-24 w-24 rounded-full max-sm:-bottom-6 max-sm:h-14 max-sm:w-14 opacity-40 blur-2xl transition-opacity duration-300 group-hover/slot:opacity-80"
        style={{ background: "var(--c)" }}
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-2 max-sm:shrink-0">
        <span className="grid h-[clamp(22px,2.1vw,30px)] w-[clamp(22px,2.1vw,30px)] place-items-center max-sm:h-4 max-sm:w-4">
          {tool.logo && logoOk ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tool.logo}
              alt=""
              draggable={false}
              onError={() => setLogoOk(false)}
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-[10px] font-extrabold uppercase text-white" style={FONT}>
              {initials}
            </span>
          )}
        </span>
        <span className="text-right text-[9px] font-semibold uppercase leading-tight tracking-[0.02em] opacity-0 max-sm:hidden transition-opacity duration-300 group-hover/slot:opacity-100" style={{ ...FONT, color: "color-mix(in srgb, var(--c) 80%, white)" }}>
          {tool.group}
        </span>
      </div>
      <div className="relative flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full max-sm:hidden" style={{ background: "var(--c)" }} aria-hidden="true" />
        <span className={`min-w-0 text-[clamp(10px,0.85vw,13px)] font-bold uppercase leading-[1.05] tracking-[-0.02em] text-white ${tool.name.split(" ").some((w) => w.length > 9) ? "max-sm:text-[8px]" : "max-sm:text-[9px]"}`} style={FONT}>
          {tool.name}
        </span>
      </div>
    </div>
  );
}

export default function StackSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const globeRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const reduce = !!useReducedMotion();

  useEffect(() => {
    const section = sectionRef.current;
    const globe = globeRef.current;
    if (!section || !globe) return;

    // The outer ring is an ellipse that fits inside the section, clear of
    // the corner labels.
    let rimX = 1;
    let rimY = 1;
    // Per-ring vertical nudge (plane px). Leaning the plane back makes a
    // ring's top recede and its bottom come forward, so on screen its middle
    // drifts down — more for bigger rings. Each ring is nudged up by just
    // enough that its projected top and bottom sit evenly around the message
    // (which stays at the plane's centre).
    const nudge = new Map<number, number>();
    const mq = window.matchMedia(MOBILE_QUERY);
    let cards = layout(RINGS);
    let tiltDeg = PLANE_TILT;
    let square = false; // phones: chips run round a square track
    const size = () => {
      const w = section.clientWidth;
      const h = section.clientHeight;
      const rings = mq.matches ? RINGS_MOBILE : RINGS;
      cards = layout(rings);
      tiltDeg = mq.matches ? PLANE_TILT_MOBILE : PLANE_TILT;
      section.style.setProperty("--tilt", `${tiltDeg}deg`);
      const t = (tiltDeg * Math.PI) / 180;
      if (mq.matches) {
        // Phones: rings clear the corner labels, and chips stay fully on
        // screen even near the bottom, where the lean makes them biggest.
        rimY = h / 2 - 96;
        const near = PERSPECTIVE / (PERSPECTIVE - rimY * Math.sin(t));
        rimX = (w / 2 - (CHIP_W / 2) * near - 6) / near;
        square = true;
      } else {
        // Keep the rings from stretching into long ovals on wide screens.
        rimX = Math.min(w * 0.41, h * 0.74);
        rimY = h * 0.37;
        square = false;
      }
      nudge.clear();
      const project = (y: number) => (y * Math.cos(t) * PERSPECTIVE) / (PERSPECTIVE - y * Math.sin(t));
      for (const { spread } of rings) {
        const r = spread * rimY;
        let lo = -r;
        let hi = 0;
        for (let i = 0; i < 40; i++) {
          const mid = (lo + hi) / 2;
          if (project(mid - r) + project(mid + r) > 0) hi = mid;
          else lo = mid;
        }
        nudge.set(spread, (lo + hi) / 2);
      }
    };
    size();

    let spin = 0; // radians, current turn
    const tilt = { x: 0, y: 0, tx: 0, ty: 0 };

    const draw = () => {
      globe.style.transform = `rotateX(${(tiltDeg - tilt.y * 5).toFixed(2)}deg) rotateY(${(tilt.x * 6).toFixed(2)}deg)`;
      for (let i = 0; i < cards.length; i++) {
        const el = slotRefs.current[i];
        if (!el) continue;
        const c = cards[i];
        let cos: number;
        let sin: number;
        if (square) {
          const p = squarePoint(rimX, rimY, c.f + spin / (Math.PI * 2));
          cos = p.ux;
          sin = p.uy;
        } else {
          const a = c.angle + spin;
          cos = Math.cos(a);
          sin = Math.sin(a);
        }
        const z = depthAt(c.spread);
        // Push deeper rings out by exactly what perspective pulls them in, so
        // rings land where planned on screen while inner cards still shrink.
        const k = 1 / scaleAt(c.spread);
        const x = cos * c.spread * rimX * k;
        const y = (sin * c.spread * rimY + (nudge.get(c.spread) ?? 0)) * k;
        // Every card leans the same small amount towards the centre.
        const lean = TIP * (square ? 0.35 : 0.6);
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${(-cos * lean).toFixed(2)}deg) rotateX(${(sin * lean).toFixed(2)}deg)`;
        el.style.opacity = "1";
        el.style.pointerEvents = "auto";
      }
    };
    draw();

    const ro = new ResizeObserver(() => { size(); draw(); });
    ro.observe(section);
    if (reduce) return () => ro.disconnect();
    // (A switch across the phone breakpoint also resizes the section, so the
    // ResizeObserver above re-lays the rings out.)

    const onPointer = (e: PointerEvent) => {
      const r = section.getBoundingClientRect();
      tilt.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      tilt.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    let hovering = false;
    const onOver = (e: PointerEvent) => { hovering = !!(e.target as HTMLElement).closest("[data-card]"); };
    const onLeave = () => { hovering = false; tilt.tx = 0; tilt.ty = 0; };

    let raf = 0;
    let last = performance.now();
    let visible = false;
    let speed = 1;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      speed += ((hovering ? SLOW : 1) - speed) * Math.min(1, dt * 4);
      spin = (spin + ((Math.PI * 2) / ORBIT_SECONDS) * speed * dt) % (Math.PI * 2);
      tilt.x += (tilt.tx - tilt.x) * Math.min(1, dt * 3);
      tilt.y += (tilt.ty - tilt.y) * Math.min(1, dt * 3);
      draw();
    };
    raf = requestAnimationFrame(loop);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = performance.now();
    });
    io.observe(section);
    section.addEventListener("pointermove", onPointer);
    section.addEventListener("pointerover", onOver);
    section.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      section.removeEventListener("pointermove", onPointer);
      section.removeEventListener("pointerover", onOver);
      section.removeEventListener("pointerleave", onLeave);
    };
  }, [reduce]);

  return (
    <section
      ref={sectionRef}
      id="stack"
      data-nav-dark="true"
      className="relative h-[100svh] min-h-[600px] w-full overflow-hidden bg-[#050505] text-white"
      aria-labelledby="stack-heading"
    >
      {/* Sunflower of cards */}
      <div className="absolute inset-0" style={{ perspective: `${PERSPECTIVE}px` }} aria-hidden="true">
        <div ref={globeRef} className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transformStyle: "preserve-3d" }}>
          {SLOT_TOOLS.map((tool, i) => (
            <div
              key={i}
              ref={(el) => { slotRefs.current[i] = el; }}
              data-card
              className="group/slot absolute -ml-[clamp(54px,5.2vw,80px)] -mt-[clamp(34px,3.3vw,50px)] h-[clamp(68px,6.6vw,100px)] w-[clamp(108px,10.4vw,160px)] opacity-0 will-change-transform max-sm:-ml-[50px] max-sm:-mt-[17px] max-sm:h-[34px] max-sm:w-[100px]"
            >
              <Card tool={tool} />
            </div>
          ))}
        </div>
      </div>

      {/* Soft dark pool behind the message */}
      <div
        className="pointer-events-none absolute inset-0 max-sm:[--pool:56%_9%] [--pool:22%_16%]"
        style={{ background: "radial-gradient(ellipse var(--pool) at 50% 50%, rgba(5,5,5,0.95) 0%, rgba(5,5,5,0.7) 55%, rgba(5,5,5,0) 100%)" }}
        aria-hidden="true"
      />

      {/* Corner labels, on the same grid as the nav */}
      <div className="pointer-events-none absolute inset-x-[clamp(12px,1.1vw,18px)] top-[clamp(12px,1.1vw,18px)] flex justify-between text-[clamp(13px,1.12vw,17px)] font-semibold uppercase leading-[1.08] tracking-[-0.01em]" style={FONT}>
        <span>
          Stack
          <br />
          <span className="text-white/55">Tools I build with</span>
        </span>
        <span>2</span>
      </div>
      <div className="pointer-events-none absolute inset-x-[clamp(12px,1.1vw,18px)] bottom-[clamp(12px,1.1vw,18px)] flex justify-between text-[clamp(11px,0.9vw,14px)] max-sm:text-[9.5px] font-semibold uppercase text-white/45" style={FONT}>
        <span>{GROUPS.join(" · ")}</span>
        <span className="hidden sm:inline">Hover a card to slow down</span>
      </div>

      {/* Centre message — small, like a caption over the orbit, leaning back
          with the same tilt as the card plane */}
      <div className="pointer-events-none absolute inset-0" style={{ perspective: `${PERSPECTIVE}px` }}>
      <motion.div
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        style={{ transform: `rotateX(var(--tilt, ${PLANE_TILT}deg))` }}
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, amount: 0.5 }}
        variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.12 } } }}
      >
        <motion.h2
          id="stack-heading"
          className="m-0 text-[clamp(13px,1.05vw,16px)] font-semibold text-white/85"
          style={FONT}
          variants={{ hidden: { opacity: 0, y: 10 }, shown: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } } }}
        >
          The tools behind the work
        </motion.h2>
        <motion.div
          className="mt-3 flex items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-left text-black shadow-[0_10px_40px_rgba(0,0,0,0.5)]"
          variants={{ hidden: { opacity: 0, y: 12, scale: 0.96 }, shown: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.8, ease: EASE } } }}
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-black text-[12px] font-extrabold text-white" style={FONT}>
            {TOOLS.length}
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-[14px] font-bold tracking-[-0.01em]" style={FONT}>Tools in rotation</span>
            <span className="font-mono text-[10px] text-black/55 max-sm:hidden">Frontend to e-commerce</span>
          </span>
        </motion.div>
      </motion.div>
      </div>

      {/* Plain list for screen readers (the orbiting cards are decorative). */}
      <ul className="sr-only">
        {GROUPS.map((g) => (
          <li key={g}>
            {g}: {TOOLS.filter((t) => t.group === g).map((t) => t.name).join(", ")}
          </li>
        ))}
      </ul>
    </section>
  );
}
