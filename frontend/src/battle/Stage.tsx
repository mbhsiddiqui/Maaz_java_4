import { useEffect, useMemo, useRef } from "react";
import type { Tableau, mountArena } from "@/engine/arena";
import type { Display } from "@/engine/lifecycle";
import { Illustration } from "@/character/Emblems";
import { outfit, type Battle } from "./exchange";
import type { Beat } from "./presentation";

export function Stage({ battle, beat, contacted, display }: {
  battle: Battle; beat?: Beat; contacted?: boolean; display: Display;
}) {
  const event = beat?.event;
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof mountArena> | null>(null);
  const frame = useMemo<Tableau>(() => ({
    player: outfit(battle.player), enemy: outfit(battle.enemy), winner: beat ? null : battle.winner, beat,
  }), [battle, beat]);
  const latest = useRef({ frame, display });
  useEffect(() => {
    latest.current = { frame, display };
    renderer.current?.update(frame, display);
  }, [frame, display]);
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    let closed = false;
    target.dataset.state = "loading";
    import("@/engine/arena").then(({ mountArena }) => {
      if (!closed) renderer.current = mountArena(target, latest.current.frame, latest.current.display);
    }).catch(() => { if (!closed) target.dataset.state = "fallback"; });
    return () => {
      closed = true;
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, []);

  return <div className="battleground" aria-hidden="true" inert>
    <canvas ref={canvas} tabIndex={-1}/>
    <div className="portraits" data-winner={frame.winner}>
      <Illustration outfit={frame.player}/><Illustration outfit={frame.enemy}/>
    </div>
    {event && <div key={event.id} className="impact" data-target={event.target} data-hit={contacted ? event.hit : undefined}>
      {contacted && <>
        {event.hit ? "−" + event.damage + " HP" : "Miss"}
        {event.protectionAfter !== event.protectionBefore &&
          <span>Protection {event.protectionBefore} → {event.protectionAfter}</span>}
      </>}
    </div>}
  </div>;
}
