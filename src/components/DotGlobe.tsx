"use client";

import { useEffect, useRef } from "react";

/* A slowly turning globe drawn as dots: points spread evenly over a sphere
   (a Fibonacci lattice), kept only where a smooth noise field is high, so
   they clump into continent-like patches. Dots on the near side are bright
   and larger; the far side fades out. Plain 2D canvas, paused off-screen. */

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

export default function DotGlobe({ className }: { className?: string }) {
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
    let angle = 0.8;

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const R = size * 0.46;
      const cx = size / 2, cy = size / 2;
      const ca = Math.cos(angle), sa = Math.sin(angle);
      for (const [x, y, z] of DOTS) {
        // spin around the vertical axis, then tip the axis
        const x1 = x * ca + z * sa;
        const z1 = -x * sa + z * ca;
        const y2 = y * ct - z1 * st;
        const z2 = y * st + z1 * ct;
        if (z2 < -0.15) continue; // far side
        const depth = (z2 + 0.15) / 1.15; // 0 at the limb → 1 facing us
        ctx.globalAlpha = 0.12 + depth * 0.88;
        const d = 0.6 + depth * 1.1;
        ctx.fillStyle = depth > 0.55 ? "#ffffff" : "#bdbdbd";
        ctx.fillRect(cx + x1 * R - d / 2, cy - y2 * R - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
    };
    draw();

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
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
