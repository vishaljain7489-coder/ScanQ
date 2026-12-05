import React, { useEffect, useRef, useState } from 'react';
import { X, Navigation, Check, MapPin, Shield, Search, Undo2, Trash2 } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  clampRadiusMeters,
  MIN_RADIUS_METERS,
  MAX_RADIUS_METERS,
  sanitizePolygonPoints,
  getPolygonCentroid,
  getPolygonMetrics
} from '../utils/geo';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal', 'Chandigarh', 'Andaman & Nicobar', 'Dadra & Nagar Haveli and Daman & Diu', 'Lakshadweep'
];

export default function GeoFenceMapModal({
  isOpen,
  onClose,
  initialLat,
  initialLng,
  initialRadius = 100,
  initialMode = 'circle',
  initialPolygon = [],
  initialPolygonBuffer = 15,
  initialAddress = null,
  hotelName = 'Hotel',
  onSave
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const polyLayerRef = useRef(null);
  const polyMarkersRef = useRef([]);
  const modeRef = useRef(initialMode === 'polygon' ? 'polygon' : 'circle');

  const [mode, setMode] = useState(() => (initialMode === 'polygon' ? 'polygon' : 'circle'));
  const [polygonPoints, setPolygonPoints] = useState(() => sanitizePolygonPoints(initialPolygon));
  const [polygonBuffer, setPolygonBuffer] = useState(() => Math.max(5, Math.min(50, Number(initialPolygonBuffer) || 15)));
  const [lat, setLat] = useState(() => (initialLat != null ? Number(initialLat) : 26.9124));
  const [lng, setLng] = useState(() => (initialLng != null ? Number(initialLng) : 75.7873));
  const [radius, setRadius] = useState(() => clampRadiusMeters(initialRadius, 100));
  const [area, setArea] = useState(() => initialAddress?.area || '');
  const [city, setCity] = useState(() => initialAddress?.city || '');
  const [indianState, setIndianState] = useState(() => initialAddress?.state || '');
  const [pincode, setPincode] = useState(() => initialAddress?.pincode || '');
  const [manualLatInput, setManualLatInput] = useState(() => (initialLat != null ? String(initialLat) : ''));
  const [manualLngInput, setManualLngInput] = useState(() => (initialLng != null ? String(initialLng) : ''));
  const [showManualFields, setShowManualFields] = useState(true);
  const [locating, setLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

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

  const createVertexIcon = (num) => {
    return L.divIcon({
      className: 'custom-poly-pin',
      html: `<div style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:#ea580c;color:#fff;font-size:11px;font-weight:800;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);">${num}</div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });
  };

  const renderOverlayLayers = (targetMode, pts) => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear previous polygon & corner pins
    if (polyLayerRef.current) {
      map.removeLayer(polyLayerRef.current);
      polyLayerRef.current = null;
    }
    polyMarkersRef.current.forEach((m) => map.removeLayer(m));
    polyMarkersRef.current = [];

    if (targetMode === 'polygon') {
      if (markerRef.current && map.hasLayer(markerRef.current)) map.removeLayer(markerRef.current);
      if (circleRef.current && map.hasLayer(circleRef.current)) map.removeLayer(circleRef.current);

      const latLngs = pts.map((p) => [p.lat, p.lng]);
      if (latLngs.length >= 3) {
        polyLayerRef.current = L.polygon(latLngs, {
          color: '#ea580c',
          weight: 2.5,
          fillColor: '#f97316',
          fillOpacity: 0.24,
          dashArray: '5, 5'
        }).addTo(map);
      } else if (latLngs.length === 2) {
        polyLayerRef.current = L.polyline(latLngs, {
          color: '#ea580c',
          weight: 2.5,
          dashArray: '5, 5'
        }).addTo(map);
      }

      pts.forEach((pt, idx) => {
        const vMarker = L.marker([pt.lat, pt.lng], {
          icon: createVertexIcon(idx + 1),
          draggable: true
        }).addTo(map);
        vMarker.on('dragend', () => {
          const pos = vMarker.getLatLng();
          setPolygonPoints((prev) =>
            prev.map((item, i) =>
              i === idx
                ? { lat: Number(pos.lat.toFixed(6)), lng: Number(pos.lng.toFixed(6)) }
                : item
            )
          );
        });
        polyMarkersRef.current.push(vMarker);
      });
    } else {
      if (markerRef.current && !map.hasLayer(markerRef.current)) markerRef.current.addTo(map);
      if (circleRef.current && !map.hasLayer(circleRef.current)) circleRef.current.addTo(map);
    }
  };

  useEffect(() => {
    modeRef.current = mode;
    if (isOpen && mapInstanceRef.current) {
      renderOverlayLayers(mode, polygonPoints);
    }
  }, [mode, polygonPoints, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
        circleRef.current = null;
        polyLayerRef.current = null;
        polyMarkersRef.current = [];
      }
      return;
    }

    const nextMode = initialMode === 'polygon' ? 'polygon' : 'circle';
    const nextPoly = sanitizePolygonPoints(initialPolygon);
    modeRef.current = nextMode;
    setMode(nextMode);
    setPolygonPoints(nextPoly);
    setPolygonBuffer(Math.max(5, Math.min(50, Number(initialPolygonBuffer) || 15)));

    const nextLat = initialLat != null ? Number(initialLat) : lat;
    const nextLng = initialLng != null ? Number(initialLng) : lng;
    const nextRadius = initialRadius != null ? clampRadiusMeters(initialRadius, 100) : clampRadiusMeters(radius, 100);

    if (initialLat != null) {
      setLat(nextLat);
      setManualLatInput(String(nextLat.toFixed(6)));
    }
    if (initialLng != null) {
      setLng(nextLng);
      setManualLngInput(String(nextLng.toFixed(6)));
    }
    setRadius(nextRadius);
    if (initialAddress) {
      if (initialAddress.area !== undefined) setArea(initialAddress.area || '');
      if (initialAddress.city !== undefined) setCity(initialAddress.city || '');
      if (initialAddress.state !== undefined) setIndianState(initialAddress.state || '');
      if (initialAddress.pincode !== undefined) setPincode(initialAddress.pincode || '');
    }

    // Wait for modal DOM mount, then attach Leaflet map cleanly
    let resizeTimer = null;
    const timer = setTimeout(() => {
      if (!mapContainerRef.current) return;

      if (mapInstanceRef.current && mapInstanceRef.current.getContainer() !== mapContainerRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
        circleRef.current = null;
      }

      if (!mapInstanceRef.current) {
        const map = L.map(mapContainerRef.current, {
          center: [nextLat, nextLng],
          zoom: 18,
          zoomControl: false
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 20,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        L.control.zoom({ position: 'bottomright' }).addTo(map);

        // Marker
        const marker = L.marker([nextLat, nextLng], {
          icon: createHotelPinIcon(),
          draggable: true
        }).addTo(map);

        marker.bindPopup(`<b>${hotelName}</b><br/>Center Location`).openPopup();

        // Circle
        const circle = L.circle([nextLat, nextLng], {
          radius: nextRadius,
          color: '#ea580c',
          weight: 2,
          fillColor: '#f97316',
          fillOpacity: 0.22,
          dashArray: '4, 4'
        }).addTo(map);

        // Click on map: add corner pin in polygon mode OR move center pin in circle mode
        map.on('click', (e) => {
          const newLat = Number(e.latlng.lat.toFixed(6));
          const newLng = Number(e.latlng.lng.toFixed(6));
          if (modeRef.current === 'polygon') {
            setPolygonPoints((prev) => {
              if (prev.length >= 30) return prev;
              return [...prev, { lat: newLat, lng: newLng }];
            });
            return;
          }
          setLat(newLat);
          setLng(newLng);
          setManualLatInput(String(newLat));
          setManualLngInput(String(newLng));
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
          setManualLatInput(String(newLat));
          setManualLngInput(String(newLng));
          circle.setLatLng([newLat, newLng]);
        });

        mapInstanceRef.current = map;
        markerRef.current = marker;
        circleRef.current = circle;
        renderOverlayLayers(nextMode, nextPoly);
        resizeTimer = setTimeout(() => {
          if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
        }, 180);
      } else {
        const map = mapInstanceRef.current;
        map.invalidateSize();
        map.setView([nextLat, nextLng], 18);
        if (markerRef.current) markerRef.current.setLatLng([nextLat, nextLng]);
        if (circleRef.current) {
          circleRef.current.setLatLng([nextLat, nextLng]);
          circleRef.current.setRadius(nextRadius);
        }
      }

      // If no initial lat/lng was set, auto-try current GPS once
      if (!initialLat && !initialLng) {
        handleLocateMe(false);
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      if (resizeTimer) clearTimeout(resizeTimer);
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

  // Update circle radius in real time as slider/preset changes (5-200m range)
  const handleRadiusChange = (newRadius) => {
    const val = clampRadiusMeters(newRadius, 100);
    setRadius(val);
    if (circleRef.current) {
      circleRef.current.setRadius(val);
    }
  };

  const moveMapPin = (newLat, newLng, zoomLevel = 18) => {
    const cleanLat = Number(Number(newLat).toFixed(6));
    const cleanLng = Number(Number(newLng).toFixed(6));
    setLat(cleanLat);
    setLng(cleanLng);
    setManualLatInput(String(cleanLat));
    setManualLngInput(String(cleanLng));
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([cleanLat, cleanLng], zoomLevel);
    }
    if (markerRef.current) {
      markerRef.current.setLatLng([cleanLat, cleanLng]);
      markerRef.current.openPopup();
    }
    if (circleRef.current) {
      circleRef.current.setLatLng([cleanLat, cleanLng]);
    }
  };

  // Locate Admin Device: High-Accuracy GPS first, graceful Network/Wi-Fi fallback for desktops/indoors
  const handleLocateMe = async (showStatus = true) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatusMsg('❌ Browser location unsupported. Search your area or drag the 🏨 pin on map.');
      return;
    }
    setLocating(true);
    if (showStatus) setStatusMsg('📡 Detecting your current location...');

    const getPos = (opts) =>
      new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, opts);
      });

    try {
      let pos = null;
      try {
        pos = await getPos({ enableHighAccuracy: true, maximumAge: 0, timeout: 5000 });
      } catch (err) {
        if (err?.code === 1) throw err; // Permission denied -> don't retry
        // Fallback for Laptops / Desktops / Indoors where High-Accuracy times out
        pos = await getPos({ enableHighAccuracy: false, maximumAge: 60000, timeout: 7000 });
      }
      const acc = Math.round(pos.coords.accuracy || 50);
      moveMapPin(pos.coords.latitude, pos.coords.longitude, acc > 200 ? 15 : 18);
      if (acc <= 100) {
        setStatusMsg(`✅ Live GPS Found (±${acc}m)! Adjust pin if needed & Save.`);
      } else {
        setStatusMsg(`📍 Approximate location found (±${acc}m). Drag 🏨 pin onto your exact restaurant & Save.`);
      }
    } catch (err) {
      if (err?.code === 1) {
        setStatusMsg('🔒 Location blocked in browser. Allow Location in 🔒 address bar OR search/drag the 🏨 pin manually.');
      } else {
        setStatusMsg('⚠️ Could not auto-detect GPS on this device. Search your area above or tap/drag the 🏨 pin on map.');
      }
    } finally {
      setLocating(false);
    }
  };

  const selectIndiaResult = (item) => {
    const addr = item.address || {};
    const parsedArea =
      addr.suburb || addr.neighbourhood || addr.road || addr.village || addr.town || '';
    const parsedCity =
      addr.city || addr.town || addr.state_district || addr.county || '';
    const parsedState = addr.state || '';
    const parsedPin = String(addr.postcode || '').replace(/\D/g, '').slice(0, 6);

    if (parsedArea) setArea(parsedArea);
    if (parsedCity) setCity(parsedCity);
    if (parsedState) setIndianState(parsedState);
    if (parsedPin.length === 6) setPincode(parsedPin);

    moveMapPin(Number(item.lat), Number(item.lon), 17);
    setSearchResults([]);
    setStatusMsg(`📍 Pinned: ${[parsedArea, parsedCity, parsedPin].filter(Boolean).join(', ') || item.display_name.split(',').slice(0, 2).join(', ')}. Drag 🏨 pin onto exact building!`);
  };

  const locateByIndiaQuery = async (rawQuery) => {
    const q = String(rawQuery || '').trim();
    if (!q || searching) return;
    setSearching(true);
    setSearchResults([]);
    setStatusMsg('🔍 Searching across India (cities, areas & PIN codes)...');
    try {
      const isPin = /^\d{6}$/.test(q);
      let results = [];
      if (isPin) {
        const resPin = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&addressdetails=1&limit=6&postalcode=${encodeURIComponent(q)}`
        );
        results = await resPin.json();
        if (!Array.isArray(results) || results.length === 0) {
          // Fallback: lookup official India Post Office details for this PIN, then locate on India map
          try {
            const poRes = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(q)}`);
            const poJson = await poRes.json();
            const po = poJson?.[0]?.PostOffice?.[0];
            if (po) {
              setPincode(q);
              if (po.Name) setArea(po.Name);
              if (po.District) setCity(po.District);
              if (po.State) setIndianState(po.State);
              const geoFallback = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&addressdetails=1&limit=5&q=${encodeURIComponent(`${po.Block || po.Name}, ${po.District}, ${po.State}, India`)}`
              );
              results = await geoFallback.json();
            }
          } catch {}
        } else {
          setPincode(q);
        }
      } else {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&addressdetails=1&limit=6&q=${encodeURIComponent(q)}`
        );
        results = await res.json();
      }

      if (Array.isArray(results) && results.length > 0) {
        if (results.length === 1) {
          selectIndiaResult(results[0]);
        } else {
          setSearchResults(results);
          selectIndiaResult(results[0]);
          setSearchResults(results);
          setStatusMsg(`📍 Found ${results.length} matches in India — pick exact area below or drag 🏨 pin!`);
        }
      } else {
        setStatusMsg('❌ Not found in India map. Try city + state (e.g. "Indore, MP") or paste Lat/Lng manually.');
      }
    } catch {
      setStatusMsg('❌ Search failed. Check internet or paste Lat/Lng / drag 🏨 pin.');
    } finally {
      setSearching(false);
    }
  };

  const handleSearchPlace = async (e) => {
    e.preventDefault();
    await locateByIndiaQuery(searchQuery);
  };

  const handleLocateFromManualAddress = async () => {
    const query = [area.trim(), city.trim(), indianState.trim(), pincode.trim()].filter(Boolean).join(', ');
    if (!query) {
      setStatusMsg('⚠️ Enter Area, City, State or 6-digit PIN Code first.');
      return;
    }
    await locateByIndiaQuery(pincode.trim().length === 6 && !area.trim() && !city.trim() ? pincode.trim() : query);
  };

  const handleApplyManualCoords = () => {
    const nLat = Number(manualLatInput);
    const nLng = Number(manualLngInput);
    if (!Number.isFinite(nLat) || !Number.isFinite(nLng) || nLat < 6 || nLat > 38 || nLng < 68 || nLng > 98) {
      setStatusMsg('⚠️ Enter valid India coordinates (Lat ~6–38, Lng ~68–98).');
      return;
    }
    moveMapPin(nLat, nLng, 18);
    setStatusMsg(`✅ Applied coordinates (${nLat.toFixed(5)}, ${nLng.toFixed(5)}). Click Save below!`);
  };

  const handleSave = () => {
    const cleanRadius = clampRadiusMeters(radius, 100);
    const cleanPoly = sanitizePolygonPoints(polygonPoints);
    if (mode === 'polygon' && cleanPoly.length < 3) {
      setStatusMsg('⚠️ Pin-to-Pin Area mein kam se kam 3 corner pins map par click karke lagayein!');
      return;
    }
    const centroid = mode === 'polygon' ? getPolygonCentroid(cleanPoly) : null;
    onSave({
      mode: mode === 'polygon' ? 'polygon' : 'circle',
      polygonPoints: cleanPoly,
      polygonBufferMeters: polygonBuffer,
      lat: centroid ? centroid.lat : Number(lat),
      lng: centroid ? centroid.lng : Number(lng),
      radiusMeters: cleanRadius,
      area: area.trim(),
      city: city.trim(),
      state: indianState.trim(),
      pincode: String(pincode || '').replace(/\D/g, '').slice(0, 6),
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
                🇮🇳 All-India Business Location &amp; Geo-Fence
              </h2>
              <p className="text-[10px] text-slate-400">
                भारत के किसी भी शहर, एरिया या PIN Code पर पिन सेट करें — दायरे से बाहर ऑर्डर ब्लॉक रहेगा!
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

        {/* India Search Bar + Quick Locate Toolbar */}
        <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 space-y-2 dark:border-white/10 dark:bg-[#121217]">
          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleSearchPlace} className="flex flex-1 min-w-[200px] items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search India city, area, or 6-digit PIN (e.g. 302001, Indore)..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-orange-500 focus:outline-none dark:border-white/15 dark:bg-[#1C1C24] dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-50 dark:bg-white/15 dark:hover:bg-white/25"
              >
                {searching ? '...' : 'Search 🇮🇳'}
              </button>
            </form>
            <button
              type="button"
              onClick={() => handleLocateMe(true)}
              disabled={locating}
              className="flex items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm hover:bg-orange-600 active:scale-95 transition disabled:opacity-60"
            >
              <Navigation className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
              {locating ? 'Detecting...' : '📍 Live Location'}
            </button>
          </div>

          {searchResults.length > 1 && (
            <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
              {searchResults.map((item) => (
                <button
                  key={item.place_id}
                  type="button"
                  onClick={() => selectIndiaResult(item)}
                  className="rounded-lg border border-orange-300/60 bg-orange-50 px-2.5 py-1 text-left text-[10px] font-bold text-orange-950 hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-200"
                >
                  📍 {item.display_name.split(',').slice(0, 3).join(', ')}
                </button>
              ))}
            </div>
          )}

          {/* Geo-Fence Shape Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 dark:border-white/15 dark:bg-[#1C1C24]">
              <button
                type="button"
                onClick={() => setMode('circle')}
                className={`rounded-lg px-3 py-1 text-[11px] font-extrabold transition ${
                  mode === 'circle'
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                ⭕ Circle Zone (5–200m)
              </button>
              <button
                type="button"
                onClick={() => setMode('polygon')}
                className={`rounded-lg px-3 py-1 text-[11px] font-extrabold transition ${
                  mode === 'polygon'
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                📐 Pin-to-Pin Custom Area
              </button>
            </div>

            {mode === 'polygon' && (
              <div className="flex items-center gap-1.5">
                <span className="rounded-lg bg-orange-100 px-2 py-1 text-[10px] font-extrabold text-orange-900 dark:bg-orange-500/20 dark:text-orange-300">
                  Pins: {polygonPoints.length} {polygonPoints.length < 3 ? '(Min 3)' : '✅'}
                </span>
                <button
                  type="button"
                  disabled={polygonPoints.length === 0}
                  onClick={() => setPolygonPoints((prev) => prev.slice(0, -1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-slate-200"
                >
                  <Undo2 className="h-3 w-3" /> Undo Pin
                </button>
                <button
                  type="button"
                  disabled={polygonPoints.length === 0}
                  onClick={() => setPolygonPoints([])}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-40 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300"
                >
                  <Trash2 className="h-3 w-3" /> Clear
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Map Container */}
        <div className="relative flex-1 bg-slate-100">
          <div ref={mapContainerRef} className="h-full w-full z-0" />

          {/* Live Status Banner directly on Map */}
          {statusMsg && (
            <div className="absolute top-2.5 left-2.5 right-2.5 z-10 pointer-events-none">
              <div className="inline-block max-w-full rounded-xl bg-slate-900/90 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg border border-white/15">
                {statusMsg}
              </div>
            </div>
          )}

          {/* Map Tip Banner */}
          <div className="absolute bottom-2 left-2 right-12 z-10 pointer-events-none">
            <div className="inline-block rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md backdrop-blur-xs">
              {mode === 'polygon'
                ? '📐 Pin-to-Pin Mode: Map par click karke corner pins drop karein (yahan se wahan tak). Pin drag karke adjust bhi kar sakte hain!'
                : '💡 Tip: Click anywhere on the map or drag the 🏨 pin to move your hotel center.'}
            </div>
          </div>
        </div>

        {/* Bottom Controls Panel */}
        <div className="max-h-[46vh] overflow-y-auto border-t border-slate-200 bg-white p-3 sm:p-4 space-y-2.5 dark:border-white/10 dark:bg-[#17171D] dark:text-slate-100">
          {/* Coordinates & Radius Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-mono font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                <MapPin className="h-3 w-3 text-orange-500" />
                {lat.toFixed(5)}, {lng.toFixed(5)}
              </span>
              <span className="rounded-lg bg-orange-100 px-2 py-1 text-[11px] font-extrabold text-orange-900 dark:bg-orange-500/20 dark:text-orange-300">
                ⭕ Radius: {radius}m
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowManualFields((v) => !v)}
              className="text-[11px] font-extrabold text-orange-600 hover:underline dark:text-orange-400"
            >
              {showManualFields ? 'Hide Manual Address ▲' : '✏️ Enter Area / PIN / Coords ▼'}
            </button>
          </div>

          {showManualFields && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5 space-y-2 dark:border-white/10 dark:bg-[#101015]">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Area / Market / Landmark"
                  className="col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-900 dark:border-white/15 dark:bg-[#1C1C24] dark:text-white"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City (e.g. Jaipur)"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-900 dark:border-white/15 dark:bg-[#1C1C24] dark:text-white"
                />
                <input
                  type="tel"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  placeholder="PIN (6-digit)"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-mono text-slate-900 dark:border-white/15 dark:bg-[#1C1C24] dark:text-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={indianState}
                  onChange={(e) => setIndianState(e.target.value)}
                  className="flex-1 min-w-[140px] rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-900 dark:border-white/15 dark:bg-[#1C1C24] dark:text-white"
                >
                  <option value="">Select Indian State / UT...</option>
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleLocateFromManualAddress}
                  disabled={searching}
                  className="rounded-lg bg-orange-500 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-orange-600 disabled:opacity-50"
                >
                  📍 Find Address on Map
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200 dark:border-white/10">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Manual GPS:</span>
                <input
                  type="text"
                  value={manualLatInput}
                  onChange={(e) => setManualLatInput(e.target.value)}
                  placeholder="Lat (e.g. 26.9124)"
                  className="w-28 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-mono text-slate-900 dark:border-white/15 dark:bg-[#1C1C24] dark:text-white"
                />
                <input
                  type="text"
                  value={manualLngInput}
                  onChange={(e) => setManualLngInput(e.target.value)}
                  placeholder="Lng (e.g. 75.7873)"
                  className="w-28 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-mono text-slate-900 dark:border-white/15 dark:bg-[#1C1C24] dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleApplyManualCoords}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[10px] font-extrabold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-white/10 dark:text-white"
                >
                  Apply Coords
                </button>
              </div>
            </div>
          )}

          {/* Slider and Presets (Circle Mode) OR Pin-to-Pin Metrics & Buffer (Polygon Mode) */}
          {mode === 'polygon' ? (() => {
            const polyMetrics = getPolygonMetrics(polygonPoints);
            return (
            <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-2.5 space-y-2 text-[11px] text-orange-950 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-200">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                <span>
                  📐 Custom Pin Area: <strong>{polygonPoints.length}</strong> pins
                  {polygonPoints.length >= 2 && (
                    <span className="ml-1.5 text-orange-700 dark:text-orange-300">
                      • Perimeter: <strong>{polyMetrics.perimeterMeters}m</strong>
                      {polygonPoints.length >= 3 && ` • Area: ~${polyMetrics.areaSqMeters} m²`}
                    </span>
                  )}
                </span>
              </div>
              {polygonPoints.length < 3 ? (
                <p className="font-semibold">
                  Map par kam se kam 3 points click karke apna exact area select karein.
                </p>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span>Indoor GPS Buffer (Building ke andar GPS drift margin):</span>
                    <span className="text-orange-600 dark:text-orange-400">+{polygonBuffer}m</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={50}
                    step={5}
                    value={polygonBuffer}
                    onChange={(e) => setPolygonBuffer(Number(e.target.value))}
                    className="w-full accent-orange-500 h-2 bg-white/80 rounded-lg cursor-pointer dark:bg-white/15"
                  />
                </div>
              )}
            </div>
            );
          })() : (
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
                  { label: '5m (Counter)', val: 5 },
                  { label: '15m (Small Cafe)', val: 15 },
                  { label: '50m (Standard Hotel)', val: 50 },
                  { label: '100m (Medium Resto)', val: 100 },
                  { label: '200m (Large Garden)', val: 200 }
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
          )}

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
              {mode === 'polygon'
                ? `Save Custom Area (${polygonPoints.length} pins)`
                : `Save Boundary Circle (${radius}m)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
