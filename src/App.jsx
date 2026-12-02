import React, { useState, useEffect, useCallback } from 'react';
import { useScanQ } from './hooks/useScanQ';
import LandingHub from './components/LandingHub';
import CustomerPanel from './components/CustomerPanel';
import KitchenPanel from './components/KitchenPanel';
import AdminPanel from './components/AdminPanel';
import SuperAdminPanel from './components/SuperAdminPanel';
import ConnectDevice from './components/ConnectDevice';

function parseRoute(path) {
  if (path.startsWith('/connect')) {
    return { view: 'connect', slug: 'royal-spice' };
  }
  if (path.startsWith('/superadmin')) {
    return { view: 'superadmin', slug: 'royal-spice' };
  }
  const signedTable = path.match(/^\/q\/([^/]+)\/(\d+)\/([a-f0-9]+)/i);
  if (signedTable) {
    return {
      view: 'table',
      slug: signedTable[1],
      tableNum: Math.max(1, Number(signedTable[2])),
      tableSig: signedTable[3]
    };
  }
  const tenantTable = path.match(/^\/r\/([^/]+)\/table\/(\d+)/);
  if (tenantTable) {
    return { view: 'table', slug: tenantTable[1], tableNum: Math.max(1, Number(tenantTable[2])) };
  }
  const tenantKitchen = path.match(/^\/r\/([^/]+)\/kitchen/);
  if (tenantKitchen) {
    return { view: 'kitchen', slug: tenantKitchen[1] };
  }
  const tenantAdmin = path.match(/^\/r\/([^/]+)\/admin/);
  if (tenantAdmin) {
    return { view: 'admin', slug: tenantAdmin[1] };
  }
  const tableMatch = path.match(/^\/table\/(\d+)/);
  if (tableMatch) {
    return { view: 'table', slug: 'royal-spice', tableNum: Math.max(1, Number(tableMatch[1])) };
  }
  if (path.startsWith('/kitchen')) {
    return { view: 'kitchen', slug: 'royal-spice' };
  }
  if (path.startsWith('/admin')) {
    return { view: 'admin', slug: 'royal-spice' };
  }
  return { view: 'home', slug: 'royal-spice' };
}

export default function App() {
  const [path, setPath] = useState(() => {
    const cur = window.location.pathname;
    try {
      const lockedQrPath = sessionStorage.getItem('scanq_qr_guest_path');
      const hasStaffSession =
        sessionStorage.getItem('scanq_superadmin_token') ||
        Object.keys(sessionStorage).some((k) => k.startsWith('scanq_auth_'));
      if (lockedQrPath && !hasStaffSession && !parseRoute(cur).view.match(/^table$/)) {
        window.history.replaceState({}, '', lockedQrPath);
        return lockedQrPath;
      }
    } catch {}
    return cur;
  });
  const [lastEvent, setLastEvent] = useState(null);

  const handleEvent = useCallback((ev) => {
    setLastEvent({ ...ev, _uid: Date.now() + Math.random() });
  }, []);

  const route = parseRoute(path);
  const scanq = useScanQ(handleEvent, route.slug);

  // Isolate QR customer sessions: prevent navigating away from Table Menu to Landing/Admin/SuperAdmin
  useEffect(() => {
    try {
      if (route.view === 'table') {
        const hasStaffSession =
          sessionStorage.getItem('scanq_superadmin_token') ||
          Object.keys(sessionStorage).some((k) => k.startsWith('scanq_auth_'));
        if (!hasStaffSession) {
          sessionStorage.setItem('scanq_qr_guest_path', path);
        }
      }
    } catch {}
  }, [route.view, path]);

  useEffect(() => {
    const onPopState = () => {
      const next = window.location.pathname;
      try {
        const lockedQrPath = sessionStorage.getItem('scanq_qr_guest_path');
        const hasStaffSession =
          sessionStorage.getItem('scanq_superadmin_token') ||
          Object.keys(sessionStorage).some((k) => k.startsWith('scanq_auth_'));
        if (lockedQrPath && !hasStaffSession && parseRoute(next).view !== 'table') {
          window.history.replaceState({}, '', lockedQrPath);
          setPath(lockedQrPath);
          return;
        }
      } catch {}
      setPath(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to) => {
    if (to === path) return;
    try {
      const lockedQrPath = sessionStorage.getItem('scanq_qr_guest_path');
      const hasStaffSession =
        sessionStorage.getItem('scanq_superadmin_token') ||
        Object.keys(sessionStorage).some((k) => k.startsWith('scanq_auth_'));
      if (lockedQrPath && !hasStaffSession && parseRoute(to).view !== 'table') {
        return;
      }
    } catch {}
    window.history.pushState({}, '', to);
    setPath(to);
    window.scrollTo(0, 0);
  };

  if (route.view === 'connect') {
    return <ConnectDevice navigate={navigate} />;
  }

  if (route.view === 'superadmin') {
    return <SuperAdminPanel navigate={navigate} />;
  }

  if (route.view === 'table') {
    return (
      <CustomerPanel
        tableNumber={route.tableNum}
        tableSig={route.tableSig || null}
        slug={route.slug}
        state={scanq.state}
        connected={scanq.connected}
        navigate={navigate}
        placeOrder={scanq.placeOrder}
        requestTableAccess={scanq.requestTableAccess}
        confirmGpsAndCode={scanq.confirmGpsAndCode}
        verifyTableCode={scanq.verifyTableCode}
        logOutsideAttempt={scanq.logOutsideAttempt}
        sendServiceRequest={scanq.sendServiceRequest}
        submitFeedback={scanq.submitFeedback}
        lastEvent={lastEvent}
      />
    );
  }

  if (route.view === 'kitchen') {
    return (
      <KitchenPanel
        state={scanq.state}
        slug={route.slug}
        connected={scanq.connected}
        navigate={navigate}
        verifyPin={scanq.verifyPin}
        updateOrderStatus={scanq.updateOrderStatus}
        resolveServiceRequest={scanq.resolveServiceRequest}
        deleteOrder={scanq.deleteOrder}
        blockTableSession={scanq.blockTableSession}
        restoreHisab={scanq.restoreHisab}
        lastEvent={lastEvent}
      />
    );
  }

  if (route.view === 'admin') {
    return (
      <AdminPanel
        state={scanq.state}
        slug={route.slug}
        connected={scanq.connected}
        navigate={navigate}
        verifyPin={scanq.verifyPin}
        confirmPayment={scanq.confirmPayment}
        confirmTablePayments={scanq.confirmTablePayments}
        approveOrder={scanq.approveOrder}
        denyOrder={scanq.denyOrder}
        resolveServiceRequest={scanq.resolveServiceRequest}
        deleteOrder={scanq.deleteOrder}
        restoreOrder={scanq.restoreOrder}
        purgeOrder={scanq.purgeOrder}
        updateHotel={scanq.updateHotel}
        addMenuItem={scanq.addMenuItem}
        updateMenuItem={scanq.updateMenuItem}
        deleteMenuItem={scanq.deleteMenuItem}
        seedDefaultMenu={scanq.seedDefaultMenu}
        approveTableAccess={scanq.approveTableAccess}
        denyTableAccess={scanq.denyTableAccess}
        releaseTable={scanq.releaseTable}
        blockTableSession={scanq.blockTableSession}
        clearOutsideAttempts={scanq.clearOutsideAttempts}
        addExpense={scanq.addExpense}
        deleteExpense={scanq.deleteExpense}
        restoreHisab={scanq.restoreHisab}
        lastEvent={lastEvent}
      />
    );
  }

  return <LandingHub state={scanq.state} navigate={navigate} />;
}
