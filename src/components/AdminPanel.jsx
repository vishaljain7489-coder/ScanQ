import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  QrCode,
  Utensils,
  BellRing,
  Printer,
  Plus,
  Trash2,
  ExternalLink,
  ChefHat,
  LayoutGrid,
  ClipboardList,
  Settings,
  Star,
  Volume2,
  VolumeX,
  Map,
  Shield,
  Lock,
  Unlock,
  MapPin,
  Sun,
  Moon,
  ImagePlus,
  Flame,
  Sparkles,
  LogOut,
  Wallet
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { speakHindiAlert, attachAudioUnlock, unlockAudioExplicit, useTheme } from '../hooks/useScanQ';
import { compressImageFile } from '../utils/imageUpload';
import PinLock from './PinLock';
import GeoFenceMapModal from './GeoFenceMapModal';

export default function AdminPanel({
  state,
  slug = 'royal-spice',
  connected,
  navigate,
  verifyPin,
  confirmPayment,
  confirmTablePayments,
  approveOrder,
  denyOrder,
  resolveServiceRequest,
  deleteOrder,
  restoreOrder,
  purgeOrder,
  updateHotel,
  addMenuItem,
  updateMenuItem,
  deleteMenuItem,
  seedDefaultMenu,
  approveTableAccess,
  denyTableAccess,
  releaseTable,
  blockTableSession,
  clearOutsideAttempts,
  addExpense,
  deleteExpense,
  restoreHisab,
  lastEvent
}) {
  const [unlocked, setUnlocked] = useState(
    () =>
      typeof window !== 'undefined' &&
      sessionStorage.getItem(`scanq_admin_${slug}`) === '1' &&
      Boolean(sessionStorage.getItem(`scanq_auth_admin_${slug}`))
  );

  React.useEffect(() => {
    const onExpired = () => setUnlocked(false);
    window.addEventListener('scanq_auth_expired', onExpired);
    return () => window.removeEventListener('scanq_auth_expired', onExpired);
  }, []);
  const { dark, toggleTheme } = useTheme();
  // Mobile-first bottom nav tabs: 'tables' | 'orders' | 'alerts' | 'menu' | 'qrcodes'
  const [tab, setTab] = useState('tables');
  const [soundOn, setSoundOn] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('scanq_admin_sound');
      return saved === null ? true : saved === '1';
    }
    return true;
  });

  const toggleSound = () => {
    setSoundOn((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('scanq_admin_sound', next ? '1' : '0');
      }
      if (next) {
        speakHindiAlert('order_created', { tableNumber: 1 });
      }
      return next;
    });
  };
  const [recentlyPaidTables, setRecentlyPaidTables] = useState({});
  const [hotelForm, setHotelForm] = useState(null);
  const [geoStatusMsg, setGeoStatusMsg] = useState('');
  const [showMapModal, setShowMapModal] = useState(false);
  const [newItem, setNewItem] = useState({
    categoryId: 'cat-roti',
    name: '',
    price: '',
    originalPrice: '',
    veg: true,
    description: '',
    image: '',
    highlight: ''
  });
  const [newDeal, setNewDeal] = useState({
    title: '',
    subtitle: '',
    badge: 'HOT DEAL',
    image: '',
    dishId: '',
    dealPrice: ''
  });
  const [promoMsg, setPromoMsg] = useState('');

  const lastHandledEventRef = React.useRef(null);

  React.useEffect(() => {
    const cleanup = attachAudioUnlock();
    const ka = setInterval(() => {
      if (soundOn) unlockAudioExplicit();
    }, 15000);
    return () => {
      cleanup();
      clearInterval(ka);
    };
  }, [soundOn]);

  React.useEffect(() => {
    if (!lastEvent || lastEvent._uid === lastHandledEventRef.current) return;
    lastHandledEventRef.current = lastEvent._uid;
    if (!soundOn) return;
    if (
      lastEvent.type === 'order_created' ||
      lastEvent.type === 'service_request' ||
      lastEvent.type === 'feedback_added' ||
      lastEvent.type === 'table_access_requested' ||
      lastEvent.type === 'outside_attempt' ||
      (lastEvent.type === 'order_updated' && lastEvent.payload?.isAddOn)
    ) {
      speakHindiAlert(lastEvent.type, lastEvent.payload);
    }
  }, [lastEvent, soundOn]);

  const hotel = state?.hotel || {
    name: 'Royal Spice Kitchen & Lounge',
    tagline: '',
    totalTables: 10,
    currency: '₹',
    gstPercent: 5
  };
  const orders = state?.orders || [];
  const categories = state?.categories || [];
  const menu = state?.menu || [];
  const serviceRequests = state?.serviceRequests || [];
  const feedbacks = state?.feedbacks || [];
  const recycleBin = state?.recycleBin || [];
  const tableTokens = state?.tableTokens || {};
  const outsideAttempts = state?.outsideAttempts || [];
  const tableApprovals = state?.tableApprovals || {};
  const pendingApprovals = useMemo(
    () => Object.values(tableApprovals).filter((a) => a && a.status === 'pending'),
    [tableApprovals]
  );
  const tableLockEnabled = hotel.tableLockEnabled !== false;
  const [busyApprovalTable, setBusyApprovalTable] = useState(null);
  const [busyPayTable, setBusyPayTable] = useState(null);
  const [adminToast, setAdminToast] = useState(null);
  const [hisabOpen, setHisabOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expMode, setExpMode] = useState('cash');
  const [savingExp, setSavingExp] = useState(false);
  const [restoringHisab, setRestoringHisab] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [orderTabFilter, setOrderTabFilter] = useState('all'); // 'all' | 'unpaid' | 'paid' | 'delivered'
  const autoRestoredRef = React.useRef(false);
  const [showRecycle, setShowRecycle] = useState(false);
  const [purgeTarget, setPurgeTarget] = useState(null);
  const [purgePin, setPurgePin] = useState('');
  const [purgeError, setPurgeError] = useState('');
  const pendingRequests = serviceRequests.filter((s) => s.status === 'pending');
  const expenses = state?.expenses || [];

  const showNotice = (title, message) => {
    setAdminToast({ title, message });
  };

  React.useEffect(() => {
    if (!adminToast) return;
    const t = setTimeout(() => setAdminToast(null), 4000);
    return () => clearTimeout(t);
  }, [adminToast]);

  // Keep today's orders & expenses snapshot safely cached in browser storage
  // and auto-restore automatically if free server container restarted blank
  React.useEffect(() => {
    if (typeof window === 'undefined' || !state) return;
    const key = `scanq_hisab_${slug}`;
    try {
      if (orders.length > 0 || expenses.length > 0) {
        localStorage.setItem(
          key,
          JSON.stringify({ orders: orders.slice(0, 150), expenses: expenses.slice(0, 150), savedAt: Date.now() })
        );
        setSavedSnapshot(null);
      } else if (recycleBin.length === 0) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && (parsed.orders?.length > 0 || parsed.expenses?.length > 0)) {
            if (!autoRestoredRef.current && restoreHisab) {
              autoRestoredRef.current = true;
              restoreHisab({
                orders: parsed.orders || [],
                expenses: parsed.expenses || []
              })
                .then((r) => {
                  if (r?.restoredOrders > 0 || r?.restoredExpenses > 0) {
                    showNotice(
                      'Hisab Auto-Restored ♻️',
                      `Recovered ${r.restoredOrders || 0} order(s) & ${r.restoredExpenses || 0} expense(s)!`
                    );
                  }
                })
                .catch(() => setSavedSnapshot(parsed));
            } else {
              setSavedSnapshot(parsed);
            }
          }
        }
      }
    } catch {}
  }, [state, orders, expenses, recycleBin.length, slug, restoreHisab]);

  const handleSafeDeleteOrder = async (orderId) => {
    if (!deleteOrder) return;
    try {
      const remaining = orders.filter((o) => o.id !== orderId);
      localStorage.setItem(
        `scanq_hisab_${slug}`,
        JSON.stringify({ orders: remaining.slice(0, 150), expenses: expenses.slice(0, 150), savedAt: Date.now() })
      );
    } catch {}
    await deleteOrder(orderId);
  };

  const handleRestoreSnapshot = async () => {
    if (!restoreHisab || !savedSnapshot || restoringHisab) return;
    setRestoringHisab(true);
    try {
      const r = await restoreHisab({
        orders: savedSnapshot.orders || [],
        expenses: savedSnapshot.expenses || []
      });
      setSavedSnapshot(null);
      showNotice(
        'Hisab Restored ♻️',
        `Restored ${r.restoredOrders || 0} order(s) and ${r.restoredExpenses || 0} expense(s)!`
      );
    } finally {
      setRestoringHisab(false);
    }
  };

  const handleConfirmTablePay = async (tableNum, amount = 0) => {
    if (!confirmTablePayments || busyPayTable === tableNum) return;
    setBusyPayTable(tableNum);
    try {
      setRecentlyPaidTables((prev) => ({ ...prev, [tableNum]: true }));
      setTimeout(() => {
        setRecentlyPaidTables((prev) => ({ ...prev, [tableNum]: false }));
      }, 6000);
      await confirmTablePayments(tableNum);
      showNotice(
        'Payment Added to Paid Revenue 🟢',
        `Table #${tableNum} ka ${hotel.currency}${amount} Paid Revenue me add ho gaya!`
      );
    } finally {
      setBusyPayTable(null);
    }
  };

  const handleAddExpenseSubmit = async (e) => {
    e.preventDefault();
    if (!addExpense || savingExp) return;
    const amt = Number(expAmount);
    if (!expTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    setSavingExp(true);
    try {
      await addExpense({ title: expTitle.trim(), amount: amt, mode: expMode });
      showNotice('Kharch Added 💸', `${expTitle.trim()} (${hotel.currency}${Math.round(amt)} • ${expMode.toUpperCase()}) recorded.`);
      setExpTitle('');
      setExpAmount('');
    } finally {
      setSavingExp(false);
    }
  };

  const handleApproveTable = async (tNum) => {
    if (!approveTableAccess || busyApprovalTable === tNum) return;
    setBusyApprovalTable(tNum);
    try {
      await approveTableAccess(tNum);
    } finally {
      setBusyApprovalTable(null);
    }
  };

  const handleDenyTable = async (tNum) => {
    if (!denyTableAccess || busyApprovalTable === tNum) return;
    setBusyApprovalTable(tNum);
    try {
      await denyTableAccess(tNum);
    } finally {
      setBusyApprovalTable(null);
    }
  };

  const stats = useMemo(() => {
    let paidAmount = 0;
    let paidOrdersCount = 0;
    let pendingAmount = 0;
    let todayTotalSale = 0;
    let todayPaid = 0;
    let todayOnlinePaid = 0;
    let todayCashPaid = 0;
    let todayPending = 0;
    let todayOrdersCount = 0;
    let todayExpenses = 0;
    let todayCashExpense = 0;
    let todayOnlineExpense = 0;
    let totalExpenses = 0;
    const todayStr = new Date().toDateString();

    for (const o of orders) {
      if (o.adminApprovalStatus === 'denied' || o.orderStatus === 'denied') continue;
      if (o.paymentStatus === 'paid') {
        paidAmount += o.total;
        paidOrdersCount += 1;
      } else {
        pendingAmount += o.total;
      }

      const isToday = new Date(o.createdAt || Date.now()).toDateString() === todayStr;
      if (isToday) {
        todayOrdersCount += 1;
        todayTotalSale += o.total;
        if (o.paymentStatus === 'paid') {
          todayPaid += o.total;
          if (o.paymentMethod === 'online') todayOnlinePaid += o.total;
          else todayCashPaid += o.total;
        } else {
          todayPending += o.total;
        }
      }
    }

    for (const ex of expenses) {
      const amt = Number(ex.amount) || 0;
      totalExpenses += amt;
      if (new Date(ex.createdAt || Date.now()).toDateString() === todayStr) {
        todayExpenses += amt;
        if (ex.mode === 'online') todayOnlineExpense += amt;
        else todayCashExpense += amt;
      }
    }

    const netCashInGalla = todayCashPaid - todayCashExpense;
    const todayNetProfit = todayPaid - todayExpenses;

    return {
      totalOrders: orders.length,
      paidOrdersCount,
      paidAmount,
      pendingAmount,
      pendingAlerts: pendingRequests.length,
      todayTotalSale,
      todayPaid,
      todayOnlinePaid,
      todayCashPaid,
      todayPending,
      todayOrdersCount,
      todayExpenses,
      todayCashExpense,
      todayOnlineExpense,
      totalExpenses,
      netCashInGalla,
      todayNetProfit
    };
  }, [orders, expenses, pendingRequests]);

  const paidOrdersList = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'paid'),
    [orders]
  );

  const pendingIncomingOrders = useMemo(
    () => orders.filter((o) => o.adminApprovalStatus === 'pending' && o.orderStatus !== 'denied'),
    [orders]
  );

  const tableSummaries = useMemo(() => {
    return Array.from({ length: hotel.totalTables || 10 }, (_, idx) => {
      const tableNum = idx + 1;
      const tOrders = orders.filter((o) => o.tableNumber === tableNum && o.adminApprovalStatus !== 'denied' && o.orderStatus !== 'denied');
      const pendingOrders = tOrders.filter((o) => o.paymentStatus !== 'paid');
      const paidOrders = tOrders.filter((o) => o.paymentStatus === 'paid');
      const pendingTotal = pendingOrders.reduce((s, o) => s + o.total, 0);
      const paidTotal = paidOrders.reduce((s, o) => s + o.total, 0);
      const recentlyPaid = Boolean(recentlyPaidTables[tableNum]);
      const lastPaidOrder = paidOrders[0] || null;
      const lastPaidAmount = recentlyPaid
        ? paidOrders.reduce((s, o) => s + o.total, 0)
        : 0;
      const hasCompletedKitchenOrder = pendingOrders.some(
        (o) => o.orderStatus === 'ready' || o.orderStatus === 'delivered'
      );
      const hasOnlineClaim = pendingOrders.some((o) => o.paymentMethod === 'online');
      return {
        tableNum,
        orders: tOrders,
        pendingOrders,
        pendingTotal,
        paidTotal,
        lastPaidOrder,
        recentlyPaid,
        lastPaidAmount,
        hasCompletedKitchenOrder,
        hasOnlineClaim
      };
    });
  }, [hotel.totalTables, orders, recentlyPaidTables]);

  const pendingPaymentAlerts = useMemo(
    () =>
      tableSummaries
        .filter((t) => t.pendingTotal > 0)
        .sort((a, b) => Number(b.hasCompletedKitchenOrder || b.hasOnlineClaim) - Number(a.hasCompletedKitchenOrder || a.hasOnlineClaim)),
    [tableSummaries]
  );

  const handleSaveHotel = async (e) => {
    e.preventDefault();
    if (!hotelForm) return;
    await updateHotel(hotelForm);
    setHotelForm(null);
  };

  const handleAddMenu = async (e) => {
    e.preventDefault();
    if (!newItem.name.trim() || !newItem.price) return;
    await addMenuItem(newItem);
    setNewItem({ ...newItem, name: '', price: '', originalPrice: '', description: '', image: '', highlight: '' });
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';

  if (state?.subscription && (state.subscription.status !== 'active' || state.isServiceActive === false)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#141414] px-6 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/20 text-3xl">🔒</div>
        <h1 className="mt-4 text-xl font-extrabold">{hotel.name} — Paused</h1>
        <p className="mt-2 rounded-full bg-red-500/20 px-4 py-1 text-xs font-bold text-red-300">
          Subscription Expired or Under Maintenance
        </p>
        <p className="mt-3 max-w-sm text-xs text-slate-400">
          Your ScanQ Admin &amp; QR ordering is paused. Contact ScanQ Owner (Vishal Jain) to reactivate.
        </p>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <PinLock
        roleLabel="Admin"
        verifyPin={verifyPin}
        onUnlocked={() => {
          sessionStorage.setItem(`scanq_admin_${slug}`, '1');
          setUnlocked(true);
        }}
        navigate={navigate}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F5F9] pb-24 lg:pb-10 text-slate-900 dark:bg-[#0D0D11] dark:text-slate-100 transition-colors">
      <div className="mx-auto flex max-w-[1400px] gap-5 px-3 pt-3 sm:px-5 lg:pt-5">
        {/* Left Floating Dark Pill Navigation Rail (Desktop / Tablet, Matches Reference) */}
        <aside className="no-print hidden lg:flex flex-col items-center justify-between sticky top-5 h-[calc(100vh-2.5rem)] w-[72px] shrink-0 rounded-[32px] bg-[#191724] py-4 text-white shadow-2xl border border-white/10">
          <div className="flex flex-col items-center gap-4 w-full">
            <button
              onClick={() => navigate('/')}
              title="ScanQ Home"
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-md hover:brightness-110 transition"
            >
              <ChefHat className="h-5 w-5" />
            </button>

            <div className="mt-2 flex flex-col items-center gap-2.5 w-full px-2">
              {[
                { id: 'tables', label: 'Live Tables', icon: LayoutGrid, badge: pendingApprovals.length },
                { id: 'orders', label: 'Orders & Billing', icon: ClipboardList, badge: pendingIncomingOrders.length },
                { id: 'alerts', label: 'Staff Alerts', icon: BellRing, badge: stats.pendingAlerts + outsideAttempts.length },
                { id: 'menu', label: 'Menu, Offers & Settings', icon: Settings },
                { id: 'qrcodes', label: 'Table QR Codes', icon: QrCode }
              ].map((nav) => {
                const Icon = nav.icon;
                const active = tab === nav.id;
                return (
                  <button
                    key={nav.id}
                    onClick={() => setTab(nav.id)}
                    title={nav.label}
                    className={`relative flex h-11 w-11 items-center justify-center rounded-full transition-all ${
                      active
                        ? 'translate-x-3 bg-[#FFE8DF] text-orange-600 shadow-lg ring-4 ring-[#F6F5F9] dark:ring-[#0D0D11]'
                        : 'text-slate-400 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {nav.badge > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-black text-white">
                        {nav.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <div className="my-1 h-px w-8 bg-white/10" />

              <button
                type="button"
                onClick={() => setShowMapModal(true)}
                title="Open Live Geo-Fence Map"
                className="flex h-11 w-11 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-orange-400 transition"
              >
                <Map className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setHisabOpen((v) => !v)}
                title="Today's Hisab & Galla"
                className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                  hisabOpen ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Wallet className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(`/r/${slug}/kitchen`)}
              title="Open Kitchen KDS"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-xs font-black text-orange-300 hover:bg-white/20"
            >
              KDS
            </button>
            <button
              type="button"
              onClick={() => {
                sessionStorage.removeItem(`scanq_admin_${slug}`);
                sessionStorage.removeItem(`scanq_auth_admin_${slug}`);
                setUnlocked(false);
              }}
              title="Lock Admin Panel"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-red-500/15 text-red-300 hover:bg-red-500/30 transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </aside>

        {/* Right Main Bento Workspace */}
        <div className="min-w-0 flex-1">
          {/* Clean Top Studio Header */}
          <header className="no-print sticky top-3 z-30 mb-4 rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-2.5 shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-[#17171D]/90">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  onClick={() => navigate('/')}
                  className="lg:hidden rounded-xl bg-slate-100 p-2 text-slate-700 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-200"
                  title="Back to Hub"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                      {hotel.name}
                    </h1>
                    <span className="rounded-full bg-[#FFE8DF] px-2.5 py-0.5 text-[10px] font-extrabold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
                      Admin Studio
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    <span className={connected ? 'text-emerald-600 font-bold dark:text-emerald-400' : 'text-red-500 font-bold'}>
                      {connected ? '● Live Sync' : '○ Offline'}
                    </span>{' '}
                    • Manage tables, orders, menu &amp; offers
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={toggleTheme}
                  className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100 transition active:scale-95 dark:border-white/15 dark:bg-white/10 dark:text-amber-300"
                  title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                >
                  {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{dark ? 'Light' : 'Dark'}</span>
                </button>
                <button
                  onClick={toggleSound}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition-all shadow-2xs active:scale-95 ${
                    soundOn
                      ? 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-400/40 hover:bg-emerald-400'
                      : 'bg-red-100 text-red-700 border border-red-200 hover:bg-red-200 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/40'
                  }`}
                  title={soundOn ? 'Click to Mute' : 'Click to Turn On Sound'}
                >
                  {soundOn ? (
                    <>
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-slate-950 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-slate-950"></span>
                      </span>
                      <Volume2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Sound: ON</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Sound: OFF</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-6xl">
        {/* 7-Day Free Demo Daily Validity Banner */}
        {state?.demoInfo?.isDemo && (
          <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-purple-300 bg-gradient-to-r from-purple-50 to-orange-50 px-4 py-2.5 text-xs shadow-xs dark:border-purple-500/40 dark:from-purple-500/20 dark:to-orange-500/15">
            <div className="font-extrabold text-purple-950 dark:text-purple-100">
              🎁 7-Day Free Demo Mode •{' '}
              <span className="text-orange-600 dark:text-orange-300">
                {state.demoInfo.daysLeft} Day(s) Remaining
              </span>{' '}
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                (Valid till {state.demoInfo.expiresAt})
              </span>
            </div>
            <span className="rounded-full bg-purple-600 px-3 py-1 text-[10px] font-black text-white">
              Demo PIN: 1234
            </span>
          </div>
        )}

        {/* Instant Confirmation Toast */}
        {adminToast && (
          <div className="no-print mb-3 flex items-center justify-between gap-2 rounded-2xl border border-emerald-400/50 bg-emerald-600 px-4 py-2.5 text-white shadow-lg">
            <div className="text-xs">
              <span className="font-black">{adminToast.title}</span> — {adminToast.message}
            </div>
            <button onClick={() => setAdminToast(null)} className="text-white/80 hover:text-white text-xs font-bold">
              ✕
            </button>
          </div>
        )}

        {/* Saved Snapshot Recovery Banner (protects revenue if free server container restarts) */}
        {savedSnapshot && (
          <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/50 bg-sky-50 p-3 text-xs dark:bg-sky-500/15 dark:border-sky-500/40">
            <div>
              <p className="font-extrabold text-sky-900 dark:text-sky-200">
                ♻️ Saved Hisab Backup Available ({savedSnapshot.orders?.length || 0} Orders • {savedSnapshot.expenses?.length || 0} Expenses)
              </p>
              <p className="text-[11px] text-sky-700 dark:text-sky-300">
                Server restart hone ke baad bhi apna pichla Paid Revenue &amp; Kharch hisab 1-click me wapas layein.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={restoringHisab}
                onClick={handleRestoreSnapshot}
                className="rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-sky-500 disabled:opacity-50"
              >
                {restoringHisab ? 'Restoring...' : '♻️ Restore Saved Hisab'}
              </button>
              <button
                type="button"
                onClick={() => {
                  try { localStorage.removeItem(`scanq_hisab_${slug}`); } catch {}
                  setSavedSnapshot(null);
                }}
                className="rounded-xl border border-sky-300 px-2.5 py-1.5 text-[11px] font-bold text-sky-800 dark:border-white/15 dark:text-slate-300"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Sticky Incoming Orders Approval Queue (shows Distance, Accuracy & Suspicious Badge; Kitchen shows only Approved) */}
        {pendingIncomingOrders.length > 0 && (
          <div className="no-print mb-4 space-y-2">
            {pendingIncomingOrders.map((ord) => (
              <div
                key={`ord-app-${ord.id}`}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-3.5 shadow-md ${
                  ord.suspicious
                    ? 'border-red-500/70 bg-red-50 dark:border-red-500/60 dark:bg-red-500/15'
                    : 'border-orange-400/70 bg-orange-50 dark:border-orange-500/50 dark:bg-orange-500/15'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-[#141414] px-2.5 py-0.5 text-xs font-black text-white dark:bg-orange-500">
                      Table #{ord.tableNumber} • {ord.id}
                    </span>
                    {ord.suspicious && (
                      <span
                        title={ord.suspiciousReason || 'Near geofence boundary or poor GPS accuracy'}
                        className="rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-black text-white animate-pulse"
                      >
                        ⚠️ SUSPICIOUS
                      </span>
                    )}
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                      📍 {ord.distanceMeters != null ? `${ord.distanceMeters}m away` : 'GPS Checked'}
                      {ord.locationAccuracy != null ? ` • 🎯 ±${ord.locationAccuracy}m` : ''}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {(ord.items || []).map((i) => `${i.qty}× ${i.name}`).join(', ')} ({hotel.currency}{ord.total})
                  </p>
                  <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                    ⏰ {new Date(ord.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {ord.suspiciousReason ? ` • ⚠️ ${ord.suspiciousReason}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!approveOrder) return;
                      await approveOrder(ord.id);
                      showNotice('Order Approved ✅', `Order ${ord.id} sent to Kitchen Display!`);
                    }}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500 active:scale-95 transition"
                  >
                    ✅ Approve → Kitchen
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!denyOrder) return;
                      await denyOrder(ord.id);
                      showNotice('Order Denied 🚫', `Order ${ord.id} blocked from Kitchen.`);
                    }}
                    className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-red-500 active:scale-95 transition"
                  >
                    🚫 Deny
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Sticky Payment Confirmation Notification Messages ("Table #1 ka payment aa gaya hai kya?") */}
        {pendingPaymentAlerts.length > 0 && (
          <div className="no-print mb-4 space-y-2">
            {pendingPaymentAlerts.map((pt) => {
              const latestOrder = pt.pendingOrders[0];
              const payModeLabel =
                latestOrder?.paymentMethod === 'online'
                  ? '📲 UPI Online ("I Have Paid")'
                  : latestOrder?.paymentMethod === 'cash_counter'
                  ? '💵 Cash on Counter'
                  : '🍽️ Pay After Food';
              return (
                <div
                  key={`pay-alert-${pt.tableNum}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-emerald-500/60 bg-emerald-50 p-3.5 shadow-md dark:border-emerald-500/50 dark:bg-emerald-500/15"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-lg text-white">
                      💰
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          Table #{pt.tableNum} ka Payment ({hotel.currency}{pt.pendingTotal}) aa gaya hai kya?
                        </span>
                        {pt.hasCompletedKitchenOrder && (
                          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white">
                            ✅ Order Complete / Ready
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {pt.pendingOrders.length} Order(s) ({pt.pendingOrders.map((o) => o.id).join(', ')}) • {payModeLabel}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyPayTable === pt.tableNum}
                    onClick={() => handleConfirmTablePay(pt.tableNum, pt.pendingTotal)}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500 active:scale-95 transition disabled:opacity-50"
                  >
                    {busyPayTable === pt.tableNum
                      ? 'Adding...'
                      : `✅ Haan, Payment Aa Gaya (+${hotel.currency}${pt.pendingTotal})`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Sticky Live QR Scan Approval Alerts (Approve / Deny Customer Table Access) */}
        {pendingApprovals.length > 0 && (
          <div className="no-print mb-4 space-y-2">
            {pendingApprovals.map((req) => (
              <div
                key={req.requestId || req.tableNumber}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 shadow-md dark:border-amber-500/50 dark:bg-amber-500/15"
              >
                <div className="flex items-start gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-lg text-white animate-pulse">
                    🔔
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-black text-slate-900 dark:text-white">
                        Table #{req.tableNumber} QR Scan Approval
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                        {req.distanceMeters != null ? `📍 ${req.distanceMeters}m inside` : '📍 GPS Allowed'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Guest: <strong>{req.guestName || 'Guest'}</strong> • {req.deviceLabel || 'Mobile'} • ⏰ {req.timeIST} ({req.dateIST})
                    </p>
                    {req.latitude != null && req.longitude != null && (
                      <p className="mt-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        GPS: {Number(req.latitude).toFixed(5)}, {Number(req.longitude).toFixed(5)}{' '}
                        <a
                          href={`https://www.google.com/maps?q=${req.latitude},${req.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-sans font-bold text-orange-600 hover:underline dark:text-orange-400"
                        >
                          🗺️ View Map
                        </a>
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyApprovalTable === req.tableNumber}
                    onClick={() => handleApproveTable(req.tableNumber)}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500 active:scale-95 transition disabled:opacity-50"
                  >
                    {busyApprovalTable === req.tableNumber ? 'Approving...' : '✅ Approve & Track GPS'}
                  </button>
                  <button
                    type="button"
                    disabled={busyApprovalTable === req.tableNumber}
                    onClick={() => handleDenyTable(req.tableNumber)}
                    className="rounded-xl bg-red-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-red-500 active:scale-95 transition disabled:opacity-50"
                  >
                    🚫 Deny
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pastel Bento KPI Strip (Matches Reference Soft Cards) */}
        <div className="no-print grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-[22px] border border-emerald-200/80 bg-[#E7F8EE] p-4 shadow-2xs dark:border-emerald-500/30 dark:bg-emerald-500/15">
            <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">🟢 Paid Revenue</p>
            <p className="mt-1 text-xl font-black text-emerald-800 dark:text-emerald-300">
              {hotel.currency}
              {stats.paidAmount}
            </p>
            <p className="text-[10px] font-semibold text-emerald-700/80 dark:text-emerald-300/80">
              {stats.paidOrdersCount} Bill(s) Settled
            </p>
          </div>
          <div className="rounded-[22px] border border-rose-200/80 bg-[#FFEAE8] p-4 shadow-2xs dark:border-red-500/30 dark:bg-red-500/15">
            <p className="text-[11px] font-bold text-rose-800 dark:text-red-300">🔴 Pending Due</p>
            <p className="mt-1 text-xl font-black text-rose-800 dark:text-red-300">
              {hotel.currency}
              {stats.pendingAmount}
            </p>
            <p className="text-[10px] font-semibold text-rose-700/80 dark:text-red-300/70">
              {pendingPaymentAlerts.length} Table(s) Due
            </p>
          </div>
          <div className="rounded-[22px] border border-purple-200/80 bg-[#EFEAFF] p-4 shadow-2xs dark:border-purple-500/30 dark:bg-purple-500/15">
            <p className="text-[11px] font-bold text-purple-900 dark:text-purple-200">📦 Total Orders</p>
            <p className="mt-1 text-xl font-black text-purple-900 dark:text-purple-200">{stats.totalOrders}</p>
            <p className="text-[10px] font-semibold text-purple-700/80 dark:text-purple-300/80">
              {stats.todayOrdersCount} Today
            </p>
          </div>
          <div
            onClick={() => setTab('alerts')}
            className="cursor-pointer rounded-[22px] border border-amber-200/80 bg-[#FFF3DF] p-4 shadow-2xs transition hover:brightness-98 dark:border-orange-500/30 dark:bg-orange-500/15"
          >
            <p className="text-[11px] font-bold text-amber-900 dark:text-orange-300">🔔 Staff Alerts</p>
            <p className="mt-1 text-xl font-black text-amber-900 dark:text-orange-300">{stats.pendingAlerts}</p>
            <p className="text-[10px] font-semibold text-amber-800/80 dark:text-orange-300/70">
              Tap to view requests
            </p>
          </div>
        </div>

        {/* Quick Restaurant Control Tiles ("What do you need?" Bento Launcher) */}
        <div className="no-print mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {[
            { id: 'tables', label: 'Tables', icon: LayoutGrid, action: () => setTab('tables') },
            { id: 'orders', label: 'Orders', icon: ClipboardList, action: () => setTab('orders') },
            { id: 'alerts', label: 'Alerts', icon: BellRing, action: () => setTab('alerts') },
            { id: 'menu', label: 'Menu & Photo', icon: Utensils, action: () => setTab('menu') },
            { id: 'offers', label: 'Hot Deals', icon: Flame, action: () => setTab('menu') },
            { id: 'qrcodes', label: 'QR Print', icon: QrCode, action: () => setTab('qrcodes') },
            { id: 'map', label: 'Geo Map', icon: Map, action: () => setShowMapModal(true) },
            { id: 'kds', label: 'Kitchen', icon: ChefHat, action: () => navigate(`/r/${slug}/kitchen`) }
          ].map((tile) => {
            const Icon = tile.icon;
            const active = tab === tile.id;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={tile.action}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-2.5 text-center transition hover:shadow-sm active:scale-95 ${
                  active
                    ? 'border-orange-300 bg-[#FFE8DF] text-orange-800 dark:border-orange-500/40 dark:bg-orange-500/20 dark:text-orange-200'
                    : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-[#17171D] dark:text-slate-200'
                }`}
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${
                    active ? 'bg-[#191724] text-white' : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-[10px] font-extrabold leading-tight">{tile.label}</span>
              </button>
            );
          })}
        </div>

        {/* Today's Full-Day Galla, Earnings & Expense Summary Box */}
        <div className="no-print mt-3 rounded-2xl border border-slate-200 bg-[#141414] p-4 text-white shadow-sm dark:border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                📊 Today&apos;s Full-Day Galla &amp; Hisab (आज का हिसाब-किताब)
              </p>
              <p className="text-[11px] text-slate-400">
                {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} •{' '}
                {stats.todayOrdersCount} Order(s) Today • Sale: {hotel.currency}{stats.todayTotalSale}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right mr-1">
                <p className="text-[10px] text-slate-400">आज की शुद्ध कमाई (Net Earning)</p>
                <p className="text-lg font-extrabold text-emerald-400">
                  {hotel.currency}{stats.todayNetProfit}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHisabOpen((v) => !v)}
                className="rounded-xl border border-orange-500/50 bg-orange-500/20 px-3 py-2 text-[11px] font-extrabold text-orange-300 hover:bg-orange-500/30 transition"
              >
                {hisabOpen ? 'Hide Galla ▲' : '💸 Add Kharch / Ledger ▼'}
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-white/10 pt-3 text-xs">
            <div className="rounded-xl bg-emerald-500/15 px-3 py-2">
              <p className="text-[10px] font-semibold text-emerald-300">📲 आज UPI आया</p>
              <p className="text-sm font-extrabold text-emerald-400">
                {hotel.currency}{stats.todayOnlinePaid}
              </p>
            </div>
            <div className="rounded-xl bg-sky-500/15 px-3 py-2">
              <p className="text-[10px] font-semibold text-sky-300">💵 आज Cash आया</p>
              <p className="text-sm font-extrabold text-sky-300">
                {hotel.currency}{stats.todayCashPaid}
              </p>
            </div>
            <div className="rounded-xl bg-amber-500/15 px-3 py-2">
              <p className="text-[10px] font-semibold text-amber-300">💸 आज का खर्च (Kharch)</p>
              <p className="text-sm font-extrabold text-amber-300">
                {hotel.currency}{stats.todayExpenses}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2">
              <p className="text-[10px] font-semibold text-slate-300">🏦 गल्ले में नकद (Cash in Hand)</p>
              <p className="text-sm font-extrabold text-white">
                {hotel.currency}{stats.netCashInGalla}
              </p>
            </div>
          </div>

          {hisabOpen && (
            <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
              {/* Quick Add Expense Form */}
              <form onSubmit={handleAddExpenseSubmit} className="grid gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="Kharch Name (e.g. Paneer, Gas, Tea)"
                  className="sm:col-span-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-orange-500 focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min="1"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="₹ Amount"
                    className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-orange-500 focus:outline-none"
                  />
                  <select
                    value={expMode}
                    onChange={(e) => setExpMode(e.target.value)}
                    className="rounded-xl border border-white/15 bg-[#1C1C22] px-2 py-2 text-[11px] font-bold text-white"
                  >
                    <option value="cash">Cash</option>
                    <option value="online">UPI</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={savingExp}
                  className="rounded-xl bg-orange-500 px-3 py-2 text-xs font-extrabold text-white hover:bg-orange-600 disabled:opacity-50"
                >
                  {savingExp ? 'Saving...' : '+ Add Kharch'}
                </button>
              </form>

              {/* Cleared Payments & Expenses Ledgers */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="text-[11px] font-extrabold text-emerald-400">
                    ✅ Cleared Payments ({paidOrdersList.length} • Total {hotel.currency}{stats.paidAmount})
                  </p>
                  {paidOrdersList.length === 0 ? (
                    <p className="mt-2 text-[11px] text-slate-400">Abhi tak koi settled payment nahi hai.</p>
                  ) : (
                    <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                      {paidOrdersList.slice(0, 15).map((po) => (
                        <div key={po.id} className="flex items-center justify-between rounded-lg bg-black/30 px-2.5 py-1.5 text-[11px]">
                          <div>
                            <span className="font-bold text-white">Table #{po.tableNumber}</span>{' '}
                            <span className="text-slate-400">• {po.id}</span>
                            <p className="text-[10px] text-slate-400">
                              {po.paymentMethod === 'online' ? '📲 UPI' : '💵 Cash'} •{' '}
                              {new Date(po.paidAt || po.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                          <span className="font-extrabold text-emerald-400">
                            +{hotel.currency}{po.total}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="text-[11px] font-extrabold text-amber-300">
                    💸 Expenses Log ({expenses.length} • Total {hotel.currency}{stats.totalExpenses})
                  </p>
                  {expenses.length === 0 ? (
                    <p className="mt-2 text-[11px] text-slate-400">Koi kharch add nahi kiya gaya hai.</p>
                  ) : (
                    <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                      {expenses.slice(0, 15).map((ex) => (
                        <div key={ex.id} className="flex items-center justify-between rounded-lg bg-black/30 px-2.5 py-1.5 text-[11px]">
                          <div>
                            <span className="font-bold text-white">{ex.title}</span>
                            <p className="text-[10px] text-slate-400">
                              {ex.mode === 'online' ? '📲 UPI' : '💵 Cash (Galla)'} •{' '}
                              {new Date(ex.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-amber-300">
                              -{hotel.currency}{ex.amount}
                            </span>
                            {deleteExpense && (
                              <button
                                type="button"
                                onClick={() => deleteExpense(ex.id)}
                                className="text-red-400 hover:text-red-300 text-xs font-bold"
                                title="Delete expense"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* TAB 1: TABLES (Mobile-First Grid) */}
        {tab === 'tables' && (
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-white/10 dark:bg-[#17171D]">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Live Tables (Red = Payment Due • Green = Paid)
                </h2>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {hotel.geoFence?.mode === 'polygon' && (hotel.geoFence?.polygonPoints?.length || 0) >= 3
                    ? `🟢 Pin-to-Pin Area Active: ${hotel.geoFence.polygonPoints.length} corner pins`
                    : hotel.geoFence?.lat
                      ? `🟢 Map Circle Active: ${hotel.geoFence.radiusMeters || 100}m around restaurant`
                      : '⚠️ Set your restaurant location on Map to block outside fake orders'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateHotel({ tableLockEnabled: !tableLockEnabled })}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-extrabold transition ${
                    tableLockEnabled
                      ? 'bg-slate-900 text-white shadow-xs dark:bg-orange-500'
                      : 'border border-slate-300 bg-slate-100 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-slate-300'
                  }`}
                >
                  {tableLockEnabled ? <Lock className="h-3.5 w-3.5 text-orange-400 dark:text-white" /> : <Unlock className="h-3.5 w-3.5" />}
                  Table Lock: {tableLockEnabled ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMapModal(true)}
                  className="flex items-center gap-1.5 rounded-xl bg-orange-500 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs hover:bg-orange-600 transition"
                >
                  <Map className="h-3.5 w-3.5" />
                  {hotel.geoFence?.mode === 'polygon' && (hotel.geoFence?.polygonPoints?.length || 0) >= 3
                    ? `Pin Area (${hotel.geoFence.polygonPoints.length} pins)`
                    : hotel.geoFence?.lat
                      ? `Map Circle (${hotel.geoFence.radiusMeters || 100}m)`
                      : 'Set Map Zone 📍'}
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {tableSummaries.map((t) => {
                const hasPending = t.pendingTotal > 0;
                const isBlinkingGreen = t.recentlyPaid;
                const sessionInfo = state?.tableSessions?.[t.tableNum];
                const approvalInfo = tableApprovals?.[t.tableNum];
                const isPendingApproval = approvalInfo?.status === 'pending';
                const isDenied = approvalInfo?.status === 'denied';
                const isOccupied = sessionInfo?.status === 'occupied';

                return (
                  <div
                    key={t.tableNum}
                    className={`flex flex-col justify-between rounded-2xl border p-5 shadow-sm transition-all duration-200 ${
                      isPendingApproval
                        ? 'border-amber-400 bg-amber-50/80 ring-2 ring-amber-400/40 dark:border-amber-500/60 dark:bg-amber-500/15'
                        : hasPending
                        ? 'border-red-300 bg-red-50/70 ring-1 ring-red-400/30 dark:border-red-500/40 dark:bg-red-500/10'
                        : isBlinkingGreen
                        ? 'animate-pulse border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400/50 dark:bg-emerald-500/15'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-[#17171D] dark:hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
                        <span className="text-base font-extrabold text-slate-900 dark:text-white">Table #{t.tableNum}</span>
                        {isPendingApproval ? (
                          <span className="rounded-full bg-amber-500 px-2.5 py-1 text-[10px] font-black text-white shadow-xs">
                            ⏳ APPROVAL
                          </span>
                        ) : hasPending ? (
                          <span className="rounded-full bg-red-600 px-3 py-1 text-xs font-black text-white shadow-xs">
                            RED • DUE
                          </span>
                        ) : isBlinkingGreen ? (
                          <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-black text-white shadow-xs">
                            GREEN • PAID
                          </span>
                        ) : isOccupied ? (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                            🔓 Unlocked
                          </span>
                        ) : isDenied ? (
                          <span className="rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-extrabold text-red-700 dark:bg-red-500/20 dark:text-red-300">
                            ⛔ Denied
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500 dark:bg-white/10 dark:text-slate-400">
                            {tableLockEnabled ? '🔒 Locked' : 'Free'}
                          </span>
                        )}
                      </div>

                      <div className="py-3">
                        {isPendingApproval ? (
                          <div className="space-y-1">
                            <p className="text-xs font-extrabold text-amber-900 dark:text-amber-300">
                              🔔 Guest scanned QR! Approve?
                            </p>
                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              {approvalInfo.guestName || 'Guest'} • {approvalInfo.distanceMeters != null ? `${approvalInfo.distanceMeters}m away` : 'GPS Allowed'}
                            </p>
                          </div>
                        ) : hasPending ? (
                          <div>
                            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                              {t.pendingOrders.length} Active Order{t.pendingOrders.length > 1 ? 's' : ''}
                            </p>
                            <p className="mt-1 text-lg font-black text-red-600 dark:text-red-400">
                              Due: {hotel.currency}{t.pendingTotal}
                            </p>
                          </div>
                        ) : isBlinkingGreen ? (
                          <div>
                            <p className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                              Paid: {hotel.currency}{t.lastPaidAmount}
                            </p>
                            <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">🟢 Payment Confirmed &amp; Added to Income</p>
                          </div>
                        ) : isDenied ? (
                          <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                            Last scan denied. Clear table for next guest.
                          </p>
                        ) : (
                          <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
                            {tableLockEnabled && !isOccupied ? 'Scan triggers Admin approval' : 'Ready for guest'}
                          </p>
                        )}

                        {isOccupied && (
                          <div className="mt-2.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-1.5 rounded-xl bg-orange-100/80 px-2.5 py-1 text-[11px] font-extrabold text-orange-950 dark:bg-orange-500/20 dark:text-orange-300">
                              <span>👤 Seated: <strong>{sessionInfo?.guestName || 'Guest'}</strong></span>
                              {(sessionInfo?.familyCount || 1) > 1 && (
                                <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[9px] font-black text-orange-800 dark:bg-black/40 dark:text-orange-300">
                                  👥 {sessionInfo.familyCount} Devices
                                </span>
                              )}
                            </div>
                            {sessionInfo?.passcode && (
                              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] dark:border-white/10 dark:bg-[#101014]">
                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                  🔑 Code: <strong className="font-mono text-xs text-slate-900 dark:text-orange-400">{sessionInfo.passcode}</strong>
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[9px] font-black ${
                                    sessionInfo.codeVerified
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                                      : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                  }`}
                                >
                                  {sessionInfo.codeVerified
                                    ? sessionInfo.expiresAt
                                      ? `⏳ ${Math.max(1, Math.ceil((sessionInfo.expiresAt - Date.now()) / 60000))}m left`
                                      : '✅ Verified'
                                    : '⏳ Entering'}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-col gap-2 dark:border-white/10">
                      {isPendingApproval && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            disabled={busyApprovalTable === t.tableNum}
                            onClick={() => handleApproveTable(t.tableNum)}
                            className="rounded-xl bg-emerald-600 py-2 text-[11px] font-extrabold text-white shadow-xs hover:bg-emerald-500 active:scale-95 transition disabled:opacity-50"
                          >
                            {busyApprovalTable === t.tableNum ? '...' : '✅ Approve'}
                          </button>
                          <button
                            disabled={busyApprovalTable === t.tableNum}
                            onClick={() => handleDenyTable(t.tableNum)}
                            className="rounded-xl bg-red-600 py-2 text-[11px] font-extrabold text-white shadow-xs hover:bg-red-500 active:scale-95 transition disabled:opacity-50"
                          >
                            🚫 Deny
                          </button>
                        </div>
                      )}
                      {hasPending && (
                        <button
                          disabled={busyPayTable === t.tableNum}
                          onClick={() => handleConfirmTablePay(t.tableNum, t.pendingTotal)}
                          className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500 transition active:scale-98 disabled:opacity-50"
                        >
                          {busyPayTable === t.tableNum ? 'Confirming...' : `1-Click Paid & Bill (${hotel.currency}${t.pendingTotal})`}
                        </button>
                      )}
                      {!hasPending && t.paidTotal > 0 && (
                        <p className="text-center text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                          🟢 Cleared Today on Table #{t.tableNum}: {hotel.currency}{t.paidTotal}
                        </p>
                      )}
                      {(isOccupied || isDenied) ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={async () => {
                              if (releaseTable) await releaseTable(t.tableNum);
                            }}
                            className="rounded-xl border border-slate-200 bg-slate-50 py-2 text-[10px] font-bold text-slate-700 hover:bg-slate-100 transition dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                          >
                            🔒 Clear &amp; Lock
                          </button>
                          {blockTableSession && (
                            <button
                              onClick={async () => {
                                if (window.confirm(`Block device session & clear Table #${t.tableNum}?`)) {
                                  await blockTableSession(t.tableNum);
                                }
                              }}
                              className="rounded-xl border border-red-200 bg-red-50 py-2 text-[10px] font-bold text-red-700 hover:bg-red-100 transition dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25"
                            >
                              🚫 Block Device
                            </button>
                          )}
                        </div>
                      ) : (
                        tableLockEnabled && !isPendingApproval && (
                          <button
                            disabled={busyApprovalTable === t.tableNum}
                            onClick={() => handleApproveTable(t.tableNum)}
                            className="w-full rounded-xl border border-emerald-200 bg-emerald-50 py-2 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-100 active:scale-95 transition dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 disabled:opacity-50"
                          >
                            {busyApprovalTable === t.tableNum ? 'Unlocking...' : '🔓 Unlock Table Manually'}
                          </button>
                        )
                      )}
                      <button
                        onClick={() =>
                          navigate(
                            tableTokens[t.tableNum]
                              ? `/q/${slug}/${t.tableNum}/${tableTokens[t.tableNum]}`
                              : `/r/${slug}/table/${t.tableNum}`
                          )
                        }
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                      >
                        View Table <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: ORDERS, 1-CLICK BILLING & RECYCLE BIN */}
        {tab === 'orders' && (() => {
          const filteredAdminOrders = orders.filter((o) => {
            if (orderTabFilter === 'unpaid') return o.paymentStatus !== 'paid';
            if (orderTabFilter === 'paid') return o.paymentStatus === 'paid';
            if (orderTabFilter === 'delivered') return o.orderStatus === 'delivered';
            return true;
          });
          return (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: `All (${orders.length})` },
                  { id: 'unpaid', label: `Due (${orders.filter((o) => o.paymentStatus !== 'paid').length})` },
                  { id: 'paid', label: `Paid (${orders.filter((o) => o.paymentStatus === 'paid').length})` },
                  { id: 'delivered', label: `Delivered (${orders.filter((o) => o.orderStatus === 'delivered').length})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setShowRecycle(false);
                      setOrderTabFilter(f.id);
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      !showRecycle && orderTabFilter === f.id
                        ? 'bg-orange-500 text-white'
                        : 'border border-slate-200 bg-white text-slate-600 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setShowRecycle((r) => !r)}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  showRecycle
                    ? 'bg-slate-900 text-white dark:bg-orange-500'
                    : 'border border-slate-300 bg-white text-slate-700 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-200'
                }`}
              >
                {showRecycle ? '← Back to Orders' : `🗑️ Recycle Bin (${recycleBin.length})`}
              </button>
            </div>

            {showRecycle ? (
              recycleBin.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-400">
                  Recycle Bin is empty.
                </div>
              ) : (
                recycleBin.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-red-200 bg-red-50/50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        Table #{item.tableNumber} • {item.id} ({hotel.currency}
                        {item.total})
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        Deleted: {new Date(item.deletedAt).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {item.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => restoreOrder(item.id)}
                        className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        ♻️ Restore
                      </button>
                      <button
                        onClick={() => {
                          setPurgeTarget(item.id);
                          setPurgePin('');
                          setPurgeError('');
                        }}
                        className="rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        Permanent Delete (PIN)
                      </button>
                    </div>
                  </div>
                ))
              )
            ) : filteredAdminOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-400">
                No matching orders right now.
              </div>
            ) : (
              filteredAdminOrders.map((order) => {
                const isPaid = order.paymentStatus === 'paid';
                return (
                  <div
                    key={order.id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200 space-y-3.5 dark:bg-[#17171D] ${
                      isPaid ? 'border-emerald-200 dark:border-emerald-500/30' : 'border-red-300 ring-1 ring-red-400/20 dark:border-red-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="rounded-xl bg-[#141414] px-3 py-1.5 text-xs font-black text-white dark:bg-orange-500">
                          Table #{order.tableNumber}
                        </span>
                        <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">{order.id}</span>
                        {order.hasAddOns && (
                          <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold text-amber-900 dark:bg-amber-500/20 dark:border-amber-500/40 dark:text-amber-300">
                            ⚡ Round {order.roundCount || 2}
                          </span>
                        )}
                      </div>
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" /> PAID
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-black text-red-800 dark:bg-red-500/20 dark:text-red-300">
                          <AlertCircle className="h-3.5 w-3.5" /> DUE
                        </span>
                      )}
                    </div>

                    {/* Food Items with Badges */}
                    <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 dark:bg-[#101014]">
                      {order.items.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-slate-900 dark:text-white">
                              <span className="mr-1.5 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-black text-slate-800 dark:bg-white/10 dark:text-slate-200">
                                {it.qty}×
                              </span>
                              {it.name}
                            </span>
                            {it.isAddOn && (
                              <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-900 dark:bg-amber-500/25 dark:text-amber-300">
                                Add-on
                              </span>
                            )}
                            {it.prepType === 'jain' && (
                              <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0.5 text-[9px] font-extrabold dark:bg-emerald-500/20 dark:text-emerald-300">
                                🌿 Jain
                              </span>
                            )}
                            {it.spiceLevel && it.spiceLevel !== 'medium' && (
                              <span className="rounded bg-orange-100 text-orange-800 px-1.5 py-0.5 text-[9px] font-extrabold dark:bg-orange-500/20 dark:text-orange-300">
                                🌶️ {it.spiceLevel}
                              </span>
                            )}
                          </div>
                          <span className="font-bold text-slate-600 dark:text-slate-300">
                            {hotel.currency}{it.price * it.qty}
                          </span>
                        </div>
                      ))}
                    </div>

                    {order.customerNote && (
                      <div className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-950 font-medium dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-200">
                        📝 <strong>Kitchen Note:</strong> {order.customerNote}
                      </div>
                    )}

                    {order.utrNumber && (
                      <p className="inline-block rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-950 dark:bg-amber-500/20 dark:text-amber-300">
                        UPI UTR: {order.utrNumber}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1 dark:text-slate-400">
                      <span>Status: <strong className="uppercase text-slate-800 dark:text-slate-200">{order.orderStatus}</strong></span>
                      <span>Payment: <strong className="capitalize text-slate-800 dark:text-slate-200">{String(order.paymentMethod || 'counter').replace(/_/g, ' ')}</strong></span>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-white/10">
                      <div>
                        <span className="text-xs text-slate-400">Total Bill</span>
                        <p className="text-lg font-black text-slate-950 dark:text-white">
                          {hotel.currency}{order.total}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {!isPaid && (
                          <button
                            onClick={async () => {
                              await confirmPayment(order.id);
                              showNotice('Payment Added to Paid Revenue 🟢', `Order ${order.id} (${hotel.currency}${order.total}) Paid Revenue me add ho gaya!`);
                            }}
                            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500 transition active:scale-98"
                          >
                            Confirm Payment &amp; Send Bill
                          </button>
                        )}
                        <button
                          onClick={() => handleSafeDeleteOrder(order.id)}
                          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 transition dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300"
                          title="Move to Recycle Bin"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          );
        })()}

        {/* TAB 3: STAFF ALERTS, OUTSIDE GPS TRACKING & FEEDBACK */}
        {tab === 'alerts' && (
          <div className="mt-4 space-y-5">
            {/* Outside Radius Blocked Scans / Order Attempts Tracker */}
            <div>
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-red-600 dark:text-red-400">
                  <MapPin className="h-4 w-4 text-red-600 dark:text-red-400" />
                  Outside GPS Order &amp; Scan Tracker ({outsideAttempts.length})
                </h2>
                {outsideAttempts.length > 0 && clearOutsideAttempts && (
                  <button
                    type="button"
                    onClick={() => clearOutsideAttempts()}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-300"
                  >
                    🧹 Clear Logs
                  </button>
                )}
              </div>
              {outsideAttempts.length === 0 ? (
                <div className="mt-2 rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-500 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-400">
                  No outside geofence scan/order attempts recorded.
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  {outsideAttempts.map((att) => (
                    <div
                      key={att.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50/70 p-3.5 dark:border-red-500/30 dark:bg-red-500/10"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white">
                            Table #{att.tableNumber} • {att.action}
                          </span>
                          <span className="text-xs font-extrabold text-red-800 dark:text-red-300">
                            {att.distanceMeters != null ? `${att.distanceMeters}m away (Circle: ${att.allowedRadius}m)` : 'Outside Boundary'}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          📅 {att.dateIST} • ⏰ {att.timeIST} • 📱 {att.deviceLabel || 'Mobile'}
                          {att.accuracy != null ? ` • 🎯 ±${att.accuracy}m` : ''}
                        </p>
                        {att.reason && (
                          <p className="text-[10px] font-bold text-red-700 dark:text-red-300">
                            ⚠️ {att.reason}
                          </p>
                        )}
                        <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          Lat/Lng: {att.latitude}, {att.longitude} {att.ip ? `• IP: ${att.ip}` : ''}
                        </p>
                      </div>
                      <a
                        href={att.mapsUrl || `https://www.google.com/maps?q=${att.latitude},${att.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-extrabold text-white hover:bg-black dark:bg-orange-500 dark:hover:bg-orange-600"
                      >
                        🗺️ Track on Map
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <BellRing className="h-4 w-4 text-orange-500" />
                Pending Staff Requests ({pendingRequests.length})
              </h2>
              {pendingRequests.length === 0 ? (
                <div className="mt-2 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-400">
                  No pending requests from tables.
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  {pendingRequests.map((sr) => (
                    <div
                      key={sr.id}
                      className="flex items-center justify-between rounded-2xl border border-orange-300 bg-orange-50 p-3.5 dark:border-orange-500/40 dark:bg-orange-500/15"
                    >
                      <div>
                        <span className="text-xs font-extrabold text-orange-700 dark:text-orange-300">Table #{sr.tableNumber}</span>
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{sr.label}</p>
                      </div>
                      <button
                        onClick={() => resolveServiceRequest(sr.id)}
                        className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white"
                      >
                        Resolve
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Star className="h-4 w-4 text-amber-500" />
                Customer Feedback ({feedbacks.length})
              </h2>
              {feedbacks.length === 0 ? (
                <div className="mt-2 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-400">
                  No customer feedback submitted yet.
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  {feedbacks.map((fb) => (
                    <div key={fb.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-white/10 dark:bg-[#17171D]">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                          Table #{fb.tableNumber}
                        </span>
                        <span className="text-xs font-bold text-amber-500">
                          {'★'.repeat(fb.rating)}{'☆'.repeat(5 - fb.rating)}
                        </span>
                      </div>
                      {fb.comment && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{fb.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: MENU & HOTEL SETTINGS */}
        {tab === 'menu' && (
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#17171D]">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Hotel &amp; Table Settings</h2>
              <form onSubmit={handleSaveHotel} className="mt-3 space-y-2.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Hotel Name</label>
                  <input
                    type="text"
                    value={hotelForm ? hotelForm.name : hotel.name}
                    onChange={(e) => setHotelForm({ ...(hotelForm || hotel), name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Tagline</label>
                  <input
                    type="text"
                    value={hotelForm ? hotelForm.tagline : hotel.tagline}
                    onChange={(e) => setHotelForm({ ...(hotelForm || hotel), tagline: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Tables</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={hotelForm ? hotelForm.totalTables : hotel.totalTables}
                      onChange={(e) =>
                        setHotelForm({ ...(hotelForm || hotel), totalTables: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">GST %</label>
                    <input
                      type="number"
                      min="0"
                      max="28"
                      value={hotelForm ? hotelForm.gstPercent : hotel.gstPercent}
                      onChange={(e) =>
                        setHotelForm({ ...(hotelForm || hotel), gstPercent: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">UPI ID (for Instant Pay QR)</label>
                  <input
                    type="text"
                    placeholder="e.g. yourshop@upi"
                    value={hotelForm ? hotelForm.upiId || '' : hotel.upiId || ''}
                    onChange={(e) => setHotelForm({ ...(hotelForm || hotel), upiId: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Admin PIN</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={hotelForm ? hotelForm.adminPin || '1234' : hotel.adminPin || '1234'}
                      onChange={(e) => setHotelForm({ ...(hotelForm || hotel), adminPin: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Kitchen PIN</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={hotelForm ? hotelForm.kitchenPin || '1234' : hotel.kitchenPin || '1234'}
                      onChange={(e) => setHotelForm({ ...(hotelForm || hotel), kitchenPin: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Change Portal Login Password</label>
                  <input
                    type="password"
                    placeholder="Enter new password (optional)"
                    value={hotelForm ? hotelForm.ownerPassword || '' : ''}
                    onChange={(e) => setHotelForm({ ...(hotelForm || hotel), ownerPassword: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                  />
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-3 dark:border-white/10 dark:bg-[#121217]">
                  {/* Map Circle Protection Toggle */}
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                        <Shield className="h-3.5 w-3.5 text-orange-500" />
                        Map Circle Geo-Fence (GPS Required)
                      </span>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Customer must allow GPS; orders outside the map circle are blocked &amp; tracked.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={(hotelForm || hotel).geoFence?.enabled !== false}
                      onChange={async (e) => {
                        const nextGeo = { ...((hotelForm || hotel).geoFence || {}), enabled: e.target.checked };
                        setHotelForm({ ...(hotelForm || hotel), geoFence: nextGeo });
                        await updateHotel({ geoFence: nextGeo });
                        setGeoStatusMsg(e.target.checked ? '✅ Map GPS Protection Enabled' : 'Map GPS Protection Disabled');
                      }}
                    />
                  </div>

                  {/* Active Zone Banner */}
                  {(hotelForm || hotel).geoFence?.lat ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-extrabold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {(hotelForm || hotel).geoFence?.mode === 'polygon' &&
                      ((hotelForm || hotel).geoFence?.polygonPoints?.length || 0) >= 3
                        ? `🟢 PIN-TO-PIN AREA ACTIVE: ${(hotelForm || hotel).geoFence.polygonPoints.length} corner pins — orders outside this exact boundary are BLOCKED.`
                        : `🟢 MAP CIRCLE ACTIVE: Orders beyond ${(hotelForm || hotel).geoFence?.radiusMeters || 100}m are BLOCKED & Tracked.`}
                      {((hotelForm || hotel).geoFence?.area || (hotelForm || hotel).geoFence?.city || (hotelForm || hotel).geoFence?.pincode) && (
                        <div className="mt-1 text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
                          🇮🇳 {[
                            (hotelForm || hotel).geoFence?.area,
                            (hotelForm || hotel).geoFence?.city,
                            (hotelForm || hotel).geoFence?.state,
                            (hotelForm || hotel).geoFence?.pincode ? `PIN: ${(hotelForm || hotel).geoFence.pincode}` : ''
                          ].filter(Boolean).join(', ')}
                        </div>
                      )}
                      <div className="mt-0.5 text-[10px] font-mono font-medium text-emerald-700 dark:text-emerald-200/80">
                        Lat: {Number((hotelForm || hotel).geoFence.lat).toFixed(6)}, Lng: {Number((hotelForm || hotel).geoFence.lng).toFixed(6)} • Radius: {(hotelForm || hotel).geoFence?.radiusMeters || 100}m
                        {((hotelForm || hotel).geoFence?.updatedAt || (hotelForm || hotel).geoFence?.updated_at) && (
                          <span>
                            {' '}• Updated: {new Date((hotelForm || hotel).geoFence.updatedAt || (hotelForm || hotel).geoFence.updated_at).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-[11px] font-bold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                      ⚠️ Pin your restaurant live location on the Map below to activate the circle fence!
                    </div>
                  )}

                  {/* Single Clean Visual Map Button */}
                  <button
                    type="button"
                    onClick={() => setShowMapModal(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-xs font-black text-white shadow-md hover:bg-black active:scale-98 transition dark:bg-orange-500 dark:hover:bg-orange-600"
                  >
                    <Map className="h-4 w-4 text-orange-400 dark:text-white" />
                    🗺️ Open Live Map &amp; Set Circle Boundary
                  </button>

                  {/* Table Lock (Admin Scan Approval) Toggle */}
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 dark:border-white/10">
                    <div>
                      <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                        <Lock className="h-3.5 w-3.5 text-orange-500" />
                        Table Lock (Admin Scan Approval)
                      </span>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Every Table QR scan waits for Admin Approve / Deny before opening the menu.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={(hotelForm || hotel).tableLockEnabled !== false}
                      onChange={async (e) => {
                        const nextVal = e.target.checked;
                        setHotelForm({ ...(hotelForm || hotel), tableLockEnabled: nextVal });
                        await updateHotel({ tableLockEnabled: nextVal });
                        setGeoStatusMsg(nextVal ? '🔐 Table Lock ON (Scan Approval Active)' : '🔓 Table Lock OFF');
                      }}
                    />
                  </div>

                  {/* Family Auto-Open Dining Timer Duration */}
                  <div className="border-t border-slate-200 pt-2.5 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-200">
                        ⏳ Dining Timer (Family Auto-Open Window):
                      </span>
                      <span className="text-[10px] font-black text-orange-600 dark:text-orange-400">
                        {(hotelForm || hotel).diningSessionMinutes || 60} mins
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Same table family members auto-open without OTP until bill turns Green or timer ends.
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {[30, 60, 90, 120].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={async () => {
                            setHotelForm({ ...(hotelForm || hotel), diningSessionMinutes: mins });
                            await updateHotel({ diningSessionMinutes: mins });
                            setGeoStatusMsg(`⏳ Dining Timer set to ${mins} minutes!`);
                          }}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                            Number((hotelForm || hotel).diningSessionMinutes || 60) === mins
                              ? 'bg-orange-500 text-white'
                              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-[#17171D] dark:text-slate-300'
                          }`}
                        >
                          {mins} mins
                        </button>
                      ))}
                    </div>
                  </div>

                  {geoStatusMsg && (
                    <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{geoStatusMsg}</p>
                  )}
                </div>
                {hotelForm && (
                  <button
                    type="submit"
                    className="w-full rounded-full bg-orange-500 py-2.5 text-xs font-extrabold text-white"
                  >
                    Save Settings
                  </button>
                )}
              </form>

              {/* Startup Offer Popup & Trending Hot Deals Manager */}
              <div className="mt-5 border-t border-slate-200 pt-4 space-y-4 dark:border-white/10">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
                    <Sparkles className="h-4 w-4 text-orange-500" /> Website Startup Offer Popup
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Customer jaise hi QR menu kholega, aapki upload ki hui Offer Image popup mein dikhegi.
                  </p>
                  <div className="mt-2.5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#121217]">
                    <label className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>Enable Offer Popup on Open</span>
                      <input
                        type="checkbox"
                        checked={Boolean((hotelForm || hotel).promoPopup?.enabled)}
                        onChange={(e) =>
                          setHotelForm({
                            ...(hotelForm || hotel),
                            promoPopup: { ...((hotelForm || hotel).promoPopup || {}), enabled: e.target.checked }
                          })
                        }
                      />
                    </label>
                    <input
                      type="text"
                      placeholder="Offer Title (e.g. Flat 20% OFF Today!)"
                      value={(hotelForm || hotel).promoPopup?.title || ''}
                      onChange={(e) =>
                        setHotelForm({
                          ...(hotelForm || hotel),
                          promoPopup: { ...((hotelForm || hotel).promoPopup || {}), title: e.target.value }
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-[#17171D] dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Offer Subtitle (e.g. Order Combo & get free drink)"
                      value={(hotelForm || hotel).promoPopup?.subtitle || ''}
                      onChange={(e) =>
                        setHotelForm({
                          ...(hotelForm || hotel),
                          promoPopup: { ...((hotelForm || hotel).promoPopup || {}), subtitle: e.target.value }
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-[#17171D] dark:text-white"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-black dark:bg-orange-500">
                        <ImagePlus className="h-3.5 w-3.5" /> Upload Offer Image
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const dataUrl = await compressImageFile(f, 760, 0.78);
                              setHotelForm({
                                ...(hotelForm || hotel),
                                promoPopup: { ...((hotelForm || hotel).promoPopup || {}), image: dataUrl }
                              });
                            } catch {}
                          }}
                        />
                      </label>
                      <select
                        value={(hotelForm || hotel).promoPopup?.dishId || ''}
                        onChange={(e) =>
                          setHotelForm({
                            ...(hotelForm || hotel),
                            promoPopup: { ...((hotelForm || hotel).promoPopup || {}), dishId: e.target.value }
                          })
                        }
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-white/15 dark:bg-[#17171D] dark:text-white"
                      >
                        <option value="">Link Dish (Optional Direct Buy)</option>
                        {menu.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} (₹{m.price})
                          </option>
                        ))}
                      </select>
                    </div>
                    {(hotelForm || hotel).promoPopup?.image && (
                      <div className="relative h-24 overflow-hidden rounded-xl border border-slate-200 dark:border-white/10">
                        <img
                          src={(hotelForm || hotel).promoPopup.image}
                          alt="Popup Preview"
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setHotelForm({
                              ...(hotelForm || hotel),
                              promoPopup: { ...((hotelForm || hotel).promoPopup || {}), image: '' }
                            })
                          }
                          className="absolute right-1.5 top-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const p = (hotelForm || hotel).promoPopup || {};
                        await updateHotel({ promoPopup: p });
                        setPromoMsg('✅ Startup Offer Popup Saved!');
                        setTimeout(() => setPromoMsg(''), 3000);
                      }}
                      className="w-full rounded-full bg-emerald-600 py-2 text-xs font-extrabold text-white hover:bg-emerald-500"
                    >
                      Save Offer Popup
                    </button>
                  </div>
                </div>

                {/* Trending & Hot Deals */}
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
                    <Flame className="h-4 w-4 text-orange-500" /> Trending &amp; Hot Deals (Direct Purchase)
                  </h3>
                  <div className="mt-2 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#121217]">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Deal Title (e.g. Paneer Combo)"
                        value={newDeal.title}
                        onChange={(e) => setNewDeal({ ...newDeal, title: e.target.value })}
                        className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-[#17171D] dark:text-white"
                      />
                      <input
                        type="text"
                        placeholder="Badge (HOT DEAL / 30% OFF)"
                        value={newDeal.badge}
                        onChange={(e) => setNewDeal({ ...newDeal, badge: e.target.value })}
                        className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-[#17171D] dark:text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newDeal.dishId}
                        onChange={(e) => setNewDeal({ ...newDeal, dishId: e.target.value })}
                        className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-[#17171D] dark:text-white"
                      >
                        <option value="">Select Dish for Direct Buy</option>
                        {menu.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} (₹{m.price})
                          </option>
                        ))}
                      </select>
                      <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-orange-400 bg-orange-50 px-2.5 py-1.5 text-[11px] font-bold text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                        <ImagePlus className="h-3.5 w-3.5" /> {newDeal.image ? 'Image Ready ✅' : 'Upload Deal Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const dataUrl = await compressImageFile(f, 640, 0.78);
                              setNewDeal((d) => ({ ...d, image: dataUrl }));
                            } catch {}
                          }}
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!newDeal.title.trim()) return;
                        const existing = Array.isArray((hotelForm || hotel).hotDeals)
                          ? (hotelForm || hotel).hotDeals
                          : [];
                        const nextDeals = [
                          ...existing,
                          { ...newDeal, id: `deal-${Date.now()}`, active: true }
                        ];
                        await updateHotel({ hotDeals: nextDeals });
                        setHotelForm({ ...(hotelForm || hotel), hotDeals: nextDeals });
                        setNewDeal({ title: '', subtitle: '', badge: 'HOT DEAL', image: '', dishId: '', dealPrice: '' });
                        setPromoMsg('🔥 Hot Deal Added!');
                        setTimeout(() => setPromoMsg(''), 3000);
                      }}
                      className="w-full rounded-full bg-orange-500 py-2 text-xs font-extrabold text-white hover:bg-orange-600"
                    >
                      + Add Trending / Hot Deal
                    </button>

                    {((hotelForm || hotel).hotDeals || []).length > 0 && (
                      <div className="space-y-1.5 pt-2">
                        {((hotelForm || hotel).hotDeals || []).map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#17171D]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {d.image && <img src={d.image} alt="" className="h-7 w-7 rounded-lg object-cover" />}
                              <span className="truncate font-bold">{d.title}</span>
                              <span className="rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-black text-red-700">
                                {d.badge}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                const nextDeals = ((hotelForm || hotel).hotDeals || []).filter((x) => x.id !== d.id);
                                await updateHotel({ hotDeals: nextDeals });
                                setHotelForm({ ...(hotelForm || hotel), hotDeals: nextDeals });
                              }}
                              className="text-red-500 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {promoMsg && <p className="text-[11px] font-bold text-emerald-600">{promoMsg}</p>}
                  </div>
                </div>
              </div>

              <h3 className="mt-5 border-t border-slate-100 pt-4 text-sm font-extrabold text-slate-900 dark:border-white/10 dark:text-white">
                Add Menu Product
              </h3>
              <form onSubmit={handleAddMenu} className="mt-2.5 space-y-2">
                <select
                  value={newItem.categoryId}
                  onChange={(e) => setNewItem({ ...newItem, categoryId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Item name"
                  value={newItem.name}
                  onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Price (₹)"
                    value={newItem.price}
                    onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                  />
                  <input
                    type="number"
                    placeholder="MRP / Cut Price (opt)"
                    value={newItem.originalPrice}
                    onChange={(e) => setNewItem({ ...newItem, originalPrice: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newItem.highlight}
                    onChange={(e) => setNewItem({ ...newItem, highlight: e.target.value })}
                    className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs dark:border-white/15 dark:bg-[#101014] dark:text-white"
                  >
                    <option value="">No Highlight Tag</option>
                    <option value="trending">🔥 Trending</option>
                    <option value="hot_deal">⚡ Hot Deal</option>
                    <option value="bestseller">⭐ Bestseller</option>
                    <option value="chef_special">👨‍🍳 Chef Special</option>
                  </select>
                  <label className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold dark:border-white/15 dark:bg-[#101014] dark:text-white">
                    <input
                      type="checkbox"
                      checked={newItem.veg}
                      onChange={(e) => setNewItem({ ...newItem, veg: e.target.checked })}
                    />
                    Pure Veg
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-orange-400 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                    <ImagePlus className="h-4 w-4" />
                    {newItem.image ? 'Photo Selected ✅' : 'Upload Product Image'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          const dataUrl = await compressImageFile(f, 560, 0.78);
                          setNewItem((it) => ({ ...it, image: dataUrl }));
                        } catch {}
                      }}
                    />
                  </label>
                  {newItem.image && (
                    <img src={newItem.image} alt="" className="h-9 w-9 rounded-xl object-cover border border-slate-200" />
                  )}
                </div>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-1 rounded-full bg-orange-500 py-2.5 text-xs font-extrabold text-white"
                >
                  <Plus className="h-4 w-4" /> Add Product
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-2 dark:border-white/10 dark:bg-[#17171D]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                  <Utensils className="h-4 w-4 text-orange-500" /> Menu Items ({menu.length})
                </h2>
                {menu.length === 0 && seedDefaultMenu && (
                  <button
                    type="button"
                    onClick={() => seedDefaultMenu()}
                    className="rounded-full bg-orange-500 px-3.5 py-1.5 text-[11px] font-extrabold text-white shadow-xs hover:bg-orange-600"
                  >
                    ✨ Load Sample Menu (17 Dishes)
                  </button>
                )}
              </div>
              {menu.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500 dark:border-white/15 dark:bg-[#121217] dark:text-slate-400">
                  No dishes in menu yet. Add a product on the left or click &ldquo;Load Sample Menu&rdquo;.
                </div>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 dark:divide-white/10">
                  {menu.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-10 w-10 shrink-0 rounded-xl object-cover border border-slate-200 dark:border-white/10"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-lg dark:bg-orange-500/15">
                          🍽️
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                          {item.name}{' '}
                          <span className="ml-1 text-emerald-700 dark:text-emerald-400">
                            {hotel.currency}
                            {item.price}
                          </span>
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{item.description}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-white/5 dark:text-slate-200">
                        <ImagePlus className="h-3 w-3 text-orange-500" /> Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const dataUrl = await compressImageFile(f, 560, 0.78);
                              await updateMenuItem(item.id, { image: dataUrl });
                            } catch {}
                          }}
                        />
                      </label>
                      <select
                        value={item.highlight || ''}
                        onChange={(e) => updateMenuItem(item.id, { highlight: e.target.value })}
                        className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold dark:border-white/15 dark:bg-[#101014] dark:text-white"
                      >
                        <option value="">Normal</option>
                        <option value="trending">🔥 Trending</option>
                        <option value="hot_deal">⚡ Hot Deal</option>
                        <option value="bestseller">⭐ Bestseller</option>
                        <option value="chef_special">👨‍🍳 Special</option>
                      </select>
                      <button
                        onClick={() => updateMenuItem(item.id, { available: !item.available })}
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          item.available
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-400'
                        }`}
                      >
                        {item.available ? 'In Stock' : 'Out'}
                      </button>
                      <button
                        onClick={() => deleteMenuItem(item.id)}
                        className="rounded-lg p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: PRINTABLE TABLE QR CODES */}
        {tab === 'qrcodes' && (
          <div className="mt-4">
            <div className="no-print mb-4 flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-white/10 dark:bg-[#17171D]">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Table QR Codes</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Print &amp; place on tables</p>
              </div>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-full bg-orange-500 px-4 py-2 text-xs font-extrabold text-white"
              >
                <Printer className="h-3.5 w-3.5" /> Print All
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: hotel.totalTables || 10 }, (_, idx) => {
                const tableNum = idx + 1;
                const sig = tableTokens[tableNum];
                const tableUrl = sig
                  ? `${origin}/q/${slug}/${tableNum}/${sig}`
                  : `${origin}/r/${slug}/table/${tableNum}`;
                return (
                  <div
                    key={tableNum}
                    className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-2xs dark:border-white/10 dark:bg-[#17171D]"
                  >
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-orange-500">
                      ScanQ
                    </p>
                    <h3 className="mt-0.5 line-clamp-1 text-[11px] font-bold text-slate-800 dark:text-slate-100">{hotel.name}</h3>
                    <div className="my-2.5 rounded-xl border border-slate-100 bg-white p-1.5">
                      <QRCodeSVG value={tableUrl} size={110} />
                    </div>
                    <span className="rounded-full bg-[#141414] px-3 py-1 text-[11px] font-extrabold text-white dark:bg-orange-500">
                      Table No. {tableNum}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
        </div>
      </div>

      {/* Mobile Floating Pill Bottom Navigation Bar (hidden on Desktop where Left Rail shows) */}
      <nav className="no-print lg:hidden fixed bottom-3 left-1/2 z-40 w-[94%] max-w-md -translate-x-1/2">
        <div className="flex items-center justify-around rounded-[26px] border border-white/10 bg-[#191724]/95 px-2 py-2 text-white shadow-2xl backdrop-blur-md">
          {[
            { id: 'tables', label: 'Tables', icon: LayoutGrid, badge: pendingApprovals.length },
            { id: 'orders', label: 'Orders', icon: ClipboardList },
            { id: 'alerts', label: 'Alerts', icon: BellRing, badge: stats.pendingAlerts + outsideAttempts.length },
            { id: 'menu', label: 'Menu', icon: Settings },
            { id: 'qrcodes', label: 'QR', icon: QrCode }
          ].map((nav) => {
            const Icon = nav.icon;
            const active = tab === nav.id;
            return (
              <button
                key={nav.id}
                onClick={() => setTab(nav.id)}
                className={`relative flex flex-col items-center gap-0.5 rounded-2xl px-3 py-1 transition ${
                  active ? 'bg-[#FFE8DF] text-orange-600' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                {nav.badge > 0 && (
                  <span className="absolute right-1 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-extrabold text-white">
                    {nav.badge}
                  </span>
                )}
                <span className="text-[10px] font-bold">{nav.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Permanent Delete Admin PIN Modal */}
      {purgeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPurgeError('');
              try {
                await purgeOrder(purgeTarget, purgePin);
                setPurgeTarget(null);
              } catch (err) {
                setPurgeError(err.message || 'Wrong Admin PIN');
              }
            }}
            className="w-full max-w-xs rounded-3xl bg-white p-5 text-center shadow-2xl dark:border dark:border-white/10 dark:bg-[#17171D]"
          >
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Admin PIN Required</h3>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Enter Owner&apos;s Admin PIN to permanently delete {purgeTarget}.
            </p>
            <input
              type="password"
              inputMode="numeric"
              value={purgePin}
              onChange={(e) => setPurgePin(e.target.value)}
              placeholder="Admin PIN"
              autoFocus
              className="mt-3 w-full rounded-xl border border-slate-300 py-2.5 text-center text-base font-extrabold tracking-widest dark:border-white/15 dark:bg-[#101014] dark:text-white"
            />
            {purgeError && <p className="mt-1.5 text-[11px] font-bold text-red-600 dark:text-red-400">{purgeError}</p>}
            <div className="mt-4 flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-full bg-red-600 py-2 text-xs font-extrabold text-white"
              >
                Delete Forever
              </button>
              <button
                type="button"
                onClick={() => setPurgeTarget(null)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 dark:border-white/15 dark:text-slate-200"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Interactive Visual Geo-Fence Map Modal */}
      <GeoFenceMapModal
        isOpen={showMapModal}
        onClose={() => setShowMapModal(false)}
        initialLat={(hotelForm || hotel).geoFence?.lat}
        initialLng={(hotelForm || hotel).geoFence?.lng}
        initialRadius={(hotelForm || hotel).geoFence?.radiusMeters || 100}
        initialMode={(hotelForm || hotel).geoFence?.mode || 'circle'}
        initialPolygon={(hotelForm || hotel).geoFence?.polygonPoints || []}
        initialPolygonBuffer={(hotelForm || hotel).geoFence?.polygonBufferMeters ?? 15}
        initialAddress={{
          area: (hotelForm || hotel).geoFence?.area || '',
          city: (hotelForm || hotel).geoFence?.city || '',
          state: (hotelForm || hotel).geoFence?.state || '',
          pincode: (hotelForm || hotel).geoFence?.pincode || ''
        }}
        hotelName={hotel.name}
        onSave={async (geoData) => {
          const nextGeo = {
            ...((hotelForm || hotel).geoFence || {}),
            enabled: true,
            mode: geoData.mode === 'polygon' ? 'polygon' : 'circle',
            polygonPoints: Array.isArray(geoData.polygonPoints) ? geoData.polygonPoints : [],
            polygonBufferMeters: Number(geoData.polygonBufferMeters) || 15,
            lat: Number(geoData.lat),
            lng: Number(geoData.lng),
            radiusMeters: Number(geoData.radiusMeters),
            maxAccuracyMeters: Number((hotelForm || hotel).geoFence?.maxAccuracyMeters || 100),
            area: geoData.area || '',
            city: geoData.city || '',
            state: geoData.state || '',
            pincode: geoData.pincode || '',
            updatedAt: geoData.updatedAt || new Date().toISOString()
          };
          const savedHotel = await updateHotel({ geoFence: nextGeo });
          setHotelForm({ ...(hotelForm || hotel), geoFence: savedHotel?.geoFence || nextGeo });
          const placeLabel = [nextGeo.area, nextGeo.city, nextGeo.pincode].filter(Boolean).join(', ');
          setGeoStatusMsg(
            nextGeo.mode === 'polygon'
              ? `✅ Saved Pin-to-Pin Area (${nextGeo.polygonPoints.length} pins)${placeLabel ? ` (${placeLabel})` : ''}!`
              : `✅ Saved${placeLabel ? ` (${placeLabel})` : ''}! Lat: ${Number(nextGeo.lat).toFixed(5)}, Lng: ${Number(nextGeo.lng).toFixed(5)}, Radius: ${nextGeo.radiusMeters}m`
          );
        }}
      />
    </div>
  );
}
