"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  animate,
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "framer-motion";
import DotGlobe, { type GlobeMarker } from "./DotGlobe";
import { ArrowNE } from "@/components/Arrow";

/* ─────────────────────────────────────────────────────────────────────────
   Process: a sticky globe beside steps that scroll normally.
     The page scrolls as usual; nothing is pinned or scrubbed. The step that
     crosses the reading line (mid-screen on desktop, under the globe on
     phones) becomes active: its text brightens, and the globe plays a short
     turn of its own to bring that step's marker to the front while an arc
     draws in from the previous marker. Scrolling back up simply makes an
     earlier step active again.
     When the call to action arrives, the globe pulls back to show the whole
     route and a ring pulses out. A slow sway keeps it alive at rest.
     Reduced motion: the globe cuts straight to each state, no sway.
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

// Globe angles (radians): the intro, each step, and the pulled-back finale.
const A_INTRO = 0.25;
const A_STEP = 0.85;
const stepAngle = (i: number) => A_INTRO + (i + 1) * A_STEP;
const A_FINAL = (stepAngle(0) + stepAngle(STEPS.length - 1)) / 2;

// Marker i faces the viewer when the globe sits on step i.
const LATS = [0.32, -0.12, 0.22, -0.18];
const MARKERS: GlobeMarker[] = STEPS.map((_, i) => ({ lon: stepAngle(i) + Math.PI / 2, lat: LATS[i] }));

const FINALE = STEPS.length; // "active" index meaning the call to action

function useMedia(query: string, initial: boolean) {
  const [match, setMatch] = useState(initial);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return match;
}

export default function ProcessSection() {
  const reduce = useMedia("(prefers-reduced-motion: reduce)", false);
  const desktop = useMedia("(min-width: 1024px)", true);

  const sectionRef = useRef<HTMLElement | null>(null);
  const globeRef = useRef<HTMLDivElement | null>(null);
  const stepRefs = useRef<(HTMLLIElement | null)[]>([]);
  const ctaRef = useRef<HTMLDivElement | null>(null);

  // -1 = intro, 0..3 = steps, FINALE = call to action
  const [active, setActive] = useState(-1);

  // Which step has crossed the reading line? Going back needs the step to
  // clear the line by a margin, so a step resting on it can't flicker.
  const { scrollY } = useScroll();
  const activeRef = useRef(active);
  const measure = () => {
    const vh = window.innerHeight;
    // Phones: the line sits just under the sticky globe.
    const readLine = desktop ? vh * 0.5 : (globeRef.current?.getBoundingClientRect().bottom ?? vh * 0.45) + vh * 0.12;
    const pick = (line: number, ctaLine: number) => {
      let n = -1;
      stepRefs.current.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top < line) n = i;
      });
      const cta = ctaRef.current?.getBoundingClientRect();
      if (cta && cta.top < ctaLine) n = FINALE;
      return n;
    };
    let next = pick(readLine, vh * 0.7);
    if (next < activeRef.current) next = pick(readLine + 48, vh * 0.7 + 48);
    if (next !== activeRef.current) {
      activeRef.current = next;
      setActive(next);
    }
  };
  useMotionValueEvent(scrollY, "change", measure);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desktop]);

  // Globe state, animated in time (not scrubbed) whenever the target changes.
  const base = useMotionValue(A_INTRO);
  const route = useMotionValue(0);
  const sway = useMotionValue(0);
  const angle = useTransform(() => base.get() + sway.get());
  const shown = active;

  // Angles wrap, so pick the turn that reads right: moving on through the
  // process always turns forwards (the finale is one forward spin round to the
  // whole route), moving back takes the shortest way.
  const prevShown = useRef(shown);
  useEffect(() => {
    const raw = shown === FINALE ? A_FINAL : shown < 0 ? A_INTRO : stepAngle(shown);
    const from = base.get();
    const TAU = Math.PI * 2;
    const wrap = (v: number) => ((v % TAU) + TAU) % TAU;
    const forward = shown > prevShown.current;
    prevShown.current = shown;
    let delta = forward ? wrap(raw - from) : wrap(raw - from + Math.PI) - Math.PI;
    if (delta > TAU - 0.05) delta -= TAU; // already there: don't spin a full turn
    const toFinale = forward && shown === FINALE;
    const c = animate(
      base,
      from + delta,
      reduce
        ? { duration: 0 }
        : toFinale
          ? { duration: 2.4, ease: [0.45, 0, 0.2, 1] }
          : { duration: 1.1, ease: EASE },
    );
    return () => c.stop();
  }, [shown, reduce, base]);

  useEffect(() => {
    // marker i lights at route i+1; the arc into step i draws from i to i+1
    const target = active === FINALE ? STEPS.length : active + 1;
    const c = animate(route, target, reduce ? { duration: 0 } : { duration: 0.95, ease: EASE, delay: 0.1 });
    return () => c.stop();
  }, [active, reduce, route]);

  // Gentle sway while the section is on screen.
  const onScreen = useInView(sectionRef, { margin: "0px 0px -10% 0px" });
  useAnimationFrame((t) => {
    if (reduce || !onScreen) return;
    sway.set(Math.sin(t / 2600) * 0.05);
  });

  const finale = active === FINALE;

  return (
    <section
      ref={sectionRef}
      id="process"
      data-nav-dark="true"
      className="relative bg-[#050505] px-5 pb-[clamp(24px,4svh,48px)] pt-[clamp(72px,12svh,150px)] text-white lg:px-[clamp(24px,5vw,96px)]"
      aria-labelledby="process-heading"
      style={FONT}
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-x-[clamp(32px,5vw,96px)]">
        {/* Intro */}
        <motion.header
          className="lg:col-start-1 lg:row-start-1"
          initial={reduce ? false : { opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          <h2
            id="process-heading"
            className="m-0 text-[clamp(40px,5.2vw,92px)] font-extrabold uppercase leading-[0.9] tracking-[-0.05em]"
          >
            From first call to launch day
          </h2>
          <p className="m-0 mt-5 max-w-[27rem] text-[clamp(14px,1.1vw,17px)] font-medium leading-[1.5] text-white/60">
            I guide you through every step, so you always know what&apos;s happening, what&apos;s next and what you&apos;ll get.
          </p>
        </motion.header>

        {/* Globe: sticky beside the steps (desktop) or above them (phones) */}
        <div className="sticky top-0 z-10 -mx-5 mt-6 h-[calc(38svh+56px)] pt-14 bg-[linear-gradient(#050505_86%,rgba(5,5,5,0))] pb-[6svh] lg:static lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mx-0 lg:mt-0 lg:h-auto lg:bg-none lg:pb-0">
          <div ref={globeRef} className="relative h-full lg:sticky lg:top-0 lg:h-[100svh]">
            <div className="pointer-events-none absolute left-1/2 top-1/2 aspect-square h-full max-h-[min(100%,92vw)] -translate-x-1/2 -translate-y-1/2 lg:h-auto lg:max-h-none lg:w-[min(100%,86svh)]">
              <motion.div
                className="absolute inset-0"
                animate={{ scale: finale ? 0.94 : 1 }}
                transition={reduce ? { duration: 0 } : { duration: 1.4, ease: EASE }}
              >
                <motion.div
                  className="absolute inset-[4%] rounded-full"
                  animate={{ opacity: finale ? 1 : 0.55 }}
                  transition={{ duration: 1.2, ease: EASE }}
                  style={{
                    background: "radial-gradient(closest-side, rgba(255,255,255,0.08), rgba(255,255,255,0.025) 70%, rgba(255,255,255,0) 100%)",
                  }}
                  aria-hidden="true"
                />
                {finale && !reduce && (
                  <motion.div
                    key="pulse"
                    className="absolute inset-[4%] rounded-full border border-white/50"
                    initial={{ scale: 0.95, opacity: 0.6 }}
                    animate={{ scale: 1.3, opacity: 0 }}
                    transition={{ duration: 1.8, ease: "easeOut", delay: 0.5 }}
                    aria-hidden="true"
                  />
                )}
                <DotGlobe className="absolute inset-0 h-full w-full" angle={angle} route={route} markers={MARKERS} />
              </motion.div>
            </div>
          </div>
        </div>

        {/* Steps */}
        <ol
          className="m-0 mt-[clamp(8px,4svh,72px)] list-none p-0 lg:col-start-1 lg:row-start-2"
        >
          {STEPS.map((step, i) => {
            const on = finale || i === active;
            const lit = on;
            return (
              <li
                key={step.title}
                ref={(el) => { stepRefs.current[i] = el; }}
                aria-current={i === active ? "step" : undefined}
                className="grid grid-cols-[clamp(22px,2.4vw,40px)_1fr] items-baseline border-t border-white/[0.09] py-[clamp(28px,7svh,64px)] last:border-b"
              >
                <span
                  className={`text-[clamp(13px,1vw,15px)] font-semibold tabular-nums transition-colors duration-500 ${lit ? "text-white" : "text-white/30"}`}
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <h3
                  className={`m-0 text-[clamp(24px,2.6vw,44px)] font-extrabold uppercase leading-none tracking-[-0.035em] transition-colors duration-500 ${lit ? "text-white" : "text-white/30"}`}
                >
                  {step.title}
                </h3>
                <p
                  className={`col-start-2 m-0 mt-[clamp(8px,1.4svh,14px)] max-w-[34rem] text-[clamp(14px,1vw,16px)] font-medium leading-[1.55] transition-colors duration-500 ${lit ? "text-white/65" : "text-white/25"}`}
                >
                  {step.body}
                </p>
              </li>
            );
          })}
        </ol>

        {/* Call to action */}
        <div ref={ctaRef} className="mt-[clamp(40px,9svh,96px)] pb-[14svh] lg:col-start-1 lg:row-start-3 lg:pb-[42svh]">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.6 }}
            transition={{ duration: 0.8, ease: EASE }}
            className="flex flex-col items-start gap-[clamp(16px,2.4svh,24px)]"
          >
            <p className="m-0 text-[clamp(28px,3vw,52px)] font-extrabold uppercase leading-[0.92] tracking-[-0.045em]">
              Let&apos;s put yours on the map
            </p>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-[3px] bg-white px-5 py-3 text-[13px] font-semibold uppercase text-black transition-colors hover:bg-white/80 max-lg:w-full max-lg:justify-between"
            >
              Start a project <span aria-hidden="true"><ArrowNE /></span>
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
