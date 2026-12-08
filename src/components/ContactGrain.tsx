"use client";

import { useEffect, useRef, useState } from "react";

/* Contact page background: the footer's grain language, turned down. One slow,
   soft light mass in the upper right on the same woven 3px cell grid, fading to
   the page black everywhere the headline and form sit. */

const VERT = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;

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
  vec2 fc = gl_FragCoord.xy;
  float aspect = uRes.x / uRes.y;

  const float CELL = 3.0;
  vec2 bgCell = floor(fc / CELL);
  vec2 cuv = (bgCell + 0.5) * CELL / uRes;

  float t = uTime * 0.035;
  vec2 p = vec2(cuv.x * aspect, cuv.y) * 1.1 + vec2(3.1, 8.4);
  vec2 q = vec2(fbm(p + vec2(t, -t * 0.7)), fbm(p + vec2(5.2 - t * 0.5, 1.3 + t)));
  float f = fbm(p + q * 1.7 + vec2(t * 0.4, t * 0.2));

  // Light gathers top right and dies out before the left and bottom edges.
  float mass = 1.0 - smoothstep(0.1, 0.85, distance(cuv * vec2(1.0, 0.8), vec2(0.92, 0.72)));
  float shape = clamp(mass * smoothstep(0.22, 0.72, f) * 1.5, 0.0, 1.0);
  shape *= smoothstep(0.0, 0.35, cuv.y);

  vec3 deep = vec3(5.0 / 255.0);
  vec3 col = mix(deep, vec3(0.13), smoothstep(0.0, 0.55, shape));
  col = mix(col, vec3(0.46), smoothstep(0.55, 1.0, shape));

  vec2 inCell = mod(fc, CELL);
  float seam = 1.0 - step(1.0, inCell.x) * step(1.0, inCell.y);
  col *= 1.0 - seam * 0.16 * shape;

  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float dotOn = step(hash(bgCell + 3.3), lum * 1.1);
  col = mix(col, col * (0.72 + 0.56 * dotOn), 0.30);
  col += (hash(fc) - 0.5) * 0.06 * shape;

  gl_FragColor = vec4(col, 1.0);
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

export default function ContactGrain({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", { antialias: false });
    if (!gl) { setFailed(true); return; }
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) { setFailed(true); return; }
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setFailed(true); return; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let time = 30;

    const render = () => {
      gl.uniform1f(uTime, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const resize = () => {
      const w = Math.max(1, canvas.clientWidth);
      const h = Math.max(1, canvas.clientHeight);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(uRes, w, h);
      }
      render();
    };

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      time += dt;
      render();
    };
    if (!reduceMotion) raf = requestAnimationFrame(loop);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(canvas);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  if (failed) {
    return (
      <div
        aria-hidden="true"
        className={className}
        style={{ background: "radial-gradient(ellipse at 85% 25%, #3a3a3a 0%, #141414 35%, #050505 70%)" }}
      />
    );
  }
  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
