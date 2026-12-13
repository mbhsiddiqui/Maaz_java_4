import { useEffect, useRef } from "react";
import { Emblem } from "@/character/Emblems";
import type { Catalog } from "@/lib/api/contracts";
import { describe, type Fighter, type Strike } from "./exchange";

export function FighterHud({ fighter, catalog, incoming, enemy = false }: {
  fighter: Fighter; catalog: Catalog; incoming?: Strike; enemy?: boolean;
}) {
  const { attributes, loadout } = fighter;
  const hp = incoming?.healthBefore ?? fighter.health;
  const protection = incoming?.protectionBefore ?? fighter.protection;
  return <section className="fighter" aria-label={enemy ? "Opponent" : "Player"}>
    <div className="vitals">
      <h2 dir="auto">{fighter.name}</h2>
      <span>{hp} / {attributes.maxHealth} HP</span>
    </div>
    <div className="life" aria-hidden="true"><i style={{width: hp / attributes.maxHealth * 100 + "%"}}/></div>
    <p className="attributes-line">
      {catalog.species.find(s => s.id === loadout.species)!.name} · Strength {attributes.strength}<span> · </span><span>Dexterity {attributes.dexterity}</span>
    </p>
    <div className="equipment-line">
      <span><Emblem id={loadout.weapon}/>{catalog.weapons.find(w => w.id === loadout.weapon)!.name}</span>
      <span><Emblem id={loadout.armour}/>{catalog.armour.find(a => a.id === loadout.armour)!.name}</span>
      <span>Protection {protection}</span>
    </div>
  </section>;
}

export function Chronicle({ events, catalog }: { events: Strike[]; catalog: Catalog }) {
  const list = useRef<HTMLOListElement>(null);
  const follow = useRef(true);
  useEffect(() => {
    const target = list.current;
    if (target && follow.current) target.scrollTop = target.scrollHeight;
  }, [events.length]);

  return <section className="chronicle">
    <h2>Battle chronicle</h2>
    <div role="log" aria-label="Battle chronicle" aria-relevant="additions">
      <ol ref={list} tabIndex={0} aria-label="Recorded turns"
        onScroll={e => {
          const target = e.currentTarget;
          follow.current = target.scrollTop + target.clientHeight >= target.scrollHeight - 4;
        }}>
        {!events.length && <li>The challengers meet. You have the first strike.</li>}
        {events.map((event, i) => <li key={event.id} data-actor={event.actor}>
          {event.sequence !== (events[i - 1]?.sequence ?? 0) + 1 && <p>Some earlier turns are unavailable.</p>}
          <span className="sr-only">Turn </span><b>{event.sequence}</b> {describe(event, catalog)}
        </li>)}
      </ol>
    </div>
  </section>;
}
