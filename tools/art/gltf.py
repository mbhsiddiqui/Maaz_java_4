"""Read tightly packed glTF source streams and export self-contained, indexed GLB files."""

from collections import defaultdict
from io import BytesIO
from PIL import Image
import json, struct
import numpy as np
from pathlib import Path


class Source:
    def __init__(self, name):
        if name.endswith(".glb"):
            b = Path(name).read_bytes()
            end = 20 + struct.unpack_from("<I", b, 12)[0]
            self.j = json.loads(b[20:end])
            self.buf = b[end + 8 :]
        else:
            self.j = json.loads(Path(name + ".gltf").read_bytes())
            self.buf = Path(name + ".bin").read_bytes()
        self.nodes = self.j["nodes"]
        self.skin = self.j["skins"][0]
        self.joints = self.skin["joints"]
        self.names = [self.nodes[i]["name"] for i in self.joints]
        self.bind = np.linalg.inv(
            self.a(self.skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
        )

    def a(self, i):
        a = self.j["accessors"][i]
        v = self.j["bufferViews"][a["bufferView"]]
        return (
            np.frombuffer(
                self.buf,
                dtype={5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}[a["componentType"]],
                count=a["count"] * {"VEC2": 2, "VEC3": 3, "VEC4": 4, "SCALAR": 1, "MAT4": 16}[a["type"]],
                offset=v.get("byteOffset", 0) + a.get("byteOffset", 0),
            )
            .reshape(a["count"], -1)
            .copy()
        )

    def mesh(self, i):
        p = self.j["meshes"][i]["primitives"][0]
        return {k: self.a(v) for k, v in p["attributes"].items()} | {
            "tri": self.a(p["indices"]).reshape(-1, 3)
        }

    def anim(self, name):
        anim = next(a for a in self.j["animations"] if a["name"] == name)
        return {
            (self.nodes[c["target"]["node"]]["name"], c["target"]["path"]): (
                self.a(s["input"]).ravel(),
                self.a(s["output"]),
            )
            for c in anim["channels"]
            for s in [anim["samplers"][c["sampler"]]]
        }


OUTPUT = Path(__file__).resolve().parents[2] / "frontend/public/art/arena"


def pad(b, c=b"\0"):
    return b + c * (-len(b) % 4)


class Document:
    def __init__(self):
        self.doc = dict(
            asset={"version": "2.0", "generator": "Echoes of Aether"},
            scene=0,
            scenes=[{"nodes": []}],
            nodes=[],
            meshes=[],
            materials=[],
            images=[],
            textures=[],
            bufferViews=[],
            accessors=[],
        )
        self.bin = bytearray()
        self.mats = {}
        self.groups = defaultdict(list)

    def append(self, k, value):
        a = self.doc.setdefault(k, [])
        a.append(value)
        return len(a) - 1

    def node(self, n, parent=None):
        i = self.append("nodes", n)
        (
            self.doc["scenes"][0]["nodes"]
            if parent is None
            else self.doc["nodes"][parent].setdefault("children", [])
        ).append(i)
        return i

    def view(self, b):
        i = self.append("bufferViews", dict(buffer=0, byteOffset=len(self.bin), byteLength=len(b)))
        self.bin.extend(pad(b))
        return i

    def acc(self, a, dtype="f", bounds=False):
        a = np.asarray(a, dtype=dtype)
        assert np.isfinite(a).all()
        v = dict(
            bufferView=self.view(a.tobytes()),
            componentType={"f": 5126, "H": 5123, "B": 5121}[dtype],
            count=len(a),
            type={1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4", 16: "MAT4"}[a.size // len(a)],
        )
        if bounds:
            v.update(min=a.min(0).reshape(-1).tolist(), max=a.max(0).reshape(-1).tolist())
        return self.append("accessors", v)

    def texture(self, image, size=1024):
        if isinstance(image, str):
            image = Image.open(image)
        image = image.convert("RGB")
        image.thumbnail((size, size), Image.Resampling.LANCZOS)
        out = BytesIO()
        image.save(out, "JPEG", quality=91, subsampling=0, optimize=True)
        return {
            "index": self.append(
                "textures",
                dict(
                    source=self.append(
                        "images", dict(bufferView=self.view(out.getvalue()), mimeType="image/jpeg")
                    )
                ),
            )
        }

    def material(
        self, name, color="ffffff", metal=0, rough=0.72, texture=None, normal=None, glow=None, orm=None
    ):
        pbr = dict(baseColorFactor=[*linear(color), 1], roughnessFactor=rough, metallicFactor=metal)
        if texture:
            pbr["baseColorTexture"] = texture
        m = dict(name=name, pbrMetallicRoughness=pbr, doubleSided=True)
        if normal:
            m["normalTexture"] = normal
        if glow:
            m["emissiveFactor"] = linear(glow)
        if orm:
            pbr["metallicRoughnessTexture"] = orm
            m["occlusionTexture"] = orm
        self.mats[name] = self.append("materials", m)

    def add(self, group, mat, points, triangles, skin=None, normals=None, uv=None, colors=None):
        p = np.array(points, float)
        t = np.array(triangles, int)
        if not len(t):
            return
        if normals is None:
            a, b, c = p[t].transpose(1, 0, 2)
            normals = np.zeros_like(p)
            for column in t.T:
                np.add.at(normals, column, np.cross(b - a, c - a))
            # Collapsed tips on turned finials share their neighbours' normals.
            zero = np.linalg.norm(normals, axis=1) < 1.0e-11
            if zero.any():
                good = np.where(~zero)[0]
                for i in np.where(zero)[0]:
                    normals[i] = normals[good[np.argmin(np.linalg.norm(p[good] - p[i], axis=1))]]
        attrs = dict(POSITION=p, NORMAL=unit(normals))
        if uv is not None:
            attrs["TEXCOORD_0"] = uv
        if colors is None and uv is None:
            # Cavity tints in the folds and under overlapping lames. A subtle cold
            # gradient along each bevel keeps edges readable without an environment map.
            x, y, z = p.T
            shade = 0.89 + 0.11 * np.cos(x * 29 + z * 21) + 0.05 * np.sin(y * 102 + x * 62)
            if mat in ("Steel", "Iron", "BlueSteel", "Gilt", "Edge", "Sash"):
                if len(p) == 4 or len(p) % 41 == 0 or len(p) % 17 == 0 or len(p) % 19 == 0:
                    shade *= (
                        np.linspace(0.5, 1.06, len(p)) if mat != "Sash" else np.linspace(0.9, 0.6, len(p))
                    )
                shade *= 0.87 + 0.12 * np.cos(x * 53 + z * 29 + y * 19)
                if mat == "Sash":
                    shade *= 0.85 + 0.14 * np.sin(81 * x + y * 9)
                colors = np.clip(shade[:, None] * [0.96, 1, 1.09], 0, 1)
        if colors is not None:
            attrs["COLOR_0"] = colors
        if skin is not None:
            if isinstance(skin, str):
                j = np.zeros((len(p), 4), int)
                j[:, 0] = self.joints.index(skin)
                w = np.zeros_like(j)
                w[:, 0] = 1
            else:
                j, w = skin
            attrs.update(JOINTS_0=j, WEIGHTS_0=w / np.sum(w, axis=1, keepdims=True))
        self.groups[group, mat].append((attrs, t))

    def save(self, name):
        counts = defaultdict(int)
        for (group, mat), parts in self.groups.items():
            label = group + "." + mat
            offset = 0
            idx = []
            for a, t in parts:
                idx.append(t + offset)
                offset += len(a["POSITION"])
            assert offset < 65536, (label, offset)
            idx = np.concatenate(idx)
            counts[group] += len(idx)
            attrs = {
                k: self.acc(
                    np.concatenate([a[k] for a, t in parts]), "B" if k == "JOINTS_0" else "f", k == "POSITION"
                )
                for k in parts[0][0]
            }
            if "normalTexture" in self.doc["materials"][self.mats[mat]]:
                attrs["TANGENT"] = self.acc(
                    tangents(
                        idx,
                        *[
                            np.concatenate([a[k] for a, t in parts])
                            for k in ["POSITION", "NORMAL", "TEXCOORD_0"]
                        ]
                    )
                )
            primitive = dict(attributes=attrs, indices=self.acc(idx.ravel(), "H"), material=self.mats[mat])
            for acc in [*attrs.values(), primitive["indices"]]:
                self.doc["bufferViews"][self.doc["accessors"][acc]["bufferView"]]["target"] = (
                    34963 if acc == primitive["indices"] else 34962
                )
            node = dict(name=label, mesh=self.append("meshes", dict(name=label, primitives=[primitive])))
            if "JOINTS_0" in attrs:
                node["skin"] = 0
            self.node(node, self.socket if group in ("AETHERBLADE", "STORMLANCE", "EARTHCLEAVER") else None)
        self.doc["buffers"] = [dict(byteLength=len(self.bin))]
        js = pad(json.dumps(self.doc, separators=(",", ":")).encode(), b" ")
        data = (
            struct.pack("<4sIIII", b"glTF", 2, 28 + len(js) + len(self.bin), len(js), 0x4E4F534A)
            + js
            + struct.pack("<II", len(self.bin), 0x004E4942)
            + self.bin
        )
        (OUTPUT / (name + ".glb")).write_bytes(data)
        print(name, len(data), dict(counts))


def unit(x):
    return x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-10)


def linear(hexcolor):
    return ((np.array(list(bytes.fromhex(hexcolor))) / 255) ** 2.2).tolist()


def grid(rows, cols):
    return [
        [a, b, c]
        for j in range(rows - 1)
        for i in range(cols - 1)
        for k in [j * cols + i]
        for a, b, c in ((k, k + 1, k + cols), (k + 1, k + cols + 1, k + cols))
    ]


def tangents(index, p, n, uv):
    # Accumulate gradients in UV space, then orthogonalize at each shared vertex.
    a, b, c = index.T
    u, v = (uv[b] - uv[a]).T
    s, t = (uv[c] - uv[a]).T
    det = u * t - s * v
    factor = np.divide(1, det, out=np.zeros_like(det), where=abs(det) > 1e-9)[:, None]
    dp, dq = p[b] - p[a], p[c] - p[a]
    x = (dp * t[:, None] - dq * v[:, None]) * factor
    y = (dq * u[:, None] - dp * s[:, None]) * factor
    tx = np.zeros_like(p)
    ty = np.zeros_like(p)
    for k in (a, b, c):
        np.add.at(tx, k, x)
        np.add.at(ty, k, y)
    tx -= n * (n * tx).sum(1)[:, None]
    weak = np.linalg.norm(tx, axis=1) < 1e-6
    tx[weak] = np.cross(n[weak], np.eye(3)[np.argmin(abs(n[weak]), axis=1)])
    sign = np.where((np.cross(n, tx) * ty).sum(1) < 0, -1, 1)
    return np.c_[unit(tx), sign]
