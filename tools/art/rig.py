"""Bake local keys against the outfit bind pose. Coordinates are metres, +Z forward."""

import copy
import numpy as np
from scipy.spatial.transform import Rotation as R
from gltf import Source, unit


def axis(x=0, y=0, z=0):
    return R.from_euler("xyz", [x, y, z], degrees=True).as_matrix()


def basis(aim, up):
    y = unit(np.array(aim))
    x = unit(np.cross(y, up))
    return np.column_stack((x, y, np.cross(x, y)))


def rig(doc, s):
    doc.joints = s.names
    doc.doc["nodes"] = copy.deepcopy(s.nodes[:65])
    doc.doc["scenes"][0]["nodes"] = [s.joints[0]]
    doc.doc["skins"] = [
        dict(
            joints=s.joints,
            skeleton=s.joints[0],
            inverseBindMatrices=doc.acc(s.a(s.skin["inverseBindMatrices"])),
        )
    ]
    doc.socket = doc.node(
        dict(
            name="Grip",
            translation=[-0.035, 0.095, 0],
            rotation=R.from_euler("x", 90, degrees=True).as_quat().tolist(),
        ),
        s.joints[s.names.index("hand_r")],
    )
    parent = {s.nodes[c]["name"]: n["name"] for n in s.nodes[:65] for c in n.get("children", [])}
    rest = {k: s.bind[i, :3, :3] for i, k in enumerate(s.names)}
    ual = Source("UAL1_Standard.glb")
    assert ual.names == s.names
    grip = ual.anim("Sword_Idle")

    def frame(breath=0, reach=0, bow=0):
        # Author absolute limb directions, then remove the parent rotations.
        world = {}
        local = {}
        for i, name in enumerate(s.names):
            orig = R.from_quat(s.nodes[s.joints[i]].get("rotation", [0, 0, 0, 1])).as_matrix()
            ancestor = world.get(parent.get(name), np.eye(3))
            m = ancestor @ orig
            side = 1 if name.endswith("_l") else -1
            if name == "pelvis":
                m = axis(0, -8 + reach * 12) @ rest[name]
            if name.startswith("spine"):
                level = int(name[-1]) / 3
                m = (
                    axis(
                        level * (3 + reach * 12 + bow * 26 - 1.3 * breath),
                        -8 + level * (-7 + reach * 29),
                        level * (-2 + 3 * reach),
                    )
                    @ rest[name]
                )
            if name == "neck_01" or name == "Head":
                m = axis(2 + breath + reach * 4 + bow * 42, -2 + reach * 6, 1) @ rest[name]
            if name.startswith("clavicle"):
                m = world["spine_03"] @ rest["spine_03"].T @ axis(z=side * breath) @ rest[name]
            if name == "upperarm_r":
                m = basis([-0.57, -1 + 0.55 * reach, 0.025 + 1.19 * reach], [0, 0, 1])
            if name == "lowerarm_r":
                m = basis([-0.32 + 0.54 * reach, -0.46 + 0.67 * reach + 0.05 * breath, 1], [0, 1, 0.08])
            if name == "hand_r":
                m = basis(
                    [-0.06 + reach * 0.35, -0.49 + reach * 0.05 + 0.04 * breath, 1],
                    [-0.12 + 0.36 * reach, 1 - reach * 0.72, 0.54 + reach * 0.55],
                )
            if name == "upperarm_l":
                m = basis([0.42, -1, -0.13 - 0.21 * reach], [0, 0, 1])
            if name == "lowerarm_l":
                m = basis([-0.33, -0.65 + 0.05 * breath, 1], [0, 1, 0.3])
            if name == "hand_l":
                m = basis([-0.25, -0.85, 1], [0, 1, 0.4])
            if name.startswith("thigh"):
                m = axis(-10 - side * 12, side * 9, side * 10) @ rest[name]
            if name.startswith("calf"):
                m = axis(10 - side * 11, side * 9, side * 10) @ rest[name]
            if name.startswith("foot"):
                m = axis(0, side * 16) @ rest[name]
            if name.split("_")[0] in ("index", "thumb", "middle", "ring", "pinky"):
                key = name[:-1] + "r"
                curled = R.from_quat(grip[key, "rotation"][1][0]).as_matrix()
                if side == 1:
                    # Reflect the opposite hand curl into the left digit's local rest frame.
                    ri = s.names.index(key)
                    right = R.from_quat(ual.nodes[ual.joints[ri]].get("rotation", [0, 0, 0, 1])).as_matrix()
                    delta = R.from_matrix(right.T @ curled).as_rotvec()
                    curled = orig @ R.from_rotvec(delta * np.array([-1, 1, -1]) * 0.78).as_matrix()
                m = ancestor @ curled
            world[name] = m
            local[name, "rotation"] = R.from_matrix(ancestor.T @ m).as_quat()
        local["pelvis", "translation"] = [0, 0.018 - 0.09 * reach, 0.926 + 0.002 * breath - 0.003 * reach]
        return local

    clips = [
        ("Watch", [frame(np.sin(a)) for a in np.linspace(0, np.pi * 2, 13)]),
        ("Press", [frame(reach=a) for a in [0, 0.15, 0.55, 0.92, 1, 0.9, 0.6, 0.22, 0]]),
        ("Yield", [frame(), frame(bow=1)]),
    ]
    # Key the same channels in every clip so interrupted poses cannot leak into the next one.
    fixed = {
        k
        for k in clips[0][1][0]
        if all(np.ptp([f[k] for f in frames], axis=0).max() < 1e-6 for _, frames in clips)
    }
    for name, frames in clips:
        anim = dict(name=name, samplers=[], channels=[])
        time = doc.acc(np.linspace(0, 1, len(frames)), bounds=True)
        for k in frames[0]:
            values = np.array([f[k] for f in frames])
            if k[1] == "rotation":
                for j in range(1, len(values)):
                    if values[j - 1] @ values[j] < 0:
                        values[j] *= -1
            bone = s.joints[s.names.index(k[0])]
            # Constant keys belong to the ready pose, shared by both clips.
            if k in fixed:
                doc.doc["nodes"][bone][k[1]] = values[0].tolist()
                continue
            anim["channels"].append(dict(sampler=len(anim["samplers"]), target=dict(node=bone, path=k[1])))
            anim["samplers"].append(dict(input=time, output=doc.acc(values)))
        doc.append("animations", anim)
