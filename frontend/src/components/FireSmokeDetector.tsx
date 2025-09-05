import React, { useRef, useState, useEffect } from "react";

type Detection = {
  box: [number, number, number, number];
  score: number;
  class_id: number;
  class_name: string;
};

type DetectResponse = {
  detections: Detection[];
  width: number;
  height: number;
};

const API_BASE = "http://localhost:8000";

export default function FireSmokeDetector() {
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [result, setResult] = useState<DetectResponse | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !result) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = img.clientWidth;
    canvas.height = img.clientHeight;

    const scaleX = img.clientWidth / result.width;
    const scaleY = img.clientHeight / result.height;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 2;
    ctx.font = "14px sans-serif";
    ctx.strokeStyle = "#00FF00";
    ctx.fillStyle = "rgba(0,0,0,0.6)";

    result.detections.forEach(det => {
      const [x1, y1, x2, y2] = det.box;
      const rx1 = x1 * scaleX;
      const ry1 = y1 * scaleY;
      const rw = (x2 - x1) * scaleX;
      const rh = (y2 - y1) * scaleY;

      ctx.strokeRect(rx1, ry1, rw, rh);
      const label = `${det.class_name} ${(det.score * 100).toFixed(1)}%`;
      const textW = ctx.measureText(label).width + 8;
      const textH = 18;
      ctx.fillRect(rx1, ry1 - textH, textW, textH);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, rx1 + 4, ry1 - 4);
      ctx.fillStyle = "rgba(0,0,0,0.6)";
    });
  }, [result]);

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileUrl(URL.createObjectURL(file));
    setResult(null);

    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE}/detect/image`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      alert("추론 실패");
      return;
    }
    const data: DetectResponse = await res.json();
    setResult(data);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <input type="file" accept="image/*" onChange={onFileChange} />
      <div style={{ position: "relative", width: "min(100%, 900px)" }}>
        {fileUrl && (
          <>
            <img ref={imgRef} src={fileUrl} alt="preview" style={{ width: "100%", height: "auto", display: "block" }} />
            <canvas ref={canvasRef} style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
          </>
        )}
      </div>
      {result && <div>감지 수: <b>{result.detections.length}</b></div>}
    </div>
  );
}
