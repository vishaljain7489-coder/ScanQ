import { useEffect, useState, useCallback, useRef } from 'react';

let sharedAudioCtx = null;

function getAudioCtx() {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function attachAudioUnlock() {
  if (typeof window === 'undefined') return () => {};
  const unlock = () => {
    getAudioCtx();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      const warm = new SpeechSynthesisUtterance('');
      warm.volume = 0;
      window.speechSynthesis.speak(warm);
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
}

export function playChime(type = 'order') {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'alert') {
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.14);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.28);
    } else if (type === 'success') {
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.1);
    } else {
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    }

    gain.gain.setValueAtTime(0.32, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    // Ignore audio context errors if user hasn't interacted yet
  }
}

export function calcDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLon = toRad(Number(lon2) - Number(lon1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function captureAccurateGPS(durationMs = 5000, onProgress = null) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return reject(new Error('GPS not supported on this device.'));
    }

    let settled = false;
    let watchId = null;
    let coarseFix = null;
    let bestFix = null;
    let timer = null;
    const samples = [];

    const cleanup = () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const succeed = (fix) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(fix);
    };

    const fail = (msg) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(msg));
    };

    // 1. Immediate Fast Coarse / Network / Cached Position
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (settled) return;
          const fix = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy || 35)
          };
          coarseFix = fix;
          if (onProgress) onProgress(fix);
          if (fix.accuracy <= 15) {
            succeed(fix);
          }
        },
        (err) => {
          if (err.code === 1) {
            fail('Location permission denied. Please allow Location in browser settings.');
          }
        },
        { enableHighAccuracy: false, maximumAge: 120000, timeout: 15000 }
      );
    } catch {
      // ignore
    }

    // 2. High-Accuracy Satellite Watch
    try {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (settled) return;
          const acc = Math.round(pos.coords.accuracy || 25);
          const fix = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: acc
          };
          samples.push(fix);
          if (!bestFix || fix.accuracy < bestFix.accuracy) {
            bestFix = fix;
            if (onProgress) onProgress(fix);
          }
          if (acc <= 18 || samples.length >= 4) {
            succeed(bestFix || fix);
          }
        },
        (err) => {
          if (err.code === 1) {
            fail('Location permission denied. Please allow Location in browser settings.');
          }
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
      );
    } catch {
      // ignore
    }

    // 3. Graceful Settle Timer (Always resolves if any location was captured)
    timer = setTimeout(() => {
      if (settled) return;
      if (bestFix) {
        succeed(bestFix);
      } else if (coarseFix) {
        succeed(coarseFix);
      } else {
        fail('Could not acquire GPS lock. Please ensure Device Location (GPS) is turned ON and tap Allow.');
      }
    }, Math.max(3000, durationMs));
  });
}

export function notifyBrowser(title, body) {
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    new Notification(title, { body });
  }
}

export function speakHindiAlert(type, payload = {}) {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const table = payload?.tableNumber || '';
    let text = '';

    if (type === 'service_request') {
      const reqType = payload?.type;
      if (reqType === 'water') text = `टेबल नंबर ${table} पर पानी की बोतल चाहिए`;
      else if (reqType === 'call_waiter') text = `टेबल नंबर ${table} पर वेटर को बुलाया गया है`;
      else if (reqType === 'clean_table') text = `टेबल नंबर ${table} की सफाई करनी है`;
      else if (reqType === 'extra_plates') text = `टेबल नंबर ${table} पर एक्स्ट्रा प्लेट चाहिए`;
      else text = `टेबल नंबर ${table} से नया मैसेज आया है, ${payload?.label || ''}`;
    } else if (type === 'order_created' || (type === 'order_updated' && payload?.isAddOn)) {
      if (payload?.isAddOn) {
        text = `टेबल नंबर ${table} से ऑर्डर में नए आइटम जोड़े गए हैं`;
      } else if (payload?.paymentMethod === 'online') {
        text = `टेबल नंबर ${table} पर नया ऑर्डर आया है, कृपया यू पी आई पेमेंट चेक करें`;
      } else {
        text = `टेबल नंबर ${table} पर नया ऑर्डर आया है`;
      }
    }

    if (!text) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'hi-IN';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech synthesis errors
  }
}

export function useScanQ(onEventCallback, slug = 'royal-spice') {
  const [state, setState] = useState(null);
  const [connected, setConnected] = useState(false);
  const callbackRef = useRef(onEventCallback);
  callbackRef.current = onEventCallback;

  useEffect(() => {
    let es;
    const qs = `?slug=${encodeURIComponent(slug)}`;

    const connect = () => {
      es = new EventSource(`/api/events${qs}`);
      es.onopen = () => setConnected(true);
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          if (parsed.state) {
            setState(parsed.state);
          }
          if (parsed.type && parsed.type !== 'init' && callbackRef.current) {
            callbackRef.current(parsed);
          }
        } catch {
          // ignore malformed event
        }
      };
      es.onerror = () => setConnected(false);
    };

    fetch(`/api/state${qs}`)
      .then((r) => r.json())
      .then((data) => setState(data))
      .catch(() => {});

    connect();
    return () => {
      if (es) es.close();
    };
  }, [slug]);

  const api = useCallback(
    async (url, method = 'GET', body = null) => {
      const sep = url.includes('?') ? '&' : '?';
      const targetUrl = `${url}${sep}slug=${encodeURIComponent(slug)}`;
      const opts = {
        method,
        headers: { 'Content-Type': 'application/json' }
      };
      if (body !== null) opts.body = JSON.stringify(body);
      const res = await fetch(targetUrl, opts);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Request failed');
      }
      return res.json();
    },
    [slug]
  );

  return {
    state,
    connected,
    slug,
    verifyPin: (role, pin) => api('/api/auth/verify', 'POST', { role, pin }),
    placeOrder: (payload) => api('/api/orders', 'POST', payload),
    updateOrderStatus: (id, orderStatus, etaMinutes) =>
      api(`/api/orders/${id}/status`, 'PATCH', { orderStatus, etaMinutes }),
    confirmPayment: (id) => api(`/api/orders/${id}/confirm-payment`, 'POST'),
    confirmTablePayments: (tableNumber) => api(`/api/orders/table/${tableNumber}/confirm-all`, 'POST'),
    claimTable: (payload) => api('/api/table/claim', 'POST', payload),
    releaseTable: (tableNumber) => api(`/api/table/${tableNumber}/release`, 'POST'),
    sendServiceRequest: (payload) => api('/api/service-requests', 'POST', payload),
    resolveServiceRequest: (id) => api(`/api/service-requests/${id}/resolve`, 'PATCH'),
    submitFeedback: (payload) => api('/api/feedback', 'POST', payload),
    deleteOrder: (id) => api(`/api/orders/${id}`, 'DELETE'),
    restoreOrder: (id) => api(`/api/recycle-bin/${id}/restore`, 'POST'),
    purgeOrder: (id, pin) => api(`/api/recycle-bin/${id}`, 'DELETE', { pin }),
    updateHotel: (payload) => api('/api/hotel', 'PUT', payload),
    addCategory: (payload) => api('/api/categories', 'POST', payload),
    deleteCategory: (id) => api(`/api/categories/${id}`, 'DELETE'),
    addMenuItem: (payload) => api('/api/menu', 'POST', payload),
    updateMenuItem: (id, payload) => api(`/api/menu/${id}`, 'PUT', payload),
    deleteMenuItem: (id) => api(`/api/menu/${id}`, 'DELETE')
  };
}
