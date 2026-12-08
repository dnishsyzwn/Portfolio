"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform, useReducedMotion, type MotionValue } from "framer-motion";

/* ─────────────────────────────────────────────────────────────────────────
   Stack — rows of giant outlined tool names that slide sideways as the page
   scrolls, alternating direction per row. Hovering a name fills it in.
   Same monochrome, uppercase Inter Tight language as the hero and Projects.
───────────────────────────────────────────────────────────────────────── */

const ROWS: { label: string; tools: string[] }[] = [
  {
    label: "Frontend",
    tools: ["Next.js", "TypeScript", "React & React Native", "Tailwind CSS", "JavaScript", "HTML", "CSS"],
  },
  {
    label: "Backend",
    tools: ["Laravel", "PHP", "Spring Boot", "Java", "Node.js", "ASP.NET", "C#", "C++"],
  },
  {
    label: "Data & Tools",
    tools: ["MySQL", "MongoDB", "Firebase", "Git & GitHub", "Postman"],
  },
];

const TOOL_COUNT = ROWS.reduce((n, r) => n + r.tools.length, 0);
const FONT = { fontFamily: '"Inter Tight", var(--font-sans)' };
const EASE = [0.22, 1, 0.36, 1] as const;

function Row({
  label,
  tools,
  index,
  progress,
  reduce,
}: {
  label: string;
  tools: string[];
  index: number;
  progress: MotionValue<number>;
  reduce: boolean;
}) {
  // Even rows travel left, odd rows right. The tool list is repeated so the
  // row never runs out of words while it slides.
  const leftward = index % 2 === 0;
  const x = useTransform(
    progress,
    [0, 1],
    reduce ? ["0%", "0%"] : leftward ? ["0%", "-28%"] : ["-28%", "0%"],
  );
  const words = [...tools, ...tools, ...tools];

  return (
    <motion.div
      className="border-t border-white/10 pt-[clamp(10px,1vw,16px)]"
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 1, ease: EASE, delay: index * 0.08 }}
    >
      <div className="flex items-baseline justify-between px-[clamp(12px,1.1vw,18px)] text-[clamp(11px,0.9vw,14px)] font-semibold uppercase text-white/45" style={FONT}>
        <span>({label})</span>
        <span>{String(tools.length).padStart(2, "0")}</span>
      </div>
      <div className="overflow-hidden py-[clamp(6px,0.8vw,14px)]" aria-hidden="true">
        <motion.div className="flex w-max items-center will-change-transform" style={{ x }}>
          {words.map((tool, i) => (
            <span key={i} className="flex items-center">
              <span
                className="whitespace-nowrap px-[0.18em] font-extrabold uppercase leading-[0.95] tracking-[-0.045em] text-transparent transition-colors duration-300 [-webkit-text-stroke:1px_rgba(255,255,255,0.55)] hover:text-white hover:[-webkit-text-stroke:1px_#fff] text-[clamp(52px,9vw,168px)]"
                style={FONT}
              >
                {tool}
              </span>
              <span className="mx-[0.25em] inline-block h-[clamp(8px,0.9vw,16px)] w-[clamp(8px,0.9vw,16px)] shrink-0 bg-white/70" />
            </span>
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
}

export default function StackSection() {
  const ref = useRef<HTMLElement | null>(null);
  const reduce = !!useReducedMotion();
  // 0 as the section enters at the bottom, 1 as it leaves at the top.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });

  return (
    <section
      ref={ref}
      id="stack"
      data-nav-dark="true"
      className="relative overflow-hidden bg-[#050505] py-[clamp(72px,10vw,160px)] text-white"
      aria-labelledby="stack-heading"
    >
      {/* Header row, on the same column grid as the nav and hero copy */}
      <div className="relative mb-[clamp(32px,5vw,80px)] px-[clamp(12px,1.1vw,18px)] text-[clamp(13px,1.12vw,17px)] font-semibold uppercase leading-[1.08] tracking-[-0.01em]" style={FONT}>
        <h2 id="stack-heading" className="m-0">Stack</h2>
        <p className="m-0 text-white/55">Tools I build with</p>
        <p className="absolute left-1/2 top-0 m-0 hidden md:block">
          Frontend, backend
          <br />
          and the bits in between.
        </p>
        <span className="absolute right-[clamp(12px,1.1vw,18px)] top-0">/02</span>
      </div>

      <div className="flex flex-col gap-[clamp(12px,2vw,32px)]">
        {ROWS.map((row, i) => (
          <Row key={row.label} label={row.label} tools={row.tools} index={i} progress={scrollYProgress} reduce={reduce} />
        ))}
      </div>

      <div className="mt-[clamp(24px,3vw,48px)] flex justify-between border-t border-white/10 px-[clamp(12px,1.1vw,18px)] pt-[clamp(10px,1vw,16px)] text-[clamp(11px,0.9vw,14px)] font-semibold uppercase text-white/45" style={FONT}>
        <span>{TOOL_COUNT} tools</span>
        <span>Hover to light up</span>
      </div>

      {/* Plain list for screen readers (the moving rows are decorative). */}
      <ul className="sr-only">
        {ROWS.map((row) => (
          <li key={row.label}>
            {row.label}: {row.tools.join(", ")}
          </li>
        ))}
      </ul>
    </section>
  );
}
