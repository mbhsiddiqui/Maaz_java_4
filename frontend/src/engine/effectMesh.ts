import type { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";

// One scene-owned translucent batch for the entire duel. Only the populated prefix draws.
const capacity = 320;
export function effectMesh(scene: Scene) {
  const mesh = new Mesh("Elemental traces", scene);
  const material = new StandardMaterial("Luminous edges", scene);
  material.emissiveColor = Color3.White();
  material.disableLighting = true;
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  mesh.material = material;
  mesh.hasVertexAlpha = true;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.isPickable = false;
  mesh.alphaIndex = 1;
  const points = new Float32Array(capacity * 12);
  const colors = new Float32Array(capacity * 16);
  const indices = new Uint16Array(capacity * 6);
  for (let i = 0; i < capacity; i++) {
    const start = i * 4;
    indices.set([start, start+1, start+2, start, start+2, start+3], i * 6);
  }
  mesh.setVerticesData(VertexBuffer.PositionKind, points, true);
  mesh.setVerticesData(VertexBuffer.ColorKind, colors, true);
  mesh.setIndices(indices);
  let vertices = 0;
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3();

  function vertex(point: Vector3, color: Color3, opacity: number) {
    point.toArray(points, vertices * 3);
    color.toArray(colors, vertices * 4);
    colors[vertices * 4 + 3] = opacity;
    vertices++;
  }

  function quad(p: Vector3, q: Vector3, r: Vector3, s: Vector3, color: Color3,
    first: number, second = first, third = first, fourth = first) {
    if (vertices >= capacity * 4) return;
    vertex(p, color, first);
    vertex(q, color, second);
    vertex(r, color, third);
    vertex(s, color, fourth);
  }

  // The camera has a fixed azimuth. Expand the segment in the image plane.
  function line(from: Vector3, to: Vector3, width: number, color: Color3, alpha: number, end = alpha) {
    const x = to.x - from.x, y = to.y - from.y;
    const scale = width / Math.max(0.001, Math.hypot(x, y));
    a.set(from.x - y * scale, from.y + x * scale, from.z);
    b.set(from.x + y * scale, from.y - x * scale, from.z);
    c.set(to.x + y * scale, to.y - x * scale, to.z);
    d.set(to.x - y * scale, to.y + x * scale, to.z);
    quad(a, b, c, d, color, alpha, alpha, end, end);
  }

  return {
    quad, line,
    shard(x: number, y: number, z: number, dx: number, dy: number, width: number, color: Color3, alpha: number) {
      a.set(x + dx, y + dy, z);
      b.set(x - dy * width, y + dx * width, z);
      c.set(x - dx, y - dy, z);
      d.set(x + dy * width, y - dx * width, z);
      quad(a, b, c, d, color, alpha, alpha, alpha * 0.24, alpha);
    },
    flush() {
      mesh.setEnabled(vertices > 0);
      if (vertices) {
        mesh.updateVerticesData(VertexBuffer.PositionKind, points);
        mesh.updateVerticesData(VertexBuffer.ColorKind, colors);
        mesh.subMeshes[0].indexCount = vertices * 1.5;
      }
      vertices = 0;
    },
  };
}
