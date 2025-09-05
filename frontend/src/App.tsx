import React from "react";
import FireSmokeDetector from "./components/FireSmokeDetector";
import LiveFireSmokeDetector from "./components/LiveFireSmokeDetector";

export default function App() {
  return (
    <div style={{ padding: 16 }}>
      <h1>Fire/Smoke Detection (FastAPI + React)</h1>

      <h2>Live Camera</h2>
      <LiveFireSmokeDetector />

      <hr style={{ margin: "24px 0" }} />

      <h2>Image Upload</h2>
      <FireSmokeDetector />
    </div>
  );
}
