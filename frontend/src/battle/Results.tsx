import { useEffect, useRef } from "react";
import { Crest, Icon } from "@/menu/Icons";
import { useBattle } from "./BattleProvider";
import { tally } from "./exchange";
import { Recovery } from "./Actions";

export type Destination = "/" | "/create";

export function Results({ leave }: { leave: (to: Destination) => void }) {
  const { session, duel, pending, error } = useBattle();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  if (!duel) return null;
  const { battle, log } = duel;
  const won = battle.winner === "PLAYER";
  const title = won ? "Victory" : "Defeat";
  const complete = log.length === battle.turnsResolved;
  return <>
    <button className="small-button" ref={trigger} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      {title} · View results
    </button>
    <dialog className="panel results" ref={dialog} aria-labelledby="result-title"
      onClose={() => trigger.current?.focus()}>
      <button className="close" aria-label="Review arena" onClick={() => dialog.current?.close()}><Icon name="close"/></button>
      <Crest/>
      <h2 id="result-title">{title}</h2>
      <p>{won ? "You defeated the Adversary" : "The Adversary defeated you"} in {battle.turnsResolved} {battle.turnsResolved === 1 ? "turn" : "turns"}.</p>
      <div className="finalists">
        {([battle.player, battle.enemy] as const).map((fighter, i) => {
          const stats = tally(log, i === 0 ? "PLAYER" : "ENEMY");
          return <section key={i}>
            <h3 dir="auto">{fighter.name}</h3>
            <p>{fighter.health} / {fighter.attributes.maxHealth} HP</p>
            <p>Protection {fighter.protection}</p>
            {complete && <p>{stats.damage} damage dealt<br/>Hits {stats.hits} · Misses {stats.misses}</p>}
          </section>;
        })}
      </div>
      {!complete && <p>Some earlier turns are unavailable.</p>}
      <p className="note">Rematch keeps your loadout. Both fighters roll fresh attributes and start with new gear.</p>
      <Recovery/>
      {!error && !pending && <button className="play" onClick={e => { if (e.detail < 2) void session.rematch(); }}>Rematch</button>}
      <button className="small-button" onClick={() => leave("/create")}>Create New Character</button>
      <button className="exit" onClick={() => leave("/")}>Return to Main Menu</button>
    </dialog>
  </>;
}
