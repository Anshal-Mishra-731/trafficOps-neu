from pathlib import Path
from ultralytics import YOLO
import cv2

model_path = Path(__file__).resolve().parent / "ambulance.pt"
model = YOLO(str(model_path))

def detect_ambulance(frame):
    """
    Run YOLOv8 inference on a single frame.
    Returns True if any detected object is an ambulance.
    """
    results = model.predict(frame, verbose=False)  
    for r in results:
        boxes = r.boxes
        cls = r.boxes.cls  
        names = r.names    
        for c in cls:
            class_name = names[int(c)]
            if class_name.lower() == "ambulance":  
                return True
    return False
