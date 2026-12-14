import { CreateAudioEngineAsync } from "@babylonjs/core/AudioV2/webAudio/webAudioEngine";
import { CreateSoundAsync } from "@babylonjs/core/AudioV2/abstractAudio/audioEngineV2";
import { makeEffects } from "./effects";
import { effectGain, musicGain, type Preferences } from "./preferences";

// A short, original two-note bell. No files, microphone or network required.
function chime() {
  const rate = 44100;
  const buffer = new AudioBuffer({ length: rate, sampleRate: rate, numberOfChannels: 1 });
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const envelope = Math.min(1, t * 150) * Math.exp(-6 * t);
    samples[i] = envelope * (0.4 * Math.sin(2 * Math.PI * 660 * t) + 0.2 * Math.sin(2 * Math.PI * 990 * t));
  }
  return buffer;
}

export async function playChime(context: AudioContext, gain: number, signal: AbortSignal) {
  const engine = await CreateAudioEngineAsync({ disableDefaultUI: true, audioContext: context, volume: gain });
  try {
    signal.throwIfAborted();
    await engine.unlockAsync();
    const sound = await CreateSoundAsync("Crystal bell", chime(), { maxInstances: 1 }, engine);
    signal.throwIfAborted();
    if (engine.state !== "running") throw Error("Audio suspended");
    await new Promise<void>((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      sound.onEndedObservable.addOnce(() => resolve());
      sound.play();
    });
  } finally {
    engine.dispose();
  }
}


type Sound = Awaited<ReturnType<typeof CreateSoundAsync>>;
export type Track = "arena" | "sanctuary" | null;

export async function createPlayer(context: AudioContext, signal: AbortSignal) {
  signal.throwIfAborted();
  const engine = await CreateAudioEngineAsync({ disableDefaultUI: true, audioContext: context });
  if (signal.aborted) engine.dispose();
  signal.throwIfAborted();
  signal.addEventListener("abort", () => engine.dispose(), { once: true });
  const effects = new Map<string, Sound>();
  await Promise.all(Array.from(makeEffects(), async ([name, buffer]) => {
    effects.set(name, await CreateSoundAsync(name, buffer, { maxInstances: 2 }, engine));
  }));
  const tracks = new Map<string, Sound>();
  const loading = new Set<string>();
  let playing: Sound | undefined;
  let selected: Track = null;
  let music = 0, fx = 0;

  async function load(name: string) {
    loading.add(name);
    try {
      const response = await fetch(`/audio/${name}.mp3`, { signal });
      if (!response.ok) return;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      signal.throwIfAborted();
      const track = await CreateSoundAsync(name, buffer, { loop: true, maxInstances: 1 }, engine);
      tracks.set(name, track);
      if (!signal.aborted && selected === name) switchTrack();
    } catch { /* Keep effects available and retry on the next gesture. */ }
    finally { loading.delete(name); }
  }

  function switchTrack() {
    const next = selected ? tracks.get(selected) : undefined;
    if (playing !== next) {
      playing?.stop();
      playing = next;
      if (playing) {
        playing.volume = music;
        playing.play();
      }
    } else if (playing) playing.volume = music;
    if (selected && music && !playing && !loading.has(selected)) void load(selected);
  }

  return {
    update(track: Track, prefs: Preferences) {
      selected = track;
      music = musicGain(prefs);
      fx = effectGain(prefs);
      for (const effect of effects.values()) effect.volume = fx;
      switchTrack();
    },
    play(name: string, pitch: number) {
      const sound = effects.get(name);
      if (!sound || !fx || context.state !== "running") return;
      sound.pitch = pitch;
      sound.play();
    },
    stopEffects() { for (const effect of effects.values()) effect.stop(); },
  };
}
