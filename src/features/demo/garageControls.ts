import { Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector3, type Color, type Material, type Object3D } from "three";

export type FrontAxis = "+x" | "-x" | "+z" | "-z";
export type GarageView = "overview" | "front" | "side" | "rear" | "interior";
export type CabinCamera = { eye: Vector3; lookAt: Vector3 };
export type AngelEyes = { unlit: Object3D; lit: Object3D };
export type AngelEyesOption = { unlit: string; lit: string; start: number; count: number };

export function readCabinCamera(value: string): CabinCamera | undefined {
  const fields = value.split(",");
  if (fields.length !== 6 || fields.some(field => !field.trim() || !Number.isFinite(Number(field)))) return;
  const [x, y, z, lookX, lookY, lookZ] = fields.map(Number);
  const eye = new Vector3(x, y, z);
  const lookAt = new Vector3(lookX, lookY, lookZ);
  if (eye.distanceToSquared(lookAt) < 1e-6) return;
  return { eye, lookAt };
}

export function setAngelEyes(eyes: AngelEyes | undefined, enabled: boolean): void {
  if (!eyes) return;
  eyes.unlit.visible = !enabled;
  eyes.lit.visible = enabled;
}

export function readAngelEyes(value: string): AngelEyesOption | undefined {
  const fields = value.split("|");
  const [unlit, lit, startText, countText] = fields;
  if (fields.length !== 4 || !unlit || !lit || unlit === lit || !/^\d+$/.test(startText) || !/^\d+$/.test(countText)) return;
  const start = Number(startText);
  const count = Number(countText);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(count) || start % 3 !== 0 || count < 3 || count % 3 !== 0) return;
  return { unlit, lit, start, count };
}

export function isolateMeshMaterials(root: Object3D | undefined): Set<Material> {
  const replacements = new Map<Material, Material>();
  const clone = (material: Material) => {
    const existing = replacements.get(material);
    if (existing) return existing;
    const copy = material.clone();
    replacements.set(material, copy);
    return copy;
  };
  root?.traverse(object => {
    if (!(object instanceof Mesh)) return;
    object.material = Array.isArray(object.material) ? object.material.map(clone) : clone(object.material);
  });
  return new Set(replacements.values());
}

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

type Surface = { metalness: number; roughness: number };
type Coat = { clearcoat: number; clearcoatRoughness: number; specularIntensity: number };
export type MaterialFinish = Surface & Coat & { color: string };

export type FinishMaterial = {
  material: MeshStandardMaterial;
  original: Surface & { color: Color; coat?: Coat };
};

export function findFinishMaterials(materials: Iterable<Material>, name?: string): FinishMaterial[] {
  return name ? captureFinishMaterials([...materials].filter(material => material.name === name)) : [];
}

export function captureFinishMaterials(materials: Iterable<Material>): FinishMaterial[] {
  const matches: FinishMaterial[] = [];
  for (const material of materials) {
    if (!(material instanceof MeshStandardMaterial)) continue;
    const { color, metalness, roughness } = material;
    const coat = material instanceof MeshPhysicalMaterial ? {
      clearcoat: material.clearcoat, clearcoatRoughness: material.clearcoatRoughness, specularIntensity: material.specularIntensity
    } : undefined;
    matches.push({ material, original: { color: color.clone(), metalness, roughness, coat } });
  }
  return matches;
}

export function applyFinish(materials: FinishMaterial[], finish: MaterialFinish | null): void {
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
