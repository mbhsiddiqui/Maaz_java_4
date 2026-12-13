# F03 asset inventory

All runtime art, typography and test audio are local. The following original materials were created for Echoes of Aether in F03. They carry no separate third-party license or external asset dependency. No public redistribution license is granted here.

| Material | Origin and location |
|---|---|
| Valley and citadel | [vale.webp](../frontend/public/art/vale.webp), 2160 × 1350. Seeded noise, mountain ridges, drawn trees, towers and lights rendered to WebP using Sharp. |
| Heartstone | [heartstone.gltf](../frontend/public/art/heartstone.gltf), original glTF 2.0 triangular facets with vertex colors and a self-contained 2,304-byte buffer. The menu uses the same mesh for the satellite fragments. |
| Stone platform and inlays | Original procedural [Babylon geometry](../frontend/src/engine/sanctuary.ts). |
| Crest, seal, glyphs, controls and fallback | Hand-authored SVG and CSS in [menu](../frontend/src/menu/), [icon](../frontend/src/app/icon.svg) and [styles](../frontend/src/app/globals.css). |
| Crystal bell | [One-second test sound](../frontend/src/settings/audio.ts) synthesized at 44.1 kHz from 660 and 990 Hz sine waves with a decay envelope. |

## External fonts

Both fonts are unmodified Latin subsets served from the locked Fontsource packages. Their respective copyright notices and SIL Open Font License 1.1 terms accompany this inventory.

- [Cinzel](https://github.com/NDISCOVER/Cinzel), 600, Cinzel Project Authors. [License](licenses/cinzel.txt).
- [EB Garamond](https://github.com/octaviopardo/EBGaramond12), 500, EB Garamond Project Authors. [License](licenses/eb-garamond.txt).

Babylon.js core and loaders are Apache-2.0 software. The scene requires no external texture, model, decoder or soundtrack service.
