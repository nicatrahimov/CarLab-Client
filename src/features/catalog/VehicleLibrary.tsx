import type { MouseEventHandler } from "react";
import type { Vehicle } from "./catalog";

export type LibraryState = { status: "loading" } | { status: "failed" } | { status: "ready"; vehicles: Vehicle[] };

export function VehicleLibrary({ state, currentId, onNavigate, onRetry, inert }: {
  state: LibraryState; currentId: string | null; onNavigate: MouseEventHandler<HTMLAnchorElement>; onRetry: () => void; inert: boolean;
}) {
  return (
    <nav className="vehicle-library" aria-labelledby="library-title" inert={inert}>
      <h2 id="library-title">Vehicle library</h2>
      {state.status === "loading" && <p role="status">Loading vehicles…</p>}
      {state.status === "failed" && (
        <div role="alert">
          <p>Vehicle catalog unavailable.</p>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      )}
      {state.status === "ready" && (state.vehicles.length ? (
        <ul className="vehicle-list">
          {state.vehicles.map(vehicle => (
            <li key={vehicle.id}>
              {vehicle.garage ? (
                <a className="vehicle-link" href={`/?vehicle=${encodeURIComponent(vehicle.id)}`} onClick={onNavigate}
                  aria-current={currentId === vehicle.id ? "page" : undefined}>
                  <div className="vehicle-thumbnail" aria-hidden="true">
                    {vehicle.garage.posterUrl && <img src={vehicle.garage.posterUrl} alt="" onError={event => { event.currentTarget.hidden = true; }} />}
                  </div>
                  <strong>{vehicle.displayName}</strong>
                </a>
              ) : (
                <div className="vehicle-unavailable">
                  <strong>{vehicle.displayName}</strong>
                  <small>3D preview unavailable</small>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : <p>No vehicles registered.</p>)}
    </nav>
  );
}
