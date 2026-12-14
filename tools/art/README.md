# Rebuilding the F06 art

Players need only the committed [runtime files](../../frontend/public/art/arena/). This optional offline pipeline consumes the specific CC0 Standard exports in the [source inventory](../../docs/ASSETS.md). It has no download, Blender or game-server step. Never run scripts from a pack.

Use a staging directory outside the repository. Inspect the publisher's ZIP listings, match the SHA-256 values below and copy just the listed files into one flat directory. A newer edition may have different names, joint indices, vertex layouts or licensing. Review changes before using it.

| Archive | SHA-256 |
|---|---|
| Universal Base Characters[Standard].zip | fdbf1804c90dfc1ea03e992bff7da2dfd1a79318e13270a660180f9308455f40 |
| Modular Character Outfits - Fantasy[Standard].zip | d7d1196601ddeadedfb7288f8e5624c35ad1a7287fc68de97c223b6e8ce2b926 |
| Universal Animation Library[Standard].zip | cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724 |

- From Base Characters/Godot - UE take the Superhero_Male_FullBody .gltf and .bin, T_Superhero_Male_Dark.png, T_Superhero_Male_Normal.png and T_Eye_Brown.png.
- From Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal) take the .gltf and .bin pairs for Hair_Beard, Hair_Buzzed, Hair_SimpleParted and Hair_Long. Include T_Hair_1_BaseColor.png, T_Hair_1_Normal.png and T_Hair_2_BaseColor.png.
- From Exports/glTF (Godot-Unreal)/Outfits take Male_Ranger.gltf, Male_Ranger.bin and the T_Ranger_BaseColor, T_Ranger_Normal and T_Ranger_ORM PNGs. Skip Legacy.
- From Unreal-Godot take UAL1_Standard.glb without root motion.

On macOS, start at the repository root. Substitute the staging path below. These commands overwrite the three runtime GLBs.

```sh
art="$PWD/tools/art"
cd /path/to/staging
python3.12 -m venv prep
prep/bin/python -m pip install numpy==2.5.5 scipy==1.18.1 pillow==13.0.0
prep/bin/python -B "$art/champions.py"
prep/bin/python -B "$art/sanctuary.py"
```

[glTF utilities](gltf.py) read tightly packed accessors, embed JPEG textures and emit 16-bit indices, tangents and 4-byte-aligned buffer views. [Champions](champions.py) discards hidden anatomy and the hood, fits hands through inverse bind transforms, sculpts heads and splits fabric islands using the source atlas. [Rig](rig.py) maps the right finger curl from the first Sword_Idle key. It converts authored world rotations to parent-local keys, with local pelvis translation for the rotated root. [Regalia](regalia.py) builds fitted plate and socket-local props in metres. [Sanctuary](sanctuary.py) generates both stone scenes and maps from a fixed seed. Regenerate both together to preserve the noise sequence.

For the portraits, use the High creator in Edge with reduced motion, front view, Ash and Aetherblade. Use Windwoven for Human, Aetherplate for Orc and Runemail for Elf. For capture only, set the model and viewport to 1920 × 1920 at 1×, hide all layers except the transparent canvas and omit the page background. Capture a 426 px square at x 747 and y 291, 182 or 242 respectively. Resize to 320 px WebP at quality 94 with Sharp. Use the standard UI for acceptance screenshots.

Validate with Khronos glTF Validator and run the asset and live browser checks in the [progress log](../../docs/PROGRESS.md). The custom reader is specific to these inspected, pinned inputs.
