import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./index.css";
import "./review.css";
import "./themes.css";
import "./poc/poc.css";
import "./production.css";
import {
  applyTheme,
  getTheme,
  applyAccessibility,
  getAccessibility,
} from "./theme.js";

const RootApp =
  import.meta.env.MODE === "ux-review"
    ? React.lazy(() => import("./poc/ReviewApp.jsx"))
    : App;

applyTheme(getTheme());
applyAccessibility(getAccessibility());

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <React.Suspense fallback={<p role="status">Opening GTA Intel…</p>}>
        <RootApp />
      </React.Suspense>
    </BrowserRouter>
  </React.StrictMode>,
);
