import { useEffect, useRef } from 'react';

export type CheerScene = { id: number };

const DURATION = 4200;
const MIXED = ['#b89cff', '#ff9a3c', '#d8f08a', '#7fd1c0', '#ff6a55', '#f4efdc'];

type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number; color: string };
type Paper = { x: number; y: number; w: number; h: number; vy: number; sway: number; phase: number; spin: number; color: string; start: number };

/**
 * The escape party: fireworks, drifting paper scraps, and a small ghost who dances.
 * Purely visual (aria-hidden, no pointer events). With reduced motion it is a still picture.
 * `seat` tints everything in a player's colour in Friends mode.
 */
export function Celebration({ title, seat, reduceMotion }: { title: string; seat: number | null; reduceMotion: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (reduceMotion) return;
    const cv = canvas.current;
    const wrap = box.current;
    const g = cv?.getContext('2d');
    if (!cv || !wrap || !g) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    g.scale(dpr, dpr);

    const seatColor = getComputedStyle(wrap).getPropertyValue('--seat').trim();
    const palette = seatColor ? [seatColor, seatColor, '#f4efdc', '#ffb347', seatColor, '#ffffff'] : MIXED;
    const pick = () => palette[Math.floor(Math.random() * palette.length)] ?? '#f4efdc';

    const sparks: Spark[] = [];
    const bursts = [150, 650, 1150, 1800, 2450];
    const fired = new Set<number>();
    const papers: Paper[] = Array.from({ length: 90 }, () => ({
      x: Math.random() * w,
      y: -20,
      w: 5 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      vy: 90 + Math.random() * 120,
      sway: 14 + Math.random() * 30,
      phase: Math.random() * 6.28,
      spin: 2 + Math.random() * 5,
      color: pick(),
      start: Math.random() * 1400,
    }));

    const burst = (now: number) => {
      const cx = w * (0.18 + Math.random() * 0.64);
      const cy = h * (0.16 + Math.random() * 0.26);
      const color = pick();
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * 6.283 + Math.random() * 0.2;
        const sp = 90 + Math.random() * 150;
        sparks.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, born: now, life: 900 + Math.random() * 600, color: Math.random() < 0.25 ? '#ffffff' : color });
      }
    };

    let raf = 0;
    let t0 = 0;
    let last = 0;
    const frame = (ts: number) => {
      if (!t0) {
        t0 = ts;
        last = ts;
      }
      const t = ts - t0;
      const dt = Math.min((ts - last) / 1000, 0.05);
      last = ts;
      g.clearRect(0, 0, w, h);

      bursts.forEach((at, i) => {
        if (t >= at && !fired.has(i)) {
          fired.add(i);
          burst(t);
        }
      });

      g.lineCap = 'round';
      for (const s of sparks) {
        const age = t - s.born;
        if (age > s.life) continue;
        s.vy += 180 * dt;
        s.vx *= 0.985;
        const nx = s.x + s.vx * dt;
        const ny = s.y + s.vy * dt;
        g.globalAlpha = Math.max(0, 1 - age / s.life);
        g.strokeStyle = s.color;
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(s.x, s.y);
        g.lineTo(nx, ny);
        g.stroke();
        s.x = nx;
        s.y = ny;
      }

      const fade = t > DURATION - 700 ? Math.max(0, (DURATION - t) / 700) : 1;
      for (const p of papers) {
        const age = t - p.start;
        if (age < 0) continue;
        const y = p.y + (p.vy * age) / 1000;
        if (y > h + 20) continue;
        const x = p.x + Math.sin(p.phase + age / 380) * p.sway;
        g.save();
        g.globalAlpha = fade;
        g.translate(x, y);
        g.rotate(p.phase + (age / 1000) * p.spin);
        g.scale(1, Math.cos(p.phase + (age / 1000) * p.spin * 1.3));
        g.fillStyle = p.color;
        g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        g.restore();
      }
      g.globalAlpha = 1;

      if (t < DURATION) raf = requestAnimationFrame(frame);
      else g.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [reduceMotion]);

  return (
    <div ref={box} className={`cheer${seat !== null ? ` seat-${seat}` : ''}${reduceMotion ? ' still' : ''}`} aria-hidden="true">
      <canvas ref={canvas} className="cheer-canvas" />
      <svg className="cheer-ghost" viewBox="0 0 140 150">
        <path className="arm l" d="M30 78C14 70 8 54 12 40" fill="none" stroke="#e9f3ef" strokeWidth="9" strokeLinecap="round" />
        <path className="arm r" d="M110 78c16-8 22-24 18-38" fill="none" stroke="#e9f3ef" strokeWidth="9" strokeLinecap="round" />
        <g className="body">
          <path d="M70 18C42 18 26 40 26 68v56c0 6 6 8 10 4l8-8 10 12 8-12 8 12 8-12 8 12 10-12 8 8c4 4 10 2 10-4V68C114 40 98 18 70 18z" fill="#e9f3ef" stroke="#06100d" strokeWidth="3" />
          <ellipse cx="55" cy="70" rx="7" ry="9" fill="#0b0204" />
          <ellipse cx="85" cy="70" rx="7" ry="9" fill="#0b0204" />
          <path d="M54 92c6 12 26 12 32 0z" fill="#16030a" />
          <ellipse cx="44" cy="86" rx="6" ry="4" fill="#ff9a8a" opacity="0.55" />
          <ellipse cx="96" cy="86" rx="6" ry="4" fill="#ff9a8a" opacity="0.55" />
          <path className="hat" d="M70 -6l-16 28h32z" transform="translate(0 6)" fill="var(--seat, #ffb347)" stroke="#06100d" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="70" cy="0" r="4.5" fill="#f4efdc" />
        </g>
      </svg>
      <b className="cheer-title">{title}</b>
    </div>
  );
}
