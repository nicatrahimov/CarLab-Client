import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GarageScene, type GarageLighting } from "./GarageScene";
import { readAngelEyes, readCabinCamera, readFrontAxis, type FrontAxis, type GarageView, type MaterialFinish } from "./garageControls";
import { readLocalModel, type DemoModelOptions, type LocalModel } from "./localModel";
import "./garage.css";

type Selection = { file: File; poster?: string; frontAxis?: FrontAxis; options: DemoModelOptions };
type Status = { kind: "empty" } | { kind: "loading"; name: string } | { kind: "failed"; message: string; poster?: string } |
  { kind: "ready"; name: string; model: LocalModel; poster?: string; frontAxis?: FrontAxis };
type FinishOption = { name: string; swatch: string; finish: MaterialFinish | null };

const views: { id: GarageView; label: string }[] = [
  { id: "overview", label: "Overview" }, { id: "front", label: "Front" },
  { id: "side", label: "Side" }, { id: "rear", label: "Rear" }
];
const lights: { id: GarageLighting; label: string }[] = [
  { id: "day", label: "Day" }, { id: "night", label: "Night" }
];
const paints: FinishOption[] = [
  { name: "Original", swatch: "#eeeeec", finish: null },
  { name: "Graphite", swatch: "#4a515b", finish: {
    color: "#343942", metalness: .56, roughness: .34, clearcoat: .92, clearcoatRoughness: .17, specularIntensity: .9
  } },
  { name: "Steel Blue", swatch: "#275cac", finish: {
    color: "#123d87", metalness: .49, roughness: .31, clearcoat: .95, clearcoatRoughness: .14, specularIntensity: .94
  } },
  { name: "Crimson", swatch: "#ba273e", finish: {
    color: "#a11933", metalness: .36, roughness: .32, clearcoat: .94, clearcoatRoughness: .13, specularIntensity: .93
  } },
  { name: "Sage", swatch: "#597547", finish: {
    color: "#456138", metalness: .42, roughness: .37, clearcoat: .86, clearcoatRoughness: .19, specularIntensity: .88
  } }
];
const wheelFinishes: FinishOption[] = [
  { name: "Original", swatch: "#858789", finish: null },
  { name: "Polished Silver", swatch: "#c7cbd0", finish: {
    color: "#ffffff", metalness: .24, roughness: .22, clearcoat: .62, clearcoatRoughness: .14, specularIntensity: .96
  } },
  { name: "Satin Bronze", swatch: "#b67c47", finish: {
    color: "#eda460", metalness: .46, roughness: .36, clearcoat: .27, clearcoatRoughness: .27, specularIntensity: .88
  } },
  { name: "Gunmetal", swatch: "#555e68", finish: {
    color: "#636c79", metalness: .58, roughness: .35, clearcoat: .32, clearcoatRoughness: .24, specularIntensity: .9
  } },
  { name: "Satin Black", swatch: "#292a2d", finish: {
    color: "#323235", metalness: .14, roughness: .46, clearcoat: .23, clearcoatRoughness: .32, specularIntensity: .86
  } }
];
const exhaustFinishes: FinishOption[] = [
  { name: "Original", swatch: "#86878b", finish: null },
  { name: "Polished Chrome", swatch: "#d2d7e2", finish: {
    color: "#ffffff", metalness: .76, roughness: .18, clearcoat: .65, clearcoatRoughness: .14, specularIntensity: .98
  } },
  { name: "Brushed Titanium", swatch: "#a99c92", finish: {
    color: "#cbb39e", metalness: .45, roughness: .35, clearcoat: .15, clearcoatRoughness: .26, specularIntensity: .84
  } },
  { name: "Black", swatch: "#2d2e31", finish: {
    color: "#3e3f43", metalness: .24, roughness: .42, clearcoat: .16, clearcoatRoughness: .3, specularIntensity: .82
  } }
];

const hasDefaultFile = import.meta.env.VITE_CARLAB_DEMO_DEFAULT === "true";
const webgl = document.createElement("canvas").getContext("webgl2");
const supportsWebGL = webgl !== null;
webgl?.getExtension("WEBGL_lose_context")?.loseContext();

function FinishSwatches({ label, ariaLabel, options, selected, onSelect }: {
  label: string; ariaLabel: string; options: FinishOption[]; selected: FinishOption; onSelect: (option: FinishOption) => void;
}) {
  return (
    <div className="garage-finishes" role="group" aria-label={ariaLabel}>
      <span className="garage-finish-label" aria-live="polite">{label} · {selected.name}</span>
      <div className="garage-finish-options">
        {options.map(option => (
          <button key={option.name} type="button" className="garage-swatch" aria-label={`${option.name} ${ariaLabel.toLowerCase()}`}
            title={option.name} aria-pressed={selected === option} onClick={() => onSelect(option)}>
            <span aria-hidden="true" style={{ backgroundColor: option.swatch }} />
          </button>
        ))}
      </div>
    </div>
  );
}

function GarageFallback({ poster }: { poster?: string }) {
  return poster ? (
    <figure className="garage-poster">
      <img src={poster} alt="Rendered preview of the selected vehicle" />
      <figcaption>Static preview · Interactive viewing requires WebGL2</figcaption>
    </figure>
  ) : <p className="garage-message" role="alert">3D preview requires WebGL2. Try a browser with hardware acceleration.</p>;
}

class ViewerBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function LocalGarage() {
  const fileInput = useRef<HTMLInputElement>(null);
  const photoButton = useRef<HTMLButtonElement>(null);
  const exitPhotoButton = useRef<HTMLButtonElement>(null);
  const restorePhotoFocus = useRef(false);
  const userSelectedFile = useRef(false);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [status, setStatus] = useState<Status>(hasDefaultFile ? { kind: "loading", name: "the demo model" } : { kind: "empty" });
  const [resetCamera, setResetCamera] = useState(0);
  const [view, setView] = useState<GarageView>("overview");
  const [paint, setPaint] = useState(paints[0]);
  const [wheels, setWheels] = useState(wheelFinishes[0]);
  const [exhaust, setExhaust] = useState(exhaustFinishes[0]);
  const [angelEyesOn, setAngelEyesOn] = useState(false);
  const [lighting, setLighting] = useState<GarageLighting>("day");
  const [photoMode, setPhotoMode] = useState(false);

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
  }, [photoMode]);

  useEffect(() => {
    if (!hasDefaultFile) return;
    const controller = new AbortController();
    async function openDefault() {
      const response = await fetch("/__carlab_demo/model", { signal: controller.signal });
      if (!response.ok) throw new Error("The configured demo file is unavailable. Select a local GLB to continue.");
      const name = decodeURIComponent(response.headers.get("X-CarLab-File-Name") ?? "demo.glb");
      const file = new File([await response.blob()], name, { type: "model/gltf-binary" });
      const poster = response.headers.get("X-CarLab-Has-Poster") === "1" ? "/__carlab_demo/poster" : undefined;
      const readHeader = (name: string) => decodeURIComponent(response.headers.get(name) ?? "");
      const frontAxis = readFrontAxis(readHeader("X-CarLab-Front-Axis"));
      const options: DemoModelOptions = {
        paintMaterial: readHeader("X-CarLab-Paint-Material"), wheelMaterial: readHeader("X-CarLab-Wheel-Material"),
        exhaustNode: readHeader("X-CarLab-Exhaust-Node"), cabinCamera: readCabinCamera(readHeader("X-CarLab-Cabin-Camera")),
        angelEyes: readAngelEyes(readHeader("X-CarLab-Angel-Eyes"))
      };
      if (controller.signal.aborted || userSelectedFile.current) return;
      setStatus({ kind: "loading", name });
      setSelection({ file, poster, options, frontAxis });
    }
    openDefault().catch((error: unknown) => {
      if (!controller.signal.aborted && !userSelectedFile.current) {
        setStatus({ kind: "failed", message: error instanceof Error ? error.message : "The demo file could not be opened." });
      }
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selection) return;
    const { file, poster, options, frontAxis } = selection;
    let active = true;
    let loaded: LocalModel | undefined;
    readLocalModel(file, options).then(model => {
      if (!active) {
        model.dispose();
        return;
      }
      loaded = model;
      setStatus({ kind: "ready", name: file.name, model, poster, frontAxis });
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
    userSelectedFile.current = true;
    setPhotoMode(false);
    setStatus({ kind: "loading", name: selected.name });
    setView("overview");
    setPaint(paints[0]);
    setWheels(wheelFinishes[0]);
    setExhaust(exhaustFinishes[0]);
    setAngelEyesOn(false);
    setSelection({ file: selected, options: {} });
  }

  function frame(next: GarageView) {
    setView(next);
    setResetCamera(count => count + 1);
  }

  function clear() {
    userSelectedFile.current = true;
    setSelection(null);
    setStatus({ kind: "empty" });
  }

  return (
    <>
      <header className="masthead" inert={photoMode}>
        <span className="mark" aria-hidden="true" />CarLab
        <a className="masthead-link" href="/?library">Vehicle library</a>
      </header>
      <main className="garage">
        <section className="garage-heading" aria-labelledby="garage-title" inert={photoMode}>
          <div>
            <h1 id="garage-title">{status.kind === "ready" ? status.name.replace(/\.glb$/i, "") : "Local 3D garage"}</h1>
            <p>{status.kind === "ready" ? "Local vehicle preview" : "Open a vehicle GLB from your device."}</p>
          </div>
          <button type="button" onClick={() => fileInput.current?.click()}>{selection ? "Replace GLB" : "Open GLB"}</button>
          <input ref={fileInput} type="file" hidden accept=".glb,model/gltf-binary" aria-label="Vehicle GLB file"
            onChange={event => {
              const selected = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (selected) open(selected);
            }} />
        </section>
        {status.kind === "ready" && supportsWebGL && (
          <div className="garage-controls" inert={photoMode}>
            {(status.frontAxis || status.model.cabinCamera) && (
              <div className="garage-views" role="group" aria-label="Camera views">
                {(status.frontAxis ? views : views.slice(0, 1)).map(option => (
                  <button key={option.id} type="button" onClick={() => frame(option.id)}>{option.label}</button>
                ))}
                {status.model.cabinCamera && <button type="button" onClick={() => frame("interior")}>Interior</button>}
              </div>
            )}
            <div className="garage-studio">
              <div className="garage-lighting" role="group" aria-label="Studio lighting">
                {lights.map(option => (
                  <button key={option.id} type="button" aria-pressed={lighting === option.id}
                    onClick={() => setLighting(option.id)}>{option.label}</button>
                ))}
              </div>
              {status.model.angelEyes && <button type="button" aria-pressed={angelEyesOn}
                onClick={() => setAngelEyesOn(on => !on)}>Angel eyes</button>}
              <button ref={photoButton} type="button" onClick={() => setPhotoMode(true)}>Photo mode</button>
            </div>
            {(status.model.paintMaterials.length > 0 || status.model.wheelMaterials.length > 0 || status.model.exhaustMaterials.length > 0) && (
              <div className="garage-finish-controls">
                {status.model.paintMaterials.length > 0 && (
                  <FinishSwatches label="Paint" ariaLabel="Body paint" options={paints} selected={paint} onSelect={setPaint} />
                )}
                {status.model.wheelMaterials.length > 0 && (
                  <FinishSwatches label="Wheels" ariaLabel="Wheel finish" options={wheelFinishes} selected={wheels} onSelect={setWheels} />
                )}
                {status.model.exhaustMaterials.length > 0 && (
                  <FinishSwatches label="Exhaust" ariaLabel="Exhaust tip finish" options={exhaustFinishes} selected={exhaust} onSelect={setExhaust} />
                )}
              </div>
            )}
          </div>
        )}
        <section className={photoMode ? "garage-viewport garage-viewport--photo" : "garage-viewport"}
          aria-label={photoMode ? "Vehicle photo mode" : "Vehicle preview"} onDragOver={event => event.preventDefault()}
          onDrop={event => {
            event.preventDefault();
            const selected = event.dataTransfer.files[0];
            if (selected) open(selected);
          }}>
          {status.kind === "empty" && (
            <div className="garage-message"><strong>Drop a GLB here</strong><span>Geometry and textures must be inside the file.</span></div>
          )}
          {status.kind === "loading" && <p className="garage-message" role="status">Opening {status.name}…</p>}
          {status.kind === "failed" && (status.poster ? <GarageFallback poster={status.poster} /> :
            <p className="garage-message" role="alert">{status.message}</p>)}
          {status.kind === "ready" && (supportsWebGL ? (
            <ViewerBoundary fallback={<GarageFallback poster={status.poster} />}>
              <GarageScene model={status.model} reset={resetCamera} frontAxis={status.frontAxis} view={view}
                paint={paint.finish} wheels={wheels.finish} exhaust={exhaust.finish} angelEyesOn={angelEyesOn} lighting={lighting} />
            </ViewerBoundary>
          ) : <GarageFallback poster={status.poster} />)}
          {photoMode && <button ref={exitPhotoButton} type="button" className="garage-exit-photo"
            onClick={() => setPhotoMode(false)}>Exit photo mode</button>}
        </section>
        <div className="garage-footer" inert={photoMode}>
          {status.kind === "ready" ? (
            <>
              <p role="status">{supportsWebGL ? (view === "interior" ? "Drag or use the arrow keys to look around" :
                "Drag to orbit · Scroll or pinch to zoom") : "Rendering preview"}</p>
              <div className="garage-actions">
                {supportsWebGL && <button type="button" onClick={() => frame("overview")}>Reset camera</button>}
                <button type="button" onClick={clear}>Clear model</button>
              </div>
            </>
          ) : <p>Files stay on your device.</p>}
        </div>
      </main>
    </>
  );
}
