export type Preferences = {
  master: number;
  music: number;
  effects: number;
  muted: boolean;
  quality: "High" | "Low";
  reduced: boolean;
};

export const storageKey = "aether.settings.v1";
export function normalize(raw: string | null, reduced: boolean): Preferences {
  const defaults: Preferences = { master: 70, music: 45, effects: 75, muted: false, quality: "High", reduced };
  try {
    const input: unknown = JSON.parse(raw ?? "null");
    if (!input || typeof input !== "object") return defaults;
    const values = new Map<string, unknown>(Object.entries(input));
    function level(key: "master" | "music" | "effects") {
      const value = values.get(key);
      return typeof value === "number" && Number.isFinite(value)
        ? Math.round(Math.max(0, Math.min(100, value))) : defaults[key];
    }
    return {
      master: level("master"), music: level("music"), effects: level("effects"),
      muted: values.get("muted") === true,
      quality: values.get("quality") === "Low" ? "Low" : "High",
      reduced: reduced || values.get("reduced") === true,
    };
  } catch {
    return defaults;
  }
}

export function readPreferences() {
  try { return normalize(localStorage.getItem(storageKey), false); }
  catch { return normalize(null, false); }
}

export function savePreferences(settings: Preferences) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
    return true;
  } catch { return false; }
}

export function effectGain(settings: Preferences) {
  return settings.muted ? 0 : settings.master * settings.effects / 10000;
}

export function musicGain(settings: Preferences) {
  return settings.muted ? 0 : settings.master * settings.music / 10000;
}
