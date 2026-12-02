import React, { useEffect, useRef, useState } from 'react';
import { X, Navigation, Check, MapPin, Shield, Layers, ZoomIn, ZoomOut } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { captureStrictGPS } from '../hooks/useScanQ';
import { clampRadiusMeters, MIN_RADIUS_METERS, MAX_RADIUS_METERS } from '../utils/geo';

export default function GeoFenceMapModal({
  isOpen,
  onClose,
  initialLat,
  initialLng,
  initialRadius = 100,
  hotelName = 'Hotel',
  onSave
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);

  const [lat, setLat] = useState(() => (initialLat != null ? Number(initialLat) : 26.9124));
  const [lng, setLng] = useState(() => (initialLng != null ? Number(initialLng) : 75.7873));
  const [radius, setRadius] = useState(() => clampRadiusMeters(initialRadius, 100));
  const [locating, setLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Custom DivIcon for sharp, modern look without broken asset paths
  const createHotelPinIcon = () => {
    return L.divIcon({
      className: 'custom-hotel-pin',
      html: `
        <div style="
          display: flex;
          align-items: center;
          justify-content: center;
          width: 38px;
          height: 38px;
          background: #ea580c;
          color: white;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          box-shadow: 0 4px 12px rgba(234, 88, 12, 0.45);
          border: 2px solid white;
        ">
          <span style="transform: rotate(45deg); font-size: 16px;">🏨</span>
        </div>
      `,
      iconSize: [38, 38],
      iconAnchor: [19, 38],
      popupAnchor: [0, -38]
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    if (initialLat != null) setLat(Number(initialLat));
    if (initialLng != null) setLng(Number(initialLng));
    if (initialRadius != null) setRadius(Number(initialRadius));

    // Small delay to ensure modal DOM is mounted and has dimensions
    const timer = setTimeout(() => {
      if (!mapContainerRef.current) return;

      const defaultLat = initialLat || lat;
      const defaultLng = initialLng || lng;

      if (!mapInstanceRef.current) {
        const map = L.map(mapContainerRef.current, {
          center: [defaultLat, defaultLng],
          zoom: 18,
          zoomControl: false
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 20,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        L.control.zoom({ position: 'bottomright' }).addTo(map);

        // Marker
        const marker = L.marker([defaultLat, defaultLng], {
          icon: createHotelPinIcon(),
          draggable: true
        }).addTo(map);

        marker.bindPopup(`<b>${hotelName}</b><br/>Center Location`).openPopup();

        // Circle
        const circle = L.circle([defaultLat, defaultLng], {
          radius: radius,
          color: '#ea580c',
          weight: 2,
          fillColor: '#f97316',
          fillOpacity: 0.22,
          dashArray: '4, 4'
        }).addTo(map);

        // Click on map moves marker & circle
        map.on('click', (e) => {
          const newLat = Number(e.latlng.lat.toFixed(6));
          const newLng = Number(e.latlng.lng.toFixed(6));
          setLat(newLat);
          setLng(newLng);
          marker.setLatLng([newLat, newLng]);
          circle.setLatLng([newLat, newLng]);
        });

        // Drag marker moves circle
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          const newLat = Number(pos.lat.toFixed(6));
          const newLng = Number(pos.lng.toFixed(6));
          setLat(newLat);
          setLng(newLng);
          circle.setLatLng([newLat, newLng]);
        });

        mapInstanceRef.current = map;
        markerRef.current = marker;
        circleRef.current = circle;
      } else {
        const map = mapInstanceRef.current;
        const targetLat = initialLat ?? lat;
        const targetLng = initialLng ?? lng;
        const targetRad = Number(initialRadius || radius || 100);
        map.invalidateSize();
        map.setView([targetLat, targetLng], 18);
        if (markerRef.current) markerRef.current.setLatLng([targetLat, targetLng]);
        if (circleRef.current) {
          circleRef.current.setLatLng([targetLat, targetLng]);
          circleRef.current.setRadius(targetRad);
        }
      }

      // If no initial lat/lng was set, auto-try current GPS once
      if (!initialLat && !initialLng) {
        handleLocateMe(false);
      }
    }, 120);

    return () => {
      clearTimeout(timer);
    };
  }, [isOpen]);

  // Clean up map when modal unmounts
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update circle radius in real time as slider/preset changes (30-500m range)
  const handleRadiusChange = (newRadius) => {
    const val = clampRadiusMeters(newRadius, 100);
    setRadius(val);
    if (circleRef.current) {
      circleRef.current.setRadius(val);
    }
  };

  // Locate Me using strict High-Accuracy GPS
  const handleLocateMe = async (showStatus = true) => {
    setLocating(true);
    if (showStatus) setStatusMsg('📡 Getting current live high-accuracy GPS...');
    try {
      const fix = await captureStrictGPS({ timeoutMs: 10000, maxAccuracyMeters: 250 });
      const newLat = Number(fix.lat.toFixed(6));
      const newLng = Number(fix.lng.toFixed(6));
      setLat(newLat);
      setLng(newLng);

      if (mapInstanceRef.current) {
        mapInstanceRef.current.setView([newLat, newLng], 18);
      }
      if (markerRef.current) {
        markerRef.current.setLatLng([newLat, newLng]);
        markerRef.current.openPopup();
      }
      if (circleRef.current) {
        circleRef.current.setLatLng([newLat, newLng]);
      }
      if (showStatus) setStatusMsg(`✅ Location found (±${fix.accuracy}m)! Drag pin or adjust circle.`);
    } catch (err) {
      if (showStatus) setStatusMsg(`❌ ${err.message}`);
    } finally {
      setLocating(false);
    }
  };

  const handleSave = () => {
    const cleanRadius = clampRadiusMeters(radius, 100);
    onSave({
      lat: Number(lat),
      lng: Number(lng),
      radiusMeters: cleanRadius,
      updatedAt: new Date().toISOString()
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-xs">
      <div className="relative flex h-[92vh] max-h-[850px] w-full max-w-3xl flex-col rounded-3xl border border-white/20 bg-white dark:bg-[#17171D] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#141414] px-4 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight sm:text-base">
                Interactive Geo-Fence Map
              </h2>
              <p className="text-[10px] text-slate-400">
                नक्शे पर होटल का दायरा (Circle) सेट करें — इस दायरे से बाहर का ऑर्डर ब्लॉक रहेगा!
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Map Container */}
        <div className="relative flex-1 bg-slate-100">
          <div ref={mapContainerRef} className="h-full w-full z-0" />

          {/* Quick Locate Button Floating on Map */}
          <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => handleLocateMe(true)}
              disabled={locating}
              className="flex items-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500 px-3.5 py-2 text-xs font-extrabold text-white shadow-lg hover:bg-orange-600 active:scale-95 transition"
            >
              <Navigation className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
              {locating ? 'Detecting Live GPS...' : '📍 Use My Live Location'}
            </button>
          </div>

          {/* Map Tip Banner */}
          <div className="absolute bottom-2 left-2 right-12 z-10 pointer-events-none">
            <div className="inline-block rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md backdrop-blur-xs">
              💡 Tip: Click anywhere on the map or drag the 🏨 pin to move your hotel center.
            </div>
          </div>
        </div>

        {/* Bottom Controls Panel */}
        <div className="border-t border-slate-200 bg-white p-3 sm:p-4 space-y-3 dark:border-white/10 dark:bg-[#17171D] dark:text-slate-100">
          {/* Coordinates & Radius Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-mono font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                <MapPin className="h-3 w-3 text-orange-500" />
                {lat.toFixed(5)}, {lng.toFixed(5)}
              </span>
              <span className="rounded-lg bg-orange-100 px-2 py-1 text-[11px] font-extrabold text-orange-900 dark:bg-orange-500/20 dark:text-orange-300">
                ⭕ Radius: {radius}m
              </span>
            </div>

            {statusMsg && (
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{statusMsg}</span>
            )}
          </div>

          {/* Slider and Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>Adjust Radius (दायरा बढ़ाएं / घटाएं):</span>
              <span className="text-orange-600 font-extrabold dark:text-orange-400">{radius} meters</span>
            </div>
            <input
              type="range"
              min={MIN_RADIUS_METERS}
              max={MAX_RADIUS_METERS}
              step="5"
              value={radius}
              onChange={(e) => handleRadiusChange(e.target.value)}
              className="w-full accent-orange-500 h-2 bg-slate-200 rounded-lg cursor-pointer dark:bg-white/15"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[
                { label: '30m (Small Cafe)', val: 30 },
                { label: '50m (Standard Hotel)', val: 50 },
                { label: '100m (Medium Resto)', val: 100 },
                { label: '200m (Large Garden)', val: 200 },
                { label: '500m (Resort)', val: 500 }
              ].map((p) => (
                <button
                  key={p.val}
                  type="button"
                  onClick={() => handleRadiusChange(p.val)}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                    radius === p.val
                      ? 'bg-orange-500 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300 dark:hover:bg-white/20'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-extrabold text-white shadow-md hover:bg-emerald-700 active:scale-95 transition"
            >
              <Check className="h-4 w-4" />
              Save Boundary Circle ({radius}m)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
