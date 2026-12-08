"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ContactGrain from "@/components/ContactGrain";
import { lockPageScroll } from "@/lib/scroll-lock";
import MobileCatalogue from "./MobileCatalogue";
import styles from "./CatalogueGallery.module.css";
import { ArrowNE } from "@/components/Arrow";


/* ─────────────────────────────────────────────────────────────────────────
   Project Data
───────────────────────────────────────────────────────────────────────── */
export interface CatalogueProject {
  id: string;
  number: string;
  title: string;
  category: string;
  year: string;
  description: string;
  tech: string[];
  image: string;
  bg: string;
  liveUrl?: string;
  githubUrl?: string;
}

const CATALOGUE_PROJECTS: CatalogueProject[] = [
  {
    id: "syncuid-1",
    number: "1",
    title: "Syncuid",
    category: "Collaborative Creator Network",
    year: "2026",
    description:
      "A collaborative project discovery network empowering game developers, artists, and creators to showcase builds, recruit contributors, and coordinate cross-disciplinary teams with real-time sync.",
    tech: ["Next.js 15", "TypeScript", "Tailwind CSS", "Distributed Systems"],
    image: "/syncuid.png",
    bg: "#111215",
    liveUrl: "https://syncuid.com",
    githubUrl: "https://github.com/dnishsyzwn",
  },
  {
    id: "autodetail",
    number: "2",
    title: "AutoDetail",
    category: "Luxury Car Detailing",
    year: "",
    description:
      "A luxury car detailing website with a refined monochrome design, premium service presentation, and a clear booking call to action.",
    tech: [],
    image: "/autodetail.png",
    bg: "#000000",
  },
  {
    id: "car-rental",
    number: "3",
    title: "Car Rental",
    category: "Car Rental & Transport",
    year: "",
    description:
      "A car rental website with a bold black-and-gold design, a prominent vehicle showcase, and clear navigation to services and contact information.",
    tech: [],
    image: "/car-rental.png",
    bg: "#000000",
  },
  {
    id: "stu-1",
    number: "4",
    title: "Sabah Teachers Union",
    category: "Official Portal & Member Services",
    year: "2025",
    description:
      "The official web portal and digital services platform for Sabah's largest educators' union, featuring online membership registration, welfare claims tracking, news dispatch, and administrative resource management.",
    tech: ["Next.js", "Tailwind CSS", "PostgreSQL", "Cloudflare"],
    image: "/stu.png",
    bg: "#081b2e",
    liveUrl: "https://stu.org.my",
    githubUrl: "https://github.com/dnishsyzwn",
  },
  {
    id: "1tusk-1",
    number: "5",
    title: "1Tusk",
    category: "Security Operations Platform",
    year: "2026",
    description:
      "An enterprise security operations and workforce management platform featuring real-time guard deployment tracking, incident logging, attendance analytics, and dynamic shift scheduling.",
    tech: ["React 19", "Node.js", "WebSockets", "Leaflet Geo"],
    image: "/1tusk.png",
    bg: "#f8fafc",
    liveUrl: "https://1tusk.com",
    githubUrl: "https://github.com/dnishsyzwn",
  },
  {
    id: "gocarry-1",
    number: "6",
    title: "GoCarry",
    category: "Logistics & Freight Dispatch",
    year: "2025",
    description:
      "An on-demand freight logistics and lorry booking platform featuring real-time vehicle tier selection, automated route fare calculation, multi-stop pickup scheduling, and fleet dispatch.",
    tech: ["Next.js", "Express.js", "PostgreSQL", "Google Maps API"],
    image: "/gocarry.png",
    bg: "#ffffff",
    liveUrl: "https://gocarry.com",
    githubUrl: "https://github.com/dnishsyzwn",
  },
  {
    id: "sofeena",
    number: "7",
    title: "Sofeena",
    category: "Client · Bridal E-Commerce",
    year: "2026",
    description:
      "A bridal e-commerce store built for a client, with an interactive 3D clothing rail, shoppable styled looks, and a custom WooCommerce shopping experience.",
    tech: ["WordPress", "WooCommerce", "PHP", "Three.js"],
    image: "/sofeena.png",
    bg: "#d9dcdb",
    liveUrl: "https://sofeena.com",
  },
  {
    id: "jati",
    number: "8",
    title: "Jati Corporate Services",
    category: "Client · Corporate Website Revamp",
    year: "2026",
    description:
      "A website revamp for a Malaysian corporate services firm, with a monochrome editorial design, client-editable services, and live Google reviews.",
    tech: ["WordPress", "PHP", "JavaScript", "Google Places API"],
    image: "/jati.png",
    bg: "#0a0a0a",
    liveUrl: "https://jaticorporateservices.my",
  },
  {
    id: "streetwear",
    number: "9",
    title: "Streetwear Showcase",
    category: "Personal · Fashion Storefront",
    year: "2026",
    description:
      "A personal dark editorial streetwear storefront concept, with a full-screen hero, mega menu, product carousel, and scroll-driven motion.",
    tech: ["WordPress", "PHP", "JavaScript", "Lenis"],
    image: "/streetwear.png",
    bg: "#0d0d0d",
  },
  {
    id: "devdash",
    number: "10",
    title: "DnishDev",
    category: "Personal · Freelance Workspace",
    year: "2026",
    description:
      "A personal freelance workspace for tracking client projects, payments, deadlines, tasks, and invoices in one place.",
    tech: ["Next.js", "TypeScript", "Tailwind CSS", "Supabase"],
    image: "/devdash.png",
    bg: "#f3f3f8",
  },
];

/* ─────────────────────────────────────────────────────────────────────────
   3D Hallway Layout Specifications
───────────────────────────────────────────────────────────────────────── */
const DEFAULT_HALLWAY_HALF_WIDTH = 1500; // Responsive default distance to side walls
const Z_START = -950; // Z-position of first painting
const MIN_Z_SPACING = 1500; // Z-distance between neighbouring paintings on a wall

// One loop of the hall: the first half runs down the left wall to the far end,
// the second half comes back along the right wall.
const LEFT_COUNT = Math.ceil(CATALOGUE_PROJECTS.length / 2);
const getSide = (idx: number) => (idx < LEFT_COUNT ? "left" : "right");

function getProjectCoords(idx: number, halfWidth: number = DEFAULT_HALLWAY_HALF_WIDTH, spacing: number = MIN_Z_SPACING) {
  const side = getSide(idx);
  // Depth slot: counts away from the entrance on the left, back towards it on the right.
  const slot = side === "left" ? idx : CATALOGUE_PROJECTS.length - 1 - idx;
  const z = Z_START - slot * spacing;
  // Painting mounted 8px inside hallway from wall plane
  const x = side === "left" ? -halfWidth + 8 : halfWidth - 8;
  return { x, y: 0, z, side };
}

function getCameraTransform(index: number, halfWidth: number = DEFAULT_HALLWAY_HALF_WIDTH, spacing: number = MIN_Z_SPACING) {
  if (index === -1) {
    // Entrance Overview: Standing in center of hallway looking down corridor
    return {
      camX: 0,
      camY: 0,
      camZ: 140,
      rotY: 0,
      rotX: 0,
    };
  }

  const { z, side, x } = getProjectCoords(index, halfWidth, spacing);
  const isLeft = side === "left";
  // Straight-on, close viewing:
  // - Turns 90 degrees directly perpendicular to the wall (no angular distortion or tilt)
  // - Camera aligns precisely with center of artwork in Z (camZ = z)
  // - Steps right in front of the wall (camX dynamically placed 27px from painting surface),
  //   filling almost the entire screen head-on
  // - Eye level centered (camY = 0)
  const camX = isLeft ? x + 27 : x - 27;
  return {
    camX,
    camY: 0,
    camZ: z,
    rotY: isLeft ? -90 : 90,
    rotX: 0,
  };
}

/* ─────────────────────────────────────────────────────────────────────────
   Main Unified Component
───────────────────────────────────────────────────────────────────────── */
type Phase = "stacking" | "stacked" | "transitioning" | "hallway";

export default function CatalogueGallery() {
  useEffect(() => lockPageScroll(), []);
  const [phase, setPhase] = useState<Phase>("stacking");
  const [cardsLoaded, setCardsLoaded] = useState(0);
  const [activeStep, setActiveStep] = useState<number>(-1);
  const [isNavigating, setIsNavigating] = useState(false);
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Responsive painting dimensions to fill almost the entire screen on any device
  const [screenSize, setScreenSize] = useState({ width: 1920, height: 1080 });
  const isMobile = screenSize.width < 768;

  useEffect(() => () => {
    if (navigationTimer.current !== null) clearTimeout(navigationTimer.current);
  }, []);

  // A phone opens directly on a project, including after resizing an overview.
  useEffect(() => {
    if (isMobile && (phase === "hallway" || phase === "transitioning") && activeStep < 0) setActiveStep(0);
  }, [isMobile, phase, activeStep]);

  useEffect(() => {
    const handleResize = () => {
      setScreenSize({ width: window.innerWidth, height: window.innerHeight });
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const { paintingWidth, paintingHeight } = useMemo(() => {
    // Fit between the nav (80px) and the name bar (--bar-space, 110px).
    const maxAvailHeight = Math.max(200, screenSize.height - 80 - 110 - 40);
    const maxAvailWidth = Math.max(540, screenSize.width - 180);

    let h = maxAvailHeight;
    let w = Math.round(h * 1.68);
    if (w > maxAvailWidth) {
      w = maxAvailWidth;
      h = Math.round(w / 1.68);
    }
    return { paintingWidth: w, paintingHeight: h };
  }, [screenSize]);

  // Large screens mean wide paintings, so space them out enough not to touch.
  const zSpacing = Math.max(MIN_Z_SPACING, paintingWidth + 300);

  // Hallway width: placed wide towards the outer edges of the screen
  const hallwayHalfWidth = useMemo(() => {
    return Math.max(900, Math.round(screenSize.width * 0.82));
  }, [screenSize.width]);

  // Entrance Card Stacking Sequencer
  useEffect(() => {
    if (phase !== "stacking") return;
    let current = 0;
    const interval = setInterval(() => {
      current++;
      setCardsLoaded(previous => Math.max(previous, current));
      if (current >= CATALOGUE_PROJECTS.length) {
        clearInterval(interval);
      }
    }, 220); // 220ms interval: slower, cinematic cadence while maintaining overlapping flow

    return () => clearInterval(interval);
  }, [phase]);

  // Handler to enter the 3D gallery
  const handleStart = useCallback(() => {
    setCardsLoaded(CATALOGUE_PROJECTS.length);
    if (isMobile) setActiveStep(0);
    setPhase(current => current === "stacking" || current === "stacked" ? "transitioning" : current);
  }, [isMobile]);

  useEffect(() => {
    if (phase !== "transitioning") return;
    const timer = setTimeout(() => {
      setPhase(current => current === "transitioning" ? "hallway" : current);
    }, 1150);
    return () => clearTimeout(timer);
  }, [phase]);

  // Keyboard navigation & global shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest("header,input,textarea,select,[contenteditable=true]"))) return;
      // Enter and Space belong to a focused button or link.
      if ((e.key === "Enter" || e.key === " ") && e.target instanceof Element && e.target.closest("a,button")) return;
      if (phase === "stacking" || phase === "stacked") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleStart();
        }
      } else if (phase === "hallway") {
        if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " ") {
          e.preventDefault();
          if (activeStep < CATALOGUE_PROJECTS.length - 1 && !isNavigating) {
            goToStep(activeStep + 1);
          }
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          if (activeStep > -1 && !isNavigating) {
            goToStep(activeStep - 1);
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [phase, activeStep, isNavigating, handleStart, isMobile]);

  // Navigate through gallery
  const goToStep = useCallback(
    (newStep: number) => {
      if (newStep < -1 || newStep >= CATALOGUE_PROJECTS.length) return;
      if (newStep === activeStep) return;
      if (isMobile) {
        setActiveStep(newStep);
        return;
      }
      if (isNavigating) return;
      setIsNavigating(true);
      setActiveStep(newStep);
      navigationTimer.current = setTimeout(() => {
        setIsNavigating(false);
      }, 900);
    },
    [isNavigating, activeStep, isMobile]
  );

  const goNext = useCallback(() => {
    if (activeStep < CATALOGUE_PROJECTS.length - 1) {
      goToStep(activeStep + 1);
    }
  }, [activeStep, goToStep]);

  const goPrev = useCallback(() => {
    if (activeStep > -1) {
      goToStep(activeStep - 1);
    }
  }, [activeStep, goToStep]);

  const camera = useMemo(
    () => getCameraTransform(activeStep, hallwayHalfWidth, zSpacing),
    [activeStep, hallwayHalfWidth, zSpacing]
  );
  const activeProject = activeStep >= 0 ? CATALOGUE_PROJECTS[activeStep] : null;

  return (
    <div data-catalogue-phase={phase} className={styles.shell}>
      <ContactGrain className={styles.grain} />

      {/* ═════════════════════════════════════════════════════════════════
          LAYER 1: THE INITIAL STACK & OUTWARD EXPANSION
         ═════════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {(phase === "stacking" || phase === "stacked" || phase === "transitioning") && (
          <motion.div
            key="stack-layer"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className={styles.intro}
            style={{ pointerEvents: phase === "transitioning" ? "none" : "auto" }}
          >
            <h1 className={styles.headline}>Selected work</h1>

            <div onClick={handleStart} className={styles.stack}>
              {CATALOGUE_PROJECTS.map((proj, idx) => {
                if (idx >= cardsLoaded) return null;

                const fromLeft = idx % 2 === 0;
                const zIndex = idx + 1;

                // Stack offset
                const offsetY = (CATALOGUE_PROJECTS.length - 1 - idx) * -2.5;
                const offsetX = (CATALOGUE_PROJECTS.length - 1 - idx) * 1.2;

                // When transitioning, burst cards outward to left & right walls
                const isBursting = phase === "transitioning";
                const burstTargetX = getSide(idx) === "left" ? "-52vw" : "52vw";
                const burstTargetY = `${(idx - (CATALOGUE_PROJECTS.length - 1) / 2) * -7}vh`;

                // Converging lateral entry: starts wide from left/right and becomes progressively centered towards the last card
                const totalProjects = CATALOGUE_PROJECTS.length;
                const progress = totalProjects > 1 ? idx / (totalProjects - 1) : 0; // 0 for first card -> 1 for last card
                const spreadVw = 34 - progress * 28; // 34vw on first card down to 6vw on last card
                const startX = fromLeft ? `-${spreadVw}vw` : `${spreadVw}vw`;

                return (
                  <motion.div
                    key={proj.id}
                    onAnimationComplete={() => {
                      if (idx === CATALOGUE_PROJECTS.length - 1) {
                        setPhase(current => current === "stacking" ? "stacked" : current);
                      }
                    }}
                    initial={{
                      x: startX,
                      y: "52vh",
                      opacity: 0,
                      scale: 0.94,
                    }}
                    animate={{
                      x: isBursting ? burstTargetX : offsetX,
                      y: isBursting ? burstTargetY : offsetY,
                      opacity: isBursting ? 0 : 1,
                      scale: isBursting ? 0.55 : 1,
                    }}
                    transition={{
                      duration: isBursting ? 0.95 : 1.15,
                      delay: isBursting ? idx * 0.04 : 0,
                      // Slower, majestic ease-out curve with buttery zero-velocity landing
                      ease: isBursting ? [0.16, 1, 0.3, 1] : [0.16, 1, 0.3, 1],
                    }}
                    className={styles.card}
                    style={{ zIndex, backgroundColor: proj.bg }}
                  >
                    <img src={proj.image} alt={proj.title} draggable={false} />
                  </motion.div>
                );
              })}
            </div>

            <div className={styles.startArea}>
              <AnimatePresence>
                {(phase === "stacked" || cardsLoaded >= CATALOGUE_PROJECTS.length) && phase !== "transitioning" && (
                  <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                    className={styles.startArea}
                  >
                    <button type="button" onClick={handleStart} className={styles.button}>
                      Enter gallery <span aria-hidden="true"><ArrowNE /></span>
                    </button>
                    <p className={styles.instruction}>(Interactive 3D exhibition)</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═════════════════════════════════════════════════════════════════
          LAYER 2: THE 3D MUSEUM HALLWAY (Reveals when entering/hallway)
         ═════════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {isMobile && (phase === "transitioning" || phase === "hallway") ? (
          <MobileCatalogue key="mobile-gallery" projects={CATALOGUE_PROJECTS} selected={Math.max(0, activeStep)} entering={phase === "transitioning"}
            onSelect={goToStep} />
        ) : (phase === "transitioning" || phase === "hallway") && (
          <motion.div
            key="3d-gallery-layer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.0, ease: "easeInOut" }}
            className={styles.gallery}
          >
            {/* 3D Viewport with Perspective */}
            <div className={styles.viewport}>
              {/* Camera Rig: Moves through physical 3D space */}
              <div
                className={`${styles.rig} absolute w-0 h-0 will-change-transform`}
                style={{
                  transformStyle: "preserve-3d",
                  transform: `
                    rotateY(${camera.rotY}deg)
                    translate3d(${-camera.camX}px, ${-camera.camY}px, ${-camera.camZ}px)
                  `,
                  transition:
                    phase === "transitioning"
                      ? "transform 1.2s cubic-bezier(0.16, 1, 0.3, 1)"
                      : "transform 1.05s cubic-bezier(0.2, 0.8, 0.2, 1)",
                }}
              >
                {/* ── 3D ARTWORKS (Invisible Walls - Floating in black 3D space) ── */}
                {CATALOGUE_PROJECTS.map((proj, idx) => {
                  const coords = getProjectCoords(idx, hallwayHalfWidth, zSpacing);
                  const isSelected = idx === activeStep;
                  const isLeft = coords.side === "left";
                  const wallRotation = isLeft ? "rotateY(90deg)" : "rotateY(-90deg)";

                  return (
                    <div
                      key={proj.id}
                      onClick={() => {
                        if (isSelected && proj.liveUrl) {
                          window.open(proj.liveUrl, "_blank");
                        } else {
                          goToStep(idx);
                        }
                      }}
                      title={isSelected && proj.liveUrl ? `Open ${proj.title} (Live Demo)` : `Walk to ${proj.title}`}
                      data-active={isSelected}
                      className={`${styles.artwork} absolute cursor-pointer`}
                      style={{
                        transformStyle: "preserve-3d",
                        backfaceVisibility: "hidden",
                        transform: `
                          translate3d(${coords.x}px, ${coords.y}px, ${coords.z}px)
                          ${wallRotation}
                        `,
                        width: `${paintingWidth}px`,
                        height: `${paintingHeight}px`,
                        left: `-${paintingWidth / 2}px`,
                        top: `-${paintingHeight / 2}px`,
                      }}
                    >
                      <span className={styles.label}>{proj.title}</span>

                      <div className={styles.frame} style={{ backgroundColor: proj.bg }}>
                        <img src={proj.image} alt={proj.title} draggable={false} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═════════════════════════════════════════════════════════════════
          LAYER 3: THE NAME, WITH AN ARROW EITHER SIDE
         ═════════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {!isMobile && (phase === "hallway" || phase === "transitioning") && (
          <motion.div
            key="name-bar"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className={styles.bar}
          >
            <button type="button" className={styles.arrow} onClick={goPrev} disabled={activeStep === -1} aria-label="Previous project">
              <ChevronLeft size={24} aria-hidden="true" />
            </button>
            <h1 className={styles.name} aria-live="polite">
              {activeProject ? activeProject.title : "Selected work"}
            </h1>
            <button type="button" className={styles.arrow} onClick={goNext} disabled={activeStep === CATALOGUE_PROJECTS.length - 1} aria-label="Next project">
              <ChevronRight size={24} aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
