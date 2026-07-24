
import { useState, useRef, useEffect } from "react";
import VideoPlayer from "../component/VideoPlayer";
import TrafficLight from "../component/TrafficLight";
import SystemLog from "../component/SystemLog";
import { sendEmergencySMS } from "../services/twilioService";
import { sirenService } from "../services/sirenService";
import "./Dashboard.css";

export default function Detection() {
  const [videoFile, setVideoFile] = useState(null);
  const [status, setStatus] = useState("red");
  const [logs, setLogs] = useState([]);
  const socketRef = useRef(null);
  const noAmbulanceCount = useRef(0);
  const smsAlreadySent = useRef(false);
  const [sirenActive, setSirenActive] = useState(false);
  
  // Log debouncing
  const lastAmbulanceDetectedLog = useRef(0);
  const lastAmbulanceGoneLog = useRef(0);
  const LOG_COOLDOWN = 5000; // 5 seconds cooldown between same-type logs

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
            // Ambulance detected - turn green and reset counter
            setStatus("green");
            noAmbulanceCount.current = 0;
            
            // Start siren if not already playing
            if (!sirenService.isActive()) {
              sirenService.startSiren();
              setSirenActive(true);
            }
            
            // Send SMS only once per ambulance detection session
            if (!smsAlreadySent.current) {
              smsAlreadySent.current = true;
              handleSendEmergencySMS();
            }
            
            // Debounce ambulance detected logs
            const now = Date.now();
            if (now - lastAmbulanceDetectedLog.current > LOG_COOLDOWN) {
              setLogs((prev) => [
                ...prev,
                `${new Date().toLocaleTimeString()}: Ambulance detected! Siren activated.`,
              ]);
              lastAmbulanceDetectedLog.current = now;
            }
          } else {
            // No ambulance - increment counter
            noAmbulanceCount.current += 1;
            console.log(`No ambulance frame count: ${noAmbulanceCount.current}`);
            
            // Only turn red after 4 consecutive frames without ambulance
            if (noAmbulanceCount.current >= 4 && status === "green") {
              setStatus("red");
              smsAlreadySent.current = false; // Reset SMS flag for next detection
              
              // Stop siren when ambulance is no longer detected
              if (sirenService.isActive()) {
                sirenService.stopSiren();
                setSirenActive(false);
              }
              
              // Debounce ambulance gone logs
              const now = Date.now();
              if (now - lastAmbulanceGoneLog.current > LOG_COOLDOWN) {
                setLogs((prev) => [
                  ...prev,
                  `${new Date().toLocaleTimeString()}: No ambulance for 4 consecutive frames. Light turned RED. Siren stopped.`,
                ]);
                lastAmbulanceGoneLog.current = now;
              }
            }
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

    // Cleanup function
    return () => {
      if (sirenService.isActive()) {
        sirenService.stopSiren();
        setSirenActive(false);
      }
    };
  }, [status]);

  // Handle SMS sending
  const handleSendEmergencySMS = async () => {
    try {
      const currentTime = new Date().toLocaleTimeString();
      const location = "Traffic Junction XYZ"; // You can make this dynamic
      const message = `🚨 EMERGENCY ALERT: Ambulance detected at ${location} at ${currentTime}. Traffic lights have been changed to green for priority passage.`;
      
      const result = await sendEmergencySMS(message);
      
      if (result.success) {
        // Add logs for both police and hospital notifications
        setLogs((prev) => [
          ...prev,
          `${currentTime}: SMS sent to Police - Emergency alert dispatched`,
        ]);
        
        // Add a small delay between logs so they appear in sequence
        setTimeout(() => {
          setLogs((prev) => [
            ...prev,
            `${currentTime}: SMS sent to Hospital - Ambulance route notification`,
          ]);
        }, 500);
      } else {
        setLogs((prev) => [
          ...prev,
          `${currentTime}: Failed to send SMS to Police and Hospital`,
        ]);
      }
    } catch (error) {
      console.error('SMS sending error:', error);
      setLogs((prev) => [
        ...prev,
        `${new Date().toLocaleTimeString()}: SMS service error`,
      ]);
    }
  };

  return (
    <div className="dashboard-root">
      <main className="dashboard-main">
        <section className="dashboard-panel dashboard-left">
          <div className="dashboard-trafficlight">
            <TrafficLight status={status} />
            <div className="trafficlight-label">Signal status</div>
          </div>
          <div className="dashboard-controls">
            <div className="controls-title">Controls</div>
            <button 
              className="controls-btn detected" 
              onClick={() => {
                smsAlreadySent.current = false;
                handleSendEmergencySMS();
              }}
            >
              Test SMS Alert
            </button>
            <button 
              className={`controls-btn ${sirenActive ? 'passed' : 'detected'}`}
              onClick={() => {
                if (sirenService.isActive()) {
                  sirenService.stopSiren();
                  setSirenActive(false);
                } else {
                  sirenService.startSiren();
                  setSirenActive(true);
                }
              }}
            >
              {sirenActive ? '🔇 Stop Siren' : '🚨 Test Siren'}
            </button>
            <div className="controls-desc">
              {sirenActive && <span style={{color: 'red'}}>🚨 Siren Active </span>}
              Upload a video to start automatic ambulance detection via WebSocket connection.
            </div>
          </div>
        </section>
        <section className="dashboard-panel dashboard-right">
          <div className="dashboard-cctv-header">
            <span>CCTV Feed</span>
            <div>
              <label className="cctv-btn">
                Upload Video
                <input
                  type="file"
                  accept="video/*"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (file) {
                      setVideoFile(URL.createObjectURL(file));
                      console.log("Video selected:", file.name);
                    }
                  }}
                />
              </label>
            </div>
          </div>
          <div className="dashboard-cctv-feed">
            {videoFile ? (
              <VideoPlayer videoFile={videoFile} socket={socketRef.current} />
            ) : (
              <span>Upload a video to simulate the CCTV feed</span>
            )}
          </div>
        </section>
      </main>
      <section className="dashboard-events">
        <div className="events-title">System Events</div>
        <SystemLog logs={logs} />
      </section>
    </div>
  );
}
