"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePreferences } from "@/settings/usePreferences";
import { useBattle } from "@/battle/BattleProvider";
import { Settings } from "@/settings/Settings";
import { Crest, Icon } from "./Icons";
import Vista from "./Vista";

const panels = { guide: "How to Play", settings: "Settings", credits: "Credits" } as const;
type Panel = keyof typeof panels;

export default function Menu() {
  const [panel, setPanel] = useState<Panel | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { prefs, ready, reduced, systemReduced, saved, change } = usePreferences();
  const { duel, pending } = useBattle();
  useEffect(() => { if (panel) dialog.current?.showModal(); }, [panel]);

  return <div className="menu" data-reduced={reduced}>
    <div className="frame" aria-hidden="true"><i/><i/><i/><i/></div>
    <header className="title">
      <Crest />
      <h1><span>Echoes of</span> Aether</h1>
      <p className="subtitle">The Arena</p>
    </header>
    <Vista quality={prefs.quality} reduced={reduced} ready={ready} />
    <nav aria-label="Main menu" className="grid justify-items-center">
      <Link href={duel ? "/arena" : "/create"} className="play"><Icon name="game" />{duel ? "Resume duel" : pending ? "Entering…" : "New Game"}</Link>
      {(["guide", "settings", "credits"] as const).map(key =>
        <button className="choice" data-quiet={key === "settings" ? "" : undefined} key={key} onClick={() => setPanel(key)} aria-haspopup="dialog">
          <Icon name={key} />{panels[key]}
        </button>)}
    </nav>
    <footer className="flex items-center justify-between">
      <span>v0.1.0</span>
      <button className="sound" aria-label={prefs.muted ? "Unmute sound" : "Mute sound"}
        title={prefs.muted ? "Unmute sound" : "Mute sound"} onClick={() => change({ muted: !prefs.muted })}>
        <Icon name={prefs.muted ? "silent" : "sound"} />
      </button>
    </footer>
    <dialog ref={dialog} className="panel" aria-labelledby="panel-title" onCancel={() => setPanel(null)}>
      <button className="close" aria-label="Close" onClick={() => { dialog.current?.close(); setPanel(null); }}><Icon name="close" /></button>
      {panel && <h2 id="panel-title">{panels[panel]}</h2>}
      {panel === "settings" && <Settings prefs={prefs} change={change} saved={saved} systemReduced={systemReduced}/>}
      {panel === "guide" && <>
        <p>High above the valley, the Heartstone calls two champions to the arena. Only one can claim victory.</p>
        <ol className="list-decimal pl-5 my-5 space-y-3">
          <li>Choose your species, weapon and wardgear.</li>
          <li>You strike first. Choose an attack each turn. Your opponent answers if still standing.</li>
          <li>Bring your rival’s health to zero to win.</li>
        </ol>
        <p className="note">Use 1, 2 or 3 to attack in the arena. A higher threshold makes a hit harder. All three use the same weapon damage formula.</p>
      </>}
      {panel === "credits" && <>
        <p>Echoes of Aether · The Arena</p>
        <p className="my-4">Maaz Siddiqui<br/>Warsim Evolved · Assignment 4</p>
        <p>Original valley, Heartstone, music and effects. Champions adapted from Quaternius assets (CC0). Rendered with Babylon.js.</p>
        <p className="note mt-4">Cinzel and EB Garamond · SIL Open Font License</p>
      </>}
    </dialog>
  </div>;
}
