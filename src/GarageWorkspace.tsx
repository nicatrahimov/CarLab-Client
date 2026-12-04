import { lazy, Suspense, useCallback, useEffect, useState, type MouseEvent } from "react";
import { VehicleLibrary, type LibraryState } from "./features/catalog/VehicleLibrary";
import { loadVehicles } from "./features/catalog/catalog";
import { garageBuildKey, updateGarageBuild, type GarageAppearance, type GarageBuild, type GarageBuildTarget } from "./features/demo/garageBuild";
import { loadGarageBuild, saveGarageBuild } from "./features/demo/garageBuildStorage";

const Garage = lazy(() => import("./features/demo/LocalGarage"));
const defaultVehicleId = import.meta.env.DEV ? import.meta.env.VITE_CARLAB_DEFAULT_VEHICLE || null : null;

function readLocation() {
  const query = new URLSearchParams(window.location.search);
  const vehicleId = query.get("vehicle");
  const demo = import.meta.env.DEV && query.has("demo");
  return {
    vehicleId: vehicleId || (demo ? defaultVehicleId : null),
    local: import.meta.env.DEV && !vehicleId && (query.has("local") || (demo && !defaultVehicleId))
  };
}

export function GarageWorkspace() {
  const [route, setRoute] = useState(readLocation);
  const [catalog, setCatalog] = useState<LibraryState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [photoMode, setPhotoMode] = useState(false);
  const [builds, setBuilds] = useState(() => new Map<string, GarageBuild>());
  const [buildStorageFailed, setBuildStorageFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    loadVehicles(controller.signal).then(vehicles => {
      if (!controller.signal.aborted) setCatalog({ status: "ready", vehicles });
    }, () => {
      if (!controller.signal.aborted) setCatalog({ status: "failed" });
    });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    const restoreRoute = () => {
      setRoute(readLocation());
      setPhotoMode(false);
    };
    window.addEventListener("popstate", restoreRoute);
    return () => window.removeEventListener("popstate", restoreRoute);
  }, []);

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const href = event.currentTarget.href;
    if (href === window.location.href) return;
    window.history.pushState(null, "", href);
    setRoute(readLocation());
    setPhotoMode(false);
  }

  function retry() {
    setCatalog({ status: "loading" });
    setAttempt(value => value + 1);
  }

  const restoreBuild = useCallback(async (target: GarageBuildTarget) => {
    try {
      const saved = await loadGarageBuild(target);
      if (saved) {
        const key = garageBuildKey(target);
        setBuilds(current => current.has(key) ? current : new Map(current).set(key, saved));
      }
    } catch {
      setBuildStorageFailed(true);
    }
  }, []);

  function updateBuild(target: GarageBuildTarget, change: Partial<GarageAppearance>) {
    const key = garageBuildKey(target);
    setBuilds(current => new Map(current).set(key, updateGarageBuild(current.get(key), target, change)));
    void saveGarageBuild(target, change).catch(() => setBuildStorageFailed(true));
  }

  const vehicles = catalog.status === "ready" ? catalog.vehicles : [];
  const preferred = vehicles.find(vehicle => vehicle.id === defaultVehicleId && vehicle.garage) ?? vehicles.find(vehicle => vehicle.garage);
  const vehicleId = route.local ? null : route.vehicleId ?? preferred?.id ?? null;
  const preview = vehicles.find(vehicle => vehicle.id === vehicleId);

  return (
    <div className="workspace-shell">
      <header className="masthead" inert={photoMode}>
        <div className="masthead-main">
          <a className="brand" href="/" onClick={navigate}><span className="mark" aria-hidden="true" />CarLab</a>
          <VehicleLibrary state={catalog} currentId={vehicleId} onNavigate={navigate} onRetry={retry} />
        </div>
        {import.meta.env.DEV && <a className="masthead-link" href="/?local" onClick={navigate}
          aria-current={route.local ? "page" : undefined}>Local GLB</a>}
      </header>
      <main className="workspace" aria-label="CarLab garage">
        {vehicleId || route.local ? (
          <Suspense fallback={<div className="workspace-empty" role="status">Opening the garage…</div>}>
            <Garage key={vehicleId ?? "local"} vehicleId={vehicleId} preview={preview} photoMode={photoMode} setPhotoMode={setPhotoMode}
              builds={builds} onLoadBuild={restoreBuild} onBuildChange={updateBuild} buildStorageFailed={buildStorageFailed} />
          </Suspense>
        ) : (
          <section className="workspace-empty">
            <h1>3D garage</h1>
            <p>{catalog.status === "loading" ? "Loading vehicles…" : "A vehicle with a 3D model appears here."}</p>
          </section>
        )}
      </main>
    </div>
  );
}
