"use client";

import { useRef } from "react";
import {
  motion,
  useScroll,
  useTransform,
  useReducedMotion,
  type MotionValue,
  type Variants,
} from "framer-motion";

/* ─────────────────────────────────────────────────────────────────────────
   Projects — under the hero:
     · intro: big "PROJECTS" heading + an image slot. It pins to the screen
       and sinks back (scales down, darkens) as the first project covers it.
     · one full-bleed panel per project, scrolling in normal flow, each with
       layered parallax (slow background, slightly faster thumbnail strip) and text that
       animates in as it arrives.

   To use your own intro image: put it in /public (e.g. /public/projects-cover.jpg)
   and set PROJECTS_IMAGE to its path. Until then a placeholder frame shows.
   Each project can also take `thumbs` (an array of image paths) for its
   strip; without them the strip shows close-up crops of `image`.
───────────────────────────────────────────────────────────────────────── */

const PROJECTS_IMAGE: string | null = "/projects-cover.jpg";
// Where the 2:3 photo is cropped into the 4:5 slot (shown in black and white
// to suit the monochrome page).
const PROJECTS_IMAGE_FOCUS = "center 55%";

interface Project {
  title: string;
  image: string;
  category: string;
  year: string;
  stack: string;
  liveUrl?: string;
  thumbs?: string[];
}

// Shown on the home page, in this order.
const PROJECTS: Project[] = [
  {
    title: "Jati",
    image: "/jati.png",
    category: "Corporate website",
    year: "2026",
    stack: "WordPress · Google Places",
    liveUrl: "https://jaticorporateservices.my",
  },
  {
    title: "Streetwear Showcase",
    image: "/streetwear.png",
    category: "Fashion storefront",
    year: "2026",
    stack: "WordPress · Lenis",
  },
  {
    title: "Sofeena",
    image: "/sofeena.png",
    category: "Bridal e-commerce",
    year: "2026",
    stack: "WooCommerce · Three.js",
    liveUrl: "https://sofeena.com",
  },
  {
    title: "AutoDetail",
    image: "/autodetail.png",
    category: "Luxury car detailing",
    year: "2026",
    stack: "Tailwind CSS · Lenis · Canvas",
  },
];

const FONT = { fontFamily: '"Inter Tight", var(--font-sans)' };
const EASE = [0.22, 1, 0.36, 1] as const;

// Thumbnail crops, used when a project has no thumbs of its own: close-up
// crops of its screenshot ([x%, y%] focus points).
const CROPS: [number, number][] = [
  // The first three are the ones phones show, so they sit on content, not corners.
  [30, 45], [50, 20], [80, 60], [0, 0], [100, 0], [0, 100], [100, 100],
];

/* ── Text animation helpers ─────────────────────────────────────────────── */

const lettersParent: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.03 } },
};
const letter: Variants = {
  hidden: { y: "105%" },
  shown: { y: "0%", transition: { duration: 1, ease: EASE } },
};
const fadeUp: Variants = {
  hidden: { y: 16, opacity: 0 },
  shown: (i: number = 0) => ({
    y: 0,
    opacity: 1,
    transition: { duration: 0.8, ease: EASE, delay: 0.2 + i * 0.06 },
  }),
};

const thumbIn: Variants = {
  hidden: { y: 40, opacity: 0, scale: 0.92 },
  shown: (i: number) => ({
    y: 0,
    opacity: 1,
    scale: 1,
    transition: { duration: 0.8, ease: EASE, delay: 0.15 + i * 0.06 },
  }),
};

/** Splits text into letters that rise out of a mask, one after another. */
function RisingText({ text, className }: { text: string; className?: string }) {
  // Each word is its own masked group, so long titles can wrap between words.
  return (
    <motion.span variants={lettersParent} className={`inline-flex flex-wrap gap-x-[0.22em] ${className ?? ""}`} aria-label={text}>
      {text.split(" ").map((word, w) => (
        <span key={w} className="inline-flex overflow-hidden pb-[0.04em]" aria-hidden="true">
          {Array.from(word).map((ch, i) => (
            <motion.span key={i} variants={letter} className="inline-block">
              {ch}
            </motion.span>
          ))}
        </span>
      ))}
    </motion.span>
  );
}

/* ── Intro (sticky; sinks back as the first project scrolls over it) ───── */

function Intro({ cover, reduce }: { cover: MotionValue<number>; reduce: boolean }) {
  const scale = useTransform(cover, [0, 1], reduce ? [1, 1] : [1, 0.88]);
  const y = useTransform(cover, [0, 1], reduce ? ["0vh", "0vh"] : ["0vh", "-4vh"]);
  const shade = useTransform(cover, [0, 1], [0, 0.75]);
  const imgY = useTransform(cover, [0, 1], reduce ? ["0%", "0%"] : ["0%", "-8%"]);
  return (
    <div className="sticky top-0 z-0 h-[100svh] w-full overflow-hidden bg-[#050505]">
      <motion.div
        className="grid h-full w-full origin-top grid-cols-1 content-center items-center gap-6 px-[clamp(12px,1.1vw,18px)] py-24 text-white md:grid-cols-2 md:gap-6"
        style={{ scale, y }}
        initial="hidden"
        whileInView="shown"
        viewport={{ amount: 0.5, once: true }}
      >
        <h2 id="projects-heading" className="font-extrabold uppercase leading-[0.85] tracking-[-0.045em] text-[clamp(56px,11vw,200px)] max-md:text-[18.5vw]" style={FONT}>
          <RisingText text="Projects" />
        </h2>

        <motion.div variants={fadeUp} custom={2} className="relative aspect-[4/5] w-full overflow-hidden md:ml-auto md:w-[85%]">
          <motion.div className="absolute inset-x-0 -top-[6%] h-[112%]" style={{ y: imgY }}>
            {PROJECTS_IMAGE ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={PROJECTS_IMAGE} alt="Danish Syazwan in a graduation gown at an art gallery" className="h-full w-full object-cover grayscale" style={{ objectPosition: PROJECTS_IMAGE_FOCUS }} />
            ) : (
              <div className="flex h-full w-full items-center justify-center border border-dashed border-white/25 bg-white/[0.03]">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-white/45">Image placeholder</span>
              </div>
            )}
          </motion.div>
        </motion.div>
      </motion.div>
      <motion.div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: shade }} />
    </div>
  );
}

/* ── Project panel ──────────────────────────────────────────────────────── */
// Panels scroll in normal flow (no pinning). Inside each, three layers move at
// different speeds as it crosses the screen, all tied 1:1 to the (Lenis-
// smoothed) scroll, so nothing jumps:
//   · background image — slower than the page (drifts down relative to it)
//   · title + meta row — with the page
//   · thumbnail strip — a little faster than the page

function ProjectPanel({ project, reduce }: { project: Project; reduce: boolean }) {
  const ref = useRef<HTMLElement | null>(null);
  // 0 when the panel's top enters at the bottom of the screen, 1 when its bottom leaves the top.
  const { scrollYProgress: pass } = useScroll({ target: ref, offset: ["start end", "end start"] });

  const bgY = useTransform(pass, [0, 1], reduce ? ["0%", "0%"] : ["-18%", "18%"]);
  const bgScale = useTransform(pass, [0, 0.5, 1], reduce ? [1, 1, 1] : [1.12, 1.04, 1.12]);
  const stripY = useTransform(pass, [0, 1], reduce ? ["0vh", "0vh"] : ["14vh", "-14vh"]);

  const thumbs = project.thumbs?.length
    ? project.thumbs.map((src) => ({ src, pos: "center", size: "cover" }))
    : CROPS.map(([x, y]) => ({ src: project.image, pos: `${x}% ${y}%`, size: "240%" }));

  const longest = Math.max(...project.title.split(" ").map((w) => w.length));

  const meta = ([
    ["Type", project.category],
    ["Year", project.year],
    ["Stack", project.stack],
  ] as [string, string][]).filter(([, v]) => v);

  return (
    <motion.article
      ref={ref}
      className="relative h-[110svh] w-full overflow-hidden bg-[#050505] text-white"
      initial="hidden"
      whileInView="shown"
      viewport={{ amount: 0.35, once: true }}
      aria-label={project.title}
    >
      {/* Background (slow layer) */}
      <motion.div
        className="absolute inset-x-0 -top-[20%] h-[140%] bg-cover bg-center will-change-transform"
        style={{ backgroundImage: `url(${project.image})`, y: bgY, scale: bgScale }}
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/20 to-black/70" aria-hidden="true" />

      {/* Title (page-speed layer) */}
      <h3
        className="absolute left-[clamp(12px,1.6vw,28px)] right-[clamp(12px,1.6vw,28px)] top-[clamp(56px,7vw,96px)] font-extrabold uppercase leading-[0.82] tracking-[-0.05em] [--base:clamp(40px,13vw,240px)] max-md:top-[76px] max-md:[--base:24vw]"
        style={{ ...FONT, fontSize: `min(var(--base), calc((100vw - 32px) / ${longest * 0.7}))` }}
      >
        <RisingText text={project.title} />
      </h3>

      {/* Thumbnail strip (slightly faster layer) */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4" aria-hidden="true">
        <motion.div className="flex justify-center gap-[clamp(6px,0.9vw,14px)] will-change-transform" style={{ y: stripY }}>
          {thumbs.map((t, i) => (
            <motion.div
              key={i}
              custom={i}
              variants={thumbIn}
              className={`aspect-[4/3] w-[clamp(96px,7.4vw,126px)] max-md:w-[27vw] shrink-0 overflow-hidden bg-neutral-900 shadow-[0_10px_30px_rgba(0,0,0,0.45)] ${i > 2 ? "hidden md:block" : ""}`}
              style={{ backgroundImage: `url(${t.src})`, backgroundPosition: t.pos, backgroundSize: t.size }}
            />
          ))}
        </motion.div>
      </div>

      {/* Meta row (page-speed layer) */}
      <div className="absolute inset-x-[clamp(12px,1.6vw,28px)] bottom-[calc(10svh+clamp(20px,1.6vw,26px))] flex flex-wrap items-end justify-between gap-y-4 text-[clamp(11px,0.9vw,15px)] font-semibold uppercase tracking-[-0.01em]" style={FONT}>
        <div className="flex flex-col gap-y-1.5 md:flex-row md:flex-wrap md:gap-x-[clamp(20px,3.4vw,56px)] md:gap-y-1">
          {meta.map(([k, v], i) => (
            <motion.p key={k} custom={i} variants={fadeUp} className="m-0">
              <span className="inline-block min-w-[3.6em] text-white/55 md:min-w-0">{k}</span>&nbsp; {v}
            </motion.p>
          ))}
        </div>
        {project.liveUrl && (
          <motion.a
            custom={3}
            variants={fadeUp}
            href={project.liveUrl}
            target="_blank"
            rel="noreferrer"
            className="group pointer-events-auto relative z-10 text-[clamp(13px,1.15vw,19px)] transition-opacity hover:opacity-70"
          >
            See live <span className="inline-block transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5">↗</span>
          </motion.a>
        )}
      </div>
    </motion.article>
  );
}

/* ── Section ────────────────────────────────────────────────────────────── */

export default function ProjectsSection() {
  const listRef = useRef<HTMLDivElement | null>(null);
  const reduce = !!useReducedMotion();
  // 0 → 1 while the first project slides up over the intro.
  const { scrollYProgress: cover } = useScroll({ target: listRef, offset: ["start end", "start start"] });

  return (
    // id="work" keeps the hero's (Scroll) link and the footer's /#work link working;
    // data-nav-dark keeps the nav light-on-dark over this section.
    <section id="work" data-nav-dark="true" className="relative bg-[#050505]" aria-labelledby="projects-heading">
      <Intro cover={cover} reduce={reduce} />
      <div ref={listRef} className="relative z-10">
        {PROJECTS.map((p) => (
          <ProjectPanel key={p.title} project={p} reduce={reduce} />
        ))}
      </div>
    </section>
  );
}
