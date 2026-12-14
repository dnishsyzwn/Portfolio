"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./GrainHero.module.css";

/* ─────────────────────────────────────────────────────────────────────────
   Grain hero — a full-bleed WebGL scene:
   · slow domain-warped blobs in deep teal → pale sage
   · a giant stippled wordmark whose edges dissolve into film grain
   · a cursor "blade" that slices a strip through blobs and wordmark alike
   The trail is painted into a small 2D canvas (velocity in RG, strength in B)
   and uploaded as a texture each frame — cheap fluid-like distortion.
───────────────────────────────────────────────────────────────────────── */

const WORD = "DNISHDEV";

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
uniform sampler2D uText;
uniform sampler2D uTrail;
uniform float uWipe; // 0 = hero intact, 1 = fully dissolved (scroll-driven)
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

// Cursor stroke (soft-edged, trail strength 0 → 1 from outside to centre):
//  · letters thin out into stipple — dense at the stroke edges, sparse in the
//    middle — with a few particles spilling loose
//  · the background's woven texture is wiped smooth into a soft smear with a
//    slightly darker streak through the core
//  · inside the stroke everything shifts a little (CUT_AT), so it reads as cut
const float CUT_AT = 0.18;
const float CARVE_LO = 0.10;
const float CARVE_HI = 0.70;
// How far the cut band shifts: mostly sideways across the stroke, a little along it.
const float SLICE_PX = 12.0;
vec2 sliceOffset(vec4 trail) {
  vec2 v = (trail.rg - 0.5) * 2.0;
  float len = length(v);
  vec2 dir = len > 0.02 ? v / len : vec2(0.0);
  vec2 across = vec2(-dir.y, dir.x);
  return (across * 0.85 + dir * 0.35) * SLICE_PX / uRes;
}

void main() {
  vec2 uv = vUv;
  vec2 fc = gl_FragCoord.xy;
  float aspect = uRes.x / uRes.y;

  // Always-alive particles: the grain pattern steps ~6×/s but crossfades
  // between steps (no hard flicker).
  float tt = uTime * 6.0;
  float f0 = floor(tt);
  float fr = smoothstep(0.0, 1.0, fract(tt));
  float tn = mix(hash(fc * 1.37 + f0 * 17.0), hash(fc * 1.37 + (f0 + 1.0) * 17.0), fr);

  // ── Cursor stroke ────────────────────────────────────────────────
  vec4 tr = texture2D(uTrail, uv);
  float str = tr.b;
  vec2 slice = sliceOffset(tr) * step(CUT_AT, str);
  float carve = smoothstep(CARVE_LO, CARVE_HI, str);

  // Background is rendered on a coarse pixel grid (like a woven print):
  // every 3px cell takes one colour, sampled at the cell centre.
  const float CELL = 3.0;
  vec2 bgCell = floor(fc / CELL);
  vec2 cuv = (bgCell + 0.5) * CELL / uRes;
  vec4 trc = texture2D(uTrail, cuv);
  cuv -= sliceOffset(trc) * step(CUT_AT, trc.b);

  // Large, slow, soft-edged shapes.
  float t = uTime * 0.035;
  vec2 p = vec2(cuv.x * aspect, cuv.y) * 0.85;
  vec2 q = vec2(fbm(p + vec2(t, -t * 0.7)), fbm(p + vec2(5.2 - t * 0.5, 1.3 + t)));
  float f = fbm(p + q * 1.7 + vec2(t * 0.4, t * 0.2));
  float shape = smoothstep(0.30, 0.70, f);
  // Composition bias: dark top-left and bottom edge, light band through the middle-right.
  shape += 0.35 * smoothstep(0.15, 0.85, cuv.x) - 0.22; // mostly black, minimal
  shape -= 0.45 * smoothstep(0.55, 1.0, cuv.y) * (1.0 - smoothstep(0.35, 0.7, cuv.x));
  shape -= 0.40 * smoothstep(0.30, 0.0, cuv.y);
  shape -= 0.60 * smoothstep(0.78, 1.0, cuv.y); // keep the nav/label band dark
  shape = clamp(shape, 0.0, 1.0);

  // Monochrome palette (Streetwear Showcase): near-black → graphite → light grey.
  vec3 deep = vec3(0.012);
  vec3 mid = vec3(0.17);
  vec3 pale = vec3(0.84);
  vec3 col = mix(deep, mid, smoothstep(0.0, 0.55, shape));
  col = mix(col, pale, smoothstep(0.55, 1.0, shape));
  vec3 smoothCol = col; // untextured tone, used where the stroke wipes the weave away

  // Weave: a 1px seam between cells plus an alternating over/under checker,
  // both strongest in the light areas where the reference texture shows most.
  vec2 inCell = mod(fc, CELL);
  float seam = 1.0 - step(1.0, inCell.x) * step(1.0, inCell.y);
  float checker = mod(bgCell.x + bgCell.y, 2.0) - 0.5;
  col *= 1.0 - seam * (0.05 + 0.13 * shape);
  col *= 1.0 + checker * 0.07 * shape;

  // Per-cell stipple: each cell is dithered on/off against its brightness.
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float dotOn = step(hash(bgCell + 3.3), lum * 1.1);
  col = mix(col, col * (0.72 + 0.56 * dotOn), 0.30);

  // Fine film grain on top — static per pixel (no flicker).
  col += (hash(fc) - 0.5) * (0.03 + 0.04 * lum);

  // Under the stroke the weave and stipple are wiped smooth (a soft smear,
  // lifted slightly), with a darker streak along the core.
  col = mix(col, smoothCol * 1.04, carve * 0.6);
  col *= 1.0 - smoothstep(0.55, 0.95, str) * 0.25;
  col += (hash(fc * 1.91 + f0) - 0.5) * 0.06 * carve; // keep it filmic, not plastic

  // Wordmark: grainy soft edge whose outline drifts on a slow flow field, with
  // stray specks popping just outside it. The stroke cuts it with the background.
  vec2 flow = (vec2(noise(fc * 0.035 + vec2(uTime * 0.7, 0.0)),
                    noise(fc * 0.035 + vec2(31.0, -uTime * 0.6))) - 0.5) * 4.0 / uRes;
  vec2 stray = (vec2(hash(fc + f0 * 3.1), hash(fc * 1.3 + f0 * 5.7)) - 0.5) * 7.0 / uRes;

  // A few particles scatter loose where the stroke passes.
  vec2 scatter = (vec2(hash(fc * 0.913 + f0 * 3.1), hash(fc * 1.71 + f0 * 9.4)) - 0.5) * 22.0 / uRes * carve;
  vec2 tuv = uv - slice + flow + stray + scatter;
  float a = texture2D(uText, tuv).a;
  float mask = smoothstep(0.40, 0.60, a + (tn - 0.5) * 0.5);
  // Stipple-thin the letters: keep a pixel only if its own animated noise is
  // under the remaining density (1 at the stroke edge → ~0.2 in the middle).
  float tn2 = mix(hash(fc * 2.13 + f0 * 5.9), hash(fc * 2.13 + (f0 + 1.0) * 5.9), fr);
  mask *= step(tn2, 1.0 - carve * 0.8);
  float speck = mix(hash(fc * 0.71 + f0 * 7.3), hash(fc * 0.71 + (f0 + 1.0) * 7.3), fr);
  vec3 ink = vec3(0.975) - (speck - 0.5) * 0.12; // shimmering speckle inside the letters
  col = mix(col, ink, mask);

  // ── Scroll wipe ─────────────────────────────────────────────────
  // A ragged dissolve front rises from the bottom as you scroll. Near the
  // front, 6px blocks and finer 3px cells drop out at random, so the edge
  // breaks up into particles; below it everything is gone (transparent),
  // revealing the next section's background behind the canvas.
  vec2 block = floor(fc / 6.0);
  float ragged = (noise(block * 0.07 + vec2(0.0, uTime * 0.25)) - 0.5) * 0.22;
  float wipeJitter = (hash(block * 1.7 + 4.2) - 0.5) * 0.10 + (hash(bgCell * 1.3 + 9.1) - 0.5) * 0.08;
  float front = uWipe * 1.55 - 0.3; // starts below the screen, clears the top just before the end
  float keep = step(front, uv.y + ragged + wipeJitter);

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

export default function GrainHero() {
  const runwayRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [glFailed, setGlFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    const runway = runwayRef.current;
    const overlay = overlayRef.current;
    if (!canvas || !section || !runway || !overlay) return;

    // Alpha so the scroll wipe can dissolve the hero into the page behind it.
    const gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) { setGlFailed(true); return; }

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) { setGlFailed(true); return; }
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setGlFailed(true); return; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const uWipe = gl.getUniformLocation(prog, "uWipe");
    gl.uniform1i(gl.getUniformLocation(prog, "uText"), 0);
    gl.uniform1i(gl.getUniformLocation(prog, "uTrail"), 1);

    const makeTex = (unit: number) => {
      const tex = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };
    const textTex = makeTex(0);
    const trailTex = makeTex(1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    // ── Wordmark texture ──────────────────────────────────────────────
    const textCanvas = document.createElement("canvas");
    const tctx = textCanvas.getContext("2d")!;
    const drawText = () => {
      const w = canvas.width;
      const h = canvas.height;
      textCanvas.width = w;
      textCanvas.height = h;
      tctx.clearRect(0, 0, w, h);
      const isMobile = w < 768;
      const family = `"Inter Tight", "Geist", sans-serif`;
      const ls = -0.035;
      tctx.font = `800 100px ${family}`;
      (tctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${ls * 100}px`;
      const m = tctx.measureText(WORD);
      const measured = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width;
      const target = w * (isMobile ? 0.86 : 0.84);
      const size = (100 * target) / measured;
      tctx.font = `800 ${size}px ${family}`;
      (tctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${ls * size}px`;
      tctx.textAlign = "center";
      tctx.textBaseline = "middle";
      tctx.fillStyle = "#fff";
      // A soft blur gives the alpha ramp the shader turns into stippled edges.
      tctx.filter = `blur(${Math.max(1.2, size * 0.012)}px)`;
      const wordY = h * (isMobile ? 0.5 : 0.49);
      tctx.fillText(WORD, w / 2, wordY);
      tctx.filter = "none";
      // Tell the DOM where the letters end, so the role line can sit right under them.
      const box = tctx.measureText(WORD);
      const toCss = section.clientWidth / Math.max(1, w);
      section.style.setProperty("--word-left", `${(w / 2 - box.actualBoundingBoxLeft) * toCss}px`);
      section.style.setProperty("--word-bottom", `${(wordY + box.actualBoundingBoxDescent) * toCss}px`);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);
    };

    // ── Cursor trail texture ──────────────────────────────────────────
    // Trail map matches the hero aspect so brush radii are true screen pixels.
    const TW = 384;
    let TH = 216;
    const BRUSH_PX = 42; // dissolve radius on screen — just a little larger than the cursor
    const trailCanvas = document.createElement("canvas");
    trailCanvas.width = TW;
    trailCanvas.height = TH;
    const rctx = trailCanvas.getContext("2d", { willReadFrequently: false })!;
    rctx.fillStyle = "rgb(128,128,0)";
    rctx.fillRect(0, 0, TW, TH);
    const brushRad = () => (BRUSH_PX / Math.max(1, section.clientWidth)) * TW;
    const resizeTrail = () => {
      const nextH = Math.max(1, Math.round(TW * (section.clientHeight / Math.max(1, section.clientWidth))));
      if (nextH === TH) return;
      TH = nextH;
      trailCanvas.height = TH; // resets the canvas, so repaint neutral
      rctx.fillStyle = "rgb(128,128,0)";
      rctx.fillRect(0, 0, TW, TH);
    };

    // The brush eases toward the real cursor, so the cut glides instead of snapping.
    const pointer = { x: -1, y: -1, px: -1, py: -1, tx: -1, ty: -1 };
    const onMove = (e: PointerEvent) => {
      // While the home intro is still running it scales and moves this section,
      // so cursor positions don't map onto it yet. It sets html[data-intro] once
      // it's done (or "skip" before paint when it doesn't play).
      if (!document.documentElement.dataset.intro) return;
      const r = section.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const tx = (e.clientX - r.left) / r.width;
      const ty = (e.clientY - r.top) / r.height;
      if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
      pointer.tx = tx;
      pointer.ty = ty;
      if (pointer.x < 0) { pointer.x = pointer.px = pointer.tx; pointer.y = pointer.py = pointer.ty; }
    };

    const stepTrail = () => {
      rctx.globalCompositeOperation = "source-over";
      rctx.fillStyle = "rgba(128,128,0,0.03)";
      rctx.fillRect(0, 0, TW, TH);
      if (pointer.tx >= 0) {
        pointer.x += (pointer.tx - pointer.x) * 0.12;
        pointer.y += (pointer.ty - pointer.y) * 0.12;
      }
      if (pointer.px >= 0) {
        const dx = (pointer.x - pointer.px) * 22;
        const dy = (pointer.y - pointer.py) * 22;
        const speed = Math.min(1, Math.hypot(dx, dy));
        if (speed > 0.002) {
          const vx = Math.max(-1, Math.min(1, dx));
          const vy = Math.max(-1, Math.min(1, -dy)); // uv y points up
          const steps = Math.min(48, Math.max(1, Math.ceil(Math.hypot((pointer.x - pointer.px) * TW, (pointer.y - pointer.py) * TH) / (brushRad() * 0.4))));
          const r = Math.round(128 + vx * 127);
          const g = Math.round(128 + vy * 127);
          for (let s = 1; s <= steps; s++) {
            const k = s / steps;
            const cx = (pointer.px + (pointer.x - pointer.px) * k) * TW;
            const cy = (pointer.py + (pointer.y - pointer.py) * k) * TH;
            const rad = brushRad();
            const grad = rctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
            grad.addColorStop(0, `rgba(${r},${g},255,${Math.min(0.85, 0.55 * (0.6 + speed))})`);
            grad.addColorStop(0.55, `rgba(${r},${g},255,${Math.min(0.5, 0.3 * (0.6 + speed))})`);
            grad.addColorStop(1, `rgba(${r},${g},255,0)`);
            rctx.fillStyle = grad;
            rctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
          }
        }
      }
      pointer.px = pointer.x;
      pointer.py = pointer.y;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, trailTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, trailCanvas);
    };

    // ── Sizing ────────────────────────────────────────────────────────
    const resize = () => {
      // 1× pixels keep the grain crisp and the shader cheap.
      const w = Math.max(1, Math.round(section.clientWidth));
      const h = Math.max(1, Math.round(section.clientHeight));
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
      resizeTrail();
      drawText();
    };

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let time = 12;
    const smooth = (a: number, b: number, x: number) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    // Scroll progress through the pinned runway (0 at the top, 1 when it ends).
    let navDark = true;
    const readWipe = () => {
      const r = runway.getBoundingClientRect();
      const travel = r.height - window.innerHeight;
      const p = travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 0;
      // Overlay copy fades out early, before the front reaches it.
      overlay.style.opacity = String(1 - smooth(0.08, 0.4, p));
      // Once the hero is mostly gone, let the nav switch to its light-section style,
      // and let clicks fall through to the Work section revealed underneath.
      const dark = p < 0.6;
      if (dark !== navDark) {
        navDark = dark;
        section.dataset.navDark = dark ? "true" : "false";
        section.style.pointerEvents = dark ? "" : "none";
        window.dispatchEvent(new Event("scroll")); // nudge the Topbar to re-read sections
      }
      return smooth(0.02, 1, p);
    };
    const render = () => {
      stepTrail();
      gl.uniform1f(uTime, time);
      gl.uniform1f(uWipe, readWipe());
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    resize();
    stepTrail();
    render();
    // Redraw once the display font is ready so the wordmark uses it.
    document.fonts?.load(`800 100px "Inter Tight"`).then(() => { resize(); render(); }).catch(() => {});

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      if (!reduceMotion) time += dt;
      render();
    };
    raf = requestAnimationFrame(loop);

    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(section);
    const ro = new ResizeObserver(() => { resize(); render(); });
    ro.observe(section);
    window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      // Free the context only once the canvas has really gone. React can re-run
      // this effect on the same canvas, and a lost context can't compile again.
      setTimeout(() => {
        if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
      });
    };
  }, []);

  return (
    // The runway gives the pinned hero scroll distance to dissolve over; its
    // background matches the top of the Work section, so the hand-off is seamless.
    <div ref={runwayRef} id="top" className={styles.runway}>
      <section ref={sectionRef} data-nav-dark="true" className={`${styles.hero} ${glFailed ? styles.fallback : ""}`} aria-label="Introduction">
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        {glFailed && <div className={styles.fallbackWord} aria-hidden="true">{WORD}</div>}

        <h1 className="sr-only">Danish Syazwan — Full-Stack Developer</h1>

        <div ref={overlayRef} className={styles.overlay}>
          {/* Directly under the wordmark, lined up with its first letter. */}
          <p className={styles.role}>Full-Stack Developer</p>

          <a href="#work" className={styles.scroll}>(Scroll)</a>
          <span className={styles.index}>1</span>
        </div>
      </section>
    </div>
  );
}
