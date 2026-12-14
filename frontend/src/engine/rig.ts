import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { ease, strokes, type Motion, type Guard } from "./choreography";
import type { Weapon } from "../battle/presentation";

const rad = Math.PI / 180;
const across = Quaternion.RotationAxis(Vector3.Up(), Math.PI);
const fist = Quaternion.RotationAxis(Vector3.Forward(), Math.PI);

function directions([yaw, lift, elbow, bend, edge, slope, roll]: Guard) {
  // Arm segments extend along local Y. Grip turns the weapon onto hand Z.
  return [
    Quaternion.RotationYawPitchRoll(yaw * rad, (90 - lift) * rad, 0).multiply(across),
    Quaternion.RotationYawPitchRoll(elbow * rad, (90 - bend) * rad, 0).multiply(across),
    Quaternion.RotationYawPitchRoll(edge * rad, -slope * rad, roll * rad).multiply(fist),
  ];
}
const keys = new Map<Guard, Quaternion[]>();
for (const weapon of Object.values(strokes)) {
  for (const stroke of Object.values(weapon)) {
    for (const key of [stroke.coil, stroke.wind, stroke.contact, stroke.follow]) {
      if (key) keys.set(key, directions(key));
    }
  }
}

function joint(nodes: Map<string, TransformNode>, name: string) {
  const node = nodes.get(name);
  if (!node?.rotationQuaternion) throw Error("Incomplete champion rig");
  return node;
}

function leg(nodes: Map<string, TransformNode>, side: "r" | "l") {
  const thigh = joint(nodes, "thigh_" + side);
  const calf = joint(nodes, "calf_" + side);
  const foot = joint(nodes, "foot_" + side);
  // These channels are constant in the GLB, so they must also be restored on interruption.
  const shin = calf.rotationQuaternion!.clone();
  const ankle = foot.rotationQuaternion!.clone();
  const pitch = new Quaternion();
  // Sagittal two-link solve in the Watch stance. The rig pitches each calf
  // 20 degrees behind its thigh. Keep the sole at court height as the hips drop.
  const a = calf.position.length(), b = foot.position.length();
  const restHip = (side === "l" ? 20 : -5) * rad;
  const restKnee = 20 * rad;
  const down = a * Math.cos(restHip) + b * Math.cos(restHip - restKnee);
  const forward = a * Math.sin(restHip) + b * Math.sin(restHip - restKnee);
  return (drop: number, step: number, toe: number) => {
    const height = down - drop - 0.17 * Math.sin(toe * rad);
    const reach = forward + step;
    const cosine = (height * height + reach * reach - a * a - b * b) / (2 * a * b);
    const bend = Math.acos(Math.max(-1, Math.min(1, cosine)));
    const hip = restHip - Math.atan2(reach, height) - Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend));
    const knee = bend - restKnee;
    Quaternion.RotationYawPitchRollToRef(0, hip, 0, pitch);
    thigh.rotationQuaternion!.multiplyInPlace(pitch);
    Quaternion.RotationYawPitchRollToRef(0, knee, 0, pitch);
    shin.multiplyToRef(pitch, calf.rotationQuaternion!);
    Quaternion.RotationYawPitchRollToRef(0, toe * rad - hip - knee, 0, pitch);
    ankle.multiplyToRef(pitch, foot.rotationQuaternion!);
  };
}

export function combatRig(root: TransformNode, socket: TransformNode) {
  const nodes = new Map(root.getChildTransformNodes().map(node => [node.name, node]));
  const chain = ["root", "pelvis", "spine_01", "spine_02", "spine_03", "clavicle_r"].map(n => joint(nodes, n));
  const arm = ["upperarm_r", "lowerarm_r", "hand_r"].map(n => joint(nodes, n));
  const counter = joint(nodes, "upperarm_l");
  const neck = joint(nodes, "neck_01");
  const front = leg(nodes, "l");
  const rear = leg(nodes, "r");
  const parent = new Quaternion(), inverse = new Quaternion(), aim = new Quaternion(), offset = new Quaternion();
  const base = new Vector3(), tip = new Vector3();
  const adjust = (node: TransformNode, yaw: number, pitch: number, roll = 0) => {
    Quaternion.RotationYawPitchRollToRef(rad * yaw, rad * pitch, rad * roll, offset);
    node.rotationQuaternion!.multiplyInPlace(offset);
  };

  function attack(m: Motion) {
    const { stroke, wind, advance, drive, retreat, follow, recover, power, load, release } = m;
    const launch = Math.sin(Math.PI * drive);
    const returnStep = Math.sin(Math.PI * retreat);
    const settle = follow - recover;
    const overhead = m.beat.weapon !== "STORMLANCE" && !m.swift;
    const crouch = 0.045 * wind + advance * (0.079 + 0.03 * power) + settle * (overhead ? 0.061 : 0.021);
    // In the rotated glTF root pelvis Z is height. The lead foot comes up first on the
    // bound, the trailing heel lifts through contact and leads the return step.
    chain[1].position.z -= crouch - 0.046 * (launch + returnStep);
    front(crouch + 0.14 * launch + 0.064 * returnStep, 0.135 * advance + 0.11 * launch, 0);
    rear(crouch + 0.06 * launch + 0.09 * returnStep, -0.27 * advance - 0.1 * returnStep,
      19 * advance + 22 * launch + 8 * returnStep);
    for (let i = 2; i <= 4; i++) {
      adjust(chain[i], -7 * wind * power + 5 * settle, (overhead ? -4 : 1) * wind + 3 * settle);
    }
    adjust(neck, 14 * wind * power - 10 * settle, -5 * settle);
    adjust(counter, -10 * wind, 27 * wind - 25 * advance, 7 * advance);
    const coil = stroke.coil;
    const from = load < 1 ? coil ?? stroke.wind : release < 1 ? stroke.wind : stroke.contact;
    const to = load < 1 ? stroke.wind : release < 1 ? stroke.contact : stroke.follow;
    const fraction = load < 1 ? ease((load - 0.38) / 0.62) : release < 1 ? ease(release) : follow;
    const weight = ease(load / (coil ? 0.38 : 1)) * (1 - recover);
    parent.set(0, 0, 0, 1);
    for (const node of chain) parent.multiplyInPlace(node.rotationQuaternion!);
    for (let i = 0; i < arm.length; i++) {
      Quaternion.SlerpToRef(keys.get(from)![i], keys.get(to)![i], fraction, aim);
      // Convert the authored orientation into the current shoulder/elbow frame.
      parent.conjugateToRef(inverse);
      inverse.multiplyToRef(aim, offset);
      const local = arm[i].rotationQuaternion!;
      Quaternion.SlerpToRef(local, offset, weight, local);
      parent.multiplyInPlace(local);
    }
  }

  return {
    attack,
    react(recoil: number, fall: number) {
      const buckle = recoil * 0.035 + fall * 0.19;
      chain[1].position.z -= buckle;
      front(buckle, 0, 0);
      rear(buckle, -0.08 * fall, 19 * fall);
      adjust(chain[3], -8 * recoil, -12 * recoil);
      adjust(neck, 6 * recoil, -8 * recoil);
      adjust(arm[0], -6 * recoil, 12 * recoil);
      adjust(arm[1], 0, 15 * fall);
      adjust(counter, 0, 14 * recoil + 16 * fall);
    },
    salute(victory: number) {
      adjust(chain[3], 0, -4 * victory);
      adjust(neck, 0, -6 * victory);
      adjust(arm[0], 0, 15 * victory);
      adjust(arm[1], 0, -13 * victory);
    },
    anchors(weapon: Weapon) {
      const world = socket.computeWorldMatrix(true);
      const axe = weapon === "EARTHCLEAVER", lance = weapon === "STORMLANCE";
      Vector3.TransformCoordinatesFromFloatsToRef(lance ? -0.075 : 0, axe ? 0.31 : lance ? 0.61 : 0.22, 0, world, base);
      Vector3.TransformCoordinatesFromFloatsToRef(lance ? -0.123 : 0, axe ? 0.658 : lance ? 1.005 : 1.024, 0, world, tip);
      return { base, tip };
    },
  };
}
