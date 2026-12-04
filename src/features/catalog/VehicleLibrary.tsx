import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type MouseEventHandler } from "react";
import { searchVehicles, type Vehicle } from "./catalog";

export type LibraryState = { status: "loading" } | { status: "failed" } | { status: "ready"; vehicles: Vehicle[] };

export function VehicleLibrary({ state, currentId, onNavigate, onRetry }: {
  state: LibraryState; currentId: string | null; onNavigate: MouseEventHandler<HTMLAnchorElement>; onRetry: () => void;
}) {
  const library = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !library.current?.contains(event.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [open]);

  function close(restoreFocus = false) {
    setOpen(false);
    setQuery("");
    if (restoreFocus) trigger.current?.focus();
  }

  function selectVehicle(event: MouseEvent<HTMLAnchorElement>) {
    onNavigate(event);
    if (event.defaultPrevented) close(true);
  }

  function handleSearchKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || (event.key !== "Enter" && event.key !== "ArrowDown")) return;
    const first = list.current?.querySelector<HTMLAnchorElement>("a[href]");
    if (!first) return;
    event.preventDefault();
    if (event.key === "Enter") first.click();
    else first.focus();
  }

  const matches = open && state.status === "ready" ? searchVehicles(state.vehicles, query) : [];

  return (
    <nav className="vehicle-library" ref={library} aria-label="Vehicle library"
      onKeyDown={event => {
        if (open && event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          close(true);
        }
      }}
      onBlur={event => {
        if (open && event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) close();
      }}>
      <button className="library-trigger" ref={trigger} type="button" aria-expanded={open} aria-controls="vehicle-library-panel"
        onClick={() => open ? close() : setOpen(true)}>Vehicle library</button>
      <div id="vehicle-library-panel" className="library-panel" hidden={!open}>
        {open && <>
          <input ref={search} type="search" aria-label="Search vehicles" placeholder="Search make, model or generation"
            value={query} autoComplete="off" onChange={event => setQuery(event.currentTarget.value)} onKeyDown={handleSearchKeys} />
          {state.status === "loading" && <p role="status">Loading vehicles…</p>}
          {state.status === "failed" && (
            <div className="library-error" role="alert">
              <p>Vehicle catalog unavailable.</p>
              <button type="button" onClick={onRetry}>Retry</button>
            </div>
          )}
          {state.status === "ready" && (matches.length > 0 ? (
            <ul className="vehicle-list" ref={list} aria-label="Vehicles">
              {matches.map(vehicle => (
                <li key={vehicle.id}>
                  {vehicle.garage ? (
                    <a className="vehicle-link" href={`/?vehicle=${encodeURIComponent(vehicle.id)}`} onClick={selectVehicle}
                      aria-current={currentId === vehicle.id ? "page" : undefined}>
                      <div className="vehicle-thumbnail" aria-hidden="true">
                        {vehicle.garage.posterUrl && <img src={vehicle.garage.posterUrl} alt="" loading="lazy"
                          onError={event => { event.currentTarget.hidden = true; }} />}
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
          ) : <p role="status">{state.vehicles.length ? "No matching vehicles." : "No vehicles registered."}</p>)}
        </>}
      </div>
    </nav>
  );
}
