import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GarageWorkspace } from "./GarageWorkspace";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("CarLab application root is missing");

document.title = "CarLab | Garage";

createRoot(root).render(
  <StrictMode>
    <GarageWorkspace />
  </StrictMode>
);
