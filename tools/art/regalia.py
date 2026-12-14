"""Original chased plate, leaf ornaments and socket-local fantasy props."""

import numpy as np
from scipy.spatial import cKDTree
from gltf import grid, unit
from math import pi, sin, cos


def shell(doc, group, mat, sections, bone=None):
    p = np.array(sections).reshape(-1, 3)
    doc.add(group, mat, p, grid(len(sections), len(sections[0])), bone(p) if callable(bone) else bone)


def turn(doc, group, mat, profile, bone=None, origin=(0, 0, 0), segments=12):
    angles = np.linspace(0, 2 * pi, segments + 1)
    shell(
        doc,
        group,
        mat,
        [[np.array([r * sin(a), y, r * cos(a)]) + origin for a in angles] for y, r in profile],
        bone,
    )


def ridge(doc, g, m, line, r, bone=None):
    line = np.array(line)
    tangent = unit(np.gradient(line, axis=0))
    ref = np.eye(3)[np.argmin(abs(tangent).max(0))]
    side = unit(np.cross(tangent, ref))
    up = np.cross(tangent, side)
    radii = np.broadcast_to(r, (len(line),))
    sections = [line + radii[:, None] * (side * cos(t) + up * sin(t)) for t in np.linspace(0, 2 * pi, 8)]
    shell(doc, g, m, np.transpose(sections, (1, 0, 2)), bone)


def gem(doc, g, m, center, w, h, d, bone=None):
    x, y, z = center
    for f in [-1, 1]:
        ring = [[x, y + h, z], [x + w, y, z], [x, y - h, z], [x - w, y, z], [x, y + h, z]]
        for a, b in zip(ring, ring[1:]):
            doc.add(g, m, [a, b, [x, y, z + f * d]], [[0, 1, 2] if f < 0 else [1, 0, 2]], bone)


def features(doc):
    for name, color, metal, rough in [
        ("Gilt", "ffc367", 0.56, 0.32),
        ("Steel", "8ba7c2", 0.51, 0.38),
        ("Edge", "e2f6ff", 0.32, 0.24),
        ("BlueSteel", "354d70", 0.48, 0.43),
        ("Iron", "253451", 0.52, 0.39),
        ("Ivory", "ffefcd", 0, 0.44),
        ("Cord", "512e22", 0.03, 0.66),
        ("Sash", "ffffff", 0, 0.78),
    ]:
        doc.material(name, color, metal, rough)
    doc.material("Heart", "91fff2", 0.14, 0.24, glow="37cebb")
    doc.material("Dye", "ffffff", 0.18, 0.36, glow="473529")
    # A swept crest with individually twisted tips.
    for i, a in enumerate(np.linspace(-0.54, 1.65, 13)):
        y = 1.696 + 0.112 * cos(a)
        z = -0.012 - 0.094 * sin(a)
        for side in [-1, 1]:
            ridge(
                doc,
                "ORC",
                "Iron",
                [
                    [side * 0.012, y - 0.02, z],
                    [side * 0.017, y + 0.029, z - 0.009],
                    [side * 0.009, y + 0.069 - 0.022 * a, z - 0.045],
                    [side * 0.003, y + 0.079 - 0.026 * a + 0.007 * cos(i * 5), z - 0.066],
                ],
                [0.019, 0.018, 0.011, 0.0003],
                "Head",
            )
    for f in [-1, 1]:
        ridge(
            doc,
            "ORC",
            "Ivory",
            [
                [f * x, y, z]
                for x, y, z in [
                    (0.031, 1.596, 0.099),
                    (0.034, 1.609, 0.116),
                    (0.037, 1.63, 0.122),
                    (0.038, 1.645, 0.12),
                    (0.036, 1.661, 0.115),
                ]
            ],
            [0.007, 0.011, 0.008, 0.004, 0.0001],
            "Head",
        )
        for g in ["ORC", "ELF"]:
            x = 0.086 if g == "ORC" else 0.1
            ridge(
                doc,
                g,
                "Gilt",
                [
                    [f * (x + 0.011 * cos(a)), 1.663 + 0.016 * sin(a), 0.001]
                    for a in np.linspace(0, 2 * pi, 17)
                ],
                0.0025,
                "Head",
            )
        ridge(
            doc,
            "ELF",
            "Gilt",
            [
                [0, 1.724, 0.094],
                [f * 0.028, 1.738, 0.089],
                [f * 0.06, 1.742, 0.061],
                [f * 0.079, 1.734, 0.012],
            ],
            [0.0035, 0.0045, 0.002, 0.001],
            "Head",
        )
    gem(doc, "ELF", "Gilt", [0, 1.733, 0.095], 0.011, 0.019, 0.005, "Head")
    gem(doc, "ELF", "Heart", [0, 1.733, 0.1], 0.006, 0.012, 0.004, "Head")


def armour(doc, suit):
    body = suit.mesh(3)
    tree = cKDTree(body["POSITION"])

    def fit(p):
        idx = tree.query(p)[1]
        return body["JOINTS_0"][idx], body["WEIGHTS_0"][idx]

    # Cross-sections follow the waist and shoulder blades. Raised central keel and overlapping lames.
    angles = np.linspace(0, 2 * pi, 41)

    def contour(y, w, d, drop=0):
        return [
            [w * sin(a), y - drop * abs(cos(a)) ** 5, -0.021 + d * cos(a) + 0.02 * max(0, cos(a)) ** 24]
            for a in angles
        ]

    # Padded folded collar covers the head-to-torso cut.
    for i in range(3):

        def fold(h, w):
            return [
                [
                    w * sin(a),
                    1.561 + h + i * 0.019 - 0.042 * max(0, cos(a)) ** 3 + 0.012 * sin(2 * a + i),
                    -0.033 + w * 0.88 * cos(a),
                ]
                for a in angles
            ]

        w = 0.177 - i * 0.028
        shell(
            doc,
            "WINDWOVEN",
            "Sash",
            [
                fold(-0.045, w - 0.002),
                fold(-0.019, w + 0.003),
                fold(-0.003, w),
                fold(0.006, w - 0.012),
                fold(0.002, w - 0.043),
            ],
            "neck_01",
        )
        if i == 0:
            shell(doc, "WINDWOVEN", "Gilt", [fold(-0.025, w + 0.005), fold(-0.019, w + 0.006)], "neck_01")
    for g in ["RUNEMAIL", "AETHERPLATE"]:
        heavy = g == "AETHERPLATE"
        shell(
            doc,
            g,
            "Sash",
            [
                contour(1.524, 0.161, 0.148),
                contour(1.55, 0.153, 0.149),
                contour(1.581, 0.124, 0.127),
                contour(1.591, 0.102, 0.118),
                contour(1.593, 0.052, 0.083),
            ],
            "neck_01",
        )
        shell(doc, g, "Gilt", [contour(1.578, 0.13, 0.132), contour(1.585, 0.126, 0.129)], "neck_01")
        trim = "Gilt" if heavy else "Steel"
        field = "Steel" if heavy else "BlueSteel"
        for i in range(3 if heavy else 6):
            y = 1.216 + i * 0.046
            w = 0.171 + 0.012 * i
            d = 0.162 + 0.01 * i
            if i > 3:
                d -= 0.01 * (i - 3)
                w -= 0.009 * (i - 3)
            shell(
                doc,
                g,
                "BlueSteel" if heavy else ("Iron" if i % 2 == 0 else field),
                [
                    contour(y, w, d, 0.027),
                    contour(y + 0.012, w, d, 0.027),
                    contour(y + 0.085, w - 0.011, d - 0.016, 0.025),
                ],
                fit,
            )
            shell(
                doc,
                g,
                trim,
                [contour(y, w + 0.002, d + 0.002, 0.027), contour(y + 0.006, w + 0.002, d + 0.002, 0.027)],
                fit,
            )
        if heavy:
            shell(
                doc,
                g,
                field,
                [
                    contour(1.346, 0.204, 0.198, 0.05),
                    contour(1.389, 0.219, 0.199, 0.033),
                    contour(1.451, 0.212, 0.189, 0.02),
                    contour(1.505, 0.183, 0.14),
                    contour(1.537, 0.101, 0.114, 0.015),
                ],
                fit,
            )
            shell(
                doc, g, "Gilt", [contour(1.344, 0.2, 0.189, 0.05), contour(1.357, 0.203, 0.193, 0.043)], fit
            )
        shell(
            doc,
            g,
            "Iron",
            [
                contour(1.492, 0.193, 0.158, 0.035),
                contour(1.534, 0.15, 0.143, 0.022),
                contour(1.568, 0.095, 0.107, 0.02),
            ],
            fit,
        )
        shell(doc, g, trim, [contour(1.494, 0.196, 0.16, 0.035), contour(1.504, 0.19, 0.159, 0.035)], fit)
        for f, side in [(-1, "r"), (1, "l")]:
            # Scalloped pauldrons, attached to the clavicle, above the moving upper arm.
            joint = "clavicle_" + side
            for i in range(3 if heavy else 2):
                w = (0.168 if heavy else 0.135) - i * 0.008
                top = 1.51 + 0.048 * i

                def edge(t, r=1):
                    return [
                        [
                            f * (0.24 + w * r * sin(a)),
                            top + t - 0.064 * max(sin(a), 0) ** 3 - 0.016 * abs(cos(a)) ** 4,
                            -0.055 + w * r * cos(a),
                        ]
                        for a in angles
                    ]

                shell(
                    doc,
                    g,
                    field if i == 2 else "BlueSteel",
                    [
                        edge(-0.034),
                        edge(-0.022, 0.999),
                        edge(0.006, 0.94),
                        edge(0.038, 0.7),
                        edge(0.061, 0.37),
                        edge(0.066, 0.001),
                    ],
                    joint,
                )
                shell(
                    doc,
                    g,
                    trim,
                    [edge(-0.04, 0.97), edge(-0.034, 1.02), edge(-0.021, 1.02), edge(-0.016, 0.99)],
                    joint,
                )
            # A raised leaf chased into the crown of each shoulder.
            for a in [-0.45, 0, 0.45]:
                ridge(
                    doc,
                    g,
                    trim,
                    [
                        [
                            f * (0.24 + w * r * sin(a)),
                            top + h - 0.016 * abs(cos(a)) ** 4,
                            -0.055 + w * r * cos(a),
                        ]
                        for r, h in [
                            (0.98, -0.017),
                            (0.951, 0.009),
                            (0.705, 0.04),
                            (0.38, 0.063),
                            (0.07, 0.068),
                        ]
                    ],
                    [0.003, 0.007, 0.004, 0.004, 0.001],
                    joint,
                )
            if heavy:
                for a in np.linspace(-0.6, 2, 6):
                    gem(
                        doc,
                        g,
                        "Gilt",
                        [
                            f * (0.24 + 0.985 * w * sin(a)),
                            top - 0.015 - 0.063 * max(sin(a), 0) ** 3 - 0.016 * abs(cos(a)) ** 4,
                            -0.055 + 0.985 * w * cos(a),
                        ],
                        0.009,
                        0.012,
                        0.009,
                        joint,
                    )
                ridge(
                    doc,
                    g,
                    "Gilt",
                    [
                        [f * x, y, z]
                        for x, y, z in [
                            (0, 1.371, 0.203),
                            (0.062, 1.39, 0.176),
                            (0.118, 1.426, 0.137),
                            (0.155, 1.465, 0.096),
                        ]
                    ],
                    [0.005, 0.011, 0.008, 0.001],
                    "spine_03",
                )
                # Fluted shin plates and the upper rim.
                for mat, profile in [
                    ("Steel", [(0.106, 0.051), (0.15, 0.073), (0.29, 0.089), (0.392, 0.105), (0.414, 0.103)]),
                    ("Gilt", [(0.385, 0.106), (0.403, 0.109), (0.41, 0.105)]),
                    ("Gilt", [(0.133, 0.07), (0.148, 0.076)]),
                ]:
                    shell(
                        doc,
                        g,
                        mat,
                        [
                            [
                                [
                                    f * 0.082 + w * sin(a),
                                    y + 0.025 * cos(a),
                                    -0.059 + w * cos(a) + 0.018 * cos(a) ** 12,
                                ]
                                for a in np.linspace(-1.42, 1.42, 19)
                            ]
                            for y, w in profile
                        ],
                        "calf_" + side,
                    )
                gem(doc, g, "Gilt", [f * 0.082, 0.315, 0.055], 0.025, 0.072, 0.011, "calf_" + side)
                gem(doc, g, "Dye", [f * 0.082, 0.315, 0.065], 0.013, 0.047, 0.007, "calf_" + side)
            # Hip lames track each thigh separately.
            for i in range(3 if heavy else 2):
                y = 0.786 + i * 0.066

                def lame(t, w):
                    return [
                        [
                            f * (0.097 + w * (sin(a) + 0.18)),
                            y + t - 0.035 * cos(a) ** 4,
                            0.005 + w * cos(a) + i * 0.017,
                        ]
                        for a in np.linspace(-0.58, 2.44, 17)
                    ]

                shell(
                    doc,
                    g,
                    field,
                    [lame(0.001, 0.127), lame(0.023, 0.126), lame(0.105, 0.085)],
                    "thigh_" + side,
                )
                shell(
                    doc, g, trim, [lame(-0.002, 0.121), lame(0.002, 0.13), lame(0.01, 0.13)], "thigh_" + side
                )
            if heavy:
                # Angular poleyn in front of the boot, separate from the greave.
                def kneecap(y, r):
                    return [
                        [f * (0.082 + r * sin(a)), y + 0.018 * cos(2 * a), -0.028 + r * cos(a)]
                        for a in np.linspace(-1.52, 1.52, 19)
                    ]

                shell(
                    doc,
                    g,
                    "BlueSteel",
                    [
                        kneecap(0.384, 0.084),
                        kneecap(0.442, 0.115),
                        kneecap(0.489, 0.123),
                        kneecap(0.531, 0.114),
                        kneecap(0.572, 0.089),
                    ],
                    "calf_" + side,
                )
                shell(doc, g, "Gilt", [kneecap(0.524, 0.12), kneecap(0.537, 0.117)], "calf_" + side)
                gem(doc, g, "Steel", [f * 0.082, 0.481, 0.093], 0.051, 0.063, 0.014, "calf_" + side)
        z = 0.208 if heavy else 0.205
        gem(doc, g, "Gilt", [0, 1.428, z], 0.042, 0.073, 0.016, "spine_03")
        gem(doc, g, "Iron", [0, 1.428, z + 0.012], 0.033, 0.062, 0.012, "spine_03")
        gem(doc, g, "Dye", [0, 1.428, z + 0.022], 0.023, 0.044, 0.012, "spine_03")

    # Hanging surcoat with contrasting piping. Fixed to the pelvis above the knees.
    def panel(f=1):
        return [
            [(x * w, y + 0.05 * abs(x), z - 0.02 * x * x) for x in np.linspace(-f, f, 9)]
            for y, w, z in [
                (1.102, 0.087, 0.131),
                (0.982, 0.084, 0.17),
                (0.866, 0.077, 0.191),
                (0.71, 0.067, 0.201),
            ]
        ]

    shell(doc, "Base", "Sash", panel(), "pelvis")
    for f in [-1, 1]:
        ridge(doc, "Base", "Gilt", [r[0] for r in panel(f)], 0.0038, "pelvis")
    gem(doc, "Base", "Gilt", [0, 0.862, 0.195], 0.028, 0.068, 0.008, "pelvis")
    gem(doc, "Base", "Dye", [0, 0.862, 0.203], 0.017, 0.049, 0.005, "pelvis")
    gem(doc, "WINDWOVEN", "Gilt", [0, 1.464, 0.099], 0.03, 0.052, 0.016, "spine_03")
    gem(doc, "WINDWOVEN", "Dye", [0, 1.464, 0.113], 0.02, 0.036, 0.012, "spine_03")


def weapons(doc):
    # The grip is the local origin. Edges are ground separately from the ridged central fuller.
    for g, base, top in [
        ("AETHERBLADE", -0.235, 0.155),
        ("STORMLANCE", -0.94, 0.642),
        ("EARTHCLEAVER", -0.474, 0.434),
    ]:
        sword = g == "AETHERBLADE"
        axe = g == "EARTHCLEAVER"
        turn(doc, g, "Cord", [(base, 0.001), (base, 0.02), (top, 0.019), (top, 0.001)])
        turn(doc, g, "Iron", [(-0.107, 0.021), (0.105, 0.021)])
        for y in [base, base + 0.069, -0.118, 0.105, top - 0.076, top - 0.025]:
            turn(doc, g, "Gilt", [(y, 0.02), (y + 0.005, 0.026), (y + 0.016, 0.026), (y + 0.022, 0.02)])
        for y in np.arange(-0.09, 0.09, 0.026):
            ridge(
                doc,
                g,
                "Cord",
                [
                    [0.021 * sin(a), y + 0.023 * a / (2 * pi), 0.021 * cos(a)]
                    for a in np.linspace(0, 2 * pi, 14)
                ],
                0.003,
            )
        turn(doc, g, "BlueSteel", [(base - 0.062, 0), (base - 0.018, 0.039), (base + 0.021, 0.023)])
        gem(doc, g, "Heart", [0, base - 0.019, -0.037], 0.012, 0.024, 0.007)
        if not axe:
            profile = (
                [(0.14, 0.039), (0.223, 0.068), (0.29, 0.047), (0.737, 0.033), (0.89, 0.025), (1.024, 0.0003)]
                if sword
                else [(0.61, 0.034), (0.72, 0.085), (0.78, 0.067), (1.012, 0.001)]
            )
            for side in [-1, 1]:
                for f in [-1, 1]:
                    for mat, a, b, d, e in [
                        ("Edge", 1, 0.73, 0, 0.012),
                        ("BlueSteel", 0.73, 0.2, 0.012, 0.021),
                        ("Steel", 0.2, 0, 0.021, 0.024),
                    ]:
                        shell(
                            doc,
                            g,
                            mat,
                            [
                                [
                                    [side * a * w, y, f * d * min(1, w / 0.029)],
                                    [side * b * w, y, f * e * min(1, w / 0.029)],
                                ]
                                for y, w in profile
                            ],
                        )
                wing = (
                    [(0, 0.137), (0.064, 0.153), (0.131, 0.2), (0.167, 0.22), (0.196, 0.269)]
                    if sword
                    else [(0, 0.626), (0.06, 0.67), (0.125, 0.75), (0.126, 0.82)]
                )
                ridge(
                    doc, g, "Gilt", [[side * x, y, 0] for x, y in wing], np.linspace(0.034, 0.001, len(wing))
                )
                gem(
                    doc,
                    g,
                    "Heart",
                    [0, 0.45 if sword else 0.82, side * 0.025],
                    0.009,
                    0.218 if sword else 0.115,
                    0.004,
                )
        else:
            turn(
                doc,
                g,
                "BlueSteel",
                [(0.302, 0.032), (0.405, 0.061), (0.57, 0.042), (0.657, 0.001)],
                segments=8,
            )
            for side in [-1, 1]:
                # Crescent, with extended horns and a bright cutting bevel.
                def blade(t, u, f):
                    return [
                        side
                        * ((0.029 + 0.05 * sin(t * pi)) * (1 - u) + (0.27 - 0.061 * cos(2 * t * pi)) * u),
                        0.448 + (0.5 - t) * (0.14 + 0.287 * u),
                        f * (0.052 * (1 - u) + 0.012 * sin(pi * u)),
                    ]

                for f in [-1, 1]:
                    for mat, a, b in [
                        ("BlueSteel", 0, 0.53),
                        ("Gilt", 0.53, 0.58),
                        ("Steel", 0.58, 0.84),
                        ("Edge", 0.84, 1),
                    ]:
                        shell(doc, g, mat, [[blade(t, a, f), blade(t, b, f)] for t in np.linspace(0, 1, 17)])
                    gem(doc, g, "Heart", [side * 0.145, 0.448, f * 0.048], 0.016, 0.065, 0.006)
                for t in [0, 1]:
                    shell(doc, g, "Gilt", [[blade(t, u, -1), blade(t, u, 1)] for u in np.linspace(0, 1, 10)])
                for f in [-1, 1]:
                    for a in [0.12, 0.23, 0.35, 0.65, 0.77, 0.88]:
                        x, y, z = blade(a, 0.43, f)
                        gem(doc, g, "Gilt", [x, y, z], 0.008, 0.013, 0.007)
                    for a, b in [(0.16, 0.48), (0.52, 0.84)]:
                        ridge(
                            doc,
                            g,
                            "Gilt",
                            [blade(t, 0.24 + 0.102 * sin(t * 6 * pi), f) for t in np.linspace(a, b, 17)],
                            0.004,
                        )
        y = 0.165 if sword else 0.45 if axe else 0.659
        for f in [-1, 1]:
            gem(doc, g, "Gilt", [0, y, 0.041 * f], 0.056, 0.088, 0.026)
            gem(doc, g, "Iron", [0, y, 0.059 * f], 0.04, 0.064, 0.018)
            gem(doc, g, "Heart", [0, y, 0.073 * f], 0.024, 0.047, 0.014)

    # Keep the long haft clear of the boot in the ready pose.
    for (group, mat), parts in doc.groups.items():
        if group == "STORMLANCE":
            from rig import axis

            rotation = axis(0, 0, 7)
            for attrs, _ in parts:
                for key in ("POSITION", "NORMAL"):
                    attrs[key] = attrs[key] @ rotation.T
