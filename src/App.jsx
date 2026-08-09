// Source file: provides App code used by this application.
// Main POS flow: check login -> check business day -> show layout -> show selected page.
import React, { useEffect, useState } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Product';
import Tables from './pages/Tables';
import TableView from './pages/TableView';
import Staff from './pages/Staff';
import Reports from './pages/Reports';
import Transfers from './pages/Transfers';
import Settings from './pages/Settings';
import Shift from './pages/Shift';
import MainLayout from './components/MainLayout.jsx';
import OpenBusinessDay from './pages/OpenBusinessDay';
import Inventory from './pages/Inventory';
import Receipts from './pages/Receipts';
import Roles from './pages/Roles';
import Profile from './pages/Profile';
import Vouchers from './pages/Vouchers';
import systemApi from './api/systemApi';
import { APP_ICON_URL } from './config/assets.js';


// Function: runs the protected route step and returns its result to the caller.
const ProtectedRoute = ({ children }) => {
    const token = sessionStorage.getItem('token');
    if (!token) {
        return <Navigate to="/login" replace />;
    }
    if (token.startsWith('offline:')) return children;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (!payload.exp) throw new Error('Token has no expiration');
    } catch {
      sessionStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('permissions');
      localStorage.setItem('sessionMessage', 'Your session is invalid. Please log in again.');
      return <Navigate to="/login" replace />;
    }
    return children;
};

// Function: runs the business day gate step and returns its result to the caller.
const BusinessDayGate = () => {
  const [loadingDay, setLoadingDay] = useState(true);
  const [businessDay, setBusinessDay] = useState(null);
  const [calendarDate, setCalendarDate] = useState('');
  const [continuePreviousDay, setContinuePreviousDay] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');

  useEffect(() => {
    systemApi.getBusinessDay()
      .then(response => {
        setBusinessDay(response.data || null);
        setCalendarDate(response.calendarDate || '');
      })
      .catch(() => setBusinessDay(null))
      .finally(() => setLoadingDay(false));
  }, []);

  if (loadingDay) {
    return <div className="h-screen bg-background-dark grid place-items-center text-slate-400">Loading Maison Lucas POS...</div>;
  }
  if (!businessDay) {
    return <OpenBusinessDay calendarDate={calendarDate} onOpened={setBusinessDay} />;
  }
  const isPreviousDay = calendarDate
    && businessDay.businessDate
    && String(businessDay.businessDate).slice(0, 10) !== String(calendarDate).slice(0, 10);

  if (isPreviousDay && !continuePreviousDay) {
    const previousDate = new Date(`${String(businessDay.businessDate).slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB');
    const today = new Date(`${String(calendarDate).slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB');

    // Function: runs the recover step and returns its result to the caller.
    const recover = async () => {
      const confirmed = window.confirm(
        `Close the unfinished test day ${previousDate}?\n\n`
        + 'Active unpaid orders will be cancelled, open shifts will be closed, and occupied tables will return to Ready.\n'
        + 'Paid order history, menu items, ingredients, tables and areas will be preserved.'
      );
      if (!confirmed) return;
      setRecovering(true);
      setRecoveryError('');
      try {
        await systemApi.resetTestEnvironment();
        setBusinessDay(null);
      } catch (error) {
        setRecoveryError(error.response?.data?.message || 'Could not close the previous test day.');
      } finally {
        setRecovering(false);
      }
    };

    return <div className="min-h-screen bg-background-dark text-white">
      <header className="flex items-center justify-between border-b border-white/10 px-8 py-6">
        <div className="flex items-center gap-3"><img src={APP_ICON_URL} alt="Maison Lucas POS" className="size-12 rounded-xl object-cover ring-1 ring-white/15" /><div><h1 className="text-2xl font-black">Maison Lucas</h1><p className="mt-1 text-xs text-slate-500">Point of Sale</p></div></div>
        <button onClick={() => { localStorage.clear(); sessionStorage.clear(); window.location.hash = '#/login'; }} className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"><span className="material-symbols-outlined">logout</span>Log out</button>
      </header>
      <main className="grid min-h-[calc(100vh-89px)] place-items-center p-6">
        <div className="w-full max-w-2xl overflow-hidden rounded-3xl border border-amber-500/25 bg-slate-panel shadow-2xl">
          <div className="border-b border-white/10 p-7 text-center">
            <span className="material-symbols-outlined mx-auto grid size-16 place-items-center rounded-full bg-amber-500/10 text-4xl text-amber-400">event_busy</span>
            <p className="mt-5 text-xs font-black uppercase tracking-[.2em] text-amber-400">Previous day still open</p>
            <h2 className="mt-2 text-3xl font-black">Finish yesterday before starting today</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-400">The POS found an unfinished business day. Choose whether to continue working on it or close the old test session before counting today's opening cash.</p>
          </div>
          <div className="grid grid-cols-2 gap-px bg-white/10">
            <div className="bg-slate-panel p-5"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Open business day</p><p className="mt-2 text-xl font-black">{previousDate}</p></div>
            <div className="bg-slate-panel p-5"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Current calendar date</p><p className="mt-2 text-xl font-black text-amber-300">{today}</p></div>
          </div>
          {recoveryError && <div className="mx-6 mt-5 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-300">{recoveryError}</div>}
          <div className="grid gap-3 p-6 sm:grid-cols-2">
            <button disabled={recovering} onClick={() => setContinuePreviousDay(true)} className="h-12 rounded-xl border border-white/10 text-sm font-bold text-slate-300 hover:bg-white/5 disabled:opacity-50">Continue previous day</button>
            <button disabled={recovering} onClick={recover} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white hover:brightness-110 disabled:opacity-50">
              <span className={`material-symbols-outlined text-xl ${recovering ? 'animate-spin' : ''}`}>{recovering ? 'progress_activity' : 'restart_alt'}</span>
              {recovering ? 'Closing previous day...' : 'Close test day & start today'}
            </button>
          </div>
          <p className="px-6 pb-6 text-center text-[11px] text-slate-500">Recovery preserves master data and paid transaction history.</p>
        </div>
      </main>
    </div>;
  }
  return <MainLayout />;
};


// Function: runs the app step and returns its result to the caller.
function App() {
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  useEffect(() => {
    if (!window.electronAPI?.onRequestExitConfirm) return undefined;

    const unsubscribe = window.electronAPI.onRequestExitConfirm(() => {
      setShowExitConfirm(true);
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  // Function: removes, closes, or resets cancel exit and returns its result to the caller.
  const cancelExit = () => {
    setShowExitConfirm(false);
    window.electronAPI?.cancelExit?.();
  };

  // Function: runs the confirm exit step and returns its result to the caller.
  const confirmExit = () => {
    window.electronAPI?.confirmExit?.();
  };

  return (
    <>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />

          {/* Protected routes wrapped in MainLayout */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <BusinessDayGate />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="tables" element={<Tables />} />
            <Route path="tables/:id" element={<TableView />} />
            <Route path="staff" element={<Staff />} />
            <Route path="reports" element={<Reports />} />
            <Route path="transfers" element={<Transfers />} />
            <Route path="settings" element={<Settings />} />
            <Route path="shift" element={<Shift />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="receipts" element={<Receipts />} />
            <Route path="roles" element={<Roles />} />
            <Route path="profile" element={<Profile />} />
            <Route path="vouchers" element={<Vouchers />} />
          </Route>
        </Routes>
      </Router>

      {showExitConfirm && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={cancelExit} />
          <div className="relative w-full max-w-md rounded-2xl border border-primary/20 bg-background-dark shadow-2xl animate-slide-in">
            <div className="px-6 py-5 border-b border-primary/10 flex items-center gap-3">
              <div className="size-10 rounded-full bg-red-500/15 flex items-center justify-center">
                <span className="material-symbols-outlined text-red-400">warning</span>
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Confirm Exit</h3>
                <p className="text-xs text-slate-400">Pressing shortcut detected</p>
              </div>
            </div>
            <div className="px-6 py-5">
              <p className="text-sm text-slate-300">Do you want to exit the app now?</p>
              <p className="text-xs text-slate-500 mt-1">Unsaved actions may be lost.</p>
            </div>
            <div className="px-6 py-4 border-t border-primary/10 flex items-center gap-3">
              <button
                type="button"
                onClick={cancelExit}
                className="flex-1 py-3 rounded-xl border border-white/10 text-sm font-semibold text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmExit}
                className="flex-1 py-3 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors cursor-pointer"
              >
                Exit App
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
