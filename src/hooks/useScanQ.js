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
    try {
      const ctx = getAudioCtx();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
        const warm = new SpeechSynthesisUtterance('');
        warm.volume = 0;
        window.speechSynthesis.speak(warm);
      }
    } catch {}
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('click', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('click', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('click', unlock);
    window.removeEventListener('keydown', unlock);
  };
}

export function playChime(type = 'order') {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;

    if (type === 'alert') {
      // Loud, bright 3-tone kitchen alert chime (E5, A5, C6)
      const freqs = [659.25, 880, 1046.5];
      freqs.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.connect(gain);
        gain.connect(ctx.destination);
        const t = ctx.currentTime + i * 0.16;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.45, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.start(t);
        osc.stop(t + 0.36);
      });
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'success') {
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.1);
    } else {
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    }

    gain.gain.setValueAtTime(0.35, ctx.currentTime);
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

let activeUtterance = null; // Prevent Chrome garbage collection bug

export function speakHindiAlert(type, payload = {}) {
  try {
    if (typeof window === 'undefined') return;

    // Always ensure loud audio chime plays first
    playChime('alert');

    if (!('speechSynthesis' in window)) return;

    const table = payload?.tableNumber || '';
    let text = '';

    if (type === 'customer_order_placed') {
      text = `आपका ऑर्डर प्राप्त हो गया है, धन्यवाद!`;
    } else if (type === 'service_request') {
      const reqType = payload?.type;
      if (reqType === 'water') text = `टेबल नंबर ${table} पर पानी की बोतल चाहिए`;
      else if (reqType === 'call_waiter') text = `टेबल नंबर ${table} पर वेटर को बुलाया गया है`;
      else if (reqType === 'clean_table') text = `टेबल नंबर ${table} की सफाई करनी है`;
      else if (reqType === 'extra_plates') text = `टेबल नंबर ${table} पर एक्स्ट्रा प्लेट चाहिए`;
      else text = `टेबल नंबर ${table} से नया संदेश आया है`;
    } else if (type === 'order_created' || type === 'order_updated') {
      if (payload?.isAddOn) {
        text = `टेबल नंबर ${table} से ऑर्डर में नए आइटम जोड़े गए हैं`;
      } else if (payload?.paymentMethod === 'online') {
        text = `टेबल नंबर ${table} पर नया ऑर्डर आया है, कृपया यू पी आई पेमेंट चेक करें`;
      } else {
        text = `टेबल नंबर ${table} पर नया ऑर्डर आया है`;
      }
    }

    if (!text) return;

    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
    } catch {}

    const utter = new SpeechSynthesisUtterance(text);
    activeUtterance = utter;
    utter.lang = 'hi-IN';
    utter.rate = 0.95;
    utter.pitch = 1.0;
    utter.volume = 1.0;

    utter.onend = () => {
      activeUtterance = null;
    };
    utter.onerror = () => {
      activeUtterance = null;
    };

    try {
      const voices = window.speechSynthesis.getVoices();
      const hiVoice =
        voices.find((v) => v.lang === 'hi-IN' || v.lang.startsWith('hi')) ||
        voices.find((v) => v.lang.includes('IN'));
      if (hiVoice) {
        utter.voice = hiVoice;
      } else {
        // Fallback for devices without Hindi voice pack (Speaks in clear English)
        utter.lang = 'en-US';
        if (type === 'customer_order_placed') {
          utter.text = `Your order has been placed successfully, thank you!`;
        } else if (payload?.isAddOn) {
          utter.text = `Table ${table} added new items!`;
        } else if (payload?.paymentMethod === 'online') {
          utter.text = `New online UPI order on Table ${table}! Please verify payment.`;
        } else if (type === 'service_request') {
          utter.text = `Service request on Table ${table}!`;
        } else {
          utter.text = `New order on Table ${table}!`;
        }
      }
    } catch {}

    try {
      window.speechSynthesis.speak(utter);
    } catch {}
  } catch {
    // ignore speech synthesis errors
  }
}

export function useScanQ(onEventCallback, slug = 'royal-spice') {
  const [state, setState] = useState(null);
  const [connected, setConnected] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const callbackRef = useRef(onEventCallback);
  callbackRef.current = onEventCallback;

  useEffect(() => {
    let es = null;
    let reconnectTimer = null;
    let pollTimer = null;
    let isUnmounted = false;
    const qs = `?slug=${encodeURIComponent(slug)}`;

    const syncState = (freshState) => {
      if (!freshState || isUnmounted) return;
      setLastSyncedAt(Date.now());
      setState((prev) => {
        // Detect newly arrived orders for voice/sound if SSE was delayed or offline
        if (prev?.orders && freshState?.orders) {
          const oldIds = new Set(prev.orders.map((o) => o.id));
          for (const newO of freshState.orders) {
            if (!oldIds.has(newO.id) && callbackRef.current) {
              callbackRef.current({ type: 'order_created', payload: newO, isPolled: true });
            }
          }
        }
        return freshState;
      });
    };

    const fetchState = async () => {
      try {
        const res = await fetch(`/api/state${qs}`);
        if (res.ok) {
          const data = await res.json();
          syncState(data);
          if (!connected && !isUnmounted) setConnected(true);
          return data;
        }
      } catch {
        // ignore transient network glitch
      }
      return null;
    };

    const connectSSE = () => {
      if (isUnmounted) return;
      if (es) {
        try { es.close(); } catch {}
        es = null;
      }

      try {
        es = new EventSource(`/api/events${qs}`);
        es.onopen = () => {
          if (!isUnmounted) setConnected(true);
        };
        es.onmessage = (ev) => {
          if (isUnmounted) return;
          try {
            const parsed = JSON.parse(ev.data);
            if (parsed.state) {
              syncState(parsed.state);
            }
            if (parsed.type && parsed.type !== 'init' && callbackRef.current) {
              callbackRef.current(parsed);
            }
          } catch {
            // ignore malformed event
          }
        };
        es.onerror = () => {
          if (isUnmounted) return;
          setConnected(false);
          try { es.close(); } catch {}
          es = null;
          // Auto-reconnect with 2.5s backoff
          if (!reconnectTimer) {
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null;
              connectSSE();
            }, 2500);
          }
        };
      } catch {
        setConnected(false);
      }
    };

    // 1. Initial State Fetch
    fetchState();
    // 2. Realtime SSE Connection
    connectSSE();

    // 3. Rock-Solid Background Poller (Runs every 3.5s to guarantee 0% freeze)
    pollTimer = setInterval(() => {
      fetchState();
    }, 3500);

    return () => {
      isUnmounted = true;
      if (es) {
        try { es.close(); } catch {}
      }
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pollTimer) clearInterval(pollTimer);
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
    lastSyncedAt,
    slug,
    verifyPin: (role, pin) => api('/api/auth/verify', 'POST', { role, pin }),
    placeOrder: (payload) => api('/api/orders', 'POST', payload),
    updateOrderStatus: async (id, orderStatus, etaMinutes) => {
      // Optimistic instant local UI response (0ms freeze)
      setState((prev) => {
        if (!prev?.orders) return prev;
        const updated = prev.orders.map((o) =>
          o.id === id ? { ...o, orderStatus, etaMinutes: etaMinutes !== undefined ? etaMinutes : o.etaMinutes } : o
        );
        return { ...prev, orders: updated };
      });
      return api(`/api/orders/${id}/status`, 'PATCH', { orderStatus, etaMinutes });
    },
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
