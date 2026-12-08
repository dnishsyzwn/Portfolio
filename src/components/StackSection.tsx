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
const RINGS = [
  { spread: 0.52, count: 9 },
  { spread: 1.0, count: 14 },
];
const TWIST = 0.35; // radians each ring is turned relative to the one inside
const CARDS = RINGS.flatMap(({ spread, count }, r) =>
  Array.from({ length: count }, (_, i) => ({ angle: (i / count) * Math.PI * 2 + r * TWIST, spread })),
).map((c, i) => ({ ...c, tool: TOOLS[(i * 7) % TOOLS.length] })); // 7 is coprime with 23: a mixed order, each tool once

const ORBIT_SECONDS = 120; // one full turn
const SLOW = 0.15; // speed factor while a card is hovered

function Card({ tool }: { tool: Tool }) {
  const [logoOk, setLogoOk] = useState(true);
  const initials = tool.name.replace(/[^A-Za-z0-9#+ ]/g, "").split(" ").map((w) => w[0]).join("").slice(0, 2);
  // Everything coloured reads from --c, so each card takes its tool's brand colour.
  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[3px] border p-[clamp(10px,1vw,14px)] transition-[transform,border-color,box-shadow] duration-300 ease-out [border-color:color-mix(in_srgb,var(--c)_38%,transparent)] [box-shadow:0_18px_40px_rgba(0,0,0,0.55),0_0_0_rgba(0,0,0,0)] group-hover/slot:scale-[1.1] group-hover/slot:[border-color:var(--c)] group-hover/slot:[box-shadow:0_18px_40px_rgba(0,0,0,0.55),0_0_36px_color-mix(in_srgb,var(--c)_55%,transparent)]"
      style={{
        ["--c" as string]: tool.color,
        background:
          "radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, var(--c) 34%, transparent) 0%, transparent 60%), linear-gradient(160deg, #161616 0%, #0b0b0b 100%)",
      }}
    >
      {/* Soft colour bloom in the far corner */}
      <span
        className="pointer-events-none absolute -bottom-8 -right-8 h-24 w-24 rounded-full opacity-40 blur-2xl transition-opacity duration-300 group-hover/slot:opacity-80"
        style={{ background: "var(--c)" }}
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-2">
        <span className="grid h-[clamp(22px,2.1vw,30px)] w-[clamp(22px,2.1vw,30px)] place-items-center">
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
        <span className="text-right text-[9px] font-semibold uppercase leading-tight tracking-[0.02em] opacity-0 transition-opacity duration-300 group-hover/slot:opacity-100" style={{ ...FONT, color: "color-mix(in srgb, var(--c) 80%, white)" }}>
          {tool.group}
        </span>
      </div>
      <div className="relative flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--c)" }} aria-hidden="true" />
        <span className="min-w-0 text-[clamp(10px,0.85vw,13px)] font-bold uppercase leading-[1.05] tracking-[-0.02em] text-white" style={FONT}>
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
    const size = () => {
      const w = section.clientWidth;
      const h = section.clientHeight;
      // Keep the rings from stretching into long ovals on wide screens.
      rimX = Math.min(w * 0.41, h * 0.74);
      rimY = h * 0.37;
      const t = (PLANE_TILT * Math.PI) / 180;
      const project = (y: number) => (y * Math.cos(t) * PERSPECTIVE) / (PERSPECTIVE - y * Math.sin(t));
      for (const { spread } of RINGS) {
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
      globe.style.transform = `rotateX(${(PLANE_TILT - tilt.y * 5).toFixed(2)}deg) rotateY(${(tilt.x * 6).toFixed(2)}deg)`;
      for (let i = 0; i < CARDS.length; i++) {
        const el = slotRefs.current[i];
        if (!el) continue;
        const c = CARDS[i];
        const a = c.angle + spin;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const z = depthAt(c.spread);
        // Push deeper rings out by exactly what perspective pulls them in, so
        // rings land where planned on screen while inner cards still shrink.
        const k = 1 / scaleAt(c.spread);
        const x = cos * c.spread * rimX * k;
        const y = (sin * c.spread * rimY + (nudge.get(c.spread) ?? 0)) * k;
        // Every card leans the same small amount towards the centre.
        const lean = TIP * 0.6;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${(-cos * lean).toFixed(2)}deg) rotateX(${(sin * lean).toFixed(2)}deg)`;
        el.style.opacity = "1";
        el.style.pointerEvents = "auto";
      }
    };
    draw();

    const ro = new ResizeObserver(() => { size(); draw(); });
    ro.observe(section);
    if (reduce) return () => ro.disconnect();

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
          {CARDS.map((card, i) => (
            <div
              key={i}
              ref={(el) => { slotRefs.current[i] = el; }}
              data-card
              className="group/slot absolute -ml-[clamp(54px,5.2vw,80px)] -mt-[clamp(34px,3.3vw,50px)] h-[clamp(68px,6.6vw,100px)] w-[clamp(108px,10.4vw,160px)] opacity-0 will-change-transform"
            >
              <Card tool={card.tool} />
            </div>
          ))}
        </div>
      </div>

      {/* Soft dark pool behind the message */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse 22% 16% at 50% 50%, rgba(5,5,5,0.95) 0%, rgba(5,5,5,0.7) 55%, rgba(5,5,5,0) 100%)" }}
        aria-hidden="true"
      />

      {/* Corner labels, on the same grid as the nav */}
      <div className="pointer-events-none absolute inset-x-[clamp(12px,1.1vw,18px)] top-[clamp(12px,1.1vw,18px)] flex justify-between text-[clamp(13px,1.12vw,17px)] font-semibold uppercase leading-[1.08] tracking-[-0.01em]" style={FONT}>
        <span>
          Stack
          <br />
          <span className="text-white/55">Tools I build with</span>
        </span>
        <span>/02</span>
      </div>
      <div className="pointer-events-none absolute inset-x-[clamp(12px,1.1vw,18px)] bottom-[clamp(12px,1.1vw,18px)] flex justify-between text-[clamp(11px,0.9vw,14px)] font-semibold uppercase text-white/45" style={FONT}>
        <span>{GROUPS.join(" · ")}</span>
        <span className="hidden sm:inline">Hover a card to slow down</span>
      </div>

      {/* Centre message — small, like a caption over the orbit, leaning back
          with the same tilt as the card plane */}
      <div className="pointer-events-none absolute inset-0" style={{ perspective: `${PERSPECTIVE}px` }}>
      <motion.div
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        style={{ transform: `rotateX(${PLANE_TILT}deg)` }}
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
            <span className="font-mono text-[10px] text-black/55">Frontend to e-commerce</span>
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
