import React, { useEffect, useState } from 'react';
import RequirePermission from '../components/RequirePermission';
import CashCounter from '../components/CashCounter';
import systemApi from '../api/systemApi';

const money = value => Number(value || 0).toLocaleString('vi-VN');

const Settings = () => {
    const [day, setDay] = useState(null);
    const [summary, setSummary] = useState(null);
    const [movementType, setMovementType] = useState('in');
    const [amount, setAmount] = useState('');
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [closing, setClosing] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [message, setMessage] = useState(null);

    const load = async () => {
        try {
            const response = await systemApi.getBusinessDay();
            setDay(response.data);
            setSummary(response.summary);
        } catch (error) {
            setMessage({ error: true, text: error.response?.data?.message || 'Could not load business day.' });
        }
    };
    useEffect(() => { load(); }, []);

    const saveMovement = async () => {
        if (!Number(amount) || !reason.trim()) {
            setMessage({ error: true, text: 'Enter both an amount and a reason.' });
            return;
        }
        setBusy(true);
        try {
            const response = await systemApi.addCashMovement({ type: movementType, amount: Number(amount), reason });
            setSummary(response.summary);
            setAmount('');
            setReason('');
            setMessage({ text: `Cash ${movementType} recorded successfully.` });
        } catch (error) {
            setMessage({ error: true, text: error.response?.data?.message || 'Cash movement failed.' });
        } finally {
            setBusy(false);
        }
    };

    const closeDay = async ({ total, denominations }) => {
        setBusy(true);
        try {
            const response = await systemApi.closeBusinessDay({ closingCash: total, denominations });
            const difference = Number(response.summary?.difference || 0);
            window.alert(`Business day closed.\nCash difference: ${money(difference)} VND`);
            window.location.reload();
        } catch (error) {
            setClosing(false);
            setMessage({ error: true, text: error.response?.data?.message || 'Could not close the business day.' });
        } finally {
            setBusy(false);
        }
    };

    const resetTestEnvironment = async () => {
        const confirmed = window.confirm(
            'Reset the POS test environment?\n\n' +
            'This will close the current business day and shifts, cancel active orders, ' +
            'reset tables, daily stock and current cash state.\n\n' +
            'Tables, zones, categories, menu items and paid order history will NOT be deleted.'
        );
        if (!confirmed) return;

        setResetting(true);
        setMessage(null);
        try {
            await systemApi.resetTestEnvironment();
            window.alert('Test environment reset. The POS will return to the Start screen.');
            window.location.reload();
        } catch (error) {
            setMessage({
                error: true,
                text: error.response?.data?.message || 'Could not reset the test environment.'
            });
        } finally {
            setResetting(false);
        }
    };

    if (closing) {
        return <div className="h-full overflow-auto p-6 grid place-items-center"><CashCounter title="Closing Cash Count" description={`Expected cash: ${money(summary?.expectedCash)} VND. Count the actual drawer cash without adjusting it.`} confirmLabel="Close Business Day" busy={busy} onCancel={() => setClosing(false)} onConfirm={closeDay} /></div>;
    }

    return (
        <div className="h-full overflow-auto p-6 lg:p-8 max-w-6xl mx-auto">
            <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">Maison Lucas</p>
            <h2 className="text-3xl font-bold text-white mt-2">Business Day & Cash</h2>
            <p className="text-slate-400 text-sm mt-2">Manage drawer movements and close the current operating day.</p>

            {message && <div className={`mt-5 rounded-xl border px-4 py-3 text-sm ${message.error ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}>{message.text}</div>}

            <div className="mt-7 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                    ['Opening cash', summary?.openingCash],
                    ['Cash sales', summary?.cashSales],
                    ['Cash in', summary?.cashIn],
                    ['Cash out', summary?.cashOut],
                    ['Expected cash', summary?.expectedCash],
                ].map(([label, value]) => <div key={label} className="rounded-xl border border-white/10 bg-slate-panel p-4"><p className="text-[10px] uppercase tracking-wider text-slate-500">{label}</p><p className="text-lg font-bold text-white mt-2">{money(value)} <small className="text-[10px] text-slate-500">VND</small></p></div>)}
            </div>

            <div className="mt-6 grid lg:grid-cols-[1fr_360px] gap-6">
                <section className="rounded-2xl border border-white/10 bg-slate-panel overflow-hidden">
                    <div className="px-5 py-4 border-b border-white/10"><h3 className="font-bold text-white">Cash In / Out</h3><p className="text-xs text-slate-500 mt-1">Every drawer adjustment requires a reason.</p></div>
                    <div className="p-5">
                        <div className="grid grid-cols-2 gap-3">
                            {['in', 'out'].map(type => <button key={type} onClick={() => setMovementType(type)} className={`rounded-xl py-3 font-bold capitalize border ${movementType === type ? 'bg-primary border-primary text-white' : 'border-white/10 text-slate-400'}`}>Cash {type}</button>)}
                        </div>
                        <div className="grid sm:grid-cols-2 gap-3 mt-4">
                            <label className="text-xs text-slate-400">Amount<input inputMode="numeric" value={amount} onChange={event => setAmount(event.target.value.replace(/\D/g, ''))} className="mt-2 w-full rounded-xl bg-background-dark border border-white/10 p-3 text-white outline-none focus:border-primary" placeholder="0 VND" /></label>
                            <label className="text-xs text-slate-400">Reason<input value={reason} onChange={event => setReason(event.target.value)} className="mt-2 w-full rounded-xl bg-background-dark border border-white/10 p-3 text-white outline-none focus:border-primary" placeholder="Petty cash, bank deposit..." /></label>
                        </div>
                        <button disabled={busy} onClick={saveMovement} className="mt-4 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white disabled:opacity-50">Record Cash {movementType}</button>
                    </div>
                    <div className="border-t border-white/10">
                        {(summary?.movements || []).length === 0 ? <p className="p-5 text-sm text-slate-500">No cash movements today.</p> : summary.movements.map(item => <div key={item.id} className="px-5 py-3 border-b border-white/5 flex items-center gap-4"><span className={`material-symbols-outlined ${item.type === 'in' ? 'text-emerald-400' : 'text-red-400'}`}>{item.type === 'in' ? 'south_west' : 'north_east'}</span><div className="flex-1"><p className="text-sm text-white">{item.reason}</p><p className="text-[10px] text-slate-500">{new Date(item.createdAt).toLocaleString()}</p></div><b className={item.type === 'in' ? 'text-emerald-400' : 'text-red-400'}>{item.type === 'in' ? '+' : '-'}{money(item.amount)}</b></div>)}
                    </div>
                </section>

                <aside className="rounded-2xl border border-red-500/20 bg-red-500/[0.06] p-5 h-fit">
                    <span className="material-symbols-outlined text-red-400 text-3xl">lock_clock</span>
                    <h3 className="font-bold text-white text-lg mt-4">Close Business Day</h3>
                    <p className="text-xs leading-relaxed text-slate-400 mt-2">Close all orders and staff shifts, then count actual drawer cash. The system records any shortage or surplus.</p>
                    <p className="text-xs text-slate-500 mt-4">Opened: {day?.startedAt ? new Date(day.startedAt).toLocaleString() : '—'}</p>
                    <button onClick={() => setClosing(true)} className="mt-5 w-full rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700">Count & Close Day</button>
                    <div className="border-t border-red-500/20 mt-6 pt-5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">Development tools</p>
                        <p className="text-xs leading-relaxed text-slate-500 mt-2">
                            Return the POS to its initial Start state for step-by-step testing. Menu and table master data are preserved.
                        </p>
                        <button
                            type="button"
                            disabled={resetting}
                            onClick={resetTestEnvironment}
                            className="mt-4 w-full rounded-xl border border-amber-500/40 bg-amber-500/10 py-3 text-sm font-bold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                        >
                            {resetting ? 'Resetting...' : 'Reset Test Environment'}
                        </button>
                    </div>
                </aside>
            </div>
        </div>
    );
};

export default function SettingsPage() {
    return <RequirePermission permission="manage_shifts"><Settings /></RequirePermission>;
}
