import React, { useState } from 'react';
import { QrCode, UtensilsCrossed, ChefHat, MonitorCheck, ArrowRight, Sparkles, Bell, CreditCard } from 'lucide-react';

export default function LandingHub({ state, navigate }) {
  const [selectedTable, setSelectedTable] = useState(5);
  const totalTables = state?.hotel?.totalTables || 10;
  const hotelName = state?.hotel?.name || 'Royal Spice Kitchen & Lounge';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white">
      {/* Top Navbar */}
      <header className="border-b border-white/10 bg-slate-950/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-orange-500 to-amber-400 text-slate-950 shadow-lg shadow-orange-500/30">
              <QrCode className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">ScanQ</h1>
              <p className="text-xs text-slate-400">Smart QR Ordering, Kitchen & Billing SaaS</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/connect')}
              className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-white/20"
            >
              🔑 Connect Device
            </button>
            <button
              onClick={() => navigate('/superadmin')}
              className="rounded-full bg-orange-500 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm hover:bg-orange-400"
            >
              Super Admin (SaaS)
            </button>
            <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 sm:inline-block">
              Live Demo • {hotelName}
            </span>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-6xl px-4 py-12">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-orange-400/30 bg-orange-500/10 px-4 py-1.5 text-xs font-medium text-orange-300">
            <Sparkles className="h-3.5 w-3.5" />
            Zero Waiter Hassle • Real-Time Kitchen & Counter Sync
          </div>
          <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Scan QR. Order Food.{' '}
            <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">
              Track Live.
            </span>
          </h2>
          <p className="mt-4 text-base text-slate-300 sm:text-lg">
            होटल्स, रेस्टोरेंट्स और मॉल्स के लिए पूरा सॉफ्टवेयर। कस्टमर टेबल से ऑर्डर करे, किचन में कुक लाइव स्टेटस व टाइम (ETA) अपडेट करे, और काउंटर पर 1-क्लिक Red/Green बिलिंग हो।
          </p>
        </div>

        {/* 3 Panels Launch Grid */}
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {/* Panel 1: Customer */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur transition hover:border-orange-400/50">
            <div>
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400">
                <UtensilsCrossed className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">1. Customer Panel</h3>
              <p className="mt-2 text-sm text-slate-300">
                टेबल QR स्कैन करने पर खुलने वाला मोबाइल मेन्यू। 3 पेमेंट ऑप्शंस, लाइव ETA नोटिफिकेशन, Call Waiter और Clean Table बटन्स।
              </p>
              <div className="mt-4">
                <label className="block text-xs font-medium text-slate-400">
                  Select Table to Simulate QR Scan:
                </label>
                <select
                  value={selectedTable}
                  onChange={(e) => setSelectedTable(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white focus:border-orange-400 focus:outline-none"
                >
                  {Array.from({ length: totalTables }, (_, i) => i + 1).map((num) => (
                    <option key={num} value={num}>
                      Table #{num}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button
              onClick={() => navigate(`/table/${selectedTable}`)}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-orange-400"
            >
              Open Table #{selectedTable} Menu <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Panel 2: Kitchen / Staff */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur transition hover:border-amber-400/50">
            <div>
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
                <ChefHat className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">2. Staff / Kitchen Panel</h3>
              <p className="mt-2 text-sm text-slate-300">
                किचन के मॉनिटर या मोबाइल के लिए KDS। कुक यहाँ से Order Received, Preparing, ETA (कितना टाइम लगेगा) और Ready अपडेट करता है।
              </p>
              <ul className="mt-4 space-y-1.5 text-xs text-slate-400">
                <li>• लाइव ऑर्डर कार्ड्स + साउंड अलर्ट</li>
                <li>• 1-टैप ETA टाइम सिलेक्टर (5–30 min)</li>
                <li>• टेबल सर्विस और पानी की रिक्वेस्ट</li>
              </ul>
            </div>
            <button
              onClick={() => navigate('/kitchen')}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
            >
              Open Kitchen Display <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Panel 3: Counter / Admin */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur transition hover:border-emerald-400/50">
            <div>
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
                <MonitorCheck className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">3. Counter / Admin Panel</h3>
              <p className="mt-2 text-sm text-slate-300">
                काउंटर डैशबोर्ड: Red (पेमेंट बाकी) और Green (पेमेंट हो गया) स्टेटस, 1-क्लिक बिल जनरेशन, मेन्यू एडिटर और टेबल QR कोड जनरेटर।
              </p>
              <ul className="mt-4 space-y-1.5 text-xs text-slate-400">
                <li>• 1-क्लिक Confirm Payment & Send Bill</li>
                <li>• टेबल-वाइज़ लाइव व्यू (Table 1–{totalTables})</li>
                <li>• प्रिंटेबल QR कोड्स डाउनलोड</li>
              </ul>
            </div>
            <button
              onClick={() => navigate('/admin')}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Open Counter Admin <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="mt-12 grid gap-4 rounded-2xl border border-white/10 bg-white/5 p-6 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <Bell className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
            <div>
              <h4 className="text-sm font-semibold">Real-Time Notifications</h4>
              <p className="mt-1 text-xs text-slate-400">
                तीनों पैनल्स आपस में लाइव जुड़े हैं—अलग-अलग टैब खोलकर तुरंत टेस्ट करें।
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <h4 className="text-sm font-semibold">3 Payment Modes + Red/Green</h4>
              <p className="mt-1 text-xs text-slate-400">
                Instant Online में तुरंत बिल, Cash/After Food में काउंटर से 1-क्लिक कन्फर्मेशन पर बिल।
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <h4 className="text-sm font-semibold">Built-in Table QR Generator</h4>
              <p className="mt-1 text-xs text-slate-400">
                एडमिन पैनल से हर टेबल के लिए स्कैन करने लायक QR कोड तुरंत प्रिंट करें।
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
