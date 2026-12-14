import { useEffect, useRef, useState } from "react";
import { effectGain, type Preferences } from "./preferences";

function AudioTest({ gain }: { gain: number }) {
  const [status, setStatus] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), [gain]);

  async function test() {
    if (active.current || !gain) return;
    const controller = new AbortController();
    active.current = controller;
    setStatus("Playing…");
    let context: AudioContext | undefined;
    const deadline = AbortSignal.timeout(6000);
    const signal = AbortSignal.any([controller.signal, deadline]);
    try {
      // Create and resume synchronously in the button gesture, before the lazy import.
      const output = new AudioContext();
      context = output;
      const resumed = output.resume();
      const cancelled = new Promise<never>((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
      const playback = Promise.all([resumed, import("./audio")])
        .then(([, audio]) => audio.playChime(output, gain, signal));
      await Promise.race([playback, cancelled]);
      setStatus("Chime played.");
    } catch {
      setStatus(controller.signal.aborted ? "" : "Sound unavailable. Check browser permissions.");
    } finally {
      active.current = null;
      if (context && context.state !== "closed") await context.close().catch(() => {});
    }
  }

  return <div className="flex flex-wrap items-center gap-3">
    <button className="small-button" disabled={!gain || status === "Playing…"} onClick={test} data-quiet>Test sound</button>
    <span role="status">{gain ? status : "Sound off"}</span>
  </div>;
}

export function Settings({ prefs, change, systemReduced, saved }: {
  prefs: Preferences;
  change: (patch: Partial<Preferences>) => void;
  systemReduced: boolean;
  saved: boolean;
}) {
  return <div className="settings grid gap-4">
    {(["master", "music", "effects"] as const).map((id, i) => (
      <label key={id} className="grid grid-cols-[1fr_auto] gap-1">
        {["Master volume", "Music volume", "Sound effects"][i]}
        <span aria-hidden="true">{prefs[id]}%</span>
        <input className="col-span-2 w-full" type="range" min="0" max="100" value={prefs[id]}
          onChange={e => change({ [id]: e.target.valueAsNumber })} />
      </label>
    ))}
    <label className="flex items-center justify-between">Mute
      <input type="checkbox" checked={prefs.muted} onChange={e => change({ muted: e.target.checked })} />
    </label>
    <AudioTest gain={effectGain(prefs)} />
    <p className="note">Music starts with interaction. The test plays a short bell.</p>
    <label className="flex items-center justify-between">Graphics quality
      <select value={prefs.quality} onChange={e => change({ quality: e.target.value === "Low" ? "Low" : "High" })}>
        <option>High</option><option>Low</option>
      </select>
    </label>
    <label className="flex items-center justify-between">Reduced motion
      <input type="checkbox" disabled={systemReduced} checked={systemReduced || prefs.reduced}
        onChange={e => change({ reduced: e.target.checked })} />
    </label>
    {systemReduced && <p className="note">Enabled by your device.</p>}
    {!saved && <p role="status">Storage unavailable. Changes apply until you leave.</p>}
  </div>;
}
