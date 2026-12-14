import { readFileSync } from "node:fs";

type Node = { name: string; children?: number[]; mesh?: number; skin?: number };
type Asset = {
  scenes: { nodes: number[] }[];
  nodes: Node[];
  skins: { joints: number[]; inverseBindMatrices: number }[];
  meshes: { name: string; primitives: { indices: number; material: number; attributes: Record<string, number> }[] }[];
  materials: { name: string }[];
  images: { bufferView: number }[];
  bufferViews: { byteOffset: number; byteLength: number }[];
  accessors: { bufferView: number; count: number; componentType: number }[];
  animations: { name: string; channels: { target: { node: number; path: string }; sampler: number }[];
    samplers: { output: number }[] }[];
};

export function readGlb(path: string) {
  const bytes = readFileSync("public" + path);
  if (bytes.toString("ascii", 0, 4) !== "glTF" || bytes.readUInt32LE(4) !== 2 ||
      bytes.readUInt32LE(8) !== bytes.length) throw Error("Invalid GLB");
  const end = 20 + bytes.readUInt32LE(12);
  const data: Asset = JSON.parse(bytes.toString("utf8", 20, end));
  function chunk(view: number) {
    const { byteOffset, byteLength } = data.bufferViews[view];
    return bytes.subarray(end + 8 + byteOffset, end + 8 + byteOffset + byteLength);
  }
  function triangles(filter: (group: string) => boolean = () => true) {
    return data.meshes.filter(mesh => filter(mesh.name.split(".")[0]))
      .flatMap(mesh => mesh.primitives).reduce((n, primitive) => n + data.accessors[primitive.indices].count / 3, 0);
  }
  return { data, bytes, chunk, triangles };
}
