import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./shop.css";
import "./radio";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
