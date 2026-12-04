import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { GarageScene } from "./GarageScene";
import { readLocalModel, type LocalModel } from "./localModel";
import "./garage.css";

type Status = { kind: "empty" } | { kind: "loading"; name: string } | { kind: "failed"; message: string } |
  { kind: "ready"; name: string; model: LocalModel };

class ViewerBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    return this.state.failed ? (
      <p className="garage-message" role="alert">The 3D renderer could not start. Try a browser with WebGL2 and hardware acceleration.</p>
    ) : this.props.children;
  }
}

export default function LocalGarage() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "empty" });
  const [resetCamera, setResetCamera] = useState(0);

  useEffect(() => {
    if (!file) return;
    let active = true;
    let loaded: LocalModel | undefined;
    readLocalModel(file).then(model => {
      if (!active) {
        model.dispose();
        return;
      }
      loaded = model;
      setStatus({ kind: "ready", name: file.name, model });
    }, error => {
      if (!active) return;
      const message = error instanceof Error ? error.message : "The selected model could not be opened.";
      setStatus({ kind: "failed", message });
    });
    return () => {
      active = false;
      loaded?.dispose();
    };
  }, [file]);

  function open(selected: File) {
    setStatus({ kind: "loading", name: selected.name });
    setFile(selected);
  }

  function clear() {
    setFile(null);
    setStatus({ kind: "empty" });
  }

  return (
    <>
      <header className="masthead">
        <span className="mark" aria-hidden="true" />CarLab
        <a className="masthead-link" href="/">Vehicle library</a>
      </header>
      <main className="garage">
        <section className="garage-heading" aria-labelledby="garage-title">
          <div>
            <h1 id="garage-title">Local 3D garage</h1>
            <p>Open a vehicle GLB from your device.</p>
          </div>
          <button type="button" onClick={() => fileInput.current?.click()}>{file ? "Replace GLB" : "Open GLB"}</button>
          <input ref={fileInput} type="file" hidden accept=".glb,model/gltf-binary" aria-label="Vehicle GLB file"
            onChange={event => {
              const selected = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (selected) open(selected);
            }} />
        </section>
        <section className="garage-viewport" aria-label="Vehicle preview" onDragOver={event => event.preventDefault()}
          onDrop={event => {
            event.preventDefault();
            const selected = event.dataTransfer.files[0];
            if (selected) open(selected);
          }}>
          {status.kind === "empty" && (
            <div className="garage-message"><strong>Drop a GLB here</strong><span>Geometry and textures must be inside the file.</span></div>
          )}
          {status.kind === "loading" && <p className="garage-message" role="status">Opening {status.name}…</p>}
          {status.kind === "failed" && <p className="garage-message" role="alert">{status.message}</p>}
          {status.kind === "ready" && <ViewerBoundary><GarageScene model={status.model} reset={resetCamera} /></ViewerBoundary>}
        </section>
        <div className="garage-footer">
          {status.kind === "ready" ? (
            <>
              <p role="status"><strong>{status.name}</strong><span>Drag to orbit · Scroll or pinch to zoom</span></p>
              <div className="garage-actions">
                <button type="button" onClick={() => setResetCamera(count => count + 1)}>Reset camera</button>
                <button type="button" onClick={clear}>Clear model</button>
              </div>
            </>
          ) : <p>Files stay on your device.</p>}
        </div>
      </main>
    </>
  );
}
