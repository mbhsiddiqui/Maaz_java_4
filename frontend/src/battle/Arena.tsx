"use client";

import { soundCue } from "@/settings/soundscape";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useCharacter } from "@/character/CharacterSession";
import { Icon } from "@/menu/Icons";
import { Settings } from "@/settings/Settings";
import { usePreferences } from "@/settings/usePreferences";
import { Actions, Recovery } from "./Actions";
import { useBattle } from "./BattleProvider";
import { Chronicle, FighterHud } from "./Hud";
import { Results, type Destination } from "./Results";
import { present, visibleExchange } from "./presentation";
import { Stage } from "./Stage";

export default function Arena() {
  const { session, duel, error, expired, pending, notice } = useBattle();
  const character = useCharacter();
  const router = useRouter();
  const preferences = usePreferences();
  const settings = useRef<HTMLDialogElement>(null);
  const { prefs, reduced, ready } = preferences;
  const beat = duel?.beat;
  const event = beat?.event;

  useEffect(() => {
    if (!beat) return;
    const skip = () => session.advance(beat.event, true);
    const cancel = present(beat, () => session.reveal(beat.event),
      drain => session.advance(beat.event, drain), reduced || document.hidden, soundCue);
    document.addEventListener("visibilitychange", skip);
    return () => {
      cancel();
      document.removeEventListener("visibilitychange", skip);
    };
  }, [session, beat, reduced]);

  if (!duel) return <main className="sanctuary grid place-items-center">
    <div className="panel text-center">
      <h1>No duel in this tab</h1>
      <p>Reloading clears your local battle reference. Enter the arena from a confirmed character.</p>
      <Link className="small-button mt-5" href="/create">Character creation</Link>
      <Link className="block mt-4" href="/">Return to Main Menu</Link>
    </div>
  </main>;

  const { battle, catalog, queue, log } = duel;
  const visible = visibleExchange(log, queue, duel.contacted);
  const finished = battle.winner && !event;
  const opponent = catalog.species.find(s => s.id === battle.enemy.loadout.species)!.name;
  const label = event ? (event.actor === "PLAYER" ? "Your strike" : "Enemy retaliation") +
    " · " + catalog.attacks.find(a => a.id === event.attack)!.name :
    battle.turnsResolved ? "Your turn" : `Facing the ${opponent} · You strike first`;

  function leave(to: Destination) {
    if (!finished && !expired && !window.confirm("Leave this duel? You will lose access to its progress in this tab.")) return;
    session.leave();
    character.newIdentity();
    router.replace(to);
  }

  return <main className="arena" data-reduced={reduced}>
    <header className="arena-bar">
      <button onClick={() => leave("/")}><span aria-hidden="true">‹</span> Main menu</button>
      <h1>The Arena</h1>
      <div>
        <span className="network">{expired ? "Expired" : error ? "Check connection" : pending ? "Connecting…" : "Online"}</span>
        <button aria-label="Settings" aria-haspopup="dialog" onClick={() => settings.current?.showModal()}><Icon name="settings"/></button>
      </div>
    </header>
    <dialog className="panel" aria-labelledby="settings-title" ref={settings}>
      <button className="close" aria-label="Close" onClick={() => settings.current?.close()}><Icon name="close"/></button>
      <h2 id="settings-title">Settings</h2>
      <Settings {...preferences}/>
    </dialog>
    <div className="duel-hud">
      <FighterHud fighter={battle.player} catalog={catalog} incoming={visible.player}/>
      <div className="turn-count">Turns <strong>{event?.sequence ?? battle.turnsResolved}</strong></div>
      <FighterHud fighter={battle.enemy} catalog={catalog} incoming={visible.enemy} enemy/>
    </div>
    {ready && <Stage key={battle.id} battle={battle} beat={beat} contacted={duel.contacted} display={{ quality: prefs.quality, reduced }}/>}
    <div className="console-zone">
      <section className="command">
        <div className="turn-status">
          {finished ? <Results leave={leave}/> : <>
            {error || pending ? <Recovery/> : <p role="status">{label}</p>}
            {event && <button className="skip" onClick={() => session.advance(event, true)}>Skip</button>}
            {notice && <p className="note">{notice}</p>}
          </>}
          {!finished && error &&
            <button className="small-button" onClick={() => leave("/create")}>Create New Character</button>}
        </div>
        <Actions/>
        <p className="note" id="rules">Higher thresholds make hits harder. All strikes use the same weapon damage formula.</p>
      </section>
      <Chronicle key={battle.id} events={visible.shown} catalog={catalog}/>
    </div>
  </main>;
}
