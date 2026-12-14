"""Convert the inspected Standard glTF exports. Run from the staging directory."""

import numpy as np
from PIL import Image
from gltf import Document, Source
from rig import rig
from regalia import armour, weapons, features

doc = Document()
body = Source("Superhero_Male_FullBody")
suit = Source("Male_Ranger")
assert body.names == suit.names
rig(doc, suit)


def part(group, mat, m, mask=None, deform=None, bone=None):
    t = m["tri"]
    if mask is not None:
        t = t[mask]
    idx, tri = np.unique(t.ravel(), return_inverse=True)
    p = m["POSITION"][idx]
    if deform:
        p = deform(p)
    doc.add(
        group,
        mat,
        p,
        tri.reshape(-1, 3),
        bone or (m["JOINTS_0"][idx], m["WEIGHTS_0"][idx]),
        m["NORMAL"][idx],
        m["TEXCOORD_0"][idx],
    )


# Separate dyeable green islands from leather, fittings and soles.
cloth = np.array(Image.open("T_Ranger_BaseColor.png").convert("RGB").resize((1024, 1024)), float)
r, g, b = cloth.transpose(2, 0, 1)
dye = (g > r * 1.08) & (g > b * 1.05)
cloth[dye] = np.minimum(245, cloth[dye, 1:2] * 1.86 + 20)
atlas = doc.texture(Image.fromarray(np.uint8(cloth)))
normal = doc.texture("T_Ranger_Normal.png")
orm = doc.texture("T_Ranger_ORM.png")
for mat in ["Weave", "Hide"]:
    doc.material(mat, texture=atlas, metal=1, rough=1, normal=normal, orm=orm)
for i in [0, 1, 2, 3, 4, 5, 6, 8]:
    m = suit.mesh(i)
    p = m["POSITION"]
    # Replace the fingerless glove openings with articulated hands.
    t = m["tri"]
    use = np.ones(len(t), bool)
    if i == 1:
        use = abs(p[t][:, :, 0]).mean(1) < 0.742
    uv = np.int32(m["TEXCOORD_0"][t].mean(1) * 1024) % 1024
    dyed = dye[uv[:, 1], uv[:, 0]]
    group = "WINDWOVEN" if i == 0 else "Base"
    if i == 6:
        group = "Greaves"
    for mat, mask in [("Weave", dyed), ("Hide", ~dyed)]:
        part(group, mat, m, mask & use)

skin = body.mesh(2)
fingers = np.abs(skin["POSITION"][skin["tri"]][:, :, 0]).mean(1) > 0.692


def fit_hands(p):
    m = skin
    # Transform each finger to the new wrist and knuckle lengths.
    ids = np.unique(m["tri"][fingers])
    j = m["JOINTS_0"][ids]
    w = m["WEIGHTS_0"][ids]
    bind = suit.bind @ np.linalg.inv(body.bind)
    return np.einsum("vi,vijk,vk->vj", w, bind[j, :, :], np.c_[p, np.ones(len(p))])[:, :3]


skintex = doc.texture("T_Superhero_Male_Dark.png")
doc.material("Gloves", "573427", rough=0.65, texture=skintex)
part("Base", "Gloves", skin, fingers, fit_hands)
face = np.min(skin["POSITION"][skin["tri"]][:, :, 1], axis=1) > 1.551
face &= np.max(abs(skin["POSITION"][skin["tri"]][:, :, 0]), axis=1) < 0.092
neck = skin["POSITION"][:, 1] < 1.58
skin["POSITION"][neck, 0] *= 0.79
doc.material("Iris", texture=doc.texture("T_Eye_Brown.png"), rough=0.32)
hair1 = doc.texture("T_Hair_1_BaseColor.png", 512)
hair2 = doc.texture("T_Hair_2_BaseColor.png", 512)
hairnormal = doc.texture("T_Hair_1_Normal.png", 512)
skinnormal = doc.texture("T_Superhero_Male_Normal.png")
for species, style, tone in [
    ("HUMAN", "SimpleParted", "5c3427"),
    ("ORC", "Buzzed", "392736"),
    ("ELF", "Long", "ffe2ab"),
]:

    def sculpt(p):
        x, y, z = p.T.copy()
        if species == "ORC":
            jaw = np.clip((1.687 - y) / 0.067, 0, 1) * np.clip((y - 1.545) / 0.046, 0, 1)
            x *= 1 + 0.19 * jaw
            z += jaw * np.clip(z / 0.075, 0, 1) * 0.027
            z += 0.009 * np.exp(-(((y - 1.709) / 0.012) ** 2)) * np.clip(z / 0.065, 0, 1)
            y -= 0.008 * jaw
        elif species == "ELF":
            x *= 1 - 0.09 * np.clip((1.68 - y) / 0.09, 0, 1)
            ear = np.clip((abs(x) - 0.069) / 0.019, 0, 1) * np.clip((0.04 - z) / 0.03, 0, 1)
            x += np.sign(x) * 0.065 * ear
            y += 0.048 * ear
            z -= 0.033 * ear
        return np.column_stack([x, y, z])

    mat = species + "Skin"
    doc.material(mat, texture=skintex, normal=skinnormal)
    part(species, mat, skin, face, sculpt)
    part(species, "Iris", body.mesh(1), deform=sculpt, bone="Head")
    mat = species + "Locks"
    doc.material(
        mat,
        tone,
        texture=hair2 if species == "ELF" else hair1,
        normal=None if species == "ELF" else hairnormal,
    )
    part(species, mat, body.mesh(0), deform=sculpt, bone="Head")

    def hair(p):
        if species == "ELF":
            p = (p - [0, 1.5496, -0.0109]) * [1.04, 1.04, 1.07] + [0, 1.5998, -0.0174]
            p[:, 2] -= np.clip((1.655 - p[:, 1]) / 0.1, 0, 1) * 0.044
        return p

    part(species, mat, Source("Hair_" + style).mesh(0), deform=hair, bone="Head")
    if species == "HUMAN":
        part(species, mat, Source("Hair_Beard").mesh(0), bone="Head")
features(doc)
armour(doc, suit)
weapons(doc)
doc.save("champions")
