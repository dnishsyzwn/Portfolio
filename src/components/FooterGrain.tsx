"use client";

import { useEffect, useRef, useState } from "react";

/* ─────────────────────────────────────────────────────────────────────────
   Footer background — the hero's grain language, bookending the page:
     · slow, soft-edged monochrome blobs on a woven 3px cell grid, dithered
       into stipple, with fine film grain on top
     · a pixel-particle build-up: as the footer scrolls in, a ragged front
       rises from the bottom and cells/blocks pop into place around it
       (the reverse of the hero's dissolve). Above the front the canvas is
       transparent, showing the footer's black base.
   Calls onReveal(0…1) each frame so the footer copy can fade in with it.
───────────────────────────────────────────────────────────────────────── */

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
uniform float uReveal; // 0 = nothing built, 1 = fully built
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

  // Woven 3px cell grid, as in the hero.
  const float CELL = 3.0;
  vec2 bgCell = floor(fc / CELL);
  vec2 cuv = (bgCell + 0.5) * CELL / uRes;

  float t = uTime * 0.035;
  vec2 p = vec2(cuv.x * aspect, cuv.y) * 0.85 + vec2(7.3, 2.1);
  vec2 q = vec2(fbm(p + vec2(t, -t * 0.7)), fbm(p + vec2(5.2 - t * 0.5, 1.3 + t)));
  float f = fbm(p + q * 1.7 + vec2(t * 0.4, t * 0.2));
  float shape = smoothstep(0.30, 0.70, f);
  // Composition (mirrors the hero's): a light band sweeping through the
  // middle-right, dark down the left where the CTA sits and across the top
  // band where the links sit.
  shape += 0.4 * smoothstep(0.2, 0.85, cuv.x) - 0.08;
  shape -= 0.45 * smoothstep(0.55, 0.0, cuv.x) * smoothstep(0.25, 0.6, cuv.y);
  // The top of the footer always stays black, so it meets the black section
  // above with no seam. The band's lower edge is smoky: warped by drifting
  // noise so wisps of grain curl up into the black and slowly rise.
  vec2 sp = vec2(cuv.x * aspect * 2.2, cuv.y * 3.0 - uTime * 0.06);
  float smoke = (fbm(sp + vec2(fbm(sp * 1.7 + uTime * 0.03), 0.0) * 1.2) - 0.5) * 0.34;
  shape -= 1.3 * smoothstep(0.68 + smoke, 0.93 + smoke * 0.5, cuv.y);
  shape = clamp(shape, 0.0, 1.0);

  vec3 deep = vec3(5.0 / 255.0); // same black as the sections above (#050505)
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
  // At the very top, settle the weave and grain into the flat page black.
  col = mix(col, deep, smoothstep(0.9, 0.995, uv.y));

  // ── Particle build-up ───────────────────────────────────────────
  // A ragged front rises from the bottom as the footer scrolls in. Near the
  // front, 6px blocks and 3px cells pop in at random, so the edge reads as
  // particles settling; above it nothing is drawn yet.
  vec2 block = floor(fc / 6.0);
  float ragged = (noise(block * 0.07 + vec2(0.0, uTime * 0.25)) - 0.5) * 0.22;
  float jitter = (hash(block * 1.7 + 4.2) - 0.5) * 0.10 + (hash(bgCell * 1.3 + 9.1) - 0.5) * 0.08;
  float front = uReveal * 1.6 - 0.3; // starts below the bottom, clears the top just before the end
  float keep = step(uv.y + ragged + jitter, front);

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

export default function FooterGrain({
  hostRef,
  onReveal,
}: {
  hostRef: React.RefObject<HTMLElement | null>;
  onReveal?: (reveal: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);
  const onRevealRef = useRef(onReveal);
  onRevealRef.current = onReveal;

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) return;

    const gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true });
    if (!gl) { setFailed(true); onRevealRef.current?.(1); return; }
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) { setFailed(true); onRevealRef.current?.(1); return; }
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setFailed(true); onRevealRef.current?.(1); return; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const uReveal = gl.getUniformLocation(prog, "uReveal");

    const resize = () => {
      const w = Math.max(1, Math.round(host.clientWidth));
      const h = Math.max(1, Math.round(host.clientHeight));
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
    };

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Build-up progress: starts as the footer's top enters the screen and
    // completes once most of it is in view.
    const readReveal = () => {
      if (reduceMotion) return 1;
      const r = host.getBoundingClientRect();
      const span = Math.min(r.height, window.innerHeight) * 0.6;
      return Math.min(1, Math.max(0, (window.innerHeight - r.top) / span));
    };

    let time = 30;
    let lastReveal = -1;
    const render = () => {
      const reveal = readReveal();
      if (reveal !== lastReveal) {
        lastReveal = reveal;
        onRevealRef.current?.(reveal);
      }
      gl.uniform1f(uTime, time);
      gl.uniform1f(uReveal, reveal);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    resize();
    render();

    let raf = 0;
    let last = performance.now();
    let visible = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      if (!reduceMotion) time += dt;
      render();
    };
    raf = requestAnimationFrame(loop);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = performance.now();
      if (visible) render();
    });
    io.observe(host);
    const ro = new ResizeObserver(() => { resize(); render(); });
    ro.observe(host);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      // Free the context only once the canvas has really gone. React can re-run
      // this effect on the same canvas, and a lost context can't compile again.
      setTimeout(() => {
        if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
      });
    };
  }, [hostRef]);

  if (failed) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse at 75% 45%, #5a5a5a 0%, #1a1a1a 45%, #050505 100%)" }}
      />
    );
  }
  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 block h-full w-full" />;
}
