import { useEffect, useState } from "react";
import { loadLocalDemoVehicle, loadVehicles, type LocalDemoVehicle, type Vehicle } from "./catalog";

type LibraryState = { status: "loading" } | { status: "failed" } | { status: "ready"; vehicles: Vehicle[] };
const hasConfiguredDemo = import.meta.env.DEV && import.meta.env.VITE_CARLAB_DEMO_DEFAULT === "true";

export function VehicleLibrary() {
  const [state, setState] = useState<LibraryState>({ status: "loading" });
  const [configuredDemo, setConfiguredDemo] = useState<LocalDemoVehicle | null | undefined>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadVehicles(controller.signal).then(
      vehicles => {
        if (!controller.signal.aborted) setState({ status: "ready", vehicles });
      },
      () => {
        if (!controller.signal.aborted) setState({ status: "failed" });
      }
    );
    if (hasConfiguredDemo) {
      loadLocalDemoVehicle(controller.signal).then(vehicle => {
        if (!controller.signal.aborted) setConfiguredDemo(vehicle);
      }, () => {
        if (!controller.signal.aborted) setConfiguredDemo(null);
      });
    }
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt(current => current + 1);
  }

  const localVehicle = hasConfiguredDemo ? configuredDemo : null;
  const registered = state.status === "ready" ? state.vehicles : [];

  return (
    <>
      <header className="masthead">
        <span className="mark" aria-hidden="true" />CarLab
        {import.meta.env.DEV && <a className="masthead-link" href="/?demo">Local 3D garage</a>}
      </header>
      <main>
        <section className="library" aria-labelledby="library-title">
          <h1 id="library-title">Vehicle library</h1>
          {(state.status === "loading" || localVehicle === undefined) && <p role="status">Loading the catalog…</p>}
          {state.status === "failed" && (
            <div role="alert">
              <p>The registered vehicle catalog is unavailable. Check the local API and database.</p>
              <button type="button" onClick={retry}>Retry</button>
            </div>
          )}
          {state.status === "ready" && registered.length === 0 && localVehicle === null && <p>No vehicles have been registered yet.</p>}
          {(localVehicle || registered.length > 0) && (
            <ul className="vehicles">
              {localVehicle && (
                <li className="vehicle-demo">
                  <a href="/?demo">
                    {localVehicle.hasPoster && <img src="/__carlab_demo/poster" alt="" onError={event => { event.currentTarget.hidden = true; }} />}
                    <strong>{localVehicle.displayName}</strong>
                    <span>Open 3D garage <span aria-hidden="true">↗</span></span>
                  </a>
                </li>
              )}
              {registered.map(vehicle => (
                <li key={vehicle.id}>
                  <strong>{vehicle.displayName}</strong>
                  <span>{vehicle.generationCode} · {vehicle.hasBaseAsset ? "Base asset registered" : "Catalog entry"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
