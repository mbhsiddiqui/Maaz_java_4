import { applySettings } from "./soundscape";
import { useEffect, useState, useSyncExternalStore } from "react";
import { readPreferences, savePreferences, normalize, type Preferences } from "./preferences";

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribe(update: () => void) {
  const media = matchMedia(motionQuery);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}

export function usePreferences() {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [saved, setSaved] = useState(true);
  const systemReduced = useSyncExternalStore(subscribe, () => matchMedia(motionQuery).matches, () => true);
  // Keep SSR identical and avoid initializing the engine before preferences are known.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPreferences(readPreferences()));
    return () => cancelAnimationFrame(frame);
  }, []);
  const prefs = preferences ?? normalize(null, false);
  const reduced = systemReduced || prefs.reduced;
  function change(patch: Partial<Preferences>) {
    const next = { ...prefs, ...patch };
    setPreferences(next);
    applySettings(next);
    setSaved(savePreferences(next));
  }

  return { prefs, ready: !!preferences, reduced, systemReduced, saved, change };
}
