import { useEffect, useRef } from "react";
import type { Display, mountScene } from "@/engine/lifecycle";

const glyphs = [
  "M-4 4 0-5 4 4 0 1Z", "M-4-5 0 1 4-5M0 1v5", "M-4 5V-4l8 8v-9",
  "M0 6V-6M-4 0l4-4 4 4-4 4Z", "M-3-5v10l6-5Z", "M-4 4l8-8M-4-4l8 8",
];

export function Seal() {
  return <svg className="seal" viewBox="-200 -200 400 400" fill="none" stroke="currentColor">
    {[128, 135, 157, 162].map(r => <circle key={r} r={r} strokeWidth={r === 157 ? 1.4 : 0.6} />)}
    <path strokeWidth=".7" d="M0-125 108 62H-108ZM0 125 108-62H-108Z"/>
    {Array.from({ length: 60 }, (_, i) => (
      <g key={i} transform={`rotate(${i * 6})`}>
        <path d="M0-162v5" />
        {i % 15 !== 0 && <path transform="translate(0 -146)" d={glyphs[(i * i + i * 3 + Math.floor(i / 5)) % glyphs.length]}/>}
      </g>
    ))}
    {[0, 90, 180, 270].map(a => <g key={a} transform={`rotate(${a})`}>
      <path d="M0-194 10-162 0-128-10-162Z" fill="#0e3941"/>
      <path d="M0-180 5-162 0-146-5-162Z" fill="#97fff8"/>
    </g>)}
  </svg>;
}

export default function Vista({ quality, reduced, ready }: Display & { ready: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const instance = useRef<ReturnType<typeof mountScene> | null>(null);
  const display = useRef({ quality, reduced });
  useEffect(() => {
    display.current = { quality, reduced };
    instance.current?.configure(display.current);
  }, [quality, reduced]);
  useEffect(() => {
    const target = canvas.current;
    if (!ready || !target) return;
    let cancelled = false;
    Promise.all([import("@/engine/lifecycle"), import("@/engine/sanctuary")])
      .then(([{ mountScene }, { sanctuary }]) => {
        if (!cancelled) instance.current = mountScene(target, sanctuary, display.current);
      })
      .catch(() => { if (!cancelled) target.dataset.state = "fallback"; });
    return () => {
      cancelled = true;
      instance.current?.dispose();
      instance.current = null;
    };
  }, [ready]);

  return <div className="vista" inert>
    <Seal />
    <canvas ref={canvas} tabIndex={-1} />
    <div className="still"><i /></div>
    <div className="light" />
    <svg className="sparks" viewBox="0 0 600 600">
      {Array.from({ length: 126 }, (_, i) => <circle key={i} cx={Math.round(300 + Math.sin(i * 71) * (65 + i * 1.74))}
        cy={75 + (i * 227) % 400} r={i % 4 * 0.36 + 0.35} fill={i % 3 ? "#abfff2" : "#ffcd79"} />)}
    </svg>
  </div>;
}
