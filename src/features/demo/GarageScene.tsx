import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect } from "react";
import { Color, Mesh, MeshBasicMaterial, NeutralToneMapping, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Scene } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { LocalModel } from "./localModel";
import { applyPaint, cameraDirection, type FrontAxis, type GarageView, type PaintFinish } from "./garageControls";

const softboxes = [
  { position: [1.9, 5, .65], width: 6.6, height: 2.8, tint: "#fff1e4", intensity: 7.0 },
  { position: [-1.8, 2.1, 5.2], width: 7.1, height: .7, tint: "#e9f0ff", intensity: 5.6 },
  { position: [-3.8, 2.8, -4.6], width: 5.5, height: 2.2, tint: "#d9e5fd", intensity: 4.0 },
  { position: [5.6, 2.5, 2.9], width: 2.6, height: 2.4, tint: "#fff8ef", intensity: 3.8 }
] as const;

function StudioEnvironment() {
  const { gl, scene, invalidate } = useThree();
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
    scene.environmentIntensity = .88;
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

function CameraControls({ height, reset, frontAxis, view }: { height: number; reset: number; frontAxis?: FrontAxis; view: GarageView }) {
  const { camera, gl, invalidate, size } = useThree();
  useLayoutEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enablePan = false;
    controls.minDistance = 2.8;
    controls.maxDistance = 27;
    controls.maxPolarAngle = Math.PI * .49;
    controls.target.set(0, height / 2, 0);
    const distance = Math.max(4.8, 8.9 * size.height / size.width, height * 1.9);
    camera.position.copy(cameraDirection(frontAxis, view).multiplyScalar(distance).add(controls.target));
    if (camera instanceof PerspectiveCamera) camera.updateProjectionMatrix();
    controls.update();
    const refresh = () => invalidate();
    controls.addEventListener("change", refresh);
    invalidate();
    return () => {
      controls.removeEventListener("change", refresh);
      controls.dispose();
    };
  }, [camera, gl, height, invalidate, reset, frontAxis, view, size.height, size.width]);
  return null;
}

function Finish({ model, paint }: { model: LocalModel; paint: PaintFinish | null }) {
  const { invalidate } = useThree();
  useLayoutEffect(() => {
    applyPaint(model.paintMaterials, paint);
    invalidate();
  }, [model, paint, invalidate]);
  return null;
}

export function GarageScene({ model, reset, frontAxis, view, paint }: {
  model: LocalModel; reset: number; frontAxis?: FrontAxis; view: GarageView; paint: PaintFinish | null;
}) {
  return (
    <Canvas shadows dpr={[1, 1.6]} frameloop="demand" camera={{ fov: 39, near: .05, far: 120 }}
      gl={{ toneMapping: NeutralToneMapping, toneMappingExposure: .95 }}>
      <color attach="background" args={["#1d2227"]} />
      <fog attach="fog" args={["#1d2227", 12, 34]} />
      <StudioEnvironment />
      <Finish model={model} paint={paint} />
      <hemisphereLight args={["#f7f8ff", "#54606b", .34]} />
      <directionalLight color="#fff3e8" intensity={1.5} position={[4, 8, 5]} castShadow
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5}
        shadow-camera-top={5} shadow-camera-bottom={-5} shadow-normalBias={.025} />
      <directionalLight color="#dce7ff" intensity={.58} position={[-5, 3, -4]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.018, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#282d34" roughness={.88} />
      </mesh>
      <group scale={model.scale}>
        <group position={model.offset}><primitive object={model.scene} /></group>
      </group>
      <CameraControls height={model.height} reset={reset} frontAxis={frontAxis} view={view} />
    </Canvas>
  );
}
