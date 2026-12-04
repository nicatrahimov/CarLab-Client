import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import { Color, Mesh, MeshBasicMaterial, NeutralToneMapping, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Scene, Vector3 } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { LocalModel } from "./localModel";
import { applyFinish, cameraDirection, setAngelEyes, type AngelEyes, type CabinCamera, type FinishMaterial, type FrontAxis,
  type GarageView, type MaterialFinish } from "./garageControls";

const softboxes = [
  { position: [1.9, 5, .65], width: 6.6, height: 2.8, tint: "#fff1e4", intensity: 7.0 },
  { position: [-1.8, 2.1, 5.2], width: 7.1, height: .7, tint: "#e9f0ff", intensity: 5.6 },
  { position: [-3.8, 2.8, -4.6], width: 5.5, height: 2.2, tint: "#d9e5fd", intensity: 4.0 },
  { position: [5.6, 2.5, 2.9], width: 2.6, height: 2.4, tint: "#fff8ef", intensity: 3.8 }
] as const;

const lightingPresets = {
  day: { background: "#1d2227", floor: "#282d34", environment: .88, sky: "#f7f8ff", ambient: .34,
    key: "#fff3e8", keyIntensity: 1.5, rim: "#dce7ff", rimIntensity: .58 },
  night: { background: "#0e1622", floor: "#161c28", environment: .48, sky: "#b5cbff", ambient: .22,
    key: "#f6e3dd", keyIntensity: .78, rim: "#94baff", rimIntensity: .8 }
};

export type GarageLighting = keyof typeof lightingPresets;

function StudioEnvironment({ intensity }: { intensity: number }) {
  const { gl, scene, invalidate } = useThree();
  useLayoutEffect(() => {
    scene.environmentIntensity = intensity;
    invalidate();
  }, [intensity, scene, invalidate]);

  useEffect(() => {
    const studio = new Scene();
    studio.background = new Color(.036, .042, .051);
    const panelShape = new PlaneGeometry();
    const finishes = softboxes.map(box => {
      const finish = new MeshBasicMaterial({ color: new Color(box.tint).multiplyScalar(box.intensity), toneMapped: false });
      const panel = new Mesh(panelShape, finish);
      const [x, y, z] = box.position;
      panel.position.set(x, y, z);
      panel.scale.set(box.width, box.height, 1);
      panel.lookAt(0, .7, 0);
      studio.add(panel);
      return finish;
    });
    const generator = new PMREMGenerator(gl);
    const map = generator.fromScene(studio, .035);
    scene.environment = map.texture;
    panelShape.dispose();
    for (const finish of finishes) finish.dispose();
    generator.dispose();
    invalidate();
    return () => {
      scene.environment = null;
      map.dispose();
    };
  }, [gl, scene, invalidate]);
  return null;
}

function CameraControls({ height, reset, frontAxis, view, cabin }: {
  height: number; reset: number; frontAxis?: FrontAxis; view: GarageView; cabin?: CabinCamera;
}) {
  const { camera, gl, invalidate, size } = useThree();
  const lastFrame = useRef<{ reset: number; view: GarageView; frontAxis?: FrontAxis; height: number; distance: number } | null>(null);
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minDistance = 2.8;
    controls.maxDistance = 27;
    controls.maxPolarAngle = Math.PI * .49;
    const distance = Math.min(controls.maxDistance, Math.max(4.8, 8.9 * size.height / Math.max(1, size.width), height * 1.9));
    const last = lastFrame.current;
    const keepPose = last && last.reset === reset && last.frontAxis === frontAxis && last.view === view && last.height === height;
    if (cabin) {
      const lookDistance = .002;
      controls.enableZoom = false;
      controls.minDistance = lookDistance;
      controls.maxDistance = lookDistance;
      controls.minPolarAngle = .25;
      controls.maxPolarAngle = Math.PI - .25;
      if (!keepPose) camera.position.copy(cabin.eye);
      const direction = keepPose ? camera.getWorldDirection(new Vector3()) : cabin.lookAt.clone().sub(cabin.eye).normalize();
      controls.target.copy(camera.position).addScaledVector(direction, lookDistance);
    } else {
      controls.target.set(0, height / 2, 0);
      if (keepPose) camera.position.sub(controls.target).multiplyScalar(distance / last.distance).add(controls.target);
      else camera.position.copy(cameraDirection(frontAxis, view).multiplyScalar(distance).add(controls.target));
    }
    lastFrame.current = { reset, view, frontAxis, height, distance };
    if (camera instanceof PerspectiveCamera) {
      camera.fov = cabin ? 66 : 39;
      camera.near = cabin ? .025 : .05;
      camera.updateProjectionMatrix();
    }
    controls.update();
    const refresh = () => invalidate();
    const keyboardStep = cabin ? -.12 : .12;
    const handleKeys = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      switch (event.key) {
        case "ArrowLeft": controls.rotateLeft(keyboardStep); break;
        case "ArrowRight": controls.rotateLeft(-keyboardStep); break;
        case "ArrowUp": controls.rotateUp(keyboardStep); break;
        case "ArrowDown": controls.rotateUp(-keyboardStep); break;
        case "+":
        case "=": if (controls.enableZoom) controls.dollyIn(.88); break;
        case "-": if (controls.enableZoom) controls.dollyOut(.88); break;
        default: return;
      }
      event.preventDefault();
    };
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", cabin ? "3D cabin. Arrow keys look around." : "3D vehicle. Arrow keys orbit. Plus and minus zoom.");
    canvas.addEventListener("keydown", handleKeys);
    controls.addEventListener("change", refresh);
    invalidate();
    return () => {
      canvas.removeEventListener("keydown", handleKeys);
      controls.removeEventListener("change", refresh);
      controls.dispose();
    };
  }, [camera, gl, height, invalidate, reset, frontAxis, view, cabin, size.height, size.width]);
  return null;
}

function Finish({ materials, finish }: { materials: FinishMaterial[]; finish: MaterialFinish | null }) {
  const { invalidate } = useThree();
  useLayoutEffect(() => {
    applyFinish(materials, finish);
    invalidate();
  }, [materials, finish, invalidate]);
  return null;
}

function Lights({ eyes, enabled }: { eyes?: AngelEyes; enabled: boolean }) {
  const { invalidate } = useThree();
  useLayoutEffect(() => {
    setAngelEyes(eyes, enabled);
    invalidate();
  }, [enabled, eyes, invalidate]);
  return null;
}

export function GarageScene({ model, reset, frontAxis, view, paint, wheels, exhaust, angelEyesOn, lighting }: {
  model: LocalModel; reset: number; frontAxis?: FrontAxis; view: GarageView; paint: MaterialFinish | null;
  wheels: MaterialFinish | null; exhaust: MaterialFinish | null; angelEyesOn: boolean; lighting: GarageLighting;
}) {
  const preset = lightingPresets[lighting];
  const cabin = view === "interior" ? model.cabinCamera : undefined;
  return (
    <Canvas shadows dpr={[1, 1.6]} frameloop="demand" camera={{ fov: 39, near: .05, far: 120 }}
      gl={{ toneMapping: NeutralToneMapping, toneMappingExposure: .95 }}>
      <color attach="background" args={[preset.background]} />
      <fog attach="fog" args={[preset.background, 12, 34]} />
      <StudioEnvironment intensity={preset.environment} />
      <Finish materials={model.paintMaterials} finish={paint} />
      <Finish materials={model.wheelMaterials} finish={wheels} />
      <Finish materials={model.exhaustMaterials} finish={exhaust} />
      <Lights eyes={model.angelEyes} enabled={angelEyesOn} />
      {cabin && <pointLight position={[cabin.eye.x, cabin.eye.y + .12, cabin.eye.z]} color="#fff0dd" intensity={.45} distance={2} />}
      <hemisphereLight color={preset.sky} groundColor="#54606b" intensity={preset.ambient} />
      <directionalLight color={preset.key} intensity={preset.keyIntensity} position={[4, 8, 5]} castShadow
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5}
        shadow-camera-top={5} shadow-camera-bottom={-5} shadow-normalBias={.025} />
      <directionalLight color={preset.rim} intensity={preset.rimIntensity} position={[-5, 3, -4]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.018, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color={preset.floor} roughness={.88} />
      </mesh>
      <group scale={model.scale}>
        <group position={model.offset}><primitive object={model.scene} /></group>
      </group>
      <CameraControls height={model.height} reset={reset} frontAxis={frontAxis} view={view} cabin={cabin} />
    </Canvas>
  );
}
