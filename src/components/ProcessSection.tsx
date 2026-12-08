"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "framer-motion";
import DotGlobe from "./DotGlobe";
import { ArrowNE } from "@/components/Arrow";

/* ─────────────────────────────────────────────────────────────────────────
   Process — two panels side by side:
     · left: a label, heading, short intro and a "Start a project" button,
       with a slowly turning dotted globe rising out of the corner
     · right: the steps on a vertical timeline. A glowing bar fills down the
       rail as you scroll through the section, and each numbered marker
       lights up (with its step) as the bar reaches it.
   Same monochrome, uppercase Inter Tight language as the rest of the page.
───────────────────────────────────────────────────────────────────────── */

const STEPS = [
  {
    title: "Discover",
    body: "We talk through your goals, audience and what the site has to do, then agree the pages, features and timeline before anything is designed.",
  },
  {
    title: "Design",
    body: "I design the key pages around your content and brand and refine them with you, on desktop and mobile, before production code is written.",
  },
  {
    title: "Build",
    body: "I build on the stack that fits the job, from WordPress or Shopify to a custom Next.js app, with a staging link to click through as it comes together.",
  },
  {
    title: "Launch",
    body: "We go live on your domain, I hand over so you can update your own content, and I stay on hand for fixes and the next round of improvements.",
  },
];

const FONT = { fontFamily: '"Inter Tight", var(--font-sans)' };
const EASE = [0.22, 1, 0.36, 1] as const;

export default function ProcessSection() {
  const reduce = !!useReducedMotion();
  const listRef = useRef<HTMLOListElement | null>(null);
  const markerRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [rail, setRail] = useState({ top: 0, height: 0 });
  const [reached, setReached] = useState(reduce ? STEPS.length : 0);

  // The rail runs from the first marker's centre to the last one's (markers
  // are measured against the list, so the list items must stay unpositioned).
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const first = markerRefs.current[0];
      const last = markerRefs.current[STEPS.length - 1];
      if (!first || !last) return;
      const top = first.offsetTop + first.offsetHeight / 2;
      const bottom = last.offsetTop + last.offsetHeight / 2;
      setRail({ top, height: bottom - top });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, []);

  // Fill follows the scroll through the steps list (eased a little).
  const { scrollYProgress } = useScroll({ target: listRef, offset: ["start 85%", "end 92%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  useMotionValueEvent(fill, "change", (p) => {
    if (reduce) return;
    // Marker i sits at i/(n-1) along the rail.
    const n = Math.min(STEPS.length, Math.floor(p * (STEPS.length - 1) + 0.02) + 1);
    setReached(p <= 0.001 ? 0 : n);
  });

  return (
    <section
      id="process"
      data-nav-dark="true"
      className="relative bg-[#050505] px-[clamp(12px,1.1vw,18px)] py-[clamp(72px,9vw,150px)] text-white"
      aria-labelledby="process-heading"
    >
      <div className="grid grid-cols-1 gap-[clamp(10px,1vw,16px)] lg:grid-cols-[1.25fr_1fr]">
        {/* ── Intro panel ─────────────────────────────────────────── */}
        <motion.div
          className="relative min-h-[clamp(440px,38vw,620px)] overflow-hidden rounded-[3px] border border-white/[0.045] bg-[#0b0b0b] p-[clamp(22px,2.6vw,44px)]"
          initial={reduce ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          <div className="relative z-10 max-w-[30rem]" style={FONT}>
            <p className="m-0 flex items-center gap-2 text-[clamp(12px,0.95vw,14px)] font-semibold uppercase tracking-[0.04em] text-white/45">
              <span className="inline-block h-[0.42em] w-[0.42em] bg-white/70" aria-hidden="true" />
              Process <span className="text-white/25">3</span>
            </p>
            <h2
              id="process-heading"
              className="m-0 mt-5 text-[clamp(32px,3.6vw,64px)] font-extrabold uppercase leading-[0.92] tracking-[-0.045em]"
            >
              From first call to launch day
            </h2>
            <p className="m-0 mt-5 max-w-[26rem] text-[clamp(14px,1.05vw,16px)] font-medium leading-[1.5] text-white/60">
              A clear, four-step process so you always know what's happening, what's next and what you'll get, whether it's a landing page, a store or a full web app.
            </p>
            <Link
              href="/contact"
              className="mt-8 inline-flex items-center gap-2 rounded-[3px] bg-white/10 px-5 py-3 text-[13px] font-semibold uppercase text-white transition-colors hover:bg-white hover:text-black"
            >
              Start a project <span aria-hidden="true"><ArrowNE /></span>
            </Link>
          </div>

          {/* Dotted globe rising out of the bottom-right corner */}
          <DotGlobe className="pointer-events-none absolute -bottom-[16%] -right-[6%] aspect-square w-[clamp(320px,34vw,580px)]" />
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: "radial-gradient(70% 55% at 0% 0%, rgba(11,11,11,0.9) 20%, rgba(11,11,11,0) 70%)" }}
            aria-hidden="true"
          />
        </motion.div>

        {/* ── Steps panel ─────────────────────────────────────────── */}
        <motion.div
          className="rounded-[3px] border border-white/[0.045] bg-[#0b0b0b] px-[clamp(22px,2.6vw,44px)] py-[clamp(26px,3vw,48px)]"
          initial={reduce ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}
        >
          <ol ref={listRef} className="relative m-0 flex list-none flex-col gap-[clamp(28px,3.4vw,56px)] p-0">
            {/* Rail track + glowing fill */}
            <span
              className="absolute left-[11px] w-[12px] -translate-x-1/2 rounded-full bg-white/[0.06]"
              style={{ top: rail.top, height: rail.height }}
              aria-hidden="true"
            >
              <motion.span
                className="absolute inset-x-0 top-0 h-full origin-top rounded-full"
                style={{
                  scaleY: reduce ? 1 : fill,
                  background: "linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.35) 55%, #ffffff 100%)",
                  boxShadow: "0 0 24px rgba(255,255,255,0.25)",
                }}
              />
            </span>

            {STEPS.map((step, i) => {
              const on = i < reached;
              return (
                <li key={step.title} className="grid grid-cols-[22px_1fr] gap-x-[clamp(16px,1.8vw,28px)]" style={FONT}>
                  <span
                    ref={(el) => { markerRefs.current[i] = el; }}
                    className={`relative z-10 mt-[1.35rem] grid h-[22px] w-[22px] place-items-center rounded-full border text-[11px] font-bold transition-colors duration-500 ${on ? "border-white bg-white text-black" : "border-white/25 bg-[#0b0b0b] text-white/50"}`}
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <div className={`transition-opacity duration-500 ${on ? "opacity-100" : "opacity-45"}`}>
                    <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">
                      Step {i + 1}
                    </p>
                    <h3 className="m-0 mt-1.5 text-[clamp(18px,1.6vw,26px)] font-extrabold uppercase leading-none tracking-[-0.03em]">
                      {step.title}
                    </h3>
                    <p className="m-0 mt-2.5 max-w-[32rem] text-[clamp(13px,1vw,15px)] font-medium leading-[1.5] text-white/60">
                      {step.body}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </motion.div>
      </div>
    </section>
  );
}
