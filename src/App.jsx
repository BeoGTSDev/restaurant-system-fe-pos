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
import systemApi from './api/systemApi';


const ProtectedRoute = ({ children }) => {
    const token = localStorage.getItem('token');
    if (!token) {
        return <Navigate to="/login" replace />;
    }
    return children;
};

const BusinessDayGate = () => {
  const [loadingDay, setLoadingDay] = useState(true);
  const [businessDay, setBusinessDay] = useState(null);
  const [calendarDate, setCalendarDate] = useState('');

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
  return <MainLayout />;
};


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

  const cancelExit = () => {
    setShowExitConfirm(false);
    window.electronAPI?.cancelExit?.();
  };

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
