"use client";

import { useEffect, useRef } from "react";
import type { MotionValue } from "framer-motion";

/* A slowly turning globe drawn as dots: points spread evenly over a sphere
   (a Fibonacci lattice), kept only where a smooth noise field is high, so
   they clump into continent-like patches. Dots on the near side are bright
   and larger; the far side fades out. Plain 2D canvas, paused off-screen. Given an `angle` motion value it
   turns only when that changes (scroll-driven), and can draw a lit route. */

const POINTS = 4200;
const LAND = 0.47; // noise threshold for keeping a dot (higher = less land)

function hash(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}

// Unit-sphere points that survive the "land" mask.
const DOTS: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < POINTS; i++) {
    const y = 1 - (i / (POINTS - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * golden;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const n = noise3(x * 2.2 + 3, y * 2.2 + 1, z * 2.2 + 7) * 0.7 + noise3(x * 5 + 9, y * 5, z * 5 + 2) * 0.3;
    if (n > LAND) out.push([x, y, z]);
  }
  return out;
})();

export type GlobeMarker = { lon: number; lat: number };

type Props = {
  className?: string;
  /** Drive the spin from outside (radians). Without it the globe turns on its own. */
  angle?: MotionValue<number>;
  /** Markers that light up along a route. */
  markers?: GlobeMarker[];
  /** Route progress: marker k lights as this passes k+1; the arc k→k+1 draws from k+1 to k+2. */
  route?: MotionValue<number>;
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function toVec({ lon, lat }: GlobeMarker): [number, number, number] {
  const r = Math.cos(lat);
  return [Math.cos(lon) * r, Math.sin(lat), Math.sin(lon) * r];
}

export default function DotGlobe({ className, angle: angleMV, markers, route }: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let size = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      size = canvas.clientWidth;
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    };
    resize();

    const tilt = 0.38; // radians the axis leans towards the viewer
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    let angle = angleMV ? angleMV.get() : 0.8;
    const pins = (markers ?? []).map(toVec);

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const R = size * 0.46;
      const cx = size / 2, cy = size / 2;
      const ca = Math.cos(angle), sa = Math.sin(angle);
      // sphere point → [screen x, screen y, depth z]
      const project = (x: number, y: number, z: number): [number, number, number] => {
        const x1 = x * ca + z * sa;
        const z1 = -x * sa + z * ca;
        const y2 = y * ct - z1 * st;
        const z2 = y * st + z1 * ct;
        return [cx + x1 * R, cy - y2 * R, z2];
      };
      for (const [x, y, z] of DOTS) {
        // spin around the vertical axis, then tip the axis
        const [px, py, z2] = project(x, y, z);
        if (z2 < -0.15) continue; // far side
        const depth = (z2 + 0.15) / 1.15; // 0 at the limb → 1 facing us
        ctx.globalAlpha = 0.12 + depth * 0.88;
        const d = 0.6 + depth * 1.1;
        ctx.fillStyle = depth > 0.55 ? "#ffffff" : "#bdbdbd";
        ctx.fillRect(px - d / 2, py - d / 2, d, d);
      }

      if (pins.length) {
        const r = route ? route.get() : 0;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#ffffff";
        // arcs between consecutive markers, lifted off the surface
        ctx.lineCap = "round";
        for (let k = 0; k < pins.length - 1; k++) {
          const f = clamp01(r - (k + 1));
          if (f <= 0) continue;
          const [ax, ay, az] = pins[k];
          const [bx, by, bz] = pins[k + 1];
          const dot = ax * bx + ay * by + az * bz;
          const om = Math.acos(Math.max(-1, Math.min(1, dot)));
          const so = Math.sin(om) || 1;
          const N = 56;
          const end = Math.max(1, Math.round(N * f));
          let prev: [number, number, number] | null = null;
          for (let i = 0; i <= end; i++) {
            const t = Math.min(f, i / N);
            const wa = Math.sin((1 - t) * om) / so, wb = Math.sin(t * om) / so;
            const lift = 1 + 0.14 * Math.sin(Math.PI * t);
            const p = project((ax * wa + bx * wb) * lift, (ay * wa + by * wb) * lift, (az * wa + bz * wb) * lift);
            if (prev) {
              const vis = clamp01((Math.min(prev[2], p[2]) - 0.02) / 0.25);
              if (vis > 0) {
                ctx.globalAlpha = 0.85 * vis;
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(prev[0], prev[1]);
                ctx.lineTo(p[0], p[1]);
                ctx.stroke();
              }
            }
            prev = p;
          }
          // travelling head of the arc
          if (f < 1 && prev && prev[2] > 0) {
            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.arc(prev[0], prev[1], 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // markers
        for (let k = 0; k < pins.length; k++) {
          const lit = clamp01((r - k - 0.6) / 0.4);
          const [px, py, z2] = project(...pins[k]);
          const vis = clamp01((z2 + 0.05) / 0.3);
          if (vis <= 0) continue;
          ctx.globalAlpha = vis * (0.35 + 0.65 * lit);
          ctx.beginPath();
          ctx.arc(px, py, 2.2 + lit * 1.8, 0, Math.PI * 2);
          ctx.fill();
          if (lit > 0) {
            ctx.globalAlpha = vis * lit * 0.6;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(px, py, 7 + (1 - lit) * 14, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = vis * lit * 0.12;
            ctx.beginPath();
            ctx.arc(px, py, 18, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;
    };
    draw();

    // Driven from outside: redraw (at most once a frame) when the inputs change.
    if (angleMV) {
      let raf = 0;
      const schedule = () => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          angle = angleMV.get();
          draw();
        });
      };
      const offA = angleMV.on("change", schedule);
      const offR = route?.on("change", schedule);
      const ro = new ResizeObserver(() => { resize(); draw(); });
      ro.observe(canvas);
      return () => { cancelAnimationFrame(raf); offA(); offR?.(); ro.disconnect(); };
    }

    if (reduce) return;
    let raf = 0;
    let last = performance.now();
    let visible = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      angle += dt * 0.12;
      draw();
    };
    raf = requestAnimationFrame(loop);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); });
    io.observe(canvas);
    const ro = new ResizeObserver(() => { resize(); draw(); });
    ro.observe(canvas);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, [angleMV, markers, route]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
