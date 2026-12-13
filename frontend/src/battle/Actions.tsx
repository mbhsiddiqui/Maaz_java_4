import { useEffect } from "react";
import { useBattle } from "./BattleProvider";
import type { Attack } from "./exchange";

const marks: Record<Attack, string> = {
  SWIFT_STRIKE: "M5 35Q15 11 43 8Q23 16 5 35ZM12 41Q20 24 43 17Q24 29 12 41Z",
  CRUSHING_BLOW: "M8 14L18 4L38 23L28 33ZM22 28L10 42L6 38L18 24M32 38L35 45M38 32L45 34M39 39L43 43",
  SIGNATURE_STRIKE: "M24 2L29 17L43 11L33 24L43 36L29 31L24 46L19 31L5 36L15 24L5 11L19 17ZM24 17L28 24L24 31L20 24Z",
};

export function Actions() {
  const { session, duel, pending, error } = useBattle();
  const locked = !!(pending || error || duel?.queue.length || duel?.battle.turn !== "PLAYER");
  useEffect(() => {
    if (locked || !duel) return;
    function shortcut(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey ||
        document.querySelector("dialog[open]") || !/^[123]$/.test(e.key)) return;
      if (e.target !== document.body && !(e.target instanceof Element && e.target.closest(".attacks button"))) return;
      const option = duel?.catalog.attacks[Number(e.key) - 1];
      if (option) {
        e.preventDefault();
        void session.strike(option.id);
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [duel, locked, session]);
  if (!duel) return null;
  return <div className="attacks" role="group" aria-label="Attacks">
    {duel.catalog.attacks.map(({ id, name, thresholdIncrease }, index) => {
      const unavailable = locked || !duel.battle.availableAttacks.includes(id);
      return <button key={id} aria-disabled={unavailable} aria-keyshortcuts={String(index + 1)}
        aria-label={name} aria-describedby={id + " rules"} disabled={!!duel.battle.winner}
        onKeyDown={e => { if (e.repeat) e.preventDefault(); }}
        onClick={e => { if (!unavailable && e.detail < 2) void session.strike(id); }}>
        <kbd aria-hidden="true">{index + 1}</kbd>
        <svg aria-hidden="true" viewBox="0 0 48 48" stroke="currentColor" strokeWidth="2"
          fill="#325354" strokeLinejoin="round"><path d={marks[id]}/></svg>
        {name}
        <span id={id}>Threshold +{thresholdIncrease}</span>
      </button>;
    })}
  </div>;
}

export function Recovery() {
  const { session, pending, error, retry } = useBattle();
  if (!error && !pending) return null;
  return <div className="recovery">
    {error && <p role="alert">{error}</p>}
    {pending && <p role="status">{pending === "rematch" ? "Preparing rematch…" :
      pending === "refresh" ? "Checking battle…" : "Resolving strike…"}</p>}
    {retry && <button className="small-button" onClick={() => void session.retry()}>
      {retry.kind === "attack" ? "Retry same strike" : retry.kind === "refresh" ? "Check battle" : "Retry rematch"}
    </button>}
  </div>;
}
