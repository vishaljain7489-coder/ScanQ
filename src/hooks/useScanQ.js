import { useEffect, useState, useCallback, useRef } from 'react';
import { haversineMeters } from '../utils/geo';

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

export function isAudioSuspended() {
  if (typeof window === 'undefined') return false;
  if (!sharedAudioCtx) return true;
  return sharedAudioCtx.state === 'suspended';
}

export async function unlockAudioExplicit() {
  try {
    const ctx = getAudioCtx();
    if (ctx && ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    return ctx?.state === 'running';
  } catch {
    return false;
  }
}

export function attachAudioUnlock() {
  if (typeof window === 'undefined') return () => {};
  const unlock = () => {
    try {
      const ctx = getAudioCtx();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {}
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('click', unlock, { passive: true });
  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('click', unlock);
  };
}

export async function playChime(type = 'order') {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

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
        gain.gain.setValueAtTime(0.5, t);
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
  const dist = haversineMeters(lat1, lon1, lat2, lon2);
  return dist === null ? Infinity : dist;
}

export function captureStrictGPS({ timeoutMs = 5500, maxAccuracyMeters = 100 } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const e = new Error('GPS not supported on this device.');
      e.code = 'GPS_UNSUPPORTED';
      return reject(e);
    }

    let settled = false;
    let watchId = null;
    let bestFix = null;
    let timer = null;

    const cleanup = () => {
      if (watchId !== null) {
        try {
          navigator.geolocation.clearWatch(watchId);
        } catch {}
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

    const fail = (msg, code = 'GPS_FAILED') => {
      if (settled) return;
      settled = true;
      cleanup();
      const e = new Error(msg);
      e.code = code;
      reject(e);
    };

    const evaluateFix = (pos) => {
      if (settled || !pos?.coords) return;
      const acc = Math.round(pos.coords.accuracy || 999);
      const fix = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: acc,
        timestamp: Number(pos.timestamp) || Date.now()
      };
      if (!bestFix || fix.accuracy < bestFix.accuracy) {
        bestFix = fix;
      }
      if (acc <= maxAccuracyMeters) {
        succeed(fix);
      }
    };

    try {
      navigator.geolocation.getCurrentPosition(
        evaluateFix,
        (err) => {
          if (err?.code === 1) {
            fail('Location permission denied. Please allow High-Accuracy GPS Location in browser settings.', 'PERMISSION_DENIED');
          }
        },
        { enableHighAccuracy: true, maximumAge: 8000, timeout: timeoutMs }
      );
    } catch {}

    try {
      watchId = navigator.geolocation.watchPosition(
        evaluateFix,
        (err) => {
          if (err?.code === 1) {
            fail('Location permission denied. Please allow High-Accuracy GPS Location in browser settings.', 'PERMISSION_DENIED');
          }
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs }
      );
    } catch {}

    timer = setTimeout(() => {
      if (settled) return;
      if (bestFix && bestFix.accuracy <= maxAccuracyMeters) {
        succeed(bestFix);
      } else if (bestFix) {
        fail(
          `GPS accuracy (±${bestFix.accuracy}m) is weaker than ${maxAccuracyMeters}m limit. Move near a window or enable Precise Location and tap Retry.`,
          'POOR_ACCURACY'
        );
      } else {
        fail('Could not get live GPS location. Please turn ON Device Location (High Accuracy) and tap Retry.', 'TIMEOUT');
      }
    }, Math.max(2500, timeoutMs));
  });
}

export function captureAccurateGPS(durationMs = 5500) {
  return captureStrictGPS({ timeoutMs: durationMs, maxAccuracyMeters: 100 });
}

export function notifyBrowser(title, body) {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.getRegistration) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (reg?.showNotification) {
            reg.showNotification(title, { body }).catch(() => {});
          } else {
            try {
              new Notification(title, { body });
            } catch {}
          }
        })
        .catch(() => {
          try {
            new Notification(title, { body });
          } catch {}
        });
      return;
    }
    new Notification(title, { body });
  } catch {
    // Never crash React UI on mobile Chrome / WebViews where Notification constructor is disallowed
  }
}

let activeUtterance = null; // Prevent Chrome garbage collection bug

export function speakHindiAlert(type, payload = {}) {
  try {
    if (typeof window === 'undefined') return;

    if (type !== 'customer_order_placed') {
      playChime('alert');
    }

    if (!('speechSynthesis' in window)) return;

    const table = payload?.tableNumber || '';
    let text = '';

    if (type === 'customer_order_placed') {
      text = `आपका ऑर्डर प्राप्त हो गया है, धन्यवाद!`;
    } else if (type === 'table_access_requested') {
      text = `टेबल नंबर ${table} पर क्यूआर स्कैन अप्रूवल आया है`;
    } else if (type === 'outside_attempt') {
      text = `सावधान! टेबल नंबर ${table} पर रेस्टोरेंट के बाहर से ऑर्डर की कोशिश हुई है`;
    } else if (type === 'service_request') {
      const reqType = payload?.type;
      if (reqType === 'water') text = `टेबल नंबर ${table} पर पानी की बोतल चाहिए`;
      else if (reqType === 'call_waiter') text = `टेबल नंबर ${table} पर वेटर को बुलाया गया है`;
      else if (reqType === 'clean_table') text = `टेबल नंबर ${table} की सफाई करनी है`;
      else if (reqType === 'extra_plates') text = `टेबल नंबर ${table} पर एक्स्ट्रा प्लेट चाहिए`;
      else text = `टेबल नंबर ${table} से नया संदेश आया है`;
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
        } else if (type === 'table_access_requested') {
          utter.text = `New QR scan approval request on Table ${table}!`;
        } else if (type === 'outside_attempt') {
          utter.text = `Alert! Outside geofence attempt detected on Table ${table}!`;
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
  const callbackRef = useRef(onEventCallback);
  callbackRef.current = onEventCallback;
  const isConnectedRef = useRef(false);
  const lastHashRef = useRef('');
  const lastHeartbeatRef = useRef(Date.now());
  const seenOrdersRef = useRef(null); // Map<orderId, roundCount>
  const seenRequestsRef = useRef(null); // Set<requestId>
  const seenApprovalsRef = useRef(null); // Set<requestId>
  const seenOutsideRef = useRef(null); // Set<entryId>

  useEffect(() => {
    let es = null;
    let reconnectTimer = null;
    let watchdogTimer = null;
    let isUnmounted = false;
    const qs = `?slug=${encodeURIComponent(slug)}`;

    const notifyNewActivity = (freshState) => {
      if (!freshState) return;
      const orders = freshState.orders || [];
      const reqs = freshState.serviceRequests || [];
      const approvals = Object.values(freshState.tableApprovals || {});
      const outside = freshState.outsideAttempts || [];

      if (seenOrdersRef.current === null) {
        // First baseline load: record existing orders/alerts without blasting sound
        seenOrdersRef.current = new Map(orders.map((o) => [o.id, o.roundCount || 1]));
        seenRequestsRef.current = new Set(reqs.map((r) => r.id));
        seenApprovalsRef.current = new Set(approvals.map((a) => a.requestId));
        seenOutsideRef.current = new Set(outside.map((x) => x.id));
        return;
      }

      for (const o of orders) {
        const prevRound = seenOrdersRef.current.get(o.id);
        if (prevRound === undefined) {
          seenOrdersRef.current.set(o.id, o.roundCount || 1);
          if (callbackRef.current) {
            callbackRef.current({ type: 'order_created', payload: o, _uid: `${o.id}-1` });
          }
        } else if ((o.roundCount || 1) > prevRound) {
          seenOrdersRef.current.set(o.id, o.roundCount || 1);
          if (callbackRef.current) {
            callbackRef.current({
              type: 'order_updated',
              payload: { ...o, isAddOn: true },
              _uid: `${o.id}-r${o.roundCount}`
            });
          }
        }
      }

      for (const r of reqs) {
        if (r.status === 'pending' && !seenRequestsRef.current.has(r.id)) {
          seenRequestsRef.current.add(r.id);
          if (callbackRef.current) {
            callbackRef.current({ type: 'service_request', payload: r, _uid: r.id });
          }
        }
      }

      for (const a of approvals) {
        if (a.status === 'pending' && a.requestId && !seenApprovalsRef.current.has(a.requestId)) {
          seenApprovalsRef.current.add(a.requestId);
          if (callbackRef.current) {
            callbackRef.current({ type: 'table_access_requested', payload: a, _uid: a.requestId });
          }
        }
      }

      for (const x of outside.slice(0, 10)) {
        if (x.id && !seenOutsideRef.current.has(x.id)) {
          seenOutsideRef.current.add(x.id);
          if (callbackRef.current) {
            callbackRef.current({ type: 'outside_attempt', payload: x, _uid: x.id });
          }
        }
      }
    };

    const syncState = (freshState, force = false) => {
      if (!freshState || isUnmounted) return;
      notifyNewActivity(freshState);

      const orderSig = (freshState.orders || [])
        .map((o) => `${o.id}:${o.orderStatus}:${o.adminApprovalStatus || 'approved'}:${o.etaMinutes ?? ''}:${o.paymentStatus}:${o.roundCount || 1}:${o.total}`)
        .join('|');
      const expSig = (freshState.expenses || [])
        .map((e) => `${e.id}:${e.amount}:${e.mode}`)
        .join('|');
      const reqSig = (freshState.serviceRequests || [])
        .filter((r) => r.status === 'pending')
        .map((r) => `${r.id}:${r.type}:${r.tableNumber}`)
        .join('|');
      const appSig = Object.values(freshState.tableApprovals || {})
        .map((a) => `${a.tableNumber}:${a.status}:${a.requestId}:${a.passcode || ''}:${a.distanceMeters ?? ''}`)
        .join('|');
      const sesSig = Object.entries(freshState.tableSessions || {})
        .map(([k, v]) => `${k}:${v?.status}:${v?.token || ''}:${v?.gpsVerifiedOnApprove}:${v?.codeVerified}:${v?.passcode || ''}:${v?.expiresAt || ''}:${v?.familyCount || 1}`)
        .join('|');
      const menuSig = (freshState.menu || [])
        .map((m) => `${m.id}:${m.available}:${m.price}:${m.name}`)
        .join('|');
      const catSig = (freshState.categories || []).map((c) => `${c.id}:${c.name}`).join('|');
      const gf = freshState.hotel?.geoFence || {};
      const geoSig = `${gf.enabled}:${gf.lat}:${gf.lng}:${gf.radiusMeters}:${freshState.hotel?.tableLockEnabled}:${freshState.hotel?.diningSessionMinutes || 60}:${freshState.hotel?.name || ''}`;
      const outSig = `${freshState.outsideAttempts?.length || 0}:${freshState.outsideAttempts?.[0]?.id || ''}`;
      const hash = `${freshState.orders?.length || 0}#${orderSig}#${expSig}#${reqSig}#${appSig}#${sesSig}#${menuSig}#${catSig}#${geoSig}#${outSig}`;

      if (hash !== lastHashRef.current || force) {
        lastHashRef.current = hash;
        setState(freshState);
      }
    };

    const fetchState = async () => {
      try {
        const res = await fetch(`/api/state${qs}`);
        if (res.ok) {
          const data = await res.json();
          syncState(data);
          return data;
        }
      } catch {}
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
          if (!isUnmounted) {
            lastHeartbeatRef.current = Date.now();
            isConnectedRef.current = true;
            setConnected(true);
          }
        };
        es.onmessage = (ev) => {
          if (isUnmounted) return;
          lastHeartbeatRef.current = Date.now();
          try {
            const parsed = JSON.parse(ev.data);
            if (parsed.type === 'ping') return;
            if (parsed.state) {
              syncState(parsed.state, true);
            }
            if (
              parsed.type &&
              parsed.type !== 'init' &&
              parsed.type !== 'order_created' &&
              parsed.type !== 'service_request' &&
              parsed.type !== 'table_access_requested' &&
              parsed.type !== 'outside_attempt' &&
              !(parsed.type === 'order_updated' && parsed.payload?.isAddOn) &&
              callbackRef.current
            ) {
              callbackRef.current(parsed);
            }
          } catch {}
        };
        es.onerror = () => {
          if (isUnmounted) return;
          isConnectedRef.current = false;
          setConnected(false);
          try { es.close(); } catch {}
          es = null;
          if (!reconnectTimer) {
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null;
              connectSSE();
            }, 3000);
          }
        };
      } catch {
        isConnectedRef.current = false;
        setConnected(false);
      }
    };

    fetchState();
    connectSSE();

    // Watchdog: Detects silent idle SSE drops every 10s, reconnects, and syncs state + sounds
    watchdogTimer = setInterval(() => {
      const idleMs = Date.now() - lastHeartbeatRef.current;
      if (!isConnectedRef.current || idleMs > 26000) {
        fetchState();
        if (idleMs > 26000 && !reconnectTimer) {
          lastHeartbeatRef.current = Date.now();
          connectSSE();
        }
      }
    }, 10000);

    return () => {
      isUnmounted = true;
      if (es) {
        try { es.close(); } catch {}
      }
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (watchdogTimer) clearInterval(watchdogTimer);
    };
  }, [slug]);

  const api = useCallback(
    async (url, method = 'GET', body = null) => {
      const sep = url.includes('?') ? '&' : '?';
      const targetUrl = `${url}${sep}slug=${encodeURIComponent(slug)}`;
      const headers = { 'Content-Type': 'application/json' };
      try {
        if (typeof sessionStorage !== 'undefined') {
          const authToken =
            sessionStorage.getItem(`scanq_auth_admin_${slug}`) ||
            sessionStorage.getItem(`scanq_auth_kitchen_${slug}`) ||
            '';
          if (authToken) headers['x-scanq-auth'] = authToken;
        }
      } catch {}
      const opts = { method, headers };
      if (body !== null) opts.body = JSON.stringify(body);
      const res = await fetch(targetUrl, opts);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 401 && data.authRequired && typeof window !== 'undefined') {
          try {
            sessionStorage.removeItem(`scanq_auth_admin_${slug}`);
            sessionStorage.removeItem(`scanq_auth_kitchen_${slug}`);
            sessionStorage.removeItem(`scanq_admin_${slug}`);
            sessionStorage.removeItem('scanq_kitchen');
            window.dispatchEvent(new CustomEvent('scanq_auth_expired', { detail: { slug } }));
          } catch {}
        }
        const error = new Error(data.error || 'Request failed');
        error.status = res.status;
        error.data = data;
        throw error;
      }
      return res.json();
    },
    [slug]
  );

  return {
    state,
    connected,
    slug,
    verifyPin: async (role, pin) => {
      const res = await api('/api/auth/verify', 'POST', { role, pin });
      if (res?.token && typeof sessionStorage !== 'undefined') {
        const cleanRole = role === 'kitchen' ? 'kitchen' : 'admin';
        try {
          sessionStorage.setItem(`scanq_auth_${cleanRole}_${slug}`, res.token);
        } catch {}
      }
      return res;
    },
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
    approveOrder: async (id) => {
      setState((prev) => {
        if (!prev?.orders) return prev;
        return {
          ...prev,
          orders: prev.orders.map((o) => (o.id === id ? { ...o, adminApprovalStatus: 'approved' } : o))
        };
      });
      return api(`/api/orders/${id}/approve`, 'POST');
    },
    denyOrder: async (id) => {
      setState((prev) => {
        if (!prev?.orders) return prev;
        return {
          ...prev,
          orders: prev.orders.map((o) => (o.id === id ? { ...o, adminApprovalStatus: 'denied', orderStatus: 'denied' } : o))
        };
      });
      return api(`/api/orders/${id}/deny`, 'POST');
    },
    confirmPayment: async (id) => {
      const nowIso = new Date().toISOString();
      setState((prev) => {
        if (!prev?.orders) return prev;
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === id ? { ...o, paymentStatus: 'paid', billGenerated: true, paidAt: nowIso } : o
          )
        };
      });
      return api(`/api/orders/${id}/confirm-payment`, 'POST');
    },
    confirmTablePayments: async (tableNumber) => {
      const tNum = Number(tableNumber);
      const nowIso = new Date().toISOString();
      setState((prev) => {
        if (!prev?.orders) return prev;
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.tableNumber === tNum && o.paymentStatus !== 'paid'
              ? { ...o, paymentStatus: 'paid', billGenerated: true, paidAt: nowIso }
              : o
          ),
          tableSessions: {
            ...(prev.tableSessions || {}),
            [tNum]: { ...(prev.tableSessions?.[tNum] || {}), status: 'available', token: null }
          }
        };
      });
      return api(`/api/orders/table/${tableNumber}/confirm-all`, 'POST');
    },
    requestTableAccess: (payload) => api('/api/table/request-access', 'POST', payload),
    confirmGpsAndCode: (payload) => api('/api/table/confirm-gps-and-code', 'POST', payload),
    verifyTableCode: (payload) => api('/api/table/verify-code', 'POST', payload),
    approveTableAccess: async (tableNumber) => {
      const tNum = Number(tableNumber);
      setState((prev) => {
        if (!prev) return prev;
        const app = prev.tableApprovals?.[tNum];
        return {
          ...prev,
          tableApprovals: app
            ? { ...prev.tableApprovals, [tNum]: { ...app, status: 'approved' } }
            : prev.tableApprovals,
          tableSessions: {
            ...(prev.tableSessions || {}),
            [tNum]: {
              ...(prev.tableSessions?.[tNum] || {}),
              status: 'occupied',
              guestName: app?.guestName || prev.tableSessions?.[tNum]?.guestName || 'Guest'
            }
          }
        };
      });
      return api(`/api/table/${tableNumber}/approve`, 'POST');
    },
    denyTableAccess: async (tableNumber) => {
      const tNum = Number(tableNumber);
      setState((prev) => {
        if (!prev) return prev;
        const app = prev.tableApprovals?.[tNum];
        return {
          ...prev,
          tableApprovals: app
            ? { ...prev.tableApprovals, [tNum]: { ...app, status: 'denied' } }
            : prev.tableApprovals
        };
      });
      return api(`/api/table/${tableNumber}/deny`, 'POST');
    },
    releaseTable: async (tableNumber) => {
      const tNum = Number(tableNumber);
      setState((prev) => {
        if (!prev) return prev;
        const nextApprovals = { ...(prev.tableApprovals || {}) };
        delete nextApprovals[tNum];
        return {
          ...prev,
          tableApprovals: nextApprovals,
          tableSessions: {
            ...(prev.tableSessions || {}),
            [tNum]: { status: 'available', token: null }
          }
        };
      });
      return api(`/api/table/${tableNumber}/release`, 'POST');
    },
    blockTableSession: async (tableNumber) => {
      const tNum = Number(tableNumber);
      setState((prev) => {
        if (!prev) return prev;
        const nextApprovals = { ...(prev.tableApprovals || {}) };
        delete nextApprovals[tNum];
        return {
          ...prev,
          tableApprovals: nextApprovals,
          tableSessions: {
            ...(prev.tableSessions || {}),
            [tNum]: { status: 'available', token: null }
          }
        };
      });
      return api(`/api/table/${tableNumber}/block-session`, 'POST');
    },
    logOutsideAttempt: (payload) => api('/api/security/log-outside', 'POST', payload),
    clearOutsideAttempts: () => api('/api/security/outside-attempts', 'DELETE'),
    sendServiceRequest: (payload) => api('/api/service-requests', 'POST', payload),
    resolveServiceRequest: async (id) => {
      setState((prev) => {
        if (!prev?.serviceRequests) return prev;
        return {
          ...prev,
          serviceRequests: prev.serviceRequests.map((s) =>
            s.id === id ? { ...s, status: 'resolved', resolvedAt: new Date().toISOString() } : s
          )
        };
      });
      return api(`/api/service-requests/${id}/resolve`, 'PATCH');
    },
    submitFeedback: (payload) => api('/api/feedback', 'POST', payload),
    addExpense: (payload) => api('/api/expenses', 'POST', payload),
    deleteExpense: async (id) => {
      setState((prev) => {
        if (!prev?.expenses) return prev;
        return { ...prev, expenses: prev.expenses.filter((e) => e.id !== id) };
      });
      return api(`/api/expenses/${id}`, 'DELETE');
    },
    restoreHisab: (payload) => api('/api/admin/restore-hisab', 'POST', payload),
    deleteOrder: async (id) => {
      setState((prev) => {
        if (!prev?.orders) return prev;
        const target = prev.orders.find((o) => o.id === id);
        return {
          ...prev,
          orders: prev.orders.filter((o) => o.id !== id),
          recycleBin: target ? [target, ...(prev.recycleBin || [])] : prev.recycleBin
        };
      });
      return api(`/api/orders/${id}`, 'DELETE');
    },
    restoreOrder: async (id) => {
      setState((prev) => {
        if (!prev?.recycleBin) return prev;
        const target = prev.recycleBin.find((o) => o.id === id);
        return {
          ...prev,
          recycleBin: prev.recycleBin.filter((o) => o.id !== id),
          orders: target ? [target, ...(prev.orders || [])] : prev.orders
        };
      });
      return api(`/api/recycle-bin/${id}/restore`, 'POST');
    },
    purgeOrder: (id, pin) => api(`/api/recycle-bin/${id}`, 'DELETE', { pin }),
    updateHotel: (payload) => api('/api/hotel', 'PUT', payload),
    addCategory: (payload) => api('/api/categories', 'POST', payload),
    deleteCategory: (id) => api(`/api/categories/${id}`, 'DELETE'),
    addMenuItem: (payload) => api('/api/menu', 'POST', payload),
    updateMenuItem: (id, payload) => api(`/api/menu/${id}`, 'PUT', payload),
    deleteMenuItem: (id) => api(`/api/menu/${id}`, 'DELETE'),
    seedDefaultMenu: () => api('/api/menu/seed-default', 'POST')
  };
}

if (typeof document !== 'undefined') {
  const initialTheme = typeof localStorage !== 'undefined' ? localStorage.getItem('scanq_theme') : null;
  if (initialTheme !== 'light') {
    document.documentElement.classList.add('dark');
  }
}

export function useTheme() {
  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('scanq_theme');
    return saved ? saved === 'dark' : true;
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('scanq_theme', dark ? 'dark' : 'light');
    } catch {}
  }, [dark]);

  useEffect(() => {
    const onSync = () => {
      try {
        const saved = localStorage.getItem('scanq_theme');
        if (saved) setDark(saved === 'dark');
      } catch {}
    };
    window.addEventListener('scanq_theme_sync', onSync);
    return () => window.removeEventListener('scanq_theme_sync', onSync);
  }, []);

  const toggleTheme = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('scanq_theme', next ? 'dark' : 'light');
      } catch {}
      window.dispatchEvent(new Event('scanq_theme_sync'));
      return next;
    });
  }, []);

  return { dark, toggleTheme };
}
