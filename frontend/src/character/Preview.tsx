import { useEffect, useRef, useState } from "react";
import type { mountPreview } from "@/engine/preview";
import { Seal } from "@/menu/Vista";
import { readPreferences } from "@/settings/preferences";
import { Illustration } from "./Emblems";
import type { Outfit } from "./creation";

export default function Preview({ outfit, description }: { outfit: Outfit; description: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<ReturnType<typeof mountPreview> | null>(null);
  const { species, weapon, armour, cosmetic } = outfit;
  const latest = useRef<Outfit>(outfit);
  const [angle, setAngle] = useState(0);
  useEffect(() => {
    latest.current = { species, weapon, armour, cosmetic };
    viewer.current?.update(latest.current);
  }, [species, weapon, armour, cosmetic]);

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const prefs = readPreferences();
    const settings = () => ({ quality: prefs.quality, reduced: media.matches || prefs.reduced });
    const update = () => viewer.current?.configure(settings());
    let closed = false;
    target.dataset.state = "loading";
    import("@/engine/preview").then(({ mountPreview }) => {
      if (!closed) viewer.current = mountPreview(target, latest.current, settings());
    }).catch(() => { if (!closed) target.dataset.state = "fallback"; });
    media.addEventListener("change", update);
    return () => {
      closed = true;
      media.removeEventListener("change", update);
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, []);

  function rotate(next: number) {
    const degrees = (next + 360) % 360;
    viewer.current?.rotate(degrees);
    setAngle(degrees);
  }

  return <section className="portrait-stage" aria-label="Character preview">
    <div className="model" inert>
      <Seal/>
      <canvas ref={canvas} tabIndex={-1}/>
      <Illustration outfit={outfit}/>
    </div>
    <span className="sr-only" aria-live="polite">{description}</span>
    <div className="orbit" role="group" aria-label="Rotate character">
      <button type="button" aria-label="Rotate left" onClick={() => rotate(angle - 30)}>↶</button>
      <button type="button" aria-label="Reset view" onClick={() => rotate(0)}>Reset view</button>
      <button type="button" aria-label="Rotate right" onClick={() => rotate(angle + 30)}>↷</button>
      <span className="sr-only" aria-live="polite">{angle} degrees</span>
    </div>
    <p className="flat-caption"><span className="static-label">Static preview · </span>{description}</p>
  </section>;
}
