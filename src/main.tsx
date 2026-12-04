import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { VehicleLibrary } from "./features/catalog/VehicleLibrary";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("CarLab application root is missing");

const params = new URLSearchParams(window.location.search);
const defaultDemo = import.meta.env.VITE_CARLAB_DEMO_DEFAULT === "true" && !params.has("library");
const showDemo = import.meta.env.DEV && (params.has("demo") || defaultDemo);
const LocalGarage = import.meta.env.DEV ? lazy(() => import("./features/demo/LocalGarage")) : null;
if (showDemo) document.title = "CarLab | Local 3D Garage";

createRoot(root).render(
  <StrictMode>
    {showDemo && LocalGarage ? (
      <Suspense fallback={<main><p role="status">Opening the garage…</p></main>}>
        <LocalGarage />
      </Suspense>
    ) : <VehicleLibrary />}
  </StrictMode>
);
