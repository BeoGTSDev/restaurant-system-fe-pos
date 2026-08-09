// POS page: shows OpenBusinessDay data and sends user actions through API helpers.
import React, { useState } from 'react';
import CashCounter from '../components/CashCounter';
import systemApi from '../api/systemApi';
import usePermissions from '../hooks/usePermissions';
import { APP_ICON_URL } from '../config/assets.js';

// This screen step handles open business day, uses current page data, and updates the UI or backend result.
const OpenBusinessDay = ({ calendarDate, onOpened }) => {
    const [counting, setCounting] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const { hasPermission } = usePermissions();
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const canOpen = hasPermission('manage_shifts') || String(user.role || '').toLowerCase().includes('admin');
    const date = calendarDate || new Date().toISOString().slice(0, 10);

    // This screen step handles open, uses current page data, and updates the UI or backend result.
    const open = async ({ total, denominations }) => {
        setBusy(true);
        setError('');
        try {
            const response = await systemApi.startNewBusinessDay({ businessDate: date, openingCash: total, denominations });
            onOpened(response.data);
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Could not open the business day.');
        } finally {
            setBusy(false);
        }
    };

    if (counting) {
        return <div className="min-h-screen bg-background-dark p-6 flex items-center justify-center"><CashCounter title="Opening Cash Count" description="Count every denomination currently in the cash drawer." confirmLabel="Open Business Day" busy={busy} onCancel={() => setCounting(false)} onConfirm={open} /></div>;
    }

    return (
        <div className="min-h-screen bg-background-dark text-white flex flex-col">
            <header className="px-8 py-6 flex justify-between items-center border-b border-white/10">
                <div className="flex items-center gap-3"><img src={APP_ICON_URL} alt="Maison Lucas POS" className="size-12 rounded-xl object-cover ring-1 ring-white/15" /><div><h1 className="text-2xl font-black">Maison Lucas</h1><p className="text-xs text-slate-500 mt-1">Point of Sale</p></div></div>
                <button onClick={() => { localStorage.clear(); sessionStorage.clear(); window.location.hash = '#/login'; }} className="text-sm text-slate-400 hover:text-white flex items-center gap-2"><span className="material-symbols-outlined">logout</span>Log out</button>
            </header>
            <div className="flex-1 grid place-items-center p-6">
                <div className="w-full max-w-3xl text-center">
                    <div className="size-20 mx-auto rounded-full bg-primary/15 text-primary flex items-center justify-center"><span className="material-symbols-outlined text-4xl">door_open</span></div>
                    <p className="text-primary text-xs font-bold tracking-[0.25em] uppercase mt-7">POS Closed</p>
                    <h2 className="text-5xl font-black mt-3">Start a new business day</h2>
                    <p className="text-slate-400 mt-4">Orders, payments and cash operations remain locked until opening cash is counted.</p>
                    <div className="mt-8 rounded-2xl border border-white/10 bg-slate-panel p-6 grid sm:grid-cols-3 gap-5 text-left">
                        <div><p className="text-[10px] uppercase tracking-wider text-slate-500">Business date</p><p className="font-bold mt-2">{new Date(`${date}T00:00:00`).toLocaleDateString('en-GB')}</p></div>
                        <div><p className="text-[10px] uppercase tracking-wider text-slate-500">Operator</p><p className="font-bold mt-2">{user.fullName || user.role || 'Staff'}</p></div>
                        <div><p className="text-[10px] uppercase tracking-wider text-slate-500">Opening cash</p><p className="font-bold mt-2">Not counted</p></div>
                    </div>
                    {error && <p className="mt-5 text-sm text-red-300">{error}</p>}
                    <button disabled={!canOpen} onClick={() => setCounting(true)} className="mt-7 min-w-56 rounded-xl bg-primary px-8 py-4 font-bold hover:bg-primary/90 disabled:opacity-40">
                        {canOpen ? 'Start & Count Cash' : 'Manager permission required'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default OpenBusinessDay;
