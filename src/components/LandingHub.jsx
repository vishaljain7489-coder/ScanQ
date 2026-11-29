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
  PhoneCall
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

  return (
    <div className="min-h-screen bg-[#FFFBF7] text-slate-900">
      {/* Dark Charcoal Header */}
      <header className="sticky top-0 z-30 bg-[#141414] text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="relative h-10 w-10 overflow-hidden rounded-xl border border-orange-500/40 bg-[#141414]">
              <img
                src="/logos/scanq-official-logo.jpg"
                alt="ScanQ"
                className="absolute max-w-none"
                style={{ width: '175px', left: '-128px', top: '-50px' }}
              />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight">
                Scan<span className="text-orange-400">Q</span>
              </span>
              <p className="text-[10px] text-slate-400">Scan. Order. Enjoy. • v2.4.0 Cloud</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/connect')}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/20"
            >
              <KeyRound className="h-3.5 w-3.5 text-orange-400" /> Login
            </button>
            <a
              href="#register"
              className="rounded-full bg-orange-500 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-orange-600"
            >
              Sign Up
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section for Hotel & Restaurant Owners */}
      <section className="bg-gradient-to-b from-[#141414] via-[#1f1610] to-[#141414] px-4 py-14 text-center text-white">
        <div className="mx-auto max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/40 bg-orange-500/15 px-3.5 py-1 text-xs font-bold text-orange-300">
            <Sparkles className="h-3.5 w-3.5" /> Built for Hotels, Restaurants, Cafes &amp; Mall Food Courts
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Smart QR Ordering, Kitchen Display &amp;{' '}
            <span className="text-orange-400">1-Click Billing</span>
          </h1>
          <p className="mt-4 text-sm text-slate-300 sm:text-base">
            कस्टमर टेबल QR स्कैन करके खुद ऑर्डर करे, किचन में कुक को तुरंत अलर्ट व टाइम (ETA) दिखे, और काउंटर पर Red/Green 1-क्लिक बिलिंग हो — बिना किसी भारी कमीशन के!
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#register"
              className="inline-flex items-center gap-2 rounded-full bg-orange-500 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-orange-500/30 hover:bg-orange-600"
            >
              Register Your Restaurant <ArrowRight className="h-4 w-4" />
            </a>
            <button
              onClick={() => navigate('/table/5')}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-bold text-white hover:bg-white/20"
            >
              Try Live Customer Menu Demo
            </button>
          </div>
        </div>
      </section>

      {/* Why Restaurants Trust ScanQ */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-center text-2xl font-extrabold text-slate-900">Why Hotels Choose ScanQ?</h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: QrCode,
              title: 'Table-Wise QR Menu',
              desc: 'हर टेबल का अलग QR — स्कैन करते ही टेबल नंबर, होटल नाम और मेन्यू खुलता है।'
            },
            {
              icon: Bell,
              title: 'Waiter & Clean Table Alerts',
              desc: 'कस्टमर 1-टैप में पानी, एक्स्ट्रा प्लेट, वेटर या टेबल सफाई की रिक्वेस्ट भेज सकता है।'
            },
            {
              icon: ChefHat,
              title: 'Live Kitchen Display (KDS)',
              desc: 'कुक 1-टैप में ऑर्डर रिसीव और ETA (10–20 min) सेट करता है, जो कस्टमर को लाइव दिखता है।'
            },
            {
              icon: CreditCard,
              title: '0% Commission UPI + Billing',
              desc: 'Instant Online (0% UPI) या Cash on Counter — Red से Green होते ही डिजिटल बिल जनरेट!'
            }
          ].map((f, i) => {
            const Icon = f.icon;
            return (
              <div key={i} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3 text-sm font-extrabold text-slate-900">{f.title}</h3>
                <p className="mt-1.5 text-xs text-slate-600">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Transparent Pricing Plans */}
      <section className="bg-slate-900 px-4 py-12 text-white">
        <div className="mx-auto max-w-5xl">
          <div className="text-center">
            <h2 className="text-2xl font-extrabold">Simple, Low-Cost Pricing</h2>
            <p className="mt-1.5 text-xs text-slate-400">
              1st-Time Setup Cost as per your shop &amp; tables + All-Inclusive Maintenance Plans
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              {
                name: 'Monthly Plan',
                price: '₹999',
                period: '/ month',
                badge: 'Starter',
                features: [
                  'Customer QR + Kitchen + Admin Panels',
                  'Table QR Standee Generator',
                  '0% Commission Direct UPI',
                  'All Cloud Maintenance & Backups'
                ]
              },
              {
                name: '6-Month Plan',
                price: '₹4,999',
                period: '/ 6 months',
                badge: 'Most Popular • Save ₹995',
                highlight: true,
                features: [
                  'Everything in Monthly Plan',
                  '1 Month Effectively FREE',
                  'Priority WhatsApp & Call Support',
                  'Free Menu & Rate Updates'
                ]
              },
              {
                name: 'Annual Plan',
                price: '₹8,999',
                period: '/ year',
                badge: 'Best Value • 3 Months Free',
                features: [
                  'Everything in 6-Month Plan',
                  'Custom Branding & Tagline',
                  'All Future Cloud Updates Included',
                  'Dedicated Onboarding Visit'
                ]
              }
            ].map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col justify-between rounded-3xl border p-6 ${
                  plan.highlight
                    ? 'border-orange-500 bg-orange-500/10 shadow-xl shadow-orange-500/10'
                    : 'border-white/10 bg-white/5'
                }`}
              >
                <div>
                  <span className="rounded-full bg-orange-500/20 px-3 py-1 text-[10px] font-extrabold text-orange-300">
                    {plan.badge}
                  </span>
                  <h3 className="mt-3 text-lg font-extrabold">{plan.name}</h3>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold text-orange-400">{plan.price}</span>
                    <span className="text-xs text-slate-400">{plan.period}</span>
                  </div>
                  <ul className="mt-4 space-y-2 text-xs text-slate-300">
                    {plan.features.map((ft) => (
                      <li key={ft} className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" /> {ft}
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
                  className="mt-6 block w-full rounded-full bg-orange-500 py-2.5 text-center text-xs font-extrabold text-white hover:bg-orange-600"
                >
                  Choose {plan.name}
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Register / Book Setup Form */}
      <section id="register" className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-orange-600">
            <ShieldCheck className="h-5 w-5" />
            <span className="text-xs font-extrabold uppercase tracking-wider">Quick Onboarding</span>
          </div>
          <h2 className="mt-1 text-xl font-extrabold text-slate-900">
            Register Your Hotel / Restaurant
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Submit your details—our ScanQ team will visit, design your digital menu, and set up QR standees on your tables.
          </p>

          {submitted ? (
            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h3 className="mt-2 text-sm font-extrabold text-emerald-900">
                Registration Request Received!
              </h3>
              <p className="mt-1 text-xs text-emerald-700">
                Our team will contact you shortly to activate your ScanQ Hotel Code &amp; table QR setup.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="mt-4 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
              >
                Register Another Shop
              </button>
            </div>
          ) : (
            <form onSubmit={handleLeadSubmit} className="mt-4 space-y-3">
              <input
                type="text"
                required
                placeholder="Hotel / Restaurant Name (e.g. Apna Zaika, Vijay Nagar)"
                value={form.hotelName}
                onChange={(e) => setForm({ ...form, hotelName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-orange-500 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Owner Name"
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-orange-500 focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  placeholder="WhatsApp / Phone"
                  value={form.ownerPhone}
                  onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="email"
                  required
                  placeholder="Login Email ID"
                  value={form.ownerEmail}
                  onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-orange-500 focus:outline-none"
                />
                <input
                  type="password"
                  required
                  placeholder="Create Password"
                  value={form.ownerPassword}
                  onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Area / City (e.g. Vijay Nagar, Indore)"
                  value={form.cityArea}
                  onChange={(e) => setForm({ ...form, cityArea: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-orange-500 focus:outline-none"
                />
                <input
                  type="number"
                  min="1"
                  placeholder="No. of Tables"
                  value={form.totalTables}
                  onChange={(e) => setForm({ ...form, totalTables: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-orange-500 focus:outline-none"
                />
              </div>
              <select
                value={form.planName}
                onChange={(e) => setForm({ ...form, planName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
              >
                <option value="Monthly (₹999)">Monthly Plan — ₹999 / month (All Maintenance)</option>
                <option value="6-Month (₹4,999)">6-Month Plan — ₹4,999 (All Maintenance)</option>
                <option value="Annual (₹8,999)">Annual Plan — ₹8,999 (All Maintenance)</option>
              </select>
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-orange-500 py-3 text-sm font-extrabold text-white shadow-md hover:bg-orange-600 disabled:opacity-50"
              >
                <PhoneCall className="h-4 w-4" />
                {submitting ? 'Submitting...' : 'Request ScanQ Setup →'}
              </button>
            </form>
          )}
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        ScanQ • Smart Dining SaaS • Powered by Vishal Jain •{' '}
        <button onClick={() => navigate('/superadmin')} className="font-bold text-orange-600 hover:underline">
          Owner Console
        </button>
      </footer>
    </div>
  );
}
