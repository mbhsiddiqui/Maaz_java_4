# Asset inventory

All runtime art, typography and test audio are local. The following original materials were created for Echoes of Aether in F03. They carry no separate third-party license or external asset dependency. No public redistribution license is granted here.

| Material | Origin and location |
|---|---|
| Valley and citadel | [vale.webp](../frontend/public/art/vale.webp), 2160 × 1350. Seeded noise, mountain ridges, drawn trees, towers and lights rendered to WebP using Sharp. |
| Heartstone | [heartstone.gltf](../frontend/public/art/heartstone.gltf), original glTF 2.0 triangular facets with vertex colors and a self-contained 2,304-byte buffer. The menu uses the same mesh for the satellite fragments. |
| Stone platform and inlays | Original procedural [Babylon geometry](../frontend/src/engine/sanctuary.ts). |
| Crest, seal, glyphs, controls and fallback | Hand-authored SVG and CSS in [menu](../frontend/src/menu/), [icon](../frontend/src/app/icon.svg) and [styles](../frontend/src/app/globals.css). |
| Crystal bell | [One-second test sound](../frontend/src/settings/audio.ts) synthesized at 44.1 kHz from 660 and 990 Hz sine waves with a decay envelope. |

## F04 character art

The following original materials were created for Echoes of Aether under the same project terms as the F03 artwork. No external character, equipment, texture or rig files were added.

- The retired F04 prototype built the three silhouettes, facial features, mantle, three fantasy weapon shapes and three wardgear sets from Babylon.js primitives. [Appearance](../frontend/src/character/appearance.ts) defines the Ash, Ember and Tide colors. Visual proportions have no gameplay effect.
- [Preview](../frontend/src/engine/preview.ts) adds the original pedestal and reuses the F03 seal and valley. [Emblems](../frontend/src/character/Emblems.tsx) originally supplied hand-authored SVG portraits and equipment symbols for controls and fallback.

## External fonts

Both fonts are unmodified Latin subsets served from the locked Fontsource packages. Their respective copyright notices and SIL Open Font License 1.1 terms accompany this inventory.

- [Cinzel](https://github.com/NDISCOVER/Cinzel), 600, Cinzel Project Authors. [License](licenses/cinzel.txt).
- [EB Garamond](https://github.com/octaviopardo/EBGaramond12), 500, EB Garamond Project Authors. [License](licenses/eb-garamond.txt).

Babylon.js core and loaders are Apache-2.0 software. The scene requires no external texture, model, decoder or soundtrack service.

## F05 arena assets

The F05 arena added original procedural stone, ring inlays, markings, lighting and simple shadows. It reused the valley, palettes, temporary champions and portrait emblems. The [attack symbols](../frontend/src/battle/Actions.tsx) are original inline SVG. No external assets, additional dependencies, animations or audio files were acquired.

## F06 source review · December 13, 2026

Downloaded only the free Standard editions offered by Quaternius via the official itch.io links. Both the pack pages and the included notices identify these as [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). This permits modification, educational and commercial use and distribution of reusable source assets in a public repository, with no attribution or share-alike condition. Credit retained voluntarily. No implied endorsement or trademark grant. These dedications concern the Quaternius material only.

| Quaternius pack | Standard contents inspected | Included notice |
|---|---|---|
| [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) | Two Superhero bodies and eight hair/brow parts, including rigged glTF | [Base](licenses/universal-base-characters.txt) |
| [Modular Character Outfits – Fantasy](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html) | Ranger and Peasant, both cuts, parts and older exports. No plate set. | [Outfits](licenses/modular-character-outfits-fantasy.txt) |
| [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) | Two GLBs, with and without root motion. Sword_Idle and Sword_Attack included. | [Motion](licenses/universal-animation-library.txt) |

Excluded [Fantasy Races](https://quaternius.com/packs/charactersfantasyraces.html). [QAL v1.0 §3](https://quaternius.com/license) restricts standalone redistribution even after modification. Permission for a finished game was insufficient evidence for publishing reusable source models. The older RPG pack did not offer the same ready glTF modular workflow. No paid tier, QAL content or third-party scenery was used.

### Runtime art

| Local asset | Contents and changes | Bytes |
|---|---|---:|
| [champions.glb](../frontend/public/art/arena/champions.glb) | Superhero male face, eyes, brows, fitted hands, SimpleParted, Beard, Buzzed and Long hair. Male Ranger layers and bind pose. The initial Sword_Idle finger curl comes from UAL1_Standard. | 5,344,808 |
| [court.glb](../frontend/public/art/arena/court.glb) | Original Court of Tides stonework, normal and colour maps, banners, ivy, braziers, ashlar, towers, bronze and runes. Reuses the F03 valley behind the 3D scene. | 3,898,220 |
| [plinth.glb](../frontend/public/art/arena/plinth.glb) | Original portrait pedestal, 512 px stone maps, inlaid compass and seal. | 787,032 |
| [Human](../frontend/public/art/arena/human.webp), [Orc](../frontend/public/art/arena/orc.webp), [Elf](../frontend/public/art/arena/elf.webp) | Transparent 320 px portraits from actual Edge renders of the CC0-derived champions. Species controls and static fallback pair these with independent palette and equipment emblems. | 68,480 total |

The [offline workflow](../tools/art/README.md) records pack hashes, exact source paths, versions and reproduction steps. The pipeline keeps the Ranger rig, removes hidden geometry and fits the exposed anatomy. Original additions include the Orc jaw, swept crest and tusks, Elf ear deformation and circlet, layered plate, guards, tabard, cowl, weapons, motion keys and environment. Cloth islands, sash and gems carry colour changes. The glTF uses local JPEG maps up to 1024 px, indexed triangles, normalized vertex normals, generated tangents and metallic/roughness shading. The three weapons share a socket on the right hand. No alternate engine, external decoder, runtime fetch outside the app or new game dependency is required.

The library stores 71,315 triangles across all options. Enabled equipment and body total 35,303–44,286 per actor. The court contributes 28,392 triangles and the plinth 5,258. Shadow and glow planes add 20 arena triangles or 6 preview triangles. The two arena GLBs total 9,243,028 bytes before HTTP compression. The F03 valley adds 229,418 bytes. The GLB totals exclude UI code, fonts, the valley and portraits.

## F07 motion and effects

No new third-party files, animation packs, dependencies or license changes. The approved F06 GLBs are byte-for-byte unchanged. All three species share one 65-joint Ranger hierarchy and the matching 16 channels of Watch, Press and Yield. No retargeting was required. Wardgear follows the skinned body and weapons remain children of `hand_r/Grip`. The model pivot faces −Z after conversion from authored +Z metres and uses the existing 2.45 scale and species proportions.

The [nine motion paths](../frontend/src/engine/choreography.ts), [joint adjustments](../frontend/src/engine/rig.ts), trails, sparks, lightning, stone fragments and rings are original runtime code. Edge samples follow the existing [prop geometry](../tools/art/regalia.py), including the 7-degree Stormlance tilt. No texture, sound, hosted service or asset download is needed beyond F06.

## F08 — Original score and sound effects

Both stereo MP3 loops were composed and rendered locally for Echoes of Aether from synthesized waveforms and noise, then encoded with FFmpeg/libmp3lame at 44.1 kHz and 128 kbps. [Sanctuary](../frontend/public/audio/sanctuary.mp3) (34.56 s) uses plucked strings, bowed drones and a pipe melody in 6/8. [Arena](../frontend/public/audio/arena.mp3) (23.23 s) varies the theme with a lower register, faster pulse and frame drums.

[Event sounds](../frontend/src/settings/effects.ts) are synthesized locally at 24 kHz, including footsteps, gear, entrance, weapon sweeps, elemental accents, impact, miss and result phrases. The original F03 test bell remains available. Babylon.js Audio V2 handles playback.

These original materials may be included with the assignment and repository. No third-party samples, recordings, scores, soundfonts or additional attribution obligations. No separate public license is granted here.
