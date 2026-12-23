import React, { useCallback, useEffect, useState } from 'react';
import systemApi from '../../api/systemApi';
import MainLayout from '../../layouts/MainLayout.jsx';
import OpenBusinessDay from '../../pages/OpenBusinessDay';
import { APP_ICON_URL } from '../../config/assets.js';

// Function: runs the business day gate step and returns its result to the caller.
const BusinessDayGate = () => {
  const [loadingDay, setLoadingDay] = useState(true);
  const [businessDay, setBusinessDay] = useState(null);
  const [calendarDate, setCalendarDate] = useState('');
  const [continuePreviousDay, setContinuePreviousDay] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');

  const [loadError, setLoadError] = useState('');

  const loadBusinessDay = useCallback(() => systemApi.getBusinessDay()
    .then(response => {
      setBusinessDay(response.data || null);
      setCalendarDate(response.calendarDate || '');
      setLoadError('');
    })
    // A failed request says nothing about the day itself, so never offer to open one.
    .catch(error => setLoadError(error.response?.data?.message || 'The POS could not reach the server.'))
    .finally(() => setLoadingDay(false)), []);

  useEffect(() => { loadBusinessDay(); }, [loadBusinessDay]);

  if (loadingDay) {
    return <div className="h-screen bg-background-dark grid place-items-center text-slate-400">Loading Maison Lucas POS...</div>;
  }
  if (loadError) {
    return <div className="h-screen bg-background-dark grid place-items-center p-6 text-white">
      <div role="alert" className="w-full max-w-md rounded-3xl border border-amber-500/25 bg-slate-panel p-7 text-center shadow-2xl">
        <h2 className="text-2xl font-black">Cannot check the business day</h2>
        <p className="mt-3 text-sm leading-6 text-slate-400">{loadError}</p>
        <button onClick={() => { setLoadingDay(true); loadBusinessDay(); }} className="mt-6 h-12 w-full rounded-xl bg-primary text-sm font-bold text-white hover:brightness-110">Try again</button>
      </div>
    </div>;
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
        <button onClick={() => { localStorage.clear(); sessionStorage.clear(); window.location.hash = '#/login'; }} className="flex items-center gap-2 text-sm text-slate-400 hover:text-white">Log out</button>
      </header>
      <main className="grid min-h-[calc(100vh-89px)] place-items-center p-6">
        <div className="w-full max-w-2xl overflow-hidden rounded-3xl border border-amber-500/25 bg-slate-panel shadow-2xl">
          <div className="border-b border-white/10 p-7 text-center">
            <p className="mt-5 text-xs font-black uppercase tracking-[.2em] text-amber-400">Previous day still open</p>
            <h2 className="mt-2 text-3xl font-black">Finish yesterday before starting today</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-400">The POS found an unfinished business day. Choose whether to continue working on it or close the old test session before counting today's opening cash.</p>
          </div>
          <div className="grid grid-cols-2 gap-px bg-white/10">
            <div className="bg-slate-panel p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Open business day</p><p className="mt-2 text-xl font-black">{previousDate}</p></div>
            <div className="bg-slate-panel p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Current calendar date</p><p className="mt-2 text-xl font-black text-amber-300">{today}</p></div>
          </div>
          {recoveryError && <div className="mx-6 mt-5 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-300">{recoveryError}</div>}
          <div className="grid gap-3 p-6 sm:grid-cols-2">
            <button disabled={recovering} onClick={() => setContinuePreviousDay(true)} className="h-12 rounded-xl border border-white/10 text-sm font-bold text-slate-300 hover:bg-white/5 disabled:opacity-50">Continue previous day</button>
            <button disabled={recovering} onClick={recover} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white hover:brightness-110 disabled:opacity-50">
              {recovering && <span className="material-symbols-outlined animate-spin text-xl">progress_activity</span>}
              {recovering ? 'Closing previous day...' : 'Close test day & start today'}
            </button>
          </div>
          <p className="px-6 pb-6 text-center text-xs text-slate-500">Recovery preserves master data and paid transaction history.</p>
        </div>
      </main>
    </div>;
  }
  return <MainLayout />;
};



export default BusinessDayGate;
