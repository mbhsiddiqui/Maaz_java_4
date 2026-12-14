import type { Scene } from "@babylonjs/core/scene";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import { GLTFLoaderAnimationStartMode } from "@babylonjs/loaders/glTF/glTFFileLoader";
import "@babylonjs/loaders/glTF";

export async function readAsset(scene: Scene, signal: AbortSignal, path: string) {
  const response = await fetch(path, { signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
  if (!response.ok) throw Error("Missing scene asset");
  const bytes = new Uint8Array(await response.arrayBuffer());
  signal.throwIfAborted();
  const library = await LoadAssetContainerAsync(bytes, scene, {
    pluginExtension: ".glb",
    pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } },
  });
  if (signal.aborted) {
    library.dispose();
    signal.throwIfAborted();
  }
  return library;
}
