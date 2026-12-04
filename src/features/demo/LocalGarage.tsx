import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GarageScene, type GarageLighting } from "./GarageScene";
import { readFrontAxis, type FrontAxis, type GarageView, type PaintFinish } from "./garageControls";
import { readLocalModel, type LocalModel } from "./localModel";
import "./garage.css";

type Selection = { file: File; poster?: string; paintMaterial?: string; frontAxis?: FrontAxis };
type Status = { kind: "empty" } | { kind: "loading"; name: string } | { kind: "failed"; message: string; poster?: string } |
  { kind: "ready"; name: string; model: LocalModel; poster?: string; frontAxis?: FrontAxis };

const views: { id: GarageView; label: string }[] = [
  { id: "overview", label: "Overview" }, { id: "front", label: "Front" },
  { id: "side", label: "Side" }, { id: "rear", label: "Rear" }
];
const lights: { id: GarageLighting; label: string }[] = [
  { id: "day", label: "Day" }, { id: "night", label: "Night" }
];
const paints: { name: string; swatch: string; finish: PaintFinish | null }[] = [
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

const hasDefaultFile = import.meta.env.VITE_CARLAB_DEMO_DEFAULT === "true";
const webgl = document.createElement("canvas").getContext("webgl2");
const supportsWebGL = webgl !== null;
webgl?.getExtension("WEBGL_lose_context")?.loseContext();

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
      const paintMaterial = decodeURIComponent(response.headers.get("X-CarLab-Paint-Material") ?? "") || undefined;
      const frontAxis = readFrontAxis(decodeURIComponent(response.headers.get("X-CarLab-Front-Axis") ?? ""));
      if (controller.signal.aborted || userSelectedFile.current) return;
      setStatus({ kind: "loading", name });
      setSelection({ file, poster, paintMaterial, frontAxis });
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
    const { file, poster, paintMaterial, frontAxis } = selection;
    let active = true;
    let loaded: LocalModel | undefined;
    readLocalModel(file, paintMaterial).then(model => {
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
    setSelection({ file: selected });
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
            {status.frontAxis && (
              <div className="garage-views" role="group" aria-label="Camera views">
                {views.map(option => (
                  <button key={option.id} type="button" onClick={() => frame(option.id)}>{option.label}</button>
                ))}
              </div>
            )}
            {status.model.paintMaterials.length > 0 && (
              <div className="garage-paint" role="group" aria-label="Body paint">
                <span className="garage-paint-label" aria-live="polite">Paint · {paint.name}</span>
                {paints.map(option => (
                  <button key={option.name} type="button" className="garage-swatch" aria-label={`${option.name} paint`}
                    title={option.name} aria-pressed={paint.name === option.name} onClick={() => setPaint(option)}>
                    <span aria-hidden="true" style={{ backgroundColor: option.swatch }} />
                  </button>
                ))}
              </div>
            )}
            <div className="garage-studio">
              <div className="garage-lighting" role="group" aria-label="Studio lighting">
                {lights.map(option => (
                  <button key={option.id} type="button" aria-pressed={lighting === option.id}
                    onClick={() => setLighting(option.id)}>{option.label}</button>
                ))}
              </div>
              <button ref={photoButton} type="button" onClick={() => setPhotoMode(true)}>Photo mode</button>
            </div>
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
                paint={paint.finish} lighting={lighting} />
            </ViewerBoundary>
          ) : <GarageFallback poster={status.poster} />)}
          {photoMode && <button ref={exitPhotoButton} type="button" className="garage-exit-photo"
            onClick={() => setPhotoMode(false)}>Exit photo mode</button>}
        </section>
        <div className="garage-footer" inert={photoMode}>
          {status.kind === "ready" ? (
            <>
              <p role="status">{supportsWebGL ? "Drag to orbit · Scroll or pinch to zoom" : "Rendering preview"}</p>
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
