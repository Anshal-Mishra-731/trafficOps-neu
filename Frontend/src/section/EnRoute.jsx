import React, { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Polyline, Marker, Popup, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { sirenService } from "../services/sirenService";

// Marker Builders
const createSvgIcon = (svgString, size = [32, 32], anchor = [16, 16]) =>
  L.divIcon({
    className: "custom-leaflet-icon",
    html: `<div class="drop-shadow-md flex items-center justify-center">${svgString}</div>`,
    iconSize: size,
    iconAnchor: anchor,
  });

const hospitalIcon = createSvgIcon(`
  <div class="bg-red-600 text-white rounded-lg p-1.5 shadow-md border-2 border-white flex items-center justify-center w-8 h-8">
    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4"/></svg>
  </div>
`);

const cameraIcon = createSvgIcon(`
  <div class="bg-slate-800 text-white rounded-md p-1 shadow-md border-2 border-white flex items-center justify-center w-8 h-8">
    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
  </div>
`);

const ambulanceMarkerIcon = createSvgIcon(`
  <div class="relative flex items-center justify-center">
    <span class="absolute w-8 h-8 bg-blue-500/40 rounded-full animate-ping"></span>
    <div class="bg-blue-600 text-white rounded-full p-1.5 shadow-lg border-2 border-white flex items-center justify-center w-8 h-8 z-10">
      <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M19 10.5V7a2 2 0 00-2-2H4a2 2 0 00-2 2v10a2 2 0 002 2h1a2 2 0 004 0h6a2 2 0 004 0h1a2 2 0 002-2v-4.5l-3-4zM6 18a1 1 0 110-2 1 1 0 010 2zm10 0a1 1 0 110-2 1 1 0 010 2zM5 8h10v3H5V8zm12 3h2.2l1.8 2.4V14h-4v-3z"/></svg>
    </div>
  </div>
`);

const signalIcon = (state, id) =>
  createSvgIcon(`
    <div class="flex flex-col items-center bg-white border border-slate-300 px-1 py-1 rounded shadow-md">
      <div class="w-3 h-3 rounded-full mb-0.5 transition-colors duration-300 ${state === "green" ? "bg-emerald-500 shadow-[0_0_8px_#10b981]" : "bg-red-500 shadow-[0_0_8px_#ef4444]"}"></div>
      <span class="text-[9px] font-bold text-slate-700">#${id}</span>
    </div>
  `, [26, 34], [13, 17]);

// Math Helpers
function haversine(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const c = 2 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2));
  return R * c;
}

function cumulativeDistances(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) cum[i] = cum[i - 1] + haversine(coords[i - 1], coords[i]);
  return cum;
}

function interpolateAtDistance(coords, cum, D) {
  if (!coords.length) return null;
  const total = cum[cum.length - 1];
  if (D <= 0) return coords[0];
  if (D >= total) return coords[coords.length - 1];
  let i = 0;
  while (i < cum.length - 1 && cum[i + 1] < D) i++;
  const segStart = coords[i];
  const segEnd = coords[i + 1];
  const t = (D - cum[i]) / (cum[i + 1] - cum[i]);
  return { lat: segStart.lat + (segEnd.lat - segStart.lat) * t, lng: segStart.lng + (segEnd.lng - segStart.lng) * t };
}

async function fetchOSRMRoute(start, end) {
  const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    return data.routes?.[0]?.geometry?.coordinates?.map(([lng, lat]) => ({ lat, lng })) || [];
  } catch (e) {
    console.error("OSRM Error:", e);
    return [];
  }
}

function MapController({ coords }) {
  const map = useMap();
  useEffect(() => {
    setTimeout(() => map.invalidateSize(), 150);
    if (coords && coords.length > 1) {
      const bounds = L.latLngBounds(coords.map((c) => [c.lat, c.lng]));
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [coords, map]);
  return null;
}

export default function EnRoute() {
  const originNode = { lat: 18.5314, lng: 73.8552 }; // Sancheti Chowk
  const targetNode = { lat: 18.5363, lng: 73.8732 }; // Ruby Hall Clinic

  const SIM_SPEED_MPS = 50; 
  const PREEMPTION_WINDOW_SEC = 10;
  const CLEARANCE_MARGIN_M = 80;

  const [route, setRoute] = useState([]);
  const [routeDistances, setRouteDistances] = useState([]);
  const [totalDistance, setTotalDistance] = useState(0);
  
  const [signals, setSignals] = useState([]);
  const [ambulancePos, setAmbulancePos] = useState(null);
  const [systemState, setSystemState] = useState("Awaiting Detection");
  const [telemetry, setTelemetry] = useState({ eta: "--", nextId: "--", dist: "0" });
  const [toasts, setToasts] = useState([]);
  const [sirenActive, setSirenActive] = useState(false);

  const animFrameRef = useRef(null);
  const isRunningRef = useRef(false);

  const addToast = (title, message, type = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => removeToast(id), 5000);
  };

  const removeToast = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

  useEffect(() => {
    (async () => {
      const coords = await fetchOSRMRoute(originNode, targetNode);
      if (coords.length > 0) {
        setRoute(coords);
        const cumDist = cumulativeDistances(coords);
        const total = cumDist[cumDist.length - 1];
        setRouteDistances(cumDist);
        setTotalDistance(total);

        setSignals([
          { id: 101, dist: total * 0.3, state: "red", pos: interpolateAtDistance(coords, cumDist, total * 0.3) },
          { id: 102, dist: total * 0.6, state: "red", pos: interpolateAtDistance(coords, cumDist, total * 0.6) },
          { id: 103, dist: total * 0.85, state: "red", pos: interpolateAtDistance(coords, cumDist, total * 0.85) },
        ]);
      }
    })();
  }, []);

  const toggleSiren = () => {
    if (sirenService.isActive() || sirenActive) {
      sirenService.stopSiren();
      setSirenActive(false);
    } else {
      sirenService.startSiren();
      setSirenActive(true);
    }
  };

  const startPredictiveRouting = () => {
    if (isRunningRef.current || route.length === 0) return;
    isRunningRef.current = true;
    setSystemState("Corridor Active");
    addToast("Camera Trigger Received", "Ambulance identified at Junction Alpha. Green corridor engaged.", "warning");

    // Start siren on route deployment
    if (!sirenService.isActive()) {
      sirenService.startSiren();
      setSirenActive(true);
    }

    let currentDistMeters = 0;
    let lastTime = performance.now();

    const updatePhysics = (now) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      currentDistMeters += SIM_SPEED_MPS * dt;

      if (currentDistMeters >= totalDistance) {
        setAmbulancePos(route[route.length - 1]);
        setSystemState("Arrival Completed");
        setTelemetry({ eta: "0.0", nextId: "Reached", dist: Math.floor(totalDistance) });
        addToast("Corridor Closed", "Ambulance arrived at Ruby Hall Clinic. Restoring cycles.", "success");
        setSignals((prev) => prev.map(s => ({ ...s, state: "red" })));
        
        // Stop siren upon arrival
        if (sirenService.isActive()) {
          sirenService.stopSiren();
          setSirenActive(false);
        }
        
        isRunningRef.current = false;
        return;
      }

      setAmbulancePos(interpolateAtDistance(route, routeDistances, currentDistMeters));

      setSignals((prev) => {
        const nextSignals = prev.map((sig) => {
          const distanceToSignal = sig.dist - currentDistMeters;
          const tta = distanceToSignal / SIM_SPEED_MPS;

          if (tta > 0 && tta <= PREEMPTION_WINDOW_SEC) {
            return { ...sig, state: "green" };
          } else if (distanceToSignal <= 0 && distanceToSignal > -CLEARANCE_MARGIN_M) {
            return { ...sig, state: "green" };
          }
          return { ...sig, state: "red" };
        });

        const nextSig = nextSignals.find((s) => s.dist > currentDistMeters);
        setTelemetry({
          eta: nextSig ? ((nextSig.dist - currentDistMeters) / SIM_SPEED_MPS).toFixed(1) : ((totalDistance - currentDistMeters) / SIM_SPEED_MPS).toFixed(1),
          nextId: nextSig ? `Node #${nextSig.id}` : "Ruby Hall Clinic",
          dist: Math.floor(currentDistMeters)
        });

        return nextSignals;
      });

      animFrameRef.current = requestAnimationFrame(updatePhysics);
    };

    animFrameRef.current = requestAnimationFrame(updatePhysics);
  };

  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8000/ws");
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.ambulance_detected && !isRunningRef.current) {
          startPredictiveRouting();
        }
      } catch (err) {
        console.error("WS error:", err);
      }
    };
    return () => {
      ws.close();
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (sirenService.isActive()) {
        sirenService.stopSiren();
      }
    };
  }, [route]); 

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans p-6">
      {/* Toast Notification Container */}
      <div className="fixed top-20 right-6 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className={`pointer-events-auto flex items-start justify-between p-4 rounded-xl shadow-lg border transition-all ${
            t.type === "warning" ? "bg-amber-50 border-amber-300 text-amber-900" : 
            t.type === "success" ? "bg-emerald-50 border-emerald-300 text-emerald-900" : 
            "bg-white border-slate-200 text-slate-800"
          }`}>
            <div>
              <p className="font-semibold text-xs uppercase tracking-wider">{t.title}</p>
              <p className="text-sm mt-0.5 opacity-90">{t.message}</p>
            </div>
            <button onClick={() => removeToast(t.id)} className="text-lg leading-none opacity-50 hover:opacity-100 ml-3">&times;</button>
          </div>
        ))}
      </div>

      <div className="max-w-7xl mx-auto">
        <div className="mb-4">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">TrafficOps – Dynamic Green Corridor</h1>
          <p className="text-sm text-slate-500 mt-0.5">Automated signal preemption corridor from <b>Sancheti Chowk</b> to <b>Ruby Hall Clinic</b>.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map Viewport Card */}
          <div className="lg:col-span-2 h-[72vh] rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-white relative">
            <MapContainer 
              center={[18.533, 73.864]} 
              zoom={14} 
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer 
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" 
                attribution="&copy; OpenStreetMap contributors" 
              />
              <MapController coords={route} />

              {route.length > 0 && <Polyline positions={route.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#2563eb", weight: 6, opacity: 0.85 }} />}

              {signals.map((sig) => (
                <Marker key={sig.id} position={[sig.pos.lat, sig.pos.lng]} icon={signalIcon(sig.state, sig.id)}>
                  <Tooltip direction="top" opacity={1} offset={[0, -10]}>Checkpoint {sig.id} ({sig.state.toUpperCase()})</Tooltip>
                </Marker>
              ))}

              <Marker position={[originNode.lat, originNode.lng]} icon={cameraIcon}>
                <Popup className="text-xs"><b>Junction Alpha (Sancheti)</b><br/>YOLO Sensor Trigger</Popup>
              </Marker>
              <Marker position={[targetNode.lat, targetNode.lng]} icon={hospitalIcon}>
                <Popup className="text-xs"><b>Ruby Hall Clinic</b><br/>Trauma Target</Popup>
              </Marker>

              {ambulancePos && <Marker position={[ambulancePos.lat, ambulancePos.lng]} icon={ambulanceMarkerIcon} />}
            </MapContainer>
          </div>

          {/* Telemetry Sidebar Card */}
          <div className="lg:col-span-1 flex flex-col gap-4">
            <div className="rounded-2xl border border-slate-200 p-6 shadow-sm bg-white">
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md ${
                  systemState === "Corridor Active" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
                }`}>
                  {systemState === "Corridor Active" ? "● Corridor Active" : "○ Standby"}
                </span>
                
                {/* Clean inline siren toggle button */}
                <button
                  onClick={toggleSiren}
                  className={`text-xs px-2.5 py-1 rounded-md border font-medium transition-colors cursor-pointer ${
                    sirenActive 
                      ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100" 
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {sirenActive ? "🔇 Mute Siren" : "🚨 Test Siren"}
                </button>
              </div>

              <div className="mt-6 space-y-3 font-mono text-xs">
                <div className="flex justify-between items-center py-2 border-b border-slate-100">
                  <span className="text-slate-500">System State</span>
                  <span className="font-semibold text-slate-800">{systemState}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-100">
                  <span className="text-slate-500">Traversed</span>
                  <span className="font-semibold text-slate-800">{telemetry.dist} m / {Math.floor(totalDistance)} m</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-100">
                  <span className="text-slate-500">Next Intercept</span>
                  <span className="font-semibold text-blue-600">{telemetry.nextId}</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-slate-500">ETA to Intercept</span>
                  <span className="font-bold text-emerald-600 text-base">{telemetry.eta}s</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-6 shadow-sm bg-white text-xs text-slate-600 space-y-2">
              <h3 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Dynamic Preemption Logic</h3>
              <p className="leading-relaxed">
                When an emergency vehicle is detected by YOLO at Junction Alpha, OSRM plots the optimal corridor. The system uses <b>Predictive Speed Tracking</b> to pre-emptively turn downstream signals green within a <b>10-second Time-to-Arrival (TTA)</b> window.
              </p>
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400 font-mono">
                Trigger: WebSocket Broadcast (ws://localhost:8000/ws)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}