import { Box3, BufferGeometry, DoubleSide, LoadingManager, Material, Mesh, MeshBasicMaterial, Texture, Vector3, type Object3D } from "three";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import dracoWasmUrl from "three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url";
import dracoWrapperUrl from "three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url";
import { validateGlb } from "./glbFile";
import { captureFinishMaterials, findFinishMaterials, isolateMeshMaterials, type AngelEyes, type AngelEyesOption, type CabinCamera,
  type FinishMaterial } from "./garageControls";

export type DemoModelOptions = {
  paintMaterial?: string;
  wheelMaterial?: string;
  exhaustNode?: string;
  cabinCamera?: CabinCamera;
  angelEyes?: AngelEyesOption;
};

export type LocalModel = {
  scene: Object3D;
  offset: [number, number, number];
  scale: number;
  height: number;
  paintMaterials: FinishMaterial[];
  wheelMaterials: FinishMaterial[];
  exhaustMaterials: FinishMaterial[];
  cabinCamera?: CabinCamera;
  angelEyes?: AngelEyes;
  dispose: () => void;
};

export async function readLocalModel(file: File, options: DemoModelOptions): Promise<LocalModel> {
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
    const originalNames: { name?: string }[] | undefined = gltf.parser.json.nodes;
    const namedNodes = new Map<string, Object3D>();
    gltf.scene.traverse(object => {
      const index = gltf.parser.associations.get(object)?.nodes;
      const name = index === undefined ? undefined : originalNames?.[index]?.name;
      if (name && !namedNodes.has(name)) namedNodes.set(name, object);
    });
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
    const paintMaterials = findFinishMaterials(materials, options.paintMaterial);
    const wheelMaterials = options.wheelMaterial === options.paintMaterial ? [] : findFinishMaterials(materials, options.wheelMaterial);
    const exhaustNode = options.exhaustNode ? namedNodes.get(options.exhaustNode) : undefined;
    const exhaustCopies = isolateMeshMaterials(exhaustNode);
    for (const material of exhaustCopies) materials.add(material);
    const exhaustMaterials = captureFinishMaterials(exhaustCopies);
    const angelEyes = configureAngelEyes(options.angelEyes, namedNodes, geometries, materials);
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
    const offset: LocalModel["offset"] = [-center.x, -bounds.min.y, -center.z];
    const normalize = (point: Vector3) => point.clone().add(new Vector3(...offset)).multiplyScalar(scale);
    const cabinCamera = options.cabinCamera ? { eye: normalize(options.cabinCamera.eye), lookAt: normalize(options.cabinCamera.lookAt) } : undefined;
    return { scene: gltf.scene, offset, scale, height: size.y * scale,
      paintMaterials, wheelMaterials, exhaustMaterials, cabinCamera, angelEyes, dispose };
  } finally {
    draco.dispose();
  }
}

function configureAngelEyes(option: AngelEyesOption | undefined, nodes: Map<string, Object3D>, geometries: Set<BufferGeometry>,
  materials: Set<Material>): AngelEyes | undefined {
  if (!option) return;
  const unlit = nodes.get(option.unlit);
  const lit = nodes.get(option.lit);
  if (!(unlit instanceof Mesh) || !(lit instanceof Mesh) || Array.isArray(unlit.material)) return;
  const indexCount = lit.geometry.index?.count;
  const end = option.start + option.count;
  if (indexCount === undefined || end > indexCount || unlit.geometry.index?.count !== indexCount) return;

  const geometry = lit.geometry.clone();
  // The imported halo shares its surface with the tinted lamp lens.
  const glow = new MeshBasicMaterial({ color: "#fff2ce", side: DoubleSide, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6600 });
  geometry.clearGroups();
  if (option.start > 0) geometry.addGroup(0, option.start, 0);
  geometry.addGroup(option.start, option.count, 1);
  if (end < indexCount) geometry.addGroup(end, indexCount - end, 0);
  lit.geometry = geometry;
  lit.material = [unlit.material, glow];
  geometries.add(geometry);
  materials.add(glow);
  return { unlit, lit };
}
