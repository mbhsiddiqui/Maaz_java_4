"""Build the Court of Tides and the smaller portrait plinth from original masonry."""

from math import pi, cos, sin
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
from gltf import Document, grid, unit

rng = np.random.default_rng(4126)
tau = 2 * pi


def mineral():
    # Tileable fractal strata, mineral veins, worn grain and pitting.
    def noise(n):
        return zoom(rng.normal(size=(n, n)), 1024 / n, order=1, mode="grid-wrap", grid_mode=True)

    vein = noise(5) + 0.41 * noise(14) + 0.15 * noise(35) + 0.04 * noise(120)
    chips = noise(310) + noise(1024)
    height = (
        noise(9) * 0.7
        + noise(60) * 0.7
        + chips * 0.41
        + noise(170) * 0.55
        - 2 * np.exp(-abs(vein) * 20)
        - np.maximum(chips - 1, 0) * 2
    )
    y, x = np.gradient(gaussian_filter(height, 0.82))
    bump = unit(np.stack([-x, -y, np.ones_like(x) * 1.32], axis=2))
    tone = 139 + noise(16) * 11 + 10 * height + 10 * chips + 10 * vein
    color = np.stack([tone * 0.89, tone * 0.99, tone * 1.08], axis=2)
    return Image.fromarray(np.uint8(np.clip(color, 0, 255))), Image.fromarray(np.uint8((bump + 1) * 127.5))


def face(mat, p, shade=1):
    p = np.array(p)
    n = unit(np.cross(p[1] - p[0], p[2] - p[0]))
    # World space projection keeps the grain scale independent of block size.
    uv = np.delete(p, np.argmax(abs(n)), axis=1) * 0.36
    tone = np.broadcast_to(np.array(shade).reshape(-1, 1), (len(p), 3))
    color = tone * [0.79, 0.9, 1.06]
    if mat == "Stone" and not preview:
        x, y, z = p.T
        if y.max() < 0.05:
            color *= np.clip(1.05 - 0.009 * (x * x + z * z), 0.18, 1)[:, None]
        # Bake pools of brazier light and contact occlusion into the masonry.
        for X, Z in [(6.38, -2.37), (1.68, -5.32)]:
            distance = (abs(x) - X) ** 2 + (z - Z) ** 2
            warm = np.exp(-0.52 * (distance + (y - 0.81) ** 2))
            color += warm[:, None] * [0.92, 0.36, 0.035]
        for X, Z in [(7.69, -3.28), (2.34, -6.9), (8.29, -1.52), (6.38, -2.37), (1.68, -5.32)]:
            distance = (abs(x) - X) ** 2 + (z - Z) ** 2
            color *= 1 - 0.83 * np.exp(-1.68 * (distance + y * y))[:, None]
    color = np.clip(color, 0.005, 1)
    group = "Court" if p[:, 1].max() < 0.05 else "Ruins"
    if mat == "Stone" and p[:, 2].mean() < -2:
        group = "Terrace"
    if mat == "Stone" and p[:, 0].mean() < 0 and group == "Ruins":
        group = "West"
    doc.add(
        group,
        mat,
        p,
        [[0, i, i + 1] for i in range(1, len(p) - 1)],
        uv=uv if mat == "Stone" else None,
        colors=color,
    )


def band(mat, a, b, shade=1):
    for i in range(len(a) - 1):
        face(mat, [a[i], a[i + 1], b[i + 1], b[i]], shade)


def pier(x, z, y, h, r, t=None, mat="Stone", n=10, shade=0.5, flute=0):
    def ring(y, r):
        return [
            [x + cos(a + pi / n) * (r - flute * (i % 2)), y, z + sin(a + pi / n) * (r - flute * (i % 2))]
            for i, a in enumerate(np.linspace(0, tau, n + 1))
        ]

    end = t if t is not None else r
    cap = ring(y + h, end)
    band(mat, ring(y, r), cap, np.array([0.55, 0.55, 1, 1]) * shade)
    face(mat, cap[-1:0:-1], shade)


def circle(r, y, start=0, end=tau, steps=128):
    return [[r * sin(a), y, r * cos(a)] for a in np.linspace(start, end, steps + 1)]


def inlay(r, w, mat, y=0.016, shade=1):
    band(mat, circle(r - w / 2, y), circle(r + w / 2, y), shade)


def flagstones(radii, counts):
    for i, (r, R, count) in enumerate(zip(radii, radii[1:], counts)):
        for j in range(count):
            a = (j + i * 0.41) * tau / count
            light = rng.uniform(0.28, 0.53) * (1 if i % 2 else 0.81)
            gap = 0.009 if preview else 0.016

            def loop(d, y):
                lo = a + d / R
                hi = a + tau / count - d / R
                return circle(r + d, y, lo, hi, 4) + circle(R - d, y, hi, lo, 4)

            bottom = loop(gap, -0.04)
            top = loop(gap * 1.85, rng.uniform(-0.006, 0.002))
            band("Stone", bottom + [bottom[0]], top + [top[0]], [0.05, 0.05, light * 1.8, light * 1.8])
            band("Stone", top[:5], top[5:][::-1], light)
    pier(0, 0, -0.282 if preview else -0.48, 0.238 if preview else 0.436, radii[-1] + 0.04, n=80, shade=0.095)
    pier(0, 0, -0.32 if preview else -0.51, 0.09, radii[-1] + 0.15, n=80, shade=0.34)
    inlay(radii[-1] + 0.05, 0.046, "Bronze", -0.22 if preview else -0.411)
    for r in radii[1:-1]:
        inlay(r, 0.023, "Bronze")
    # Compass rose and concentric inscription. All strokes are actual inlaid triangles.
    for i in range(16):
        a = i * tau / 16
        outer = radii[1] if i % 2 == 0 else radii[1] * 0.7
        points = [
            [r * sin(t), 0.021, r * cos(t)]
            for t, r in [(a, 0.06), (a - 0.15, 0.43), (a, outer), (a + 0.15, 0.43)]
        ]
        face("Bronze", points[:3])
        face("Light" if i % 4 == 0 else "Bronze", points[::2] + [points[3]], 0.47)
    for r in [radii[1] + 0.084, radii[-2] - 0.08, radii[-1] - 0.068]:
        inlay(r, 0.033, "Light")
        inlay(r - 0.057, 0.018, "Bronze")
    count = 40 if preview else 96
    for i in range(count):
        a = i * tau / count

        def mark(x, y):
            r = radii[-2] + (0.09 + 0.75 * y) * (radii[-1] - radii[-2])
            return np.array([sin(a + x / count * 3) * r, 0.022, cos(a + x / count * 3) * r])

        for x1, y1, x2, y2 in [
            [0, 0, 0, 1],
            [-0.56, 0.72, 0, 0.38],
            [0, 0.38, 0.56, 0.72],
            [-0.56, 0.72, 0, 1],
            [0, 1, 0.56, 0.72],
        ][: 3 + i % 3]:
            p, q = mark(x1, y1), mark(x2, y2)
            v = unit(np.cross(p - q, [0, 1, 0])) * (0.006 if preview else 0.022)
            face("Light" if i % 4 else "Bronze", [p - v, p + v, q + v, q - v])


def pillar(x, z, h, r, ruined=False):
    for y, H, w, v, mat in [
        (0, 0.21, 1.54, 1.54, "Stone"),
        (0.21, 0.15, 1.53, 1.18, "Stone"),
        (0.36, 0.1, 1.21, 1.21, "Bronze"),
        (0.46, 0.34, 1.17, 0.93, "Stone"),
        (0.8, 0.085, 1.05, 1.05, "Stone"),
    ]:
        pier(x, z, y, H, w * r, v * r, mat, 8)
    pieces = max(1, round((h - 0.88) / 0.79))
    for i in range(pieces):
        d = (h - 0.88) / pieces
        y = 0.88 + d * i
        pier(x, z, y, d - 0.016, r, r * 0.97, n=24, flute=0.08, shade=rng.uniform(0.31, 0.55))
        pier(x, z, y, 0.036, r * 1.01, r, n=12, shade=0.6)
    if ruined:
        for i in range(9):
            a = i * tau / 9
            pier(x + 0.27 * cos(a), z + 0.27 * sin(a), h - 0.08, rng.uniform(0.1, 0.4), 0.15, 0.065, n=5)
    else:
        for y, H, w, v, mat in [
            (0, 0.11, 1.06, 1.06, "Bronze"),
            (0.11, 0.25, 1, 1.35, "Stone"),
            (0.36, 0.095, 1.4, 1.4, "Bronze"),
            (0.45, 0.18, 1.44, 1.44, "Stone"),
        ]:
            pier(x, z, h + y, H, w * r, v * r, mat, 8)
    for i in range(2):
        pier(x, z, 1.07 + 0.085 * i, 0.026, r * 1.012, mat="Bronze", n=12)


def arch(x, z, y, r, w, order):
    for i in order:
        a = i * pi / 23
        b = (i + 1) * pi / 23 - 0.008
        depth = 0.32 if i != 11 else 0.43
        light = rng.uniform(0.28, 0.53)

        def block(r1, r2, d):
            return [
                [x + rr * cos(t), y + rr * sin(t), z + d] for rr, t in [(r1, a), (r1, b), (r2, b), (r2, a)]
            ]

        back = block(r, r + w, -depth)
        front = block(r + 0.032, r + w - 0.032, depth)
        band("Stone", back + [back[0]], front + [front[0]], light * 0.62)
        face("Stone", front, light)
        for radius in [r + 0.053, r + w - 0.09]:
            face("Bronze", block(radius, radius + 0.038, depth + 0.014))
        face("Light" if i % 3 == 2 else "Stone", block(r + 0.133, r + 0.191, depth + 0.017), 0.75)
        if i % 3 == 0:
            t = (a + b) / 2
            pier(x + (r + w - 0.1) * cos(t), z, y + (r + w) * sin(t) - 0.07, 0.37, 0.129, 0.016, n=5)


def standard(x, z, y):
    def cloth(u, v):
        return [
            x + u * 0.345 + 0.07 * sin(v * 4),
            y - 2.1 * v - 0.38 * v**4 * (1 - abs(u)),
            z + 0.078 * sin(7 * u + v) + 0.17 * v * v,
        ]

    for a, b, mat in [(-1, -0.92, "Bronze"), (-0.92, 0.92, "Velvet"), (0.92, 1, "Bronze")]:
        for i in range(8):
            u = np.linspace(a, b, 12)
            band(mat, [cloth(t, i / 8) for t in u], [cloth(t, (i + 1) / 8) for t in u], 0.72)
    for f in [-1, 1]:
        for a, b, c, d in [
            (0, 0.12, 0.58, 0.45),
            (0.58, 0.45, 0, 0.69),
            (0, 0.24, 0.31, 0.45),
            (0.31, 0.45, 0, 0.59),
            (0, 0.45, 0, 0.94),
        ]:

            def strip(offset):
                return [
                    np.add(cloth(f * u + offset, v), [0, 0, 0.014])
                    for u, v in zip(np.linspace(a, c, 11), np.linspace(b, d, 11))
                ]

            band("Bronze", strip(-0.05), strip(0.05))


def fire(x, z, y, r):
    for t, h, w, v, mat in [
        (0, 0.14, 0.52, 0.63, "Bronze"),
        (0.14, 0.12, 0.63, 1, "Stone"),
        (0.26, 0.085, 1, 1, "Bronze"),
        (0.345, 0.14, 1, 1.25, "Iron"),
        (0.485, 0.045, 1.25, 1.25, "Bronze"),
    ]:
        pier(x, z, y + t, h, r * w, r * v, mat, 10, 0.86)
    for i in range(14):
        a = i * tau / 14
        X = x + 0.87 * r * sin(a)
        Z = z + 0.87 * r * cos(a)
        pier(X, Z, y + 0.51, rng.uniform(0.16, 0.42), r * 0.16, 0.003, mat="Bronze", n=5)
    for i in range(16):
        X = x + rng.uniform(-0.67, 0.67) * r
        Z = z + rng.uniform(-0.42, 0.52) * r
        h = rng.uniform(0.36, 0.96)
        for f in [-1, 1]:
            face(
                "Ember" if i > 7 else "Flame",
                [
                    [X - r * 0.31, y + 0.53, Z],
                    [X + r * 0.24, y + 0.53, Z],
                    [X + 0.09 * f, y + 0.49 + h * 0.58, Z + 0.11],
                    [X - 0.11 * f, y + 0.47 + h, Z - 0.05],
                ],
            )
    for i in range(23):
        X = x + rng.normal() * 0.21
        Y = y + 0.85 + rng.random()
        Z = z + rng.normal() * 0.15
        face("Flame", [[X - 0.011, Y, Z], [X + 0.011, Y, Z], [X + 0.02, Y + 0.042, Z]])


def ivy(x, y, z, length):
    # Trailing foliage on broken cornices.
    for stem in range(7):
        X = x + (stem - 3) * 0.101
        Y = y + rng.uniform(-0.1, 0.07)
        for i in range(rng.integers(4, length)):
            scale = rng.uniform(0.064, 0.12)
            X += rng.uniform(-0.062, 0.062)
            Z = z + rng.uniform(0, 0.074)
            side = 1 if i % 2 else -1
            A = [X, Y, Z]
            B = [X + side * scale * 0.54, Y - 0.07, Z + 0.07]
            C = [X + side * scale * 1.65, Y - scale * 1.42, Z + 0.03]
            for sign in [-1, 1]:
                D = [X + side * scale * (0.64 + sign * 0.62), Y - scale * (0.7 - sign * 0.64), Z]
                face("Ivy", [A, D, C, B], rng.uniform(0.26, 1))
            Y -= scale * 0.77


def ruin():
    arch(0, -6.9, 1.64, 2.05, 0.5, range(23))
    for f in [-1, 1]:
        pillar(f * 2.34, -6.9, 1.12, 0.405)
        pillar(f * 3.19, -6.71, 1.55, 0.31, True)
        pillar(f * 7.69, -3.28, 4.38, 0.62)
        pillar(f * 8.29, -1.52, 2.3, 0.59, True)
        pillar(f * 6.82, -4.92, 2.92, 0.46, True)
        arch(f * 9.95, -3.28, 4.91, 2.05, 0.56, range(15, 23) if f > 0 else range(9))
        arch(f * 5.54, -4.94, 3.03, 1.11, 0.39, range(6) if f > 0 else range(17, 23))
        ivy(f * 8.25, 1.97, -1.02, 23)
        ivy(f * 7.15, 4.78, -2.64, 32)
        ivy(f * 2.34, 1.64, -6.386, 16)
        ivy(f * 3.27, 1.58, -6.44, 21)
        ivy(f * 6.69, 2.85, -4.48, 23)
        standard(f * 7.68, -2.57, 4.26)
        for x, z, y in [(6.38, -2.37, 0.32), (1.68, -5.32, 0.07)]:
            pier(f * x, z, -0.05, y + 0.08, 0.56, 0.47, n=8)
            fire(f * x, z, y, 0.32)
        for i in range(35):
            x = rng.choice([2.94, 7.58]) + rng.normal() * 0.63
            z = -6.95 if x < 5 else -3.63
            pier(
                x * f,
                z + rng.normal() * 0.53,
                -0.08,
                rng.uniform(0.12, 0.54),
                rng.uniform(0.1, 0.41),
                rng.uniform(0.07, 0.32),
                n=5,
                shade=rng.uniform(0.16, 0.49),
            )
        # Receding remains beyond the rim.
        for x in [5.6, 9.85, 12.65]:
            h = rng.uniform(-0.84, 0.13)
            z = -9 - rng.random() * 2
            pier(x * f, z, -4, 4 + h, 0.61, 0.51, mat="Mist", n=9)
            pier(x * f, z, h, 0.23, 0.67, 0.7, mat="Mist", n=8)
            pier(x * f, z, h + 0.23, rng.random() * 2, 0.39, 0.02, mat="Mist", n=7)
            for i in range(5):
                pier(
                    x * f + 0.52 * cos(i * tau / 5),
                    z + 0.52 * sin(i * tau / 5),
                    h + 0.2,
                    0.52,
                    0.085,
                    0.008,
                    mat="Mist",
                    n=5,
                )
            for i in range(4):
                X = x * f + rng.uniform(-0.24, 0.24)
                Y = h - 0.24 - 0.54 * i
                face(
                    "Window",
                    [
                        [X - 0.03, Y, z + 0.58],
                        [X + 0.03, Y, z + 0.58],
                        [X + 0.03, Y + 0.16, z + 0.58],
                        [X - 0.03, Y + 0.16, z + 0.58],
                    ],
                )


stone, normal = mineral()
for preview in [True, False]:
    doc = Document()
    doc.material(
        "Stone",
        texture=doc.texture(stone, 512 if preview else 1024),
        normal=doc.texture(normal, 512 if preview else 1024),
        rough=0.86,
    )
    doc.material("Bronze", "b88a4f", 0.45, 0.42)
    doc.material("Light", "4ac2bb", 0.25, 0.38, glow="42bcb6")
    if preview:
        flagstones([0.001, 0.66, 1.46, 1.83], [12, 24, 40])
    else:
        for mat, color in [("Iron", "202739"), ("Velvet", "1a6578"), ("Mist", "0e2334"), ("Ivy", "377364")]:
            doc.material(mat, color)
        for mat, color in [("Window", "ffc867"), ("Flame", "ff801e"), ("Ember", "ffda74")]:
            doc.material(mat, color, glow=color)
        flagstones([0.001, 1.52, 2.1, 3.6, 5, 6.2, 7.56, 8.45, 9.21], [16, 24, 28, 32, 40, 44, 52, 64])
        ruin()
    doc.save("plinth" if preview else "court")
