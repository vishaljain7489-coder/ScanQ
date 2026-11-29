import { useEffect, useState, useCallback, useRef } from 'react';

export function playChime(type = 'order') {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'alert') {
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(660, ctx.currentTime + 0.12);
    } else if (type === 'success') {
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.1);
    } else {
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    }

    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio context errors if user hasn't interacted yet
  }
}

export function notifyBrowser(title, body) {
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    new Notification(title, { body });
  }
}

// Preload speech voices early
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

function pickHindiVoice(gender = 'female') {
  const voices = window.speechSynthesis.getVoices() || [];
  const hiVoices = voices.filter(
    (v) => v.lang?.toLowerCase().startsWith('hi') || v.name?.toLowerCase().includes('hindi')
  );
  const pool = hiVoices.length > 0 ? hiVoices : voices.filter((v) => v.lang?.toLowerCase().includes('in'));
  if (pool.length === 0) return null;

  const femaleHints = ['swara', 'lekha', 'kalpana', 'female', 'woman', 'aditi', 'heera'];
  const maleHints = ['madhur', 'hemant', 'prabhat', 'male', 'man', 'ravi'];
  const hints = gender === 'male' ? maleHints : femaleHints;

  const matched = pool.find((v) => hints.some((h) => v.name.toLowerCase().includes(h)));
  return matched || pool[0];
}

export function speakHindiText(text, gender = 'female') {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    setTimeout(() => {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'hi-IN';
      utter.rate = 0.95;
      utter.volume = 1;
      const voices = window.speechSynthesis.getVoices() || [];
      const hiVoices = voices.filter(
        (v) => v.lang?.toLowerCase().startsWith('hi') || v.name?.toLowerCase().includes('hindi')
      );
      if (hiVoices.length > 0 && gender === 'male') {
        const male = hiVoices.find((v) =>
          ['madhur', 'hemant', 'prabhat', 'male', 'ravi'].some((h) => v.name.toLowerCase().includes(h))
        );
        utter.voice = male || hiVoices[0];
      } else if (hiVoices.length > 0) {
        utter.voice = hiVoices[0];
      }
      window.speechSynthesis.speak(utter);
    }, 60);
  } catch {
    // ignore speech synthesis errors
  }
}

export function unlockVoiceAndSound(gender = 'female') {
  playChime('success');
  speakHindiText('स्कैन क्यू हिंदी वॉइस अलर्ट चालू हो गया है', gender);
}

export function speakHindiAlert(type, payload = {}, gender = 'female') {
  const table = payload?.tableNumber || '';
  let text = '';

  if (type === 'service_request') {
    const reqType = payload?.type;
    if (reqType === 'water') text = `टेबल नंबर ${table} पर पानी की बोतल चाहिए।`;
    else if (reqType === 'call_waiter') text = `टेबल नंबर ${table} पर वेटर को बुलाया गया है।`;
    else if (reqType === 'clean_table') text = `टेबल नंबर ${table} की सफाई करनी है।`;
    else if (reqType === 'extra_plates') text = `टेबल नंबर ${table} पर एक्स्ट्रा प्लेट चाहिए।`;
    else text = `टेबल नंबर ${table} से नया मैसेज आया है, ${payload?.label || ''}`;
  } else if (type === 'order_created') {
    if (payload?.paymentMethod === 'online' && payload?.utrNumber) {
      text = `टेबल नंबर ${table} पर नया ऑर्डर आया है। कृपया यू पी आई पेमेंट चेक करें।`;
    } else {
      text = `टेबल नंबर ${table} पर नया ऑर्डर आया है।`;
    }
  }

  speakHindiText(text, gender);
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
    sendServiceRequest: (payload) => api('/api/service-requests', 'POST', payload),
    resolveServiceRequest: (id) => api(`/api/service-requests/${id}/resolve`, 'PATCH'),
    submitFeedback: (payload) => api('/api/feedback', 'POST', payload),
    updateHotel: (payload) => api('/api/hotel', 'PUT', payload),
    addCategory: (payload) => api('/api/categories', 'POST', payload),
    deleteCategory: (id) => api(`/api/categories/${id}`, 'DELETE'),
    addMenuItem: (payload) => api('/api/menu', 'POST', payload),
    updateMenuItem: (id, payload) => api(`/api/menu/${id}`, 'PUT', payload),
    deleteMenuItem: (id) => api(`/api/menu/${id}`, 'DELETE')
  };
}
