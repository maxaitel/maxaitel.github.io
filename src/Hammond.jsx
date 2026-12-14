import { useEffect, useRef, useState } from "react";
import "./hammond.css";

const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
const HALF = 33;
const ROAM_SPEED = 84;

function HamsterArt() {
  return (
    <svg viewBox="0 0 82 82" aria-hidden="true" focusable="false" className="hammond-art">
      <defs>
        <linearGradient id="hm-coat" x2=".9" y2="1">
          <stop stopColor="#e2a259"/><stop offset=".55" stopColor="#aa602f"/><stop offset="1" stopColor="#743a22"/>
        </linearGradient>
        <linearGradient id="hm-cream" x2=".65" y2="1">
          <stop stopColor="#fff3c9"/><stop offset="1" stopColor="#d7a96f"/>
        </linearGradient>
      </defs>
      <g className="hammond-back-paw">
        <path d="M29 63c-4 1-9 5-10 10 3 3 11 3 16-1l2-9" fill="#b76c46" stroke="#46271d" strokeWidth="2"/>
        <path d="m23 71-2 3m7-3-2 4" fill="none" stroke="#73442e" strokeLinecap="round"/>
      </g>
      <circle cx="16" cy="54" r="7" fill="#b77240" stroke="#46271d" strokeWidth="2"/>
      <g className="hammond-body">
        <path d="M19 60c-5-12 3-25 15-28 9-5 22 0 26 8 6 12 8 22 0 28-7 5-32 6-41-8Z" fill="url(#hm-coat)" stroke="#49291e" strokeWidth="2"/>
        <path d="M24 62c6 8 24 9 34 3 4-3 6-7 4-13-5 7-6 8-17 9-7 1-7-4-13-5-7-2-10 0-8 6Z" fill="url(#hm-cream)"/>
        <path d="M23 62c8 7 28 11 40-4m-41-6c3-7 7-8 12-8" fill="none" stroke="#713f2a" strokeWidth="1.5" opacity=".7" strokeLinecap="round"/>
        <path d="M37 53c6 2 15 3 20 1l-1 11c-6 1-12-1-18-4Z" fill="#393c36" stroke="#22241e" strokeWidth="1"/>
        <path d="m49 57 6 2-2 5-5-1Z" fill="#d6ad60" stroke="#292922" strokeWidth="1"/>
        <path d="M51 58v4" stroke="#fff0b6" strokeWidth="1" strokeLinecap="round"/>
      </g>
      <g className="hammond-face">
        <path d="M41 27c-8-8-5-20 6-20 6 0 11 6 10 13m4 6c3-8 10-13 15-8 4 4 0 12-5 15" fill="url(#hm-coat)" stroke="#49291e" strokeWidth="2"/>
        <path d="M43 22c-5-5-3-11 3-11 5 0 7 5 6 9m14 7c2-5 6-8 8-6 2 2-1 7-4 9" fill="#d88980" stroke="#9c5045" strokeWidth="1.5"/>
        <path d="M38 27c4-9 20-12 29-5 7 6 8 15 8 20 6 0 7 6 3 10-3 6-16 10-29 7-10-2-18-7-18-15-1-5 3-10 7-17Z" fill="url(#hm-coat)" stroke="#49291e" strokeWidth="2"/>
        <path d="M32 45c1-8 8-12 15-9 6 2 8 8 13 6 5-2 11-5 17 0 6 5-1 14-11 16-10 2-26 1-32-6-2-2-3-4-2-7Z" fill="url(#hm-cream)"/>
        <path d="m40 38 4-4m22 4 3 2" stroke="#783f28" strokeWidth="1.6" strokeLinecap="round"/>
        <ellipse cx="50" cy="38" rx="3.35" ry="4.6" fill="#211b16"/><ellipse cx="68" cy="39" rx="2.7" ry="3.9" fill="#211b16"/>
        <circle cx="51" cy="36.6" r="1" fill="#fff9ec"/><circle cx="69" cy="38" r=".8" fill="#fff9ec"/>
        <path d="M58 44c1-2 9-2 11 0-1 3-3 5-5 5-2 0-4-2-6-5Z" fill="#70413a"/>
        <path d="M64 48c0 5-4 6-8 4m8-3c0 3 4 4 6 3" fill="none" stroke="#694337" strokeWidth="1.2" strokeLinecap="round"/>
        <path d="M62 52v5h4l1-5" fill="#ffefc2" stroke="#976a4c" strokeWidth=".8"/>
        <path d="m42 48-8-2m9 5h-9m37-2 8-1" fill="none" stroke="#a66d45" strokeWidth=".9" strokeLinecap="round"/>
      </g>
      <g className="hammond-front-paw">
        <path d="M52 64c3 3 6 8 11 9 4 0 8-3 7-5-2-3-6-4-11-6" fill="#d49066" stroke="#563021" strokeWidth="1.65"/>
        <path d="m63 70 3-3m0 5 3-3" fill="none" stroke="#9c5a42" strokeLinecap="round"/>
      </g>
    </svg>
  );
}

export default function Hammond() {
  const pet = useRef(null);
  const pausedRef = useRef(false);
  const hop = useRef(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = pet.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const point = { x: Math.max(HALF, window.innerWidth - 125), y: 0, vx: 0, vy: 0, face: -1, angle: 0 };
    let drag = null, state = "idle", last = 0, frame = 0, idle = 1.15;
    const floor = () => Math.max(HALF, window.innerHeight - 45);
    const right = () => Math.max(HALF, window.innerWidth - HALF);
    const paint = () => {
      el.style.setProperty("--hx", `${point.x.toFixed(2)}px`);
      el.style.setProperty("--hy", `${point.y.toFixed(2)}px`);
      el.style.setProperty("--hface", point.face);
      el.style.setProperty("--hangle", `${point.angle.toFixed(1)}deg`);
      if (el.dataset.state !== state) el.dataset.state = state;
    };
    const resize = () => {
      point.x = clamp(point.x, HALF, right());
      point.y = state === "drag" || state === "air" ? clamp(point.y, HALF, floor()) : floor();
      paint();
    };
    const tick = (now) => {
      const dt = last ? Math.min((now - last) / 1000, .045) : 0;
      last = now;
      if (state === "air") {
        point.vy += 1440 * dt;
        point.x += point.vx * dt;
        point.y += point.vy * dt;
        point.angle *= 1 - 3.6 * dt;
        if (point.x < HALF || point.x > right()) {
          point.x = clamp(point.x, HALF, right());
          point.vx *= -.5;
        }
        if (point.y < HALF) { point.y = HALF; point.vy = Math.max(0, point.vy) * .4; }
        if (point.y >= floor()) {
          point.y = floor();
          if (point.vy > 240 && !motion.matches) point.vy *= -.31;
          else { state = "idle"; idle = .55; point.angle = 0; }
        }
      } else if (!drag && state !== "drag") {
        if (pausedRef.current || motion.matches || el.matches(":focus-visible")) state = "idle";
        else if (idle > 0) { idle -= dt; state = "idle"; }
        else {
          state = "run";
          point.x += point.face * ROAM_SPEED * dt;
          if (point.x < HALF || point.x > right()) {
            point.x = clamp(point.x, HALF, right());
            point.face *= -1;
            state = "idle";
            idle = .75;
          }
        }
      }
      paint();
      frame = window.requestAnimationFrame(tick);
    };
    const onDown = (e) => {
      if (!e.isPrimary || e.button !== 0 || drag) return;
      el.setPointerCapture(e.pointerId);
      drag = { id:e.pointerId, dx:point.x-e.clientX, dy:point.y-e.clientY, x:e.clientX, y:e.clientY, t:performance.now(), vx:0, vy:0, moved:false };
      state = "drag";
      point.angle = 0;
      paint();
    };
    const onMove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const now = performance.now();
      const seconds = Math.max(.012, (now-drag.t)/1000);
      const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
      drag.vx = drag.vx*.28 + dx/seconds*.72;
      drag.vy = drag.vy*.28 + dy/seconds*.72;
      drag.moved ||= Math.abs(dx)+Math.abs(dy)>2;
      Object.assign(drag, { x:e.clientX, y:e.clientY, t:now });
      point.x = clamp(e.clientX+drag.dx, HALF, right());
      point.y = clamp(e.clientY+drag.dy, HALF, floor());
      point.angle = motion.matches ? 0 : clamp(drag.vx * .03, -23, 23);
      paint();
    };
    const release = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const active = e.type === "pointerup" && performance.now()-drag.t < 95;
      point.vx = active ? clamp(drag.vx, -1100, 1100) : 0;
      point.vy = active ? clamp(drag.vy, -1150, 1150) : 0;
      if (active && !drag.moved) point.vy = -260;
      drag = null;
      if (motion.matches) { point.y = floor(); point.angle = 0; state = "idle"; }
      else state = "air";
      paint();
    };
    hop.current = () => {
      if (drag || motion.matches) return;
      point.vx = 45*point.face;
      point.vy = -280;
      state = "air";
      paint();
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
    window.addEventListener("resize", resize);
    resize();
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", release);
      el.removeEventListener("pointercancel", release);
      el.removeEventListener("lostpointercapture", release);
      hop.current = null;
    };
  }, []);

  return (
    <aside className="hammond-overlay" aria-label="Hammond Easter egg">
      <button ref={pet} className="hammond-pet" type="button" aria-label="Hammond. Drag to pick him up, or press Enter to make him hop." onClick={(e) => { if (e.detail === 0) hop.current?.(); }}>
        <HamsterArt />
      </button>
      <button className="hammond-toggle" type="button" aria-label={paused ? "Resume Hammond" : "Pause Hammond"} title={paused ? "Resume Hammond" : "Pause Hammond"} onClick={() => { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); }}>
        {paused ? "▶" : "Ⅱ"}
      </button>
    </aside>
  );
}
