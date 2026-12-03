import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { VehicleLibrary } from "./features/catalog/VehicleLibrary";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("CarLab application root is missing");

createRoot(root).render(
  <StrictMode>
    <VehicleLibrary />
  </StrictMode>
);
