import { Box3, BufferGeometry, LoadingManager, Material, Mesh, Texture, Vector3, type Object3D } from "three";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import dracoWasmUrl from "three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url";
import dracoWrapperUrl from "three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url";
import { validateGlb } from "./glbFile";
import { findFinishMaterials, type FinishMaterial } from "./garageControls";

export type LocalModel = {
  scene: Object3D;
  offset: [number, number, number];
  scale: number;
  height: number;
  paintMaterials: FinishMaterial[];
  wheelMaterials: FinishMaterial[];
  dispose: () => void;
};

export async function readLocalModel(file: File, { paintMaterial, wheelMaterial }: { paintMaterial?: string; wheelMaterial?: string }): Promise<LocalModel> {
  const bytes = await file.arrayBuffer();
  validateGlb(bytes);
  const manager = new LoadingManager().setURLModifier(url => {
    if (url.startsWith("blob:") || url.startsWith("data:")) return url;
    throw new Error("This model references resources outside the GLB.");
  });
  const decoderManager = new LoadingManager().setURLModifier(url => {
    if (url === "draco_decoder.wasm") return dracoWasmUrl;
    if (url === "draco_wasm_wrapper.js") return dracoWrapperUrl;
    throw new Error("The embedded Draco decoder could not be resolved.");
  });
  const draco = new DRACOLoader(decoderManager).setDecoderConfig({ type: "wasm" });
  const loader = new GLTFLoader(manager).setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);

  try {
    const gltf = await loader.parseAsync(bytes, "");
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    const textures = new Set<Texture>();
    for (const scene of gltf.scenes) {
      scene.traverse(object => {
        if (!(object instanceof Mesh)) return;
        geometries.add(object.geometry);
        const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of meshMaterials) materials.add(material);
        object.castShadow = meshMaterials.every(material => !material.transparent);
        object.receiveShadow = true;
      });
    }
    for (const material of materials) {
      for (const value of Object.values(material)) if (value instanceof Texture) textures.add(value);
    }

    function dispose() {
      const bitmaps = new Set<ImageBitmap>();
      for (const texture of textures) {
        if (typeof ImageBitmap !== "undefined" && texture.image instanceof ImageBitmap) bitmaps.add(texture.image);
        texture.dispose();
      }
      for (const bitmap of bitmaps) bitmap.close();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    }

    const bounds = new Box3().setFromObject(gltf.scene);
    const size = bounds.getSize(new Vector3());
    const largest = Math.max(size.x, size.y, size.z);
    if (!geometries.size || bounds.isEmpty() || !Number.isFinite(largest) || largest <= 0) {
      dispose();
      throw new Error("This GLB does not contain a displayable mesh.");
    }
    const center = bounds.getCenter(new Vector3());
    const scale = 4.6 / largest;
    const paintMaterials = findFinishMaterials(materials, paintMaterial);
    const wheelMaterials = wheelMaterial === paintMaterial ? [] : findFinishMaterials(materials, wheelMaterial);
    return { scene: gltf.scene, offset: [-center.x, -bounds.min.y, -center.z], scale, height: size.y * scale,
      paintMaterials, wheelMaterials, dispose };
  } finally {
    draco.dispose();
  }
}
