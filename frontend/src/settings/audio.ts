import { CreateAudioEngineAsync } from "@babylonjs/core/AudioV2/webAudio/webAudioEngine";
import { CreateSoundAsync } from "@babylonjs/core/AudioV2/abstractAudio/audioEngineV2";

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
  const engine = await CreateAudioEngineAsync({ audioContext: context, volume: gain });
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
