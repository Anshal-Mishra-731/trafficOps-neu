import { useState, useRef, useEffect } from "react";
import VideoPlayer from "../component/VideoPlayer";
import TrafficLight from "../component/TrafficLight";
import SystemLog from "../component/SystemLog";
import { sirenService } from "../services/sirenService";

const MAX_LOGS = 15;

export default function Detection() {
  const [videoFile, setVideoFile] = useState(null);
  const [status, setStatus] = useState("red");
  const [logs, setLogs] = useState([]);
  const [sirenActive, setSirenActive] = useState(false);

  const socketRef = useRef(null);
  const noAmbulanceCount = useRef(0);
  
  // Ref locks to bypass React stale closures in high-frequency WS streams
  const isMutedRef = useRef(false);
  const sirenActiveRef = useRef(false);

  // Debouncing refs
  const lastAmbulanceDetectedLog = useRef(0);
  const lastAmbulanceGoneLog = useRef(0);
  const LOG_COOLDOWN = 5000;

  // Sync ref with state
  const updateSirenState = (active) => {
    sirenActiveRef.current = active;
    setSirenActive(active);
  };

  // 1. Initial fetch from SQLite/Postgres via REST API
  useEffect(() => {
    async function fetchHistoricalLogs() {
      try {
        const res = await fetch("http://localhost:8000/logs");
        if (!res.ok) return;
        const data = await res.json();
        
        const formatted = data.map((item) => ({
          id: item.id,
          time: new Date(item.timestamp).toLocaleTimeString(),
          message: `${item.junction}: Ambulance detected. Signal prioritized to ${item.signal}`,
        })).slice(0, MAX_LOGS);

        setLogs(formatted);
      } catch (err) {
        console.error("Failed to load initial logs:", err);
      }
    }

    fetchHistoricalLogs();
  }, []);

  // 2. Real-time updates via WebSocket
  useEffect(() => {
    if (!socketRef.current) {
      socketRef.current = new WebSocket("ws://localhost:8000/ws");

      socketRef.current.onopen = () => {
        console.log("WebSocket connected to TrafficOps");
      };

      socketRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.ambulance_detected) {
            setStatus("green");
            noAmbulanceCount.current = 0;

            // Only fire audio if the user hasn't explicitly clicked "Mute"
            if (!isMutedRef.current) {
              if (!sirenService.isActive()) {
                sirenService.startSiren();
              }
              updateSirenState(true);
            }

            const now = Date.now();
            if (now - lastAmbulanceDetectedLog.current > LOG_COOLDOWN) {
              const newEntry = {
                id: now,
                time: new Date().toLocaleTimeString(),
                message: "Junction Alpha: Ambulance detected! Signal set to GREEN. Siren activated.",
              };
              setLogs((prev) => [newEntry, ...prev].slice(0, MAX_LOGS));
              lastAmbulanceDetectedLog.current = now;
            }
          } else {
            noAmbulanceCount.current += 1;

            if (noAmbulanceCount.current >= 4) {
              setStatus("red");

              if (sirenService.isActive()) {
                sirenService.stopSiren();
              }
              updateSirenState(false);

              const now = Date.now();
              if (now - lastAmbulanceGoneLog.current > LOG_COOLDOWN) {
                const newEntry = {
                  id: now,
                  time: new Date().toLocaleTimeString(),
                  message: "Junction Alpha: Intersection cleared. Signal returned to RED.",
                };
                setLogs((prev) => [newEntry, ...prev].slice(0, MAX_LOGS));
                lastAmbulanceGoneLog.current = now;
              }
            }
          }
        } catch (err) {
          console.error("Failed to parse WebSocket message:", err);
        }
      };

      socketRef.current.onerror = (err) => console.error("WebSocket error:", err);
      socketRef.current.onclose = () => console.log("WebSocket closed");
    }

    return () => {
      if (sirenService.isActive()) {
        sirenService.stopSiren();
      }
      updateSirenState(false);
    };
  }, []);

  // Direct toggle button handler
  const handleToggleSiren = () => {
    if (sirenActiveRef.current || sirenService.isActive()) {
      // User wants to mute
      sirenService.stopSiren();
      isMutedRef.current = true; // Lock out incoming video frames from re-enabling audio
      updateSirenState(false);
    } else {
      // User wants to test / unmute
      isMutedRef.current = false;
      sirenService.startSiren();
      updateSirenState(true);
    }
  };

  return (
    <div className="font-sans bg-[#f8fafc] min-h-screen pb-8">
      <main className="flex flex-col md:flex-row gap-6 pt-6 px-4 max-w-[1400px] mx-auto">
        {/* Left Panel: Traffic Light & Controls */}
        <section className="bg-white rounded-2xl shadow-sm p-6 flex flex-col sm:flex-row gap-6 border border-[#f1f5f9] flex-1 min-w-0">
          <div className="flex flex-col items-center min-w-[140px] bg-[#f8fafc] rounded-xl p-4 border border-[#e2e8f0]">
            <TrafficLight status={status} />
            <div className="text-sm text-[#64748b] mt-2 font-medium">Signal status</div>
          </div>

          <div className="flex flex-col gap-3 min-w-[200px] w-full flex-1">
            <div className="font-semibold text-lg text-[#1e293b]">Controls</div>
            <button
              onClick={handleToggleSiren}
              className={`p-3 rounded-lg text-sm font-semibold border transition-all duration-200 cursor-pointer shadow-sm ${
                sirenActive
                  ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                  : "bg-slate-900 text-white border-slate-900 hover:bg-slate-800"
              }`}
            >
              {sirenActive ? "🔇 Mute Siren" : "🚨 Test Siren"}
            </button>
            <div className="text-xs text-[#64748b] leading-relaxed">
              {sirenActive && <span className="text-red-600 font-bold block mb-1">🚨 Siren Active</span>}
              Upload a video to simulate CCTV detection and trigger route preemption.
            </div>
          </div>
        </section>

        {/* Right Panel: CCTV Feed */}
        <section className="bg-white rounded-2xl shadow-sm p-6 flex flex-col border border-[#f1f5f9] flex-[2] min-w-0">
          <div className="flex items-center justify-between mb-4 font-semibold text-lg text-[#1e293b]">
            <span>CCTV Feed (Junction Alpha)</span>
            <div>
              <label className="bg-[#f8fafc] border border-[#e2e8f0] rounded-lg px-4 py-2 text-sm font-medium cursor-pointer text-[#475569] hover:bg-[#f1f5f9] transition-all inline-block">
                Upload Video
                <input
                  type="file"
                  accept="video/*"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (file) {
                      isMutedRef.current = false; // Reset mute lock for newly uploaded video
                      setVideoFile(URL.createObjectURL(file));
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <div className="bg-[#1a1a1a] rounded-xl w-full max-w-[520px] aspect-video min-h-[140px] flex items-center justify-center text-sm text-[#6b7280] border-2 border-[#374151] overflow-hidden self-center">
            {videoFile ? (
              <VideoPlayer videoFile={videoFile} socket={socketRef.current} />
            ) : (
              <span>Upload a video to simulate the CCTV feed</span>
            )}
          </div>
        </section>
      </main>

      {/* Events Log */}
      <section className="mt-6 mx-4 max-w-[1400px] md:mx-auto bg-white rounded-2xl shadow-sm p-6 border border-[#f1f5f9]">
        <div className="font-semibold text-lg text-[#1e293b] mb-4">System Audit Log (Last 15 Incidents)</div>
        <SystemLog logs={logs} />
      </section>
    </div>
  );
}