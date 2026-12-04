import { useEffect, useState } from "react";
import { loadVehicles, type Vehicle } from "./catalog";

type LibraryState = { status: "loading" } | { status: "failed" } | { status: "ready"; vehicles: Vehicle[] };

export function VehicleLibrary() {
  const [state, setState] = useState<LibraryState>({ status: "loading" });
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
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt(current => current + 1);
  }

  return (
    <>
      <header className="masthead">
        <span className="mark" aria-hidden="true" />CarLab
        {import.meta.env.DEV && <a className="masthead-link" href="/?demo">Local 3D garage</a>}
      </header>
      <main>
        <section className="library" aria-labelledby="library-title">
          <h1 id="library-title">Vehicle library</h1>
          {state.status === "loading" && <p role="status">Loading the catalog…</p>}
          {state.status === "failed" && (
            <div role="alert">
              <p>The vehicle library is unavailable. Check the local API and database.</p>
              <button type="button" onClick={retry}>Retry</button>
            </div>
          )}
          {state.status === "ready" && (
            state.vehicles.length === 0
              ? <p>No vehicles have been registered yet.</p>
              : <ul className="vehicles">{state.vehicles.map(vehicle => (
                  <li key={vehicle.id}>
                    <strong>{vehicle.displayName}</strong>
                    <span>{vehicle.generationCode} · {vehicle.hasBaseAsset ? "Base asset registered" : "Catalog entry"}</span>
                  </li>
                ))}</ul>
          )}
        </section>
      </main>
    </>
  );
}
