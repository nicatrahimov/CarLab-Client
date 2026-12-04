import { MeshPhysicalMaterial, MeshStandardMaterial, Vector3, type Color, type Material } from "three";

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

type PaintSurface = { metalness: number; roughness: number };
type PaintCoat = { clearcoat: number; clearcoatRoughness: number; specularIntensity: number };
export type PaintFinish = PaintSurface & PaintCoat & { color: string };

export type PaintMaterial = {
  material: MeshStandardMaterial;
  original: PaintSurface & { color: Color; coat?: PaintCoat };
};

export function findPaintMaterials(materials: Iterable<Material>, name?: string): PaintMaterial[] {
  if (!name) return [];
  const matches: PaintMaterial[] = [];
  for (const material of materials) {
    if (material.name !== name || !(material instanceof MeshStandardMaterial)) continue;
    const { color, metalness, roughness } = material;
    const coat = material instanceof MeshPhysicalMaterial ? {
      clearcoat: material.clearcoat, clearcoatRoughness: material.clearcoatRoughness, specularIntensity: material.specularIntensity
    } : undefined;
    matches.push({ material, original: { color: color.clone(), metalness, roughness, coat } });
  }
  return matches;
}

export function applyPaint(materials: PaintMaterial[], finish: PaintFinish | null): void {
  for (const { material, original } of materials) {
    const surface = finish ?? original;
    material.color.set(surface.color);
    material.metalness = surface.metalness;
    material.roughness = surface.roughness;
    const coat = finish ?? original.coat;
    if (coat && material instanceof MeshPhysicalMaterial) {
      material.clearcoat = coat.clearcoat;
      material.clearcoatRoughness = coat.clearcoatRoughness;
      material.specularIntensity = coat.specularIntensity;
    }
  }
}
