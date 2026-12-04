import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect } from "react";
import { PMREMGenerator, PerspectiveCamera } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { LocalModel } from "./localModel";
import { applyPaint, cameraDirection, type FrontAxis, type GarageView } from "./garageControls";

function StudioEnvironment() {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const studio = new RoomEnvironment();
    const generator = new PMREMGenerator(gl);
    const map = generator.fromScene(studio, .04);
    scene.environment = map.texture;
    scene.environmentIntensity = .9;
    studio.dispose();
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

function Finish({ model, paint }: { model: LocalModel; paint: string | null }) {
  const { invalidate } = useThree();
  useLayoutEffect(() => {
    applyPaint(model.paintMaterials, paint);
    invalidate();
  }, [model, paint, invalidate]);
  return null;
}

export function GarageScene({ model, reset, frontAxis, view, paint }: {
  model: LocalModel; reset: number; frontAxis?: FrontAxis; view: GarageView; paint: string | null;
}) {
  return (
    <Canvas shadows dpr={[1, 1.6]} frameloop="demand" camera={{ fov: 39, near: .05, far: 120 }}>
      <color attach="background" args={["#202828"]} />
      <fog attach="fog" args={["#202828", 14, 42]} />
      <StudioEnvironment />
      <Finish model={model} paint={paint} />
      <hemisphereLight args={["#f1f7ff", "#42453d", .9]} />
      <directionalLight color="#eff6ff" intensity={2.35} position={[4, 8, 5]} castShadow
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5}
        shadow-camera-top={5} shadow-camera-bottom={-5} shadow-normalBias={.025} />
      <directionalLight color="#c4dbd5" intensity={1.4} position={[-5, 3, -4]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.018, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#242e2d" roughness={.95} />
      </mesh>
      <group scale={model.scale}>
        <group position={model.offset}><primitive object={model.scene} /></group>
      </group>
      <CameraControls height={model.height} reset={reset} frontAxis={frontAxis} view={view} />
    </Canvas>
  );
}
