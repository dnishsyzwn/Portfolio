"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";

/* ─────────────────────────────────────────────────────────────────────────
   Page transition — the hero's pixel dissolve, between pages.
     · cover: on an internal link click, a ragged front of grain pixels
       builds up from the bottom until the screen is covered
     · the route changes underneath
     · reveal: the front keeps rising and the pixels drop out from the
       bottom, like the hero's scroll wipe, uncovering the new page
   The preloader borrows the same wipe by sending "portfolio:dissolve" with a
   callback to run while the screen is covered.
   The canvas sits above everything and is only drawn while a transition
   runs. With reduced motion, links navigate straight away.
───────────────────────────────────────────────────────────────────────── */

const COVER_MS = 650;
const REVEAL_MS = 800;
const SETTLE_MS = 220; // give the new page a moment to draw (e.g. the hero's WebGL) before uncovering it
const MAX_WAIT_MS = 5000; // reveal anyway if the new route never arrives

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uIn;  // 0 → 1: pixels build up from the bottom
uniform float uOut; // 0 → 1: pixels drop out from the bottom
varying vec2 vUv;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = vUv;
  vec2 fc = gl_FragCoord.xy;
  float aspect = uRes.x / uRes.y;

  // Same woven 3px grain as the hero.
  const float CELL = 3.0;
  vec2 bgCell = floor(fc / CELL);
  vec2 cuv = (bgCell + 0.5) * CELL / uRes;

  float t = uTime * 0.035;
  vec2 p = vec2(cuv.x * aspect, cuv.y) * 0.85 + vec2(3.1, 5.4);
  vec2 q = vec2(fbm(p + vec2(t, -t * 0.7)), fbm(p + vec2(5.2 - t * 0.5, 1.3 + t)));
  float f = fbm(p + q * 1.7 + vec2(t * 0.4, t * 0.2));
  float shape = smoothstep(0.30, 0.70, f);
  shape += 0.35 * smoothstep(0.15, 0.85, cuv.x) - 0.22;
  shape -= 0.40 * smoothstep(0.30, 0.0, cuv.y);
  shape = clamp(shape, 0.0, 1.0);

  vec3 deep = vec3(0.012);
  vec3 mid = vec3(0.17);
  vec3 pale = vec3(0.84);
  vec3 col = mix(deep, mid, smoothstep(0.0, 0.55, shape));
  col = mix(col, pale, smoothstep(0.55, 1.0, shape));

  vec2 inCell = mod(fc, CELL);
  float seam = 1.0 - step(1.0, inCell.x) * step(1.0, inCell.y);
  float checker = mod(bgCell.x + bgCell.y, 2.0) - 0.5;
  col *= 1.0 - seam * (0.05 + 0.13 * shape);
  col *= 1.0 + checker * 0.07 * shape;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float dotOn = step(hash(bgCell + 3.3), lum * 1.1);
  col = mix(col, col * (0.72 + 0.56 * dotOn), 0.30);
  col += (hash(fc) - 0.5) * (0.03 + 0.04 * lum);

  // Ragged fronts, broken into 6px blocks and 3px cells (as in the hero).
  vec2 block = floor(fc / 6.0);
  float ragged = (noise(block * 0.07 + vec2(0.0, uTime * 0.25)) - 0.5) * 0.22;
  float jitter = (hash(block * 1.7 + 4.2) - 0.5) * 0.10 + (hash(bgCell * 1.3 + 9.1) - 0.5) * 0.08;
  float h = uv.y + ragged + jitter;
  float built = step(h, uIn * 1.6 - 0.3);
  float kept = step(uOut * 1.6 - 0.3, h);
  float keep = built * kept;

  gl_FragColor = vec4(col * keep, keep); // premultiplied alpha
}`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // "idle" → "cover" → "covered" (waiting for the route) → "reveal" → "idle"
  const phase = useRef<"idle" | "cover" | "covered" | "reveal">("idle");
  const pathRef = useRef(pathname);
  const startReveal = useRef<() => void>(() => {});
  // The canvas is portalled to <body>: inside <main> it would be trapped
  // under the nav's stacking layer.
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);

  // The new route has arrived: uncover it.
  useEffect(() => {
    if (pathRef.current === pathname) return;
    pathRef.current = pathname;
    if (phase.current === "cover" || phase.current === "covered") startReveal.current();
  }, [pathname]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !host) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = reduce ? null : canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true });

    let uRes: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uIn: WebGLUniformLocation | null = null;
    let uOut: WebGLUniformLocation | null = null;
    let ready = false;
    if (gl) {
      const vs = compile(gl, gl.VERTEX_SHADER, VERT);
      const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
      if (vs && fs) {
        const prog = gl.createProgram()!;
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          gl.useProgram(prog);
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
          const aPos = gl.getAttribLocation(prog, "aPos");
          gl.enableVertexAttribArray(aPos);
          gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
          uRes = gl.getUniformLocation(prog, "uRes");
          uTime = gl.getUniformLocation(prog, "uTime");
          uIn = gl.getUniformLocation(prog, "uIn");
          uOut = gl.getUniformLocation(prog, "uOut");
          ready = true;
        }
      }
    }

    const resize = () => {
      if (!gl) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(uRes, w, h);
    };

    let raf = 0;
    let fallback = 0;
    let t0 = 0;
    let clock = 40;
    const draw = (vIn: number, vOut: number) => {
      if (!gl) return;
      gl.uniform1f(uTime, clock);
      gl.uniform1f(uIn, vIn);
      gl.uniform1f(uOut, vOut);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const finish = () => {
      cancelAnimationFrame(raf);
      phase.current = "idle";
      canvas.style.visibility = "hidden";
      if (gl) gl.clear(gl.COLOR_BUFFER_BIT);
    };

    startReveal.current = () => {
      clearTimeout(fallback);
      if (!ready) { finish(); return; }
      // Let the new page paint under the cover first.
      setTimeout(() => {
        cancelAnimationFrame(raf);
        phase.current = "reveal";
        t0 = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - t0) / REVEAL_MS);
          clock += 1 / 60;
          draw(1, easeInOut(k));
          if (k < 1) raf = requestAnimationFrame(step);
          else finish();
        };
        raf = requestAnimationFrame(step);
      }, SETTLE_MS);
    };

    const cover = (whenCovered: () => void) => {
      phase.current = "cover";
      resize();
      canvas.style.visibility = "visible";
      t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / COVER_MS);
        clock += 1 / 60;
        draw(easeInOut(k), 0);
        if (k < 1) {
          raf = requestAnimationFrame(step);
        } else {
          if (phase.current === "cover") phase.current = "covered";
          whenCovered();
          // Keep the grain alive while the route loads.
          const idle = () => {
            if (phase.current !== "covered") return;
            clock += 1 / 60;
            draw(1, 0);
            raf = requestAnimationFrame(idle);
          };
          raf = requestAnimationFrame(idle);
        }
      };
      raf = requestAnimationFrame(step);
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement).closest("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const raw = anchor.getAttribute("href");
      if (!raw || raw.startsWith("mailto:") || raw.startsWith("tel:")) return;
      let dest: URL;
      try { dest = new URL(anchor.href); } catch { return; }
      if (dest.origin !== window.location.origin) return;
      if (dest.pathname === window.location.pathname) return; // same page (hash links scroll as usual)
      e.preventDefault();
      if (phase.current !== "idle") return;
      const href = dest.pathname + dest.search + dest.hash;
      if (!ready) { router.push(href); return; }
      cover(() => {
        router.push(href);
        fallback = window.setTimeout(() => startReveal.current(), MAX_WAIT_MS);
      });
    };

    const onDissolve = (e: Event) => {
      if (!ready || phase.current !== "idle") return;
      e.preventDefault(); // tells the sender the wipe is handled
      const whenCovered = (e as CustomEvent<() => void>).detail;
      cover(() => {
        whenCovered();
        startReveal.current();
      });
    };

    document.addEventListener("click", onClick, { capture: true });
    window.addEventListener("resize", resize);
    window.addEventListener("portfolio:dissolve", onDissolve);
    return () => {
      window.removeEventListener("portfolio:dissolve", onDissolve);
      document.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(raf);
      clearTimeout(fallback);
    };
  }, [router, host]);

  return (
    <div className="relative w-full min-h-screen">
      {host &&
        createPortal(
          <canvas
            ref={canvasRef}
            className="pointer-events-none fixed inset-0 z-[9999] h-full w-full"
            style={{ visibility: "hidden" }}
            aria-hidden="true"
          />,
          host,
        )}
      <div className="w-full">{children}</div>
    </div>
  );
}
