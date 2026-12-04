import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { VehicleLibrary } from "./features/catalog/VehicleLibrary";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("CarLab application root is missing");

const params = new URLSearchParams(window.location.search);
const demo = import.meta.env.DEV && params.has("demo");
const vehicleId = params.get("vehicle") || (demo ? import.meta.env.VITE_CARLAB_DEFAULT_VEHICLE || null : null);
const showGarage = Boolean(vehicleId) || demo;
const Garage = lazy(() => import("./features/demo/LocalGarage"));
if (showGarage) document.title = vehicleId ? "CarLab | 3D Garage" : "CarLab | Local 3D Garage";

createRoot(root).render(
  <StrictMode>
    {showGarage ? (
      <Suspense fallback={<main><p role="status">Opening the garage…</p></main>}>
        <Garage vehicleId={vehicleId} />
      </Suspense>
    ) : <VehicleLibrary />}
  </StrictMode>
);
