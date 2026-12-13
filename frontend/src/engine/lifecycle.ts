import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import type { Preferences } from "@/settings/preferences";

export type Display = Pick<Preferences, "quality" | "reduced">;
export type BuildScene = (scene: Scene, signal: AbortSignal) => Promise<(seconds: number) => void>;

export function mountScene(canvas: HTMLCanvasElement, build: BuildScene, options: Display) {
  const abort = new AbortController();
  const { signal } = abort;
  let engine: Engine | undefined;
  let observer: ResizeObserver | undefined;
  let scene: Scene | undefined;
  let animate: ((seconds: number) => void) | undefined;
  let settings = options;
  let seconds = 0;
  let last = 0;

  function dispose() {
    if (signal.aborted) return;
    abort.abort();
    observer?.disconnect();
    engine?.stopRenderLoop(render);
    scene?.dispose();
    engine?.dispose();
    canvas.dataset.state = "disposed";
  }

  function fail() {
    dispose();
    canvas.dataset.state = "fallback";
  }

  function render() {
    if (signal.aborted || !scene || !animate || document.hidden) return;
    try {
      const now = performance.now();
      if (last && !settings.reduced) seconds += Math.min(now - last, 80) / 1000;
      last = now;
      animate(seconds);
      scene.render();
      if (canvas.dataset.state !== "ready") canvas.dataset.state = "ready";
    } catch { fail(); }
  }

  function sync() {
    if (!engine || signal.aborted) return;
    engine.stopRenderLoop(render);
    last = 0;
    if (document.hidden) return;
    const density = settings.quality === "High" ? Math.min(devicePixelRatio, 1.6) : 0.75;
    engine.setHardwareScalingLevel(1 / density);
    engine.resize();
    if (!animate) return;
    if (settings.reduced) render();
    else engine.runRenderLoop(render);
  }

  async function start() {
    try {
      const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: false });
      if (!gl) return fail();
      engine = new Engine(gl, true, { audioEngine: false, doNotHandleContextLost: true });
      scene = new Scene(engine);
      canvas.tabIndex = -1;
      canvas.addEventListener("webglcontextlost", fail, { signal });
      document.addEventListener("visibilitychange", sync, { signal });
      observer = new ResizeObserver(sync);
      observer.observe(canvas);
      sync();
      animate = await build(scene, signal);
      if (signal.aborted) return;
      await scene.whenReadyAsync();
      sync();
    } catch { if (!signal.aborted) fail(); }
  }

  void start();
  return {
    dispose,
    configure(next: Display) {
      settings = next;
      sync();
    },
  };
}
