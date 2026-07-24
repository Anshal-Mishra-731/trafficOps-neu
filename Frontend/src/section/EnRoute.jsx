import React, { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Polyline, Marker, Popup, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css"
import { sendEmergencySMS } from '../services/twilioService.js';
import { sirenService } from "../services/sirenService";

const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

const hospitalIcon = L.divIcon({
  className: "",
  html: `<div style="font-size:32px; line-height:32px">🏥</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const landslideIcon = L.divIcon({
  className: "",
  html: `<div style="font-size:32px; line-height:32px">⚠️</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const ambulanceIcon = L.divIcon({
  className: "",
  html: `<div style="font-size:32px; line-height:32px">🚑</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const signalIcon = (color) =>
  L.divIcon({
    className: "",
    html: `<div style="font-size:24px; line-height:24px">🚦</div><div style="color:${color}; font-weight:bold; font-size:14px; text-align:center;">${color === "green" ? "🟢" : "🔴"}</div>`,
    iconSize: [24, 36],
    iconAnchor: [12, 18],
  });

function haversine(a, b) {
  const R = 6371000; // meters
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const c =
    2 *
    Math.asin(
      Math.sqrt(
        sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon
      )
    );
  return R * c;
}

function cumulativeDistances(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) {
    cum[i] = cum[i - 1] + haversine(coords[i - 1], coords[i]);
  }
  return cum;
}

function interpolateAtDistance(coords, cum, D) {
  if (!coords.length) return null;
  const total = cum[cum.length - 1] ?? 0;
  if (D <= 0) return { lat: coords[0].lat, lng: coords[0].lng };
  if (D >= total) return { lat: coords[coords.length - 1].lat, lng: coords[coords.length - 1].lng };
  let i = 0;
  while (i < cum.length - 1 && cum[i + 1] < D) i++;
  const segStart = coords[i];
  const segEnd = coords[i + 1];
  const segLen = cum[i + 1] - cum[i];
  const t = segLen === 0 ? 0 : (D - cum[i]) / segLen;
  return {
    lat: segStart.lat + (segEnd.lat - segStart.lat) * t,
    lng: segStart.lng + (segEnd.lng - segStart.lng) * t,
  };
}

async function fetchOSRMRoute(start, end) {
  const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson`;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Failed to fetch route");
    const data = await response.json();
    if (data.routes && data.routes.length > 0) {
      const coords = data.routes[0].geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
      return coords;
    }
    return [];
  } catch (e) {
    console.error(e);
    return [];
  }
}

function FitBounds({ coords }) {
  const map = useMap();
  useEffect(() => {
    if (coords && coords.length > 1) {
      const bounds = L.latLngBounds(coords.map((c) => [c.lat, c.lng]));
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [coords, map]);
  return null;
}

function MapEvents({ mapRef }) {
  const map = useMap();
  useEffect(() => {
    mapRef.current = map;
  }, [map, mapRef]);
  return null;
}

// Toast notification component
function Toast({ toast, onRemove }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onRemove(toast.id);
    }, toast.duration || 4000);
    
    return () => clearTimeout(timer);
  }, [toast, onRemove]);

  return (
    <div className={`fixed top-4 right-4 z-[9999] p-4 rounded-lg shadow-lg border-l-4 transform transition-all duration-300 ease-in-out ${
      toast.type === 'warning' 
        ? 'bg-orange-50 border-orange-400 text-orange-800' 
        : toast.type === 'success'
        ? 'bg-green-50 border-green-400 text-green-800'
        : 'bg-blue-50 border-blue-400 text-blue-800'
    }`}>
      <div className="flex items-center space-x-3">
        <div className="flex-shrink-0">
          {toast.type === 'warning' ? (
            <span className="text-2xl">🚨</span>
          ) : toast.type === 'success' ? (
            <span className="text-2xl">✅</span>
          ) : (
            <span className="text-2xl">🔄</span>
          )}
        </div>
        <div className="flex-1">
          <h4 className="font-semibold text-sm">{toast.title}</h4>
          <p className="text-sm mt-1">{toast.message}</p>
        </div>
        <button 
          onClick={() => onRemove(toast.id)}
          className="flex-shrink-0 text-gray-400 hover:text-gray-600"
        >
          <span className="text-lg">×</span>
        </button>
      </div>
    </div>
  );
}

function AmbulanceMarker({ position }) {
  return (
    <Marker position={[position.lat, position.lng]} icon={ambulanceIcon}>
      <Popup><b>Ambulance</b></Popup>
      <Tooltip direction="top" offset={[0, -10]} opacity={1} permanent>
        Moving along route
      </Tooltip>
    </Marker>
  );
}

export default function EnRoute() {
  const phaseRef = useRef("toPickup"); // "toPickup" -> "toHospital"
  const hospitalA = { lat: 18.55, lng: 73.87 };
  const hospitalB = { lat: 18.53, lng: 73.89 };
  const hospitalBNew = { lat: 18.56, lng: 73.91 };
  // Patient pickup point
  const pickupPoint = { lat: 18.55, lng: 73.875 };

  // Ambulance fleet and nearest ambulance state
  const [ambulances, setAmbulances] = useState([]);
  const [nearestAmbulance, setNearestAmbulance] = useState(null);

  const [routeA, setRouteA] = useState([]); // bad route with landslide
  const [landslide, setLandslide] = useState(null);

  const [routeB, setRouteB] = useState([]);
  const [showRouteB, setShowRouteB] = useState(false);
  const [routeBLoading, setRouteBLoading] = useState(false);

  // Ambulance simulation states
  const [ambulancePos, setAmbulancePos] = useState(null);
  const [signals, setSignals] = useState([]); // { position, distance, state: 'red'|'green', waiting: boolean }
  const [currentRoute, setCurrentRoute] = useState([]); // Current route being followed
  const [animationProgress, setAnimationProgress] = useState(0); // Progress from 0 to 1
  const [currentPhase, setCurrentPhase] = useState("idle"); // "idle", "toPickup", "toHospital"
  const [toasts, setToasts] = useState([]); // Toast notifications
  const [patientInfo] = useState({
    name: "John Smith",
    condition: "Cardiac Emergency",
    severity: "Critical",
    eta: "8 minutes"
  });
  const [sirenActive, setSirenActive] = useState(false);
  const animationIntervalRef = useRef(null);
  const signalsRef = useRef([]);
  const mapRef = useRef(null);
  const notificationsSent = useRef({
    hospitalAlert: false,
    signals: new Set()
  });

  // Effect to spawn ambulances near pickup and determine nearest
  useEffect(() => {
    const randOffset = () => (Math.random() - 0.5) * 0.01; // ~1km variation
    const ambs = Array.from({ length: 4 }).map((_, i) => ({
      id: i,
      position: { lat: pickupPoint.lat + randOffset(), lng: pickupPoint.lng + randOffset() },
    }));
    setAmbulances(ambs);
    // Find nearest ambulance
    let nearest = ambs[0];
    let minDist = haversine(ambs[0].position, pickupPoint);
    for (let i = 1; i < ambs.length; i++) {
      const dist = haversine(ambs[i].position, pickupPoint);
      if (dist < minDist) {
        nearest = ambs[i];
        minDist = dist;
      }
    }
    setNearestAmbulance(nearest);
  }, []);

  useEffect(() => {
    (async () => {
      // Fetch Route A (bad route with landslide)
      const coordsA = await fetchOSRMRoute(hospitalA, hospitalB);
      setRouteA(coordsA);
      if (coordsA.length > 0) {
        const cumA = cumulativeDistances(coordsA);
        const totalA = cumA[cumA.length - 1] || 0;
        const landslidePos = interpolateAtDistance(coordsA, cumA, totalA / 2);
        setLandslide(landslidePos);
      }
    })();
  }, []);

  // Toast management functions
  const addToast = (title, message, type = 'warning') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, title, message, type }]);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  };

  // Send emergency notifications
  const sendHospitalAlert = async () => {
    try {
      const message = `🚨 EMERGENCY ALERT: Ambulance en route with patient ${patientInfo.name}. Condition: ${patientInfo.condition} (${patientInfo.severity}). ETA: ${patientInfo.eta}. Please prepare emergency team.`;
      
      // Send SMS to hospital
      await sendEmergencySMS(message);
      
      // Show toast notification
      addToast(
        "Hospital Notified",
        `Emergency team alerted about incoming patient: ${patientInfo.name}`,
        'success'
      );
      
      console.log("Hospital SMS sent:", message);
    } catch (error) {
      console.error("Failed to send hospital alert:", error);
      addToast("Notification Error", "Failed to alert hospital", 'warning');
    }
  };

  const sendPoliceAlert = async (signalNumber) => {
    try {
      const message = `🚨 TRAFFIC CONTROL: Emergency vehicle approaching Signal ${signalNumber}. Please prepare to clear traffic immediately. Critical patient transport in progress.`;
      
      // Send SMS to police/traffic control
      await sendEmergencySMS(message);
      
      console.log(`Police SMS sent for Signal ${signalNumber}:`, message);
    } catch (error) {
      console.error(`Failed to send police alert for Signal ${signalNumber}:`, error);
    }
  };

  const activateSiren = (signalNumber) => {
    try {
      if (!sirenActive) {
        sirenService.startSiren();
        setSirenActive(true);
        
        addToast(
          "Emergency Siren",
          `Siren activated for Signal ${signalNumber} area`,
          'warning'
        );
        
        // Auto-stop siren after 10 seconds
        setTimeout(() => {
          sirenService.stopSiren();
          setSirenActive(false);
        }, 10000);
      }
    } catch (error) {
      console.error("Failed to activate siren:", error);
    }
  };

  useEffect(() => {
    signalsRef.current = signals;
  }, [signals]);

  // Simple animation using setInterval
  useEffect(() => {
    if (currentPhase === "toPickup" || currentPhase === "toHospital") {
      console.log("Starting animation for phase:", currentPhase);
      
      animationIntervalRef.current = setInterval(() => {
        setAnimationProgress(prev => {
          const newProgress = prev + 0.005; // Increment by 0.5% each frame
          
          if (newProgress >= 1) {
            // Phase complete
            if (currentPhase === "toPickup") {
              console.log("Pickup phase complete, switching to hospital");
              setCurrentPhase("toHospital");
              setAnimationProgress(0);
              
              // 🏥 SEND HOSPITAL ALERT when ambulance starts to hospital
              if (!notificationsSent.current.hospital) {
                sendHospitalAlert();
                notificationsSent.current.hospital = true;
              }
              
              // Set up hospital route
              if (routeB.length > 0) {
                setCurrentRoute(routeB);
                
                // Add signals for hospital phase
                const totalLength = routeB.length;
                const signal1Idx = Math.floor(totalLength / 3);
                const signal2Idx = Math.floor((2 * totalLength) / 3);
                
                const hospitalSignals = [
                  {
                    position: routeB[signal1Idx],
                    index: signal1Idx,
                    state: "red",
                    waiting: false,
                    warned: false, // Track if warning has been shown
                    greenedEarly: false, // Track if turned green early
                    passed: false, // Track if ambulance has passed
                  },
                  {
                    position: routeB[signal2Idx],
                    index: signal2Idx,
                    state: "red", 
                    waiting: false,
                    warned: false,
                    greenedEarly: false,
                    passed: false,
                  }
                ];
                setSignals(hospitalSignals);
                console.log("Hospital signals added:", hospitalSignals);
              }
              return 0;
            } else {
              // Animation complete
              console.log("Animation complete!");
              setCurrentPhase("idle");
              clearInterval(animationIntervalRef.current);
              return 1;
            }
          }
          
          // Update ambulance position based on progress
          if (currentRoute.length > 0) {
            const routeIndex = Math.floor(newProgress * (currentRoute.length - 1));
            const nextIndex = Math.min(routeIndex + 1, currentRoute.length - 1);
            const localProgress = (newProgress * (currentRoute.length - 1)) - routeIndex;
            
            // Interpolate between current and next point
            const currentPoint = currentRoute[routeIndex];
            const nextPoint = currentRoute[nextIndex];
            
            const interpolatedPos = {
              lat: currentPoint.lat + (nextPoint.lat - currentPoint.lat) * localProgress,
              lng: currentPoint.lng + (nextPoint.lng - currentPoint.lng) * localProgress,
            };
            
            setAmbulancePos(interpolatedPos);
            console.log(`Phase: ${currentPhase}, Progress: ${(newProgress * 100).toFixed(1)}%`, interpolatedPos);
            
            // Pan map to follow ambulance
            if (mapRef.current) {
              mapRef.current.panTo([interpolatedPos.lat, interpolatedPos.lng]);
            }
            
            // Handle signal interactions during both pickup and hospital phases
            if ((currentPhase === "toPickup" || currentPhase === "toHospital") && signalsRef.current.length > 0) {
              const currentRouteIndex = Math.floor(newProgress * (currentRoute.length - 1));
              
              signalsRef.current.forEach((signal, signalIdx) => {
                const distanceToSignal = Math.abs(currentRouteIndex - signal.index);
                const progressToSignal = signal.index / (currentRoute.length - 1);
                
                // Show warning popup when ambulance is 20% away from signal
                if (!signal.warned && newProgress >= (progressToSignal - 0.2) && newProgress < progressToSignal) {
                  console.log(`🚨 Warning: Ambulance approaching Signal ${signalIdx + 1} during ${currentPhase}`);
                  
                  // 🚔 SEND POLICE ALERT for traffic control
                  const signalNumber = signalIdx + 1;
                  const phaseKey = currentPhase === "toPickup" ? "pickup" : "hospital";
                  if (!notificationsSent.current[`police_${phaseKey}_${signalNumber}`]) {
                    sendPoliceAlert(signalNumber);
                    notificationsSent.current[`police_${phaseKey}_${signalNumber}`] = true;
                  }
                  
                  // 🚨 ACTIVATE SIREN for this signal area
                  if (!notificationsSent.current[`siren_${phaseKey}_${signalNumber}`]) {
                    activateSiren(signalNumber);
                    notificationsSent.current[`siren_${phaseKey}_${signalNumber}`] = true;
                  }
                  
                  // Update signal to show warning
                  setSignals(prev => prev.map((s, idx) => 
                    idx === signalIdx ? { ...s, warned: true } : s
                  ));
                  
                  // Show toast notification
                  addToast(
                    `Signal ${signalIdx + 1} Alert`,
                    `Emergency vehicle approaching! Preparing to clear traffic...`,
                    'warning'
                  );
                }
                
                // Turn signal green when ambulance is 10% away
                if (!signal.greenedEarly && signal.state === "red" && newProgress >= (progressToSignal - 0.1) && newProgress < progressToSignal) {
                  console.log(`🟢 Signal ${signalIdx + 1} turning green for ambulance`);
                  
                  setSignals(prev => prev.map((s, idx) => 
                    idx === signalIdx ? { ...s, state: "green", greenedEarly: true } : s
                  ));
                  
                  // Show success toast
                  addToast(
                    `Signal ${signalIdx + 1} Cleared`,
                    `Traffic signal cleared for emergency vehicle passage`,
                    'success'
                  );
                }
                
                // Turn signal back to red after ambulance passes (10% past the signal)
                if (signal.greenedEarly && signal.state === "green" && newProgress > (progressToSignal + 0.1)) {
                  console.log(`🔴 Signal ${signalIdx + 1} returning to red after ambulance passed`);
                  
                  setSignals(prev => prev.map((s, idx) => 
                    idx === signalIdx ? { ...s, state: "red", passed: true } : s
                  ));
                  
                  // Show notification that signal returned to normal
                  addToast(
                    `Signal ${signalIdx + 1} Reset`,
                    `Traffic signal returned to normal operation`,
                    'info'
                  );
                }
              });
            }
          }
          
          return newProgress;
        });
      }, 50); // Update every 50ms
      
      return () => {
        if (animationIntervalRef.current) {
          clearInterval(animationIntervalRef.current);
        }
      };
    }
  }, [currentPhase, currentRoute, routeB]);

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      if (animationIntervalRef.current) {
        clearInterval(animationIntervalRef.current);
      }
    };
  }, []);

  async function handleStartAmbulance() {
    if (showRouteB) return; // idempotent: do nothing if already started
    if (animationIntervalRef.current) {
      clearInterval(animationIntervalRef.current);
      animationIntervalRef.current = null;
    }
    
    // Reset notification tracking for new journey
    notificationsSent.current = {
      hospital: false
    };
    
    // Find nearest ambulance
    if (!nearestAmbulance) return;
    setRouteBLoading(true);
    
    // Show the final blue route first (from pickup to hospital)
    const coordsToHospital = await fetchOSRMRoute(pickupPoint, hospitalBNew);
    setRouteB(coordsToHospital);
    setShowRouteB(true);
    
    // Phase 1: route nearest ambulance to pickup point
    const coordsToPickup = await fetchOSRMRoute(nearestAmbulance.position, pickupPoint);
    console.log("Route to pickup:", coordsToPickup.length, "points");
    console.log("Route to hospital:", coordsToHospital.length, "points");
    
    if (coordsToPickup.length === 0) {
      setRouteBLoading(false);
      return;
    }
    
    // Add signals for pickup phase
    const pickupRouteLength = coordsToPickup.length;
    if (pickupRouteLength > 10) { // Only add signals if route is long enough
      const pickupSignal1Idx = Math.floor(pickupRouteLength / 3);
      const pickupSignal2Idx = Math.floor((2 * pickupRouteLength) / 3);
      
      const pickupSignals = [
        {
          position: coordsToPickup[pickupSignal1Idx],
          index: pickupSignal1Idx,
          state: "red",
          waiting: false,
          warned: false,
          greenedEarly: false,
          passed: false,
        },
        {
          position: coordsToPickup[pickupSignal2Idx],
          index: pickupSignal2Idx,
          state: "red",
          waiting: false,
          warned: false,
          greenedEarly: false,
          passed: false,
        }
      ];
      setSignals(pickupSignals);
      console.log("Pickup signals added:", pickupSignals);
    } else {
      setSignals([]);
    }
    
    setRouteBLoading(false);
    
    // Set current route and start animation
    setCurrentRoute(coordsToPickup);
    setAmbulancePos(nearestAmbulance.position);
    setAnimationProgress(0);
    setCurrentPhase("toPickup");
    
    console.log("Starting pickup phase from:", nearestAmbulance.position);
  }

  return (
    <div className="min-h-screen w-full bg-slate-50 text-slate-900">
      {/* Toast notifications */}
      <div className="fixed top-4 right-4 z-[9999] space-y-2">
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onRemove={removeToast} />
        ))}
      </div>
      
      <div className="max-w-6xl mx-auto p-4 sm:p-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">TrafficOps – Ambulance Route & Signal Simulation</h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Simulating ambulance route from <b>Hospital A</b> to <b>Hospital B</b>.
        </p>

        <div className="mt-4 grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 h-[70vh] rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
            <MapContainer 
              center={[18.57, 73.88]} 
              zoom={13} 
              className="h-full w-full"
            >
              <MapEvents mapRef={mapRef} />
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution="&copy; OpenStreetMap contributors"
              />

              {/* Show Route A and landslide only if Route B not shown */}
              {!showRouteB && routeA.length > 0 && (
                <>
                  <Polyline
                    positions={routeA.map((p) => [p.lat, p.lng])}
                    pathOptions={{ color: "red", weight: 6, opacity: 0.8, dashArray: "10,10" }}
                  />
                  {landslide && (
                    <Marker position={[landslide.lat, landslide.lng]} icon={landslideIcon}>
                      <Popup><b>Landslide Blockage</b></Popup>
                    </Marker>
                  )}
                </>
              )}

              {/* Show Route (pickup or hospital) if started */}
              {showRouteB && routeB.length > 0 && (
                <>
                  <Polyline
                    positions={routeB.map((p) => [p.lat, p.lng])}
                    pathOptions={{ color: "blue", weight: 6, opacity: 0.8 }}
                  />
                  {/* Show current route being followed by ambulance */}
                  {currentRoute.length > 0 && currentRoute !== routeB && (
                    <Polyline
                      positions={currentRoute.map((p) => [p.lat, p.lng])}
                      pathOptions={{ color: "green", weight: 4, opacity: 0.6, dashArray: "5,5" }}
                    />
                  )}
                  {/* Signals only during hospital phase */}
                  {currentPhase === "toHospital" && signals.map((sig, idx) => (
                    <Marker key={idx} position={[sig.position.lat, sig.position.lng]} icon={signalIcon(sig.state)}>
                      <Popup>
                        <b>Signal {idx + 1}: {sig.state.toUpperCase()}</b>
                        {sig.warned && !sig.greenedEarly && (
                          <div style={{color: 'orange', fontWeight: 'bold', marginTop: '5px'}}>
                            🚨 AMBULANCE APPROACHING!
                          </div>
                        )}
                        {sig.greenedEarly && !sig.passed && (
                          <div style={{color: 'green', fontWeight: 'bold', marginTop: '5px'}}>
                            ✅ CLEARED FOR AMBULANCE
                          </div>
                        )}
                        {sig.passed && (
                          <div style={{color: 'blue', fontWeight: 'bold', marginTop: '5px'}}>
                            🔄 AMBULANCE PASSED - NORMAL OPERATION
                          </div>
                        )}
                      </Popup>
                      <Tooltip direction="top" offset={[0, -10]} opacity={1} permanent>
                        {sig.passed ? "🔴 Normal" :
                         sig.state === "green" && sig.greenedEarly ? "🟢 Cleared" : 
                         sig.warned && !sig.greenedEarly ? "⚠️ Alert" :
                         sig.state === "green" ? "🟢 Green" : "🔴 Red"}
                      </Tooltip>
                    </Marker>
                  ))}
                  {/* Moving Ambulance */}
                  {ambulancePos && (
                    <AmbulanceMarker position={ambulancePos} />
                  )}
                </>
              )}

              {/* Patient Pickup Marker */}
              <Marker position={[pickupPoint.lat, pickupPoint.lng]} icon={hospitalIcon}>
                <Popup><b>Patient Pickup Point</b></Popup>
              </Marker>

              {/* Show all ambulances before dispatch */}
              {!showRouteB && ambulances.map((amb) => (
                <Marker
                  key={amb.id}
                  position={[amb.position.lat, amb.position.lng]}
                  icon={ambulanceIcon}
                >
                  <Popup>
                    <b>Ambulance {amb.id + 1}</b>
                    {nearestAmbulance && nearestAmbulance.id === amb.id && <div>🚨 Nearest to Pickup</div>}
                  </Popup>
                </Marker>
              ))}

              {/* Hospital A marker */}
              <Marker position={[hospitalA.lat, hospitalA.lng]} icon={hospitalIcon}>
                <Popup><b>Hospital A</b></Popup>
              </Marker>

              {/* Hospital B marker */}
              {!showRouteB && (
                <Marker position={[hospitalB.lat, hospitalB.lng]} icon={hospitalIcon}>
                  <Popup><b>Hospital B</b></Popup>
                </Marker>
              )}
              {showRouteB && (
                <Marker position={[hospitalBNew.lat, hospitalBNew.lng]} icon={hospitalIcon}>
                  <Popup><b>Hospital B</b></Popup>
                </Marker>
              )}

              {/* Fit bounds to current route or hospitals */}
              <FitBounds coords={
                showRouteB ? (currentRoute.length ? currentRoute : routeB.length ? routeB : [hospitalA]) : (routeA.length ? routeA : [hospitalA])
              } />
            </MapContainer>
          </div>

          <div className="lg:col-span-1">
            <div className="rounded-2xl border border-slate-200 p-4 shadow-sm bg-white">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Simulation</h2>
                <span className="text-xs text-slate-500">—</span>
              </div>
              <div className="mt-4 flex flex-col space-y-4">
                <button
                  className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
                  onClick={handleStartAmbulance}
                  disabled={routeBLoading || showRouteB}
                >
                  Start Ambulance
                </button>
                <div>
                  <h3 className="text-sm font-semibold text-slate-700">Info</h3>
                  <ul className="mt-2 space-y-2">
                    {!showRouteB && (
                      <>
                        <li className="text-sm text-slate-500">Route A with landslide blockage (⚠️) is shown.</li>
                        <li className="text-sm text-slate-500">No ambulance or signals yet.</li>
                      </>
                    )}
                    {showRouteB && (
                      <>
                        <li className="text-sm text-slate-500">Route B is displayed with updated Hospital B location.</li>
                        <li className="text-sm text-slate-500">Route A and landslide are hidden.</li>
                        <li className="text-sm text-slate-500">Ambulance is moving along Route B.</li>
                        <li className="text-sm text-slate-500">Signals are placed at 1/3 and 2/3 of the route.</li>
                        <li className="text-sm text-slate-500">Ambulance stops at red signals, waits 3 seconds, then proceeds.</li>
                      </>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}