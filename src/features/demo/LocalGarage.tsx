import { Component, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { loadVehicle, type Vehicle } from "../catalog/catalog";
import { GarageScene, type GarageLighting } from "./GarageScene";
import {
  defaultAppearance, garageBuildKey, hasCustomAppearance, readBuildAppearance,
  type GarageAppearance, type GarageBuildAction, type GarageBuildHistory, type GarageBuildTarget
} from "./garageBuild";
import { readFrontAxis, type FrontAxis, type GarageView, type MaterialFinish } from "./garageControls";
import { readLocalModel, type VehicleModelOptions, type LocalModel } from "./localModel";
import "./garage.css";

type Selection = { file: File; poster?: string; frontAxis?: FrontAxis; options: VehicleModelOptions; buildTarget?: GarageBuildTarget };
type Status = { kind: "empty" } | { kind: "loading"; name: string; poster?: string } | { kind: "failed"; message: string; poster?: string } |
  { kind: "ready"; name: string; model: LocalModel; poster?: string; frontAxis?: FrontAxis; buildTarget?: GarageBuildTarget };
type FinishOption = { id: string; name: string; swatch: string; finish: MaterialFinish | null };

const views: { id: GarageView; label: string }[] = [
  { id: "overview", label: "Overview" }, { id: "front", label: "Front" },
  { id: "side", label: "Side" }, { id: "rear", label: "Rear" }
];
const lights: { id: GarageLighting; label: string }[] = [
  { id: "day", label: "Day" }, { id: "night", label: "Night" }
];
const paints: FinishOption[] = [
  { id: "white", name: "White", swatch: "#f1f2f4", finish: {
    color: "#eef0f4", metalness: .14, roughness: .33, clearcoat: .92, clearcoatRoughness: .14, specularIntensity: .92
  } },
  { id: "black", name: "Black", swatch: "#1b1c20", finish: {
    color: "#16171b", metalness: .22, roughness: .31, clearcoat: .95, clearcoatRoughness: .14, specularIntensity: .94
  } },
  { id: "red", name: "Red", swatch: "#c42932", finish: {
    color: "#b51e2b", metalness: .36, roughness: .32, clearcoat: .94, clearcoatRoughness: .13, specularIntensity: .93
  } },
  { id: "millionaire-blue", name: "Millionaire Blue", swatch: "#2769d2", finish: {
    color: "#1458c1", metalness: .44, roughness: .31, clearcoat: .95, clearcoatRoughness: .14, specularIntensity: .94
  } }
];
const wheelFinishes: FinishOption[] = [
  { id: "original", name: "Original", swatch: "#858789", finish: null },
  { id: "polished-silver", name: "Polished Silver", swatch: "#c7cbd0", finish: {
    color: "#ffffff", metalness: .24, roughness: .22, clearcoat: .62, clearcoatRoughness: .14, specularIntensity: .96
  } },
  { id: "satin-bronze", name: "Satin Bronze", swatch: "#b67c47", finish: {
    color: "#eda460", metalness: .46, roughness: .36, clearcoat: .27, clearcoatRoughness: .27, specularIntensity: .88
  } },
  { id: "gunmetal", name: "Gunmetal", swatch: "#555e68", finish: {
    color: "#636c79", metalness: .58, roughness: .35, clearcoat: .32, clearcoatRoughness: .24, specularIntensity: .9
  } },
  { id: "satin-black", name: "Satin Black", swatch: "#292a2d", finish: {
    color: "#323235", metalness: .14, roughness: .46, clearcoat: .23, clearcoatRoughness: .32, specularIntensity: .86
  } }
];
const exhaustFinishes: FinishOption[] = [
  { id: "original", name: "Original", swatch: "#86878b", finish: null },
  { id: "polished-chrome", name: "Polished Chrome", swatch: "#d2d7e2", finish: {
    color: "#ffffff", metalness: .76, roughness: .18, clearcoat: .65, clearcoatRoughness: .14, specularIntensity: .98
  } },
  { id: "brushed-titanium", name: "Brushed Titanium", swatch: "#a99c92", finish: {
    color: "#cbb39e", metalness: .45, roughness: .35, clearcoat: .15, clearcoatRoughness: .26, specularIntensity: .84
  } },
  { id: "black", name: "Black", swatch: "#2d2e31", finish: {
    color: "#3e3f43", metalness: .24, roughness: .42, clearcoat: .16, clearcoatRoughness: .3, specularIntensity: .82
  } }
];

const webgl = document.createElement("canvas").getContext("webgl2");
const supportsWebGL = webgl !== null;
webgl?.getExtension("WEBGL_lose_context")?.loseContext();

function FinishSwatches({ label, ariaLabel, options, selected, onSelect }: {
  label: string; ariaLabel: string; options: FinishOption[]; selected: FinishOption; onSelect: (option: FinishOption) => void;
}) {
  return (
    <div className="garage-finishes" role="group" aria-label={ariaLabel}>
      <div className="garage-finish-label"><span>{label}</span><strong aria-live="polite">{selected.name}</strong></div>
      <div className="garage-finish-options">
        {options.map(option => (
          <button key={option.id} type="button" className="garage-swatch" aria-label={`${option.name} ${ariaLabel.toLowerCase()}`}
            title={option.name} aria-pressed={selected === option} onClick={() => onSelect(option)}>
            <span aria-hidden="true" style={{ backgroundColor: option.swatch }} />
          </button>
        ))}
      </div>
    </div>
  );
}

function GarageFallback({ poster, reason = "Interactive viewing requires WebGL2." }: { poster?: string; reason?: string }) {
  return poster ? (
    <figure className="garage-poster">
      <img src={poster} alt="Rendered preview of the selected vehicle" />
      <figcaption>Static preview · {reason}</figcaption>
    </figure>
  ) : <p className="garage-message" role="alert">{reason}</p>;
}

class ViewerBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function LocalGarage({ vehicleId, preview, photoMode, setPhotoMode, builds, onLoadBuild, onBuildChange, buildStorageFailed }: {
  vehicleId: string | null; preview?: Vehicle; photoMode: boolean; setPhotoMode: (enabled: boolean) => void;
  builds: ReadonlyMap<string, GarageBuildHistory>; onLoadBuild: (target: GarageBuildTarget) => Promise<void>;
  onBuildChange: (target: GarageBuildTarget, action: GarageBuildAction) => void; buildStorageFailed: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const photoButton = useRef<HTMLButtonElement>(null);
  const exitPhotoButton = useRef<HTMLButtonElement>(null);
  const restorePhotoFocus = useRef(false);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [status, setStatus] = useState<Status>(vehicleId ? { kind: "loading", name: "the vehicle" } : { kind: "empty" });
  const [resetCamera, setResetCamera] = useState(0);
  const [view, setView] = useState<GarageView>("overview");
  const [localAppearance, setLocalAppearance] = useState(defaultAppearance);
  const [lighting, setLighting] = useState<GarageLighting>("day");

  useLayoutEffect(() => {
    if (!photoMode) {
      if (restorePhotoFocus.current) photoButton.current?.focus();
      restorePhotoFocus.current = false;
      return;
    }
    restorePhotoFocus.current = true;
    exitPhotoButton.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPhotoMode(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [photoMode, setPhotoMode]);

  useEffect(() => {
    if (!vehicleId) return;
    const id = vehicleId;
    const controller = new AbortController();
    let poster: string | undefined;
    async function openVehicle() {
      const vehicle = await loadVehicle(id, controller.signal);
      if (!vehicle.garage) throw new Error("A 3D model is unavailable for this vehicle.");
      const { displayName } = vehicle;
      const { modelUrl, posterUrl, profile } = vehicle.garage;
      poster = posterUrl ?? undefined;
      if (controller.signal.aborted) return;
      setStatus({ kind: "loading", name: displayName, poster });
      const buildTarget = { vehicleId: vehicle.id, vehicleVersion: vehicle.version, modelUrl };
      const [response] = await Promise.all([fetch(modelUrl, { signal: controller.signal }), onLoadBuild(buildTarget)]);
      if (!response.ok) throw new Error("The registered 3D model could not be loaded.");
      const file = new File([await response.blob()], `${displayName}.glb`, { type: "model/gltf-binary" });
      const options: VehicleModelOptions = {
        paintMaterial: profile?.paintMaterial ?? undefined,
        wheelMaterial: profile?.wheelMaterial ?? undefined,
        exhaustNodes: profile?.exhaustNodes ?? (profile?.exhaustNode ? [profile.exhaustNode] : undefined),
        angelEyes: profile?.angelEyes ?? undefined
      };
      if (controller.signal.aborted) return;
      setSelection({ file, poster, options, frontAxis: readFrontAxis(profile?.frontAxis ?? null), buildTarget });
    }
    openVehicle().catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setStatus({ kind: "failed", message: error instanceof Error ? error.message : "The vehicle could not be opened.", poster });
      }
    });
    return () => controller.abort();
  }, [vehicleId, onLoadBuild]);

  useEffect(() => {
    if (!selection) return;
    const { file, poster, options, frontAxis, buildTarget } = selection;
    let active = true;
    let loaded: LocalModel | undefined;
    readLocalModel(file, options).then(model => {
      if (!active) {
        model.dispose();
        return;
      }
      loaded = model;
      setStatus({ kind: "ready", name: file.name, model, poster, frontAxis, buildTarget });
    }, error => {
      if (!active) return;
      const message = error instanceof Error ? error.message : "The selected model could not be opened.";
      setStatus({ kind: "failed", message, poster });
    });
    return () => {
      active = false;
      loaded?.dispose();
    };
  }, [selection]);

  function open(selected: File) {
    setPhotoMode(false);
    setStatus({ kind: "loading", name: selected.name });
    setView("overview");
    setLocalAppearance(defaultAppearance);
    setSelection({ file: selected, options: {} });
  }

  function frame(next: GarageView) {
    setView(next);
    setResetCamera(count => count + 1);
  }

  function clear() {
    setSelection(null);
    setStatus({ kind: "empty" });
  }

  const canInspect = status.kind === "ready" && supportsWebGL;
  const title = status.kind === "ready" ? status.name.replace(/\.glb$/i, "") : preview?.displayName ?? (vehicleId ? "3D garage" : "Local GLB");
  const buildTarget = status.kind === "ready" ? status.buildTarget : undefined;
  const history = buildTarget ? builds.get(garageBuildKey(buildTarget)) : undefined;
  const appearance = buildTarget ? readBuildAppearance(history?.current, buildTarget) : localAppearance;
  const paint = paints.find(option => option.id === appearance.paintId) ?? paints[0];
  const wheels = wheelFinishes.find(option => option.id === appearance.wheelFinishId) ?? wheelFinishes[0];
  const exhaust = exhaustFinishes.find(option => option.id === appearance.exhaustFinishId) ?? exhaustFinishes[0];

  function changeAppearance(change: Partial<GarageAppearance>) {
    if (buildTarget) onBuildChange(buildTarget, { type: "change", change });
    else setLocalAppearance(current => ({ ...current, ...change }));
  }

  function handleHistoryKeys(event: ReactKeyboardEvent<HTMLElement>) {
    if (!canInspect || !buildTarget || photoMode || event.defaultPrevented || event.altKey || event.nativeEvent.isComposing ||
      (!event.ctrlKey && !event.metaKey) || (event.target instanceof HTMLElement && event.target.closest("input, textarea, [contenteditable]"))) return;
    const key = event.key.toLowerCase();
    const redo = (key === "z" && event.shiftKey) || (key === "y" && event.ctrlKey && !event.metaKey && !event.shiftKey);
    if (!redo && key !== "z") return;
    event.preventDefault();
    onBuildChange(buildTarget, { type: redo ? "redo" : "undo" });
  }

  return (
    <section className="garage" aria-labelledby="garage-title" onKeyDown={handleHistoryKeys}>
      <div className="garage-deck">
        <header className="garage-heading" inert={photoMode}>
          <h1 id="garage-title">{title}</h1>
          {!vehicleId && <>
            <button type="button" onClick={() => fileInput.current?.click()}>{selection ? "Replace GLB" : "Open GLB"}</button>
            <input ref={fileInput} type="file" hidden accept=".glb,model/gltf-binary" aria-label="Vehicle GLB file"
              onChange={event => {
                const selected = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (selected) open(selected);
              }} />
          </>}
          {canInspect && (
            <div className="garage-studio">
              <div className="garage-lighting" role="group" aria-label="Studio lighting">
                {lights.map(option => (
                  <button key={option.id} type="button" aria-pressed={lighting === option.id}
                    onClick={() => setLighting(option.id)}>{option.label}</button>
                ))}
              </div>
              {status.model.angelEyes && <button type="button" aria-pressed={appearance.angelEyesOn}
                onClick={() => changeAppearance({ angelEyesOn: !appearance.angelEyesOn })}>Angel eyes</button>}
              <button ref={photoButton} type="button" aria-label="Photo mode" onClick={() => setPhotoMode(true)}>Photo</button>
            </div>
          )}
        </header>
        <section className={photoMode ? "garage-viewport garage-viewport--photo" : "garage-viewport"}
          aria-label={photoMode ? "Vehicle photo mode" : "Vehicle preview"} onDragOver={vehicleId ? undefined : event => event.preventDefault()}
          onDrop={vehicleId ? undefined : event => {
            event.preventDefault();
            const selected = event.dataTransfer.files[0];
            if (selected) open(selected);
          }}>
          {status.kind === "empty" && (
            <div className="garage-message"><strong>Drop a GLB here</strong><span>Geometry and textures must be inside the file.</span></div>
          )}
          {status.kind === "loading" && (
            <div className="garage-loading">
              {(status.poster || preview?.garage?.posterUrl) && <img src={status.poster ?? preview?.garage?.posterUrl ?? undefined} alt=""
                onError={event => { event.currentTarget.hidden = true; }} />}
              <p role="status">Opening {status.name}…</p>
            </div>
          )}
          {status.kind === "failed" && <GarageFallback poster={status.poster} reason={status.message} />}
          {status.kind === "ready" && (supportsWebGL ? (
            <ViewerBoundary fallback={<GarageFallback poster={status.poster} reason="The interactive preview could not start." />}>
              <GarageScene model={status.model} reset={resetCamera} frontAxis={status.frontAxis} view={view}
                paint={paint.finish} wheels={wheels.finish} exhaust={exhaust.finish} angelEyesOn={appearance.angelEyesOn} lighting={lighting} />
            </ViewerBoundary>
          ) : <GarageFallback poster={status.poster} />)}
          {photoMode && <button ref={exitPhotoButton} type="button" className="garage-exit-photo"
            onClick={() => setPhotoMode(false)}>Exit photo mode</button>}
        </section>
        {canInspect && (
          <div className="garage-camera-bar" inert={photoMode}>
            {status.frontAxis && (
              <div className="garage-views" role="group" aria-label="Camera views">
                {views.map(option => (
                  <button key={option.id} type="button" aria-pressed={view === option.id} onClick={() => frame(option.id)}>{option.label}</button>
                ))}
              </div>
            )}
            <div className="garage-camera-actions">
              {!buildTarget && <span>Drag to orbit · Scroll or pinch to zoom</span>}
              <button type="button" onClick={() => frame("overview")}>Reset camera</button>
              {buildTarget && (
                <div className="garage-history" role="group" aria-label="Appearance history">
                  <button type="button" aria-keyshortcuts="Control+Z Meta+Z" disabled={!history?.past.length}
                    onClick={() => onBuildChange(buildTarget, { type: "undo" })}>Undo</button>
                  <button type="button" aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z" disabled={!history?.future.length}
                    onClick={() => onBuildChange(buildTarget, { type: "redo" })}>Redo</button>
                  <button type="button" aria-label="Reset appearance" disabled={!hasCustomAppearance(appearance)}
                    onClick={() => onBuildChange(buildTarget, { type: "reset" })}>Reset look</button>
                </div>
              )}
              {!vehicleId && <button type="button" onClick={clear}>Clear model</button>}
            </div>
          </div>
        )}
      </div>
      {canInspect && (status.model.paintMaterials.length > 0 || status.model.wheelMaterials.length > 0 || status.model.exhaustMaterials.length > 0) && (
        <div className="garage-finish-controls" inert={photoMode}>
          {status.model.paintMaterials.length > 0 && (
            <FinishSwatches label="Paint" ariaLabel="Body paint" options={paints} selected={paint}
              onSelect={option => changeAppearance({ paintId: option.id })} />
          )}
          {status.model.wheelMaterials.length > 0 && (
            <FinishSwatches label="Wheels" ariaLabel="Wheel finish" options={wheelFinishes} selected={wheels}
              onSelect={option => changeAppearance({ wheelFinishId: option.id })} />
          )}
          {status.model.exhaustMaterials.length > 0 && (
            <FinishSwatches label="Exhaust" ariaLabel="Exhaust tip finish" options={exhaustFinishes} selected={exhaust}
              onSelect={option => changeAppearance({ exhaustFinishId: option.id })} />
          )}
        </div>
      )}
      {buildTarget && buildStorageFailed && !photoMode && (
        <p className="garage-storage-message" role="status">Storage is unavailable. Changes are kept while this page is open.</p>
      )}
    </section>
  );
}
