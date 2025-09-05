# backend/yolo_infer.py
import os, json
from typing import Dict, Any, List
from PIL import Image
import numpy as np
from ultralytics import YOLO

# ---- 설정 ----
MODEL_FORMAT = "pt"  # PT만 사용
DEBUG_NAMES = os.getenv("DEBUG_NAMES", "0") == "1"

# 강제 매핑(표시용 이름) 사용 여부
USE_OVERRIDE_NAMES = True
OVERRIDE_JSON = os.path.join(os.path.dirname(__file__), "class_map.json")

# ID까지 스왑(모델이 예측한 class_id -> 원하는 class_id)할지 여부
USE_ID_REMAP = True  # 필요 없으면 False

# ---- 가중치 로드 ----
_MODEL_PATH = os.path.join(os.path.dirname(__file__), "best.pt")
_model = YOLO(_MODEL_PATH)

# 모델 내부 names (원본)
n = getattr(_model, "names", None)
if isinstance(n, dict):
    _NAMES_MODEL: Dict[int, str] = {int(k): v for k, v in n.items()}
elif n is not None:
    _NAMES_MODEL = {i: v for i, v in enumerate(n)}
else:
    _NAMES_MODEL = {}

# ---- class_map.json 읽기: {"0":"fire","1":"smoke"} 또는 {"fire":0,"smoke":1} 모두 지원 ----
def _load_override_names(path: str):
    try:
        with open(path, "r", encoding="utf-8") as f:
            m = json.load(f)
        # id->name 형태
        if all(str(k).isdigit() for k in m.keys()):
            return {int(k): str(v) for k, v in m.items()}
        # name->id 형태
        else:
            return {int(v): str(k) for k, v in m.items()}
    except Exception:
        return None

_OVERRIDE_NAMES: Dict[int, str] = _load_override_names(OVERRIDE_JSON) if USE_OVERRIDE_NAMES else None

# ---- 최종적으로 사용할 표시용 id->name ----
# 1) override가 있으면 그걸 사용, 없으면 모델 원본 사용
_NAMES: Dict[int, str] = _OVERRIDE_NAMES if (_OVERRIDE_NAMES and USE_OVERRIDE_NAMES) else _NAMES_MODEL

# ---- 선택: ID 스왑 테이블 계산 (모델 id -> 원하는 id) ----
_ID_REMAP: Dict[int, int] = {}
if USE_ID_REMAP and _OVERRIDE_NAMES:
    # name 기준으로 model_id -> desired_id 매핑 구성
    name_to_model = {v: k for k, v in _NAMES_MODEL.items()}
    name_to_desired = {v: k for k, v in _OVERRIDE_NAMES.items()}
    for name, mid in name_to_model.items():
        if name in name_to_desired:
            did = name_to_desired[name]
            if did != mid:
                _ID_REMAP[mid] = did  # 모델이 mid를 예측하면 did로 바꿔준다

if DEBUG_NAMES:
    print(">> LOADED WEIGHTS:", os.path.abspath(_MODEL_PATH))
    print(">> MODEL names   :", _NAMES_MODEL)
    print(">> OVERRIDE names:", _OVERRIDE_NAMES)
    print(">> FINAL names   :", _NAMES)
    print(">> ID_REMAP      :", _ID_REMAP)

def get_class_names() -> Dict[int, str]:
    # /model/info에 '표시용 최종 매핑'을 보여준다
    return _NAMES

def _name_of(idx: int) -> str:
    return _NAMES.get(int(idx), str(int(idx)))

def infer(img: Image.Image) -> List[Dict[str, Any]]:
    r = _model.predict(img, verbose=False)[0]
    outs: List[Dict[str, Any]] = []
    if r.boxes is None:
        return outs

    xyxy = r.boxes.xyxy.cpu().numpy()
    conf = r.boxes.conf.cpu().numpy()
    cls  = r.boxes.cls.cpu().numpy().astype(int)

    for (x1, y1, x2, y2), sc, cid in zip(xyxy, conf, cls):
        # --- ID 스왑 (선택) ---
        mapped_id = _ID_REMAP.get(int(cid), int(cid))  # 모델 id -> 원하는 id
        outs.append({
            "box": [float(x1), float(y1), float(x2), float(y2)],
            "score": float(sc),
            "class_id": int(mapped_id),         # ← 스왑된 id로 반환
            "class_name": _name_of(mapped_id),  # ← 최종 표시용 이름 사용
        })
    return outs
