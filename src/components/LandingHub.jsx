import React, { useState } from 'react';
import {
  QrCode,
  CheckCircle2,
  ChefHat,
  Bell,
  CreditCard,
  ShieldCheck,
  KeyRound,
  ArrowRight,
  Sparkles,
  PhoneCall,
  Smartphone,
  Zap,
  TrendingUp,
  Clock,
  Lock,
  MapPin,
  RotateCcw,
  HelpCircle,
  Users,
  Award,
  ChevronDown,
  ExternalLink,
  ShieldAlert,
  Flame,
  Coffee,
  Check
} from 'lucide-react';

export default function LandingHub({ navigate }) {
  const [form, setForm] = useState({
    hotelName: '',
    ownerName: '',
    ownerEmail: '',
    ownerPassword: '',
    ownerPhone: '',
    cityArea: '',
    totalTables: 10,
    planName: 'Monthly (₹999)'
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activePreview, setActivePreview] = useState('customer'); // 'customer' | 'kitchen' | 'admin'
  const [openFaq, setOpenFaq] = useState(null);

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      if (res.ok) {
        setSubmitted(true);
        setForm({
          hotelName: '',
          ownerName: '',
          ownerEmail: '',
          ownerPassword: '',
          ownerPhone: '',
          cityArea: '',
          totalTables: 10,
          planName: 'Monthly (₹999)'
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const toggleFaq = (idx) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-slate-100 selection:bg-orange-500 selection:text-white font-sans antialiased overflow-x-hidden">
      {/* Ambient Radial Background Glows */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-gradient-to-b from-orange-500/15 via-amber-500/5 to-transparent rounded-full blur-3xl opacity-70" />
        <div className="absolute top-[35%] -left-40 w-[450px] h-[450px] bg-orange-600/10 rounded-full blur-3xl opacity-50" />
        <div className="absolute top-[65%] -right-40 w-[500px] h-[500px] bg-amber-600/10 rounded-full blur-3xl opacity-50" />
      </div>

      {/* Modern Charcoal Glassmorphic Header */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0A0A0C]/80 backdrop-blur-xl transition-all">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-3.5">
          {/* Logo & Branding */}
          <div className="flex items-center gap-3">
            <div className="relative h-11 w-11 overflow-hidden rounded-2xl border border-orange-500/40 bg-gradient-to-br from-[#181820] to-[#0D0D12] shadow-lg shadow-orange-500/20 flex items-center justify-center p-1">
              <img
                src="/logos/scanq-official-logo.jpg"
                alt="ScanQ"
                className="absolute max-w-none"
                style={{ width: '190px', left: '-138px', top: '-55px' }}
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-black tracking-tight text-white">
                  Scan<span className="text-orange-500">Q</span>
                </span>
                <span className="rounded-full bg-orange-500/20 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-orange-400 border border-orange-500/30">
                  Cloud v2.5
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-medium">Smart Dining, Kitchen &amp; 1-Click Billing</p>
            </div>
          </div>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-300">
            <a href="#features" className="hover:text-orange-400 transition">Features</a>
            <a href="#security" className="hover:text-orange-400 transition">Anti-Fake Shield</a>
            <a href="#roi" className="hover:text-orange-400 transition">Why ScanQ</a>
            <a href="#pricing" className="hover:text-orange-400 transition">Pricing</a>
            <a href="#faq" className="hover:text-orange-400 transition">FAQ</a>
          </nav>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => navigate('/connect')}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/[0.12] hover:text-white transition active:scale-95"
            >
              <KeyRound className="h-3.5 w-3.5 text-orange-400" />
              <span>Login Portal</span>
            </button>
            <a
              href="#register"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 px-5 py-2 text-xs font-extrabold text-white shadow-lg shadow-orange-500/25 hover:brightness-110 active:scale-95 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Get Started</span>
            </a>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* HERO SECTION */}
        <section className="px-4 pt-12 pb-20 text-center sm:pt-20 sm:pb-24">
          <div className="mx-auto max-w-4xl">
            {/* Pill Badge */}
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-4 py-1.5 text-xs font-bold text-orange-300 backdrop-blur-md shadow-inner">
              <Flame className="h-3.5 w-3.5 text-orange-400 animate-pulse" />
              <span>0% Commission • Save ₹40,000+ Every Month on Staff &amp; Aggregators</span>
            </div>

            {/* Main Headline */}
            <h1 className="mt-6 text-3xl font-black tracking-tight sm:text-6xl sm:leading-[1.15]">
              Turn Your Restaurant Tables Into{' '}
              <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-orange-500 bg-clip-text text-transparent">
                Smart Ordering Kiosks
              </span>
            </h1>

            {/* Subtitle */}
            <p className="mt-5 text-sm sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
              Customer टेबल QR स्कैन करके खुद ऑर्डर करे, कुक को स्क्रीन पर हिंदी वॉइस अलर्ट व टाइम (ETA) दिखे, और काउंटर पर 1-टैप में 0% UPI या Cash बिलिंग हो — बिना किसी झंझट के!
            </p>

            {/* CTA Buttons */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <a
                href="#register"
                className="inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 px-7 py-3.5 text-sm font-black text-white shadow-xl shadow-orange-500/30 hover:brightness-110 active:scale-95 transition"
              >
                <span>Book Free Hotel Setup</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <button
                onClick={() => navigate('/table/5')}
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.05] px-6 py-3.5 text-sm font-bold text-white hover:bg-white/[0.12] backdrop-blur-md transition active:scale-95"
              >
                <Smartphone className="h-4 w-4 text-orange-400" />
                <span>Try Live Customer QR Demo</span>
              </button>
            </div>

            {/* Quick Metrics Bar */}
            <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 max-w-3xl mx-auto pt-6 border-t border-white/[0.08]">
              {[
                { val: '35%', label: 'Faster Table Turnover' },
                { val: '0%', label: 'Commission on UPI Payments' },
                { val: '100%', label: 'Anti-Fake Geofence Protected' },
                { val: '₹0', label: 'Hardware/Tablet Cost' }
              ].map((stat, i) => (
                <div key={i} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                  <div className="text-xl sm:text-2xl font-black text-orange-400">{stat.val}</div>
                  <div className="text-[11px] text-slate-400 font-medium mt-0.5">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* INTERACTIVE 3-IN-1 ECOSYSTEM SHOWCASE */}
        <section id="preview" className="px-4 py-12 max-w-6xl mx-auto">
          <div className="text-center">
            <h2 className="text-xs font-black tracking-widest uppercase text-orange-400">Integrated SaaS Architecture</h2>
            <p className="mt-1 text-2xl sm:text-4xl font-black text-white">Three Powerful Screens. One Unified System.</p>
            <p className="mt-2 text-xs sm:text-sm text-slate-400 max-w-xl mx-auto">
              ScanQ binds customers, kitchen staff, and counter managers into one seamless real-time heartbeat.
            </p>
          </div>

          {/* Screen Switcher Tabs */}
          <div className="mt-8 flex justify-center">
            <div className="flex rounded-full border border-white/15 bg-white/[0.04] p-1.5 backdrop-blur-xl">
              {[
                { id: 'customer', label: '1. Customer QR Menu', icon: Smartphone },
                { id: 'kitchen', label: '2. Kitchen Display (KDS)', icon: ChefHat },
                { id: 'admin', label: '3. Counter Admin POS', icon: TrendingUp }
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activePreview === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActivePreview(tab.id)}
                    className={`flex items-center gap-2 rounded-full px-4 sm:px-6 py-2 text-xs font-extrabold transition-all ${
                      active
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Screen Preview Box */}
          <div className="mt-6 rounded-3xl border border-white/15 bg-gradient-to-b from-white/[0.06] to-white/[0.01] p-5 sm:p-8 backdrop-blur-2xl shadow-2xl">
            {activePreview === 'customer' && (
              <div className="grid md:grid-cols-2 gap-8 items-center">
                <div className="space-y-4">
                  <span className="rounded-full bg-orange-500/20 border border-orange-500/30 px-3 py-1 text-xs font-extrabold text-orange-300">
                    📱 Mobile-First Diner UI
                  </span>
                  <h3 className="text-2xl font-black text-white">No App Download Needed. Instant 5-Second Ordering.</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Customer scans the table QR using Google Lens, iPhone Camera, or Paytm/WhatsApp. The menu opens instantly with high-res food photos, veg/non-veg tags, and direct UPI intent deep links.
                  </p>
                  <ul className="space-y-2 text-xs text-slate-300">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span><strong>1-Tap Waiter Call</strong> for water, clean table, extra plates</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span><strong>Live Cooking Status &amp; ETA countdown</strong> directly on phone</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span><strong>Digital Bill Receipt</strong> saved on phone — zero paper wastage</span>
                    </li>
                  </ul>
                  <button
                    onClick={() => navigate('/table/5')}
                    className="mt-2 inline-flex items-center gap-2 rounded-full bg-orange-500 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600 transition"
                  >
                    Launch Live Customer Demo <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#141418] p-4 shadow-xl">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="text-xs font-bold text-orange-400">📍 Royal Spice • Table #5</span>
                    <span className="rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-extrabold px-2 py-0.5">🟢 Inside Safe Geofence</span>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    <div className="flex justify-between items-center bg-white/[0.03] p-2.5 rounded-xl border border-white/5">
                      <div>
                        <p className="text-xs font-extrabold text-white">Paneer Butter Masala</p>
                        <p className="text-[10px] text-slate-400">Rich cashew tomato gravy</p>
                      </div>
                      <span className="text-xs font-black text-orange-400">₹240</span>
                    </div>
                    <div className="flex justify-between items-center bg-white/[0.03] p-2.5 rounded-xl border border-white/5">
                      <div>
                        <p className="text-xs font-extrabold text-white">Butter Tandoori Roti (x3)</p>
                        <p className="text-[10px] text-slate-400">Crisp whole wheat</p>
                      </div>
                      <span className="text-xs font-black text-orange-400">₹90</span>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/10 flex justify-between items-center">
                    <div>
                      <span className="text-[10px] text-slate-400">Total with GST</span>
                      <p className="text-sm font-black text-white">₹346.50</p>
                    </div>
                    <span className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-extrabold text-white">
                      Order Placed (ETA ~12m)
                    </span>
                  </div>
                </div>
              </div>
            )}

            {activePreview === 'kitchen' && (
              <div className="grid md:grid-cols-2 gap-8 items-center">
                <div className="space-y-4">
                  <span className="rounded-full bg-orange-500/20 border border-orange-500/30 px-3 py-1 text-xs font-extrabold text-orange-300">
                    👨‍🍳 Smart Kitchen Display (KDS)
                  </span>
                  <h3 className="text-2xl font-black text-white">Voice Chimes in Hindi. No Lost Paper KOTs.</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Replace greasy thermal printers with a rugged tablet or mobile in the kitchen. Speaks loud Hindi alerts: <em>&ldquo;टेबल 5 पर नया ऑर्डर आया है&rdquo;</em>, and lets cooks tap 10m/20m ETA buttons.
                  </p>
                  <ul className="space-y-2 text-xs text-slate-300">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span><strong>High-contrast color tickets</strong>: Yellow (Cooking), Blue (Ready), Green (Delivered)</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span><strong>Sound On/Off chime alerts</strong> so cook never misses any order</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span><strong>PIN Protection Exit Lock</strong> to prevent unauthorized staff tampering</span>
                    </li>
                  </ul>
                  <button
                    onClick={() => navigate('/kitchen')}
                    className="mt-2 inline-flex items-center gap-2 rounded-full bg-orange-500 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600 transition"
                  >
                    Open Live Kitchen Display <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#141418] p-4 shadow-xl">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <span className="text-xs font-extrabold text-orange-400">🔥 KDS Active Orders (3)</span>
                    <span className="text-[10px] font-bold text-slate-400">Audio Chimes Active 🔔</span>
                  </div>
                  <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                    <div className="flex justify-between items-center">
                      <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-slate-950">TABLE #5</span>
                      <span className="text-[10px] font-bold text-amber-300">Placed 3 mins ago</span>
                    </div>
                    <p className="mt-2 text-xs font-bold text-white">1x Paneer Butter Masala • 3x Tandoori Roti</p>
                    <div className="mt-3 flex gap-1.5">
                      <span className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-bold text-white">ETA: 15m</span>
                      <span className="rounded-md bg-emerald-600 px-2.5 py-1 text-[10px] font-black text-white ml-auto">Mark Ready</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activePreview === 'admin' && (
              <div className="grid md:grid-cols-2 gap-8 items-center">
                <div className="space-y-4">
                  <span className="rounded-full bg-orange-500/20 border border-orange-500/30 px-3 py-1 text-xs font-extrabold text-orange-300">
                    💻 Counter Admin &amp; POS Dashboard
                  </span>
                  <h3 className="text-2xl font-black text-white">Live Table Grid with 5-Second Blink &amp; Recycle Bin.</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Counter manager sees which tables are dining, pending bill, or free. Payments change from Red to Green with 1 click. Soft-delete protects against accidental staff deletions with owner PIN.
                  </p>
                  <ul className="space-y-2 text-xs text-slate-300">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span><strong>Today&apos;s Sales Summary Box</strong>: Cash, UPI, and Total Revenue tracking</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span><strong>Print All Table QR Codes</strong> in high-definition 1-click sheet</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span><strong>Menu Stock Management</strong>: Toggle dishes In Stock / Out of Stock in 1 tap</span>
                    </li>
                  </ul>
                  <button
                    onClick={() => navigate('/admin')}
                    className="mt-2 inline-flex items-center gap-2 rounded-full bg-orange-500 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-orange-600 transition"
                  >
                    Open Counter Admin POS <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#141418] p-4 shadow-xl">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <span className="text-xs font-extrabold text-orange-400">📊 Today&apos;s Sales Summary</span>
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-400">₹14,850 Total</span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-white/[0.04] p-2 text-center border border-white/5">
                      <span className="text-[10px] text-slate-400">Online UPI</span>
                      <p className="text-xs font-black text-emerald-400">₹11,200</p>
                    </div>
                    <div className="rounded-xl bg-white/[0.04] p-2 text-center border border-white/5">
                      <span className="text-[10px] text-slate-400">Cash</span>
                      <p className="text-xs font-black text-amber-400">₹3,650</p>
                    </div>
                    <div className="rounded-xl bg-white/[0.04] p-2 text-center border border-white/5">
                      <span className="text-[10px] text-slate-400">Orders</span>
                      <p className="text-xs font-black text-white">42</p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                    <div className="rounded-lg bg-emerald-600/30 border border-emerald-500/40 p-2 text-emerald-300 font-extrabold text-xs">T-1 (Paid)</div>
                    <div className="rounded-lg bg-red-600/30 border border-red-500/40 p-2 text-red-300 font-extrabold text-xs animate-pulse">T-2 (Unpaid)</div>
                    <div className="rounded-lg bg-white/5 border border-white/10 p-2 text-slate-400 font-bold text-xs">T-3 (Empty)</div>
                    <div className="rounded-lg bg-emerald-600/30 border border-emerald-500/40 p-2 text-emerald-300 font-extrabold text-xs">T-4 (Paid)</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* SECURITY & ANTI-FAKE SHIELD HIGHLIGHT (VISHAL'S PROPRIETARY TECH) */}
        <section id="security" className="px-4 py-16 bg-gradient-to-b from-transparent via-orange-950/20 to-transparent">
          <div className="mx-auto max-w-6xl">
            <div className="text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-1 text-xs font-bold text-emerald-300">
                <ShieldCheck className="h-4 w-4" /> Proprietary Dual Shield Technology
              </span>
              <h2 className="mt-4 text-2xl sm:text-4xl font-black text-white">
                How ScanQ Completely Eliminates Remote Fake Orders
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-400 max-w-2xl mx-auto">
                No competitor has this. Even if someone takes a photo of your table QR home, they can never place a prank order.
              </p>
            </div>

            <div className="mt-10 grid sm:grid-cols-3 gap-5">
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl relative overflow-hidden group hover:border-orange-500/40 transition">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500/20 text-orange-400 mb-4">
                  <RotateCcw className="h-6 w-6" />
                </div>
                <h3 className="text-base font-extrabold text-white">Single-Use Dynamic Session Passcode</h3>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                  Every scan mints a one-time cryptographic code (e.g. <code>SQ-8492</code>) auto-filled on checkout. The moment the order is placed, that code is <strong>permanently destroyed</strong>. Re-using old screenshots is 100% blocked!
                </p>
              </div>

              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl relative overflow-hidden group hover:border-orange-500/40 transition">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 mb-4">
                  <MapPin className="h-6 w-6" />
                </div>
                <h3 className="text-base font-extrabold text-white">Interactive Geofence Boundary Map</h3>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                  Admin draws an interactive circular perimeter (e.g. 200m) over the map. The server validates Haversine distance before opening the menu. Anyone 500m or 2km away at home is instantly locked out!
                </p>
              </div>

              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl relative overflow-hidden group hover:border-orange-500/40 transition">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/20 text-blue-400 mb-4">
                  <Lock className="h-6 w-6" />
                </div>
                <h3 className="text-base font-extrabold text-white">HMAC Table Signature Tamper Lock</h3>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                  Every table URL carries a cryptographically signed HMAC hash. If a customer alters <code>/table/5</code> to <code>/table/3</code> in the address bar, the system flags tampering and blocks the request immediately.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* COMPARISON & BUSINESS ROI (WHY SCANQ VS AGGREGATORS & PAPER MENUS) */}
        <section id="roi" className="px-4 py-16 max-w-5xl mx-auto">
          <div className="text-center">
            <span className="text-xs font-black tracking-widest uppercase text-orange-400">Financial Comparison</span>
            <h2 className="mt-1 text-2xl sm:text-4xl font-black text-white">Why Smart Restaurants Choose ScanQ</h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-400 max-w-xl mx-auto">
              Stop bleeding 25% of your food revenue to delivery aggregators. Serve your dine-in customers with maximum profitability.
            </p>
          </div>

          <div className="mt-8 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.02] shadow-2xl backdrop-blur-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="border-b border-white/10 bg-white/[0.04] text-slate-400 font-extrabold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-4">Feature / Parameter</th>
                    <th className="p-4 text-orange-400 font-black">ScanQ Cloud SaaS</th>
                    <th className="p-4">Zomato / Swiggy Dineout</th>
                    <th className="p-4">Traditional Paper Menu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {[
                    { f: 'Commission on Orders', scanq: '0% (Keep 100%)', other: '15% – 30% per order', paper: '0%' },
                    { f: 'Table Turnover Speed', scanq: '⚡ 35% Faster', other: 'Normal', paper: 'Slow (Waiting for waiter)' },
                    { f: 'Menu Rate/Item Updates', scanq: 'Instant 1-Click Cloud', other: 'Takes 24-48 hrs approval', paper: 'High Reprinting Costs' },
                    { f: 'Hardware Requirement', scanq: 'Any existing phone/tablet', other: 'Separate proprietary POS', paper: 'Physical plastic stands' },
                    { f: 'Customer Data Ownership', scanq: '100% Restaurant Owner', other: 'Platform keeps customer data', paper: 'None' },
                    { f: 'Fake Order Protection', scanq: 'Dual Geofence + Dynamic Token', other: 'App based only', paper: 'None' }
                  ].map((row, idx) => (
                    <tr key={idx} className="hover:bg-white/[0.02]">
                      <td className="p-4 font-bold text-white">{row.f}</td>
                      <td className="p-4 font-black text-orange-400">{row.scanq}</td>
                      <td className="p-4 text-slate-400">{row.other}</td>
                      <td className="p-4 text-slate-400">{row.paper}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* PRICING PLANS */}
        <section id="pricing" className="px-4 py-16 bg-[#0E0E12] border-y border-white/[0.08]">
          <div className="mx-auto max-w-6xl">
            <div className="text-center">
              <span className="text-xs font-black tracking-widest uppercase text-orange-400">Transparent Subscriptions</span>
              <h2 className="mt-1 text-2xl sm:text-4xl font-black text-white">Honest, Predictable Pricing</h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-400">
                1st-Time Setup includes Table QR stands, menu digitization &amp; staff training.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {[
                {
                  name: 'Monthly Plan',
                  price: '₹999',
                  period: '/ month',
                  badge: 'Flexible Starter',
                  highlight: false,
                  features: [
                    'Unlimited Tables & QR Codes',
                    'Customer QR + Kitchen Display + Admin POS',
                    '0% Commission Direct UPI Integration',
                    'Single-Use Dynamic Anti-Fake Passcode',
                    'Daily Cloud Backup & 24x7 Uptime',
                    'Standard Support via WhatsApp'
                  ]
                },
                {
                  name: '6-Month Plan',
                  price: '₹4,999',
                  period: '/ 6 months',
                  badge: 'Most Popular • 1 Month Free',
                  highlight: true,
                  features: [
                    'Everything in Monthly Plan',
                    '1 Month Completely FREE (Save ₹995)',
                    'Interactive Geofence Map Perimeter',
                    'Priority 1-Hour Phone & Remote Support',
                    'Free Quarterly Menu & Price Updates',
                    'Dedicated Account Manager'
                  ]
                },
                {
                  name: 'Annual Plan',
                  price: '₹8,999',
                  period: '/ year',
                  badge: 'Best Value • 3 Months Free',
                  highlight: false,
                  features: [
                    'Everything in 6-Month Plan',
                    '3 Months Completely FREE (Save ₹2,989)',
                    'Custom Logo & Restaurant Color Theme',
                    'Staff Training Video & Table Acrylic Standees',
                    'All Future AI & Cloud Upgrades Included',
                    'On-Site Implementation Support'
                  ]
                }
              ].map((plan) => (
                <div
                  key={plan.name}
                  className={`flex flex-col justify-between rounded-3xl border p-7 backdrop-blur-2xl transition-all duration-300 ${
                    plan.highlight
                      ? 'border-orange-500 bg-gradient-to-b from-orange-500/15 via-white/[0.03] to-transparent shadow-2xl shadow-orange-500/15 ring-2 ring-orange-500/30'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/20'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-orange-500/20 px-3 py-1 text-[10px] font-extrabold text-orange-300 border border-orange-500/30">
                        {plan.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 text-xl font-black text-white">{plan.name}</h3>
                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span className="text-4xl font-black text-orange-400">{plan.price}</span>
                      <span className="text-xs text-slate-400 font-bold">{plan.period}</span>
                    </div>

                    <ul className="mt-6 space-y-2.5 text-xs text-slate-300">
                      {plan.features.map((ft) => (
                        <li key={ft} className="flex items-start gap-2.5">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                          <span>{ft}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <a
                    href="#register"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        planName:
                          plan.name === '6-Month Plan'
                            ? '6-Month (₹4,999)'
                            : plan.name === 'Annual Plan'
                            ? 'Annual (₹8,999)'
                            : 'Monthly (₹999)'
                      }))
                    }
                    className={`mt-8 block w-full rounded-full py-3 text-center text-xs font-black transition active:scale-95 ${
                      plan.highlight
                        ? 'bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 text-white shadow-lg shadow-orange-500/25 hover:brightness-110'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    Select {plan.name} →
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ONBOARDING & REGISTRATION FORM */}
        <section id="register" className="px-4 py-16 max-w-2xl mx-auto">
          <div className="rounded-3xl border border-white/15 bg-gradient-to-b from-white/[0.07] to-white/[0.02] p-6 sm:p-10 backdrop-blur-2xl shadow-2xl">
            <div className="flex items-center gap-2 text-orange-400">
              <ShieldCheck className="h-5 w-5" />
              <span className="text-xs font-black uppercase tracking-wider">Fast 24-Hour Deployment</span>
            </div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black text-white">
              Register Your Restaurant with ScanQ
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-300">
              Submit your hotel details. Our team will digitize your menu, configure your table standees, and activate your portal credentials.
            </p>

            {submitted ? (
              <div className="mt-6 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
                <h3 className="mt-3 text-base font-extrabold text-emerald-200">
                  Registration Request Submitted Successfully!
                </h3>
                <p className="mt-1.5 text-xs text-slate-300">
                  Vishal Jain &amp; the ScanQ onboarding team will reach out on your WhatsApp/Phone to activate your Hotel Code.
                </p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="mt-5 rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
                >
                  Register Another Outlet
                </button>
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit} className="mt-6 space-y-3.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-300">Restaurant / Hotel Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Royal Spice Kitchen & Lounge"
                    value={form.hotelName}
                    onChange={(e) => setForm({ ...form, hotelName: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 transition"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-300">Owner Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="Your Full Name"
                      value={form.ownerName}
                      onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 transition"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-300">WhatsApp / Mobile *</label>
                    <input
                      type="tel"
                      required
                      placeholder="9876543210"
                      value={form.ownerPhone}
                      onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-300">Portal Login Email *</label>
                    <input
                      type="email"
                      required
                      placeholder="owner@hotel.com"
                      value={form.ownerEmail}
                      onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 transition"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-300">Set Password *</label>
                    <input
                      type="password"
                      required
                      placeholder="Create Password"
                      value={form.ownerPassword}
                      onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-300">City / Market Area</label>
                    <input
                      type="text"
                      placeholder="e.g. Vijay Nagar, Indore"
                      value={form.cityArea}
                      onChange={(e) => setForm({ ...form, cityArea: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 transition"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-300">Total Dining Tables</label>
                    <input
                      type="number"
                      min="1"
                      placeholder="10"
                      value={form.totalTables}
                      onChange={(e) => setForm({ ...form, totalTables: Number(e.target.value) })}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-300">Selected Subscription Plan</label>
                  <select
                    value={form.planName}
                    onChange={(e) => setForm({ ...form, planName: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-[#141418] px-4 py-2.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                  >
                    <option value="Monthly (₹999)">Monthly Plan — ₹999 / month (All Cloud Included)</option>
                    <option value="6-Month (₹4,999)">6-Month Plan — ₹4,999 (1 Month Free)</option>
                    <option value="Annual (₹8,999)">Annual Plan — ₹8,999 (3 Months Free)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 py-3.5 text-xs font-black text-white shadow-xl shadow-orange-500/25 hover:brightness-110 active:scale-95 disabled:opacity-50 transition"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>{submitting ? 'Submitting Details...' : 'Submit & Book Onboarding Setup →'}</span>
                </button>
              </form>
            )}
          </div>
        </section>

        {/* FREQUENTLY ASKED QUESTIONS (FAQ ACCORDION) */}
        <section id="faq" className="px-4 py-16 max-w-4xl mx-auto">
          <div className="text-center">
            <span className="text-xs font-black tracking-widest uppercase text-orange-400">Got Questions?</span>
            <h2 className="mt-1 text-2xl sm:text-4xl font-black text-white">Frequently Asked Questions</h2>
          </div>

          <div className="mt-8 space-y-3">
            {[
              {
                q: 'क्या कस्टमर को कोई ऐप डाउनलोड करनी पड़ती है?',
                a: 'बिल्कुल नहीं! कस्टमर किसी भी फोन के कैमरे, Google Lens, Paytm या WhatsApp स्कैनर से टेबल QR स्कैन करेगा। 1 सेकंड में ब्राउज़र में मेन्यू खुल जाएगा — कोई ऐप डाउनलोड करने की जरूरत नहीं।'
              },
              {
                q: 'अगर कोई QR का फोटो खींचकर घर ले जाए तो क्या फेक ऑर्डर हो सकता है?',
                a: 'नहीं! ScanQ में हमारा पेटेंटेड Dual-Shield सिस्टम लगा है। हर स्कैन पर 1 बार का सिंगल-यूज़ पासकोड बनता है जो ऑर्डर होते ही खुद नष्ट हो जाता है। साथ ही 200m का लाइव GPS दायरा घर से आने वाले किसी भी ऑर्डर को 100% ब्लॉक कर देता है।'
              },
              {
                q: 'पेमेंट के पैसे सीधे किसके बैंक खाते में जाते हैं?',
                a: '100% पैसे सीधे आपके होटल के UPI ID / बैंक अकाउंट में जाते हैं। ScanQ 0% कमीशन लेता है और पैसों का कोई कटौता नहीं करता।'
              },
              {
                q: 'अगर होटल का इंटरनेट कुछ समय के लिए धीमा हो जाए तो?',
                a: 'ScanQ का लाइटवेट आर्किटेक्चर 2G/3G नेटवर्क पर भी स्मूथली काम करता है और रियल-टाइम SSE तकनीक से कम से कम डेटा की खपत करता है।'
              },
              {
                q: 'क्या हम खुद मेन्यू के दाम (Price) और फ़ोटो बदल सकते हैं?',
                a: 'हाँ! होटल ओनर अपने मोबाइल या कंप्यूटर से Admin Panel खोलकर किसी भी डिश का प्राइस, फोटो, या इन-स्टॉक/आउट-ऑफ-स्टॉक स्टेटस 1 सेकंड में अपडेट कर सकता है।'
              }
            ].map((faq, i) => {
              const isOpen = openFaq === i;
              return (
                <div
                  key={i}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden transition"
                >
                  <button
                    onClick={() => toggleFaq(i)}
                    className="w-full flex items-center justify-between p-4 text-left font-bold text-xs sm:text-sm text-white hover:text-orange-400"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180 text-orange-400' : 'text-slate-400'}`} />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 text-xs text-slate-300 leading-relaxed border-t border-white/5">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-[#070709] py-10 px-4 text-xs text-slate-400">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-base font-black text-white">
              Scan<span className="text-orange-500">Q</span>
            </span>
            <span>• Next-Gen Smart Dining SaaS</span>
          </div>

          <div className="flex items-center gap-4 text-[11px]">
            <a href="#features" className="hover:text-white transition">Features</a>
            <a href="#security" className="hover:text-white transition">Anti-Fake Shield</a>
            <a href="#pricing" className="hover:text-white transition">Pricing</a>
            <button onClick={() => navigate('/superadmin')} className="font-bold text-orange-400 hover:underline">
              Owner Console
            </button>
          </div>

          <div className="text-[11px] text-slate-400">
            Proudly Created &amp; Scaled by <span className="font-bold text-slate-200">Vishal Jain</span> • All Rights Reserved © {new Date().getFullYear()}
          </div>
        </div>
      </footer>
    </div>
  );
}
