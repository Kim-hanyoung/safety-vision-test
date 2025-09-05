import React, { useEffect, useRef, useState } from "react";

type Detection = {
  box: [number, number, number, number];
  score: number;
  class_id: number;
  class_name: string;
};
type DetectResponse = { detections: Detection[]; width: number; height: number };

// 프록시를 쓰므로 같은 오리진으로 호출
const API_BASE = "";

const COLOR = { fire: "#ff3333", smoke: "#00d0ff", default: "#00ff00" };

export default function LiveFireSmokeDetector() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const captureRef = useRef<HTMLCanvasElement>(document.createElement("canvas"));
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<DetectResponse | null>(null);
  const [inFlight, setInFlight] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  const startCamera = async () => {
    const el = videoRef.current!;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: { ideal: "environment" } },
      audio: false,
    });
    el.srcObject = stream;
    await el.play(); // iOS: playsInline + muted 필요(아래 비디오 태그에 이미 넣음)
  };
  const stopCamera = () => {
    const el = videoRef.current!;
    const s = el.srcObject as MediaStream | null;
    s?.getTracks().forEach(t => t.stop());
    el.srcObject = null;
  };

  // 오버레이 캔버스 크기 동기화
  useEffect(() => {
    const v = videoRef.current, c = overlayRef.current;
    if (!v || !c) return;
    const sync = () => {
      const w = v.clientWidth || v.videoWidth;
      const h = v.clientHeight || v.videoHeight;
      if (w && h) { c.width = w; c.height = h; }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(v);
    return () => ro.disconnect();
  }, []);

  // 결과 그리기
  useEffect(() => {
    const v = videoRef.current, c = overlayRef.current;
    if (!v || !c || !result) return;
    const ctx = c.getContext("2d"); if (!ctx) return;

    const sx = c.width / result.width;
    const sy = c.height / result.height;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.lineWidth = 2; ctx.font = "14px sans-serif";

    for (const det of result.detections) {
      const [x1, y1, x2, y2] = det.box;
      const rx = x1 * sx, ry = y1 * sy;
      const rw = (x2 - x1) * sx, rh = (y2 - y1) * sy;
      const col = COLOR[det.class_name as "fire" | "smoke"] ?? COLOR.default;

      ctx.strokeStyle = col;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.strokeRect(rx, ry, rw, rh);

      const label = `${det.class_name} ${(det.score * 100).toFixed(1)}%`;
      const tw = ctx.measureText(label).width + 8, th = 18;
      ctx.fillRect(rx, Math.max(ry - th, 0), tw, th);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, rx + 4, Math.max(ry - 4, 12));
    }
  }, [result]);

  // 프레임 캡처 → 전송
  const captureAndSend = async () => {
    if (inFlight) return;
    const v = videoRef.current!, cap = captureRef.current!;
    if (!v.videoWidth || !v.videoHeight) return;

    const targetW = 640;
    const s = targetW / v.videoWidth;
    const targetH = Math.round(v.videoHeight * s);
    cap.width = targetW; cap.height = targetH;

    const ctx = cap.getContext("2d")!;
    ctx.drawImage(v, 0, 0, cap.width, cap.height);

    const t0 = performance.now();
    setInFlight(true);
    const dataUrl = cap.toDataURL("image/jpeg", 0.8);
    const res = await fetch(`${API_BASE}/detect/base64`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_base64: dataUrl }),
    }).catch(() => null);
    setInFlight(false);
    if (!res || !res.ok) return;

    const json: DetectResponse = await res.json();
    setLatencyMs(Math.round(performance.now() - t0));
    setResult(json);
  };

  // 루프(2~3 FPS)
  useEffect(() => {
    let timer: number | null = null;
    const run = async () => { if (running) await captureAndSend(); };
    if (running) timer = window.setInterval(run, 400);
    return () => { if (timer) window.clearInterval(timer); };
  }, [running]);

  const onToggle = async () => {
    if (!running) { await startCamera(); setRunning(true); }
    else { setRunning(false); stopCamera(); setResult(null); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <button onClick={onToggle} style={{ padding: "8px 14px" }}>
          {running ? "Stop" : "Start"} Camera
        </button>
        <span>Latency: {latencyMs ?? "-"} ms</span>
        <span>Detections: {result?.detections.length ?? 0}</span>
      </div>

      <div style={{ position: "relative", width: "min(100%, 960px)" }}>
        <video ref={videoRef} muted playsInline
               style={{ width: "100%", height: "auto", display: "block", background: "#000" }}/>
        <canvas ref={overlayRef}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}/>
      </div>
    </div>
  );
}
