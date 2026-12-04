import { MeshStandardMaterial, Vector3, type Color, type Material } from "three";

export type FrontAxis = "+x" | "-x" | "+z" | "-z";
export type GarageView = "overview" | "front" | "side" | "rear";

const frontVectors: Record<FrontAxis, [number, number, number]> = {
  "+x": [1, 0, 0],
  "-x": [-1, 0, 0],
  "+z": [0, 0, 1],
  "-z": [0, 0, -1]
};

export function readFrontAxis(value: string | null): FrontAxis | undefined {
  if (value && Object.hasOwn(frontVectors, value)) return value as FrontAxis;
}

export function cameraDirection(axis: FrontAxis | undefined, view: GarageView): Vector3 {
  if (!axis) return new Vector3(1, .36, 1.15).normalize();
  const front = new Vector3(...frontVectors[axis]);
  const side = new Vector3(-front.z, 0, front.x);
  const direction = view === "front" ? front : view === "rear" ? front.negate() :
    view === "side" ? side : front.addScaledVector(side, .9);
  direction.y = view === "overview" ? .34 : .16;
  return direction.normalize();
}

export type PaintMaterial = { material: MeshStandardMaterial; originalColor: Color };

export function findPaintMaterials(materials: Iterable<Material>, name?: string): PaintMaterial[] {
  if (!name) return [];
  const matches: PaintMaterial[] = [];
  for (const material of materials) {
    if (material.name === name && material instanceof MeshStandardMaterial) matches.push({ material, originalColor: material.color.clone() });
  }
  return matches;
}

export function applyPaint(materials: PaintMaterial[], color: string | null): void {
  for (const { material, originalColor } of materials) {
    if (color) material.color.set(color);
    else material.color.copy(originalColor);
  }
}
