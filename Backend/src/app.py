from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import base64
import numpy as np
import cv2
import asyncio
from datetime import datetime

from src.model import detect_ambulance
from src.database import init_db, log_incident, AsyncSessionLocal, IncidentLog
from sqlalchemy import select

app = FastAPI(title="TrafficOps+ Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

@app.on_event("startup")
async def on_startup():
    await init_db()

class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception:
                pass

manager = ConnectionManager()

# Debounce tracker so we log to DB only once per incident burst
last_db_log_time = 0

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    global last_db_log_time
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            img_data = base64.b64decode(data.split(",")[1])
            np_arr = np.frombuffer(img_data, np.uint8)
            frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

            detected = detect_ambulance(frame)

            # Persist incident to DB on detection with a 5s cooldown
            now_ts = datetime.utcnow().timestamp()
            if detected and (now_ts - last_db_log_time > 5.0):
                await log_incident(detected=True, signal="GREEN", junction="Junction Alpha")
                last_db_log_time = now_ts

            # Broadcast detection status to all clients
            await manager.broadcast({"ambulance_detected": detected})
            await asyncio.sleep(0.05)

    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)

@app.get("/logs")
async def get_system_logs():
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(IncidentLog).order_by(IncidentLog.id.desc()).limit(20)
        )
        logs = result.scalars().all()
        return [
            {
                "id": l.id,
                "timestamp": l.timestamp.isoformat(),
                "junction": l.junction_name,
                "detected": l.ambulance_detected,
                "signal": l.signal_status
            }
            for l in logs
        ]

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("src.app:app", host="0.0.0.0", port=8000, reload=True)