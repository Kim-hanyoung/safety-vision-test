import io, base64
from typing import List
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image
from yolo_infer import infer
from yolo_infer import get_class_names, MODEL_FORMAT

app = FastAPI(title="Fire/Smoke Detection API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173",
                   "http://localhost:3000",
                   "http://127.0.0.1:5173",
                   f"http://<PC_IP>:5173",
                   "https://*.ngrok-free.app",  # ngrok로 https 접근
                   ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class Detection(BaseModel):
    box: List[float]
    score: float
    class_id: int
    class_name: str

class DetectResponse(BaseModel):
    detections: List[Detection]
    width: int
    height: int

class Base64Image(BaseModel):
    image_base64: str

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/model/info")
def model_info():
    return {"format": MODEL_FORMAT, "classes": get_class_names()}

@app.post("/detect/image", response_model=DetectResponse)
async def detect_image(file: UploadFile = File(...)):
    try:
        content = await file.read()
        img = Image.open(io.BytesIO(content)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid image file")
    detections = infer(img)
    w, h = img.size
    return {"detections": detections, "width": w, "height": h}

@app.post("/detect/base64", response_model=DetectResponse)
async def detect_base64(payload: Base64Image):
    data = payload.image_base64
    if "," in data:
        data = data.split(",", 1)[1]
    try:
        img_bytes = base64.b64decode(data)
        img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 image")
    detections = infer(img)
    w, h = img.size
    return {"detections": detections, "width": w, "height": h}
