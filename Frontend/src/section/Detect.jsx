import { useState, useRef, useEffect } from "react";
import VideoPlayer from "../component/VideoPlayer";
import TrafficLight from "../component/TrafficLight";

export default function Detect() {
  const [videoFile, setVideoFile] = useState(null);
  const [status, setStatus] = useState("red");
  const [logs, setLogs] = useState([]);
  const socketRef = useRef(null);

  // Initialize WebSocket
  useEffect(() => {
    if (!socketRef.current) {
      socketRef.current = new WebSocket("ws://localhost:8000/ws");

      socketRef.current.onopen = () => {
        console.log("WebSocket connected");
      };

      socketRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log("Received from backend:", data);

          if (data.ambulance_detected) {
            setStatus("green");
            setLogs((prev) => [
              ...prev,
              `${new Date().toLocaleTimeString()}: Ambulance detected!`,
            ]);
          } else {
            setStatus("red");
          }
        } catch (err) {
          console.error("Failed to parse WebSocket message:", err);
        }
      };

      socketRef.current.onerror = (err) => {
        console.error("WebSocket error:", err);
      };

      socketRef.current.onclose = () => {
        console.log("WebSocket closed");
      };
    }
  }, []);

  return (
    <div className="min-h-screen bg-white py-10 px-2 sm:px-8 flex flex-col items-center">
      <div className="bg-white rounded-xl shadow-lg max-w-4xl w-full p-8 flex flex-col gap-8 border border-gray-200">
        <h1 className="text-3xl font-bold text-center text-black tracking-tight mb-2" style={{letterSpacing: '0.01em'}}>
          Ambulance Detection Dashboard
        </h1>
        <p className="text-center text-gray-500 mb-4">Monitor traffic and detect ambulances in real time</p>

        <div className="flex flex-col md:flex-row gap-8 items-start justify-center">
          {/* Traffic Light on left */}
          <div className="flex-1 flex flex-col items-center bg-gray-50 rounded-lg shadow p-6 border border-gray-200">
            <h2 className="text-base font-semibold text-black mb-4">Traffic Light Status</h2>
            <TrafficLight status={status} />
          </div>
          {/* Video Player on right, smaller */}
          <div className="flex-1 flex flex-col items-center bg-gray-50 rounded-lg shadow p-6 border border-gray-200">
            <h2 className="text-base font-semibold text-black mb-4">Video Upload & Playback</h2>
            <label className="w-full max-w-xs mb-4">
              <span className="block text-sm font-medium text-black mb-1">Select a video file</span>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => {
                  const file = e.target.files[0];
                  if (file) {
                    setVideoFile(URL.createObjectURL(file));
                    console.log("Video selected:", file.name);
                  }
                }}
                className="block w-full text-sm text-black border border-gray-400 rounded focus:ring-2 focus:ring-black focus:border-black file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-gray-200 file:text-black hover:file:bg-gray-300 transition"
              />
            </label>
            {videoFile && (
              <div className="w-72 h-44 rounded overflow-hidden shadow border border-gray-300 bg-black">
                <VideoPlayer videoFile={videoFile} socket={socketRef.current} />
              </div>
            )}
          </div>
        </div>

        {/* Logs below */}
        <div className="bg-gray-100 border border-gray-300 rounded-lg shadow-inner p-4 h-48 overflow-y-auto mt-2">
          <h2 className="text-md font-semibold text-black mb-2">System Logs</h2>
          <div className="space-y-1">
            {logs.length === 0 ? (
              <p className="text-gray-400 italic">No logs yet.</p>
            ) : (
              logs.map((log, i) => (
                <p key={i} className="text-black text-sm">{log}</p>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
