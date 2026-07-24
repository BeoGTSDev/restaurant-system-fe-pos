import React, { useEffect, useState } from 'react';
import RequirePermission from '../components/RequirePermission';
import systemApi from '../api/systemApi';

const formatDate = (value) => {
    if (!value) return 'Not started';
    return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    });
};

const Settings = () => {
    const [businessDay, setBusinessDay] = useState(null);
    const [calendarDate, setCalendarDate] = useState('');
    const [loading, setLoading] = useState(true);
    const [starting, setStarting] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [message, setMessage] = useState(null);

    const loadBusinessDay = async () => {
        try {
            const response = await systemApi.getBusinessDay();
            setBusinessDay(response.data || null);
            setCalendarDate(response.calendarDate || '');
        } catch (error) {
            setMessage({ type: 'error', text: error.response?.data?.message || 'Unable to load business day status.' });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadBusinessDay();
    }, []);

    const startNewDay = async () => {
        setStarting(true);
        setMessage(null);
        try {
            const response = await systemApi.startNewBusinessDay();
            setBusinessDay(response.data);
            setShowConfirm(false);
            setMessage({
                type: 'success',
                text: 'New business day started. Daily stock and table states have been reset.',
            });
        } catch (error) {
            setShowConfirm(false);
            setMessage({
                type: 'error',
                text: error.response?.data?.message || 'Could not start a new business day.',
            });
        } finally {
            setStarting(false);
        }
    };

    return (
        <div className="p-6 lg:p-8 max-w-6xl mx-auto">
            <div className="mb-7">
                <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase mb-2">Maison Lucas</p>
                <h2 className="text-3xl font-bold text-white">System Settings</h2>
                <p className="text-slate-400 text-sm mt-2">Control the restaurant business day and operational state.</p>
            </div>

            {message && (
                <div className={`mb-6 flex items-start gap-3 rounded-xl border px-4 py-3 ${
                    message.type === 'success'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-red-500/30 bg-red-500/10 text-red-300'
                }`}>
                    <span className="material-symbols-outlined text-xl">
                        {message.type === 'success' ? 'check_circle' : 'error'}
                    </span>
                    <p className="text-sm">{message.text}</p>
                </div>
            )}

            <section className="rounded-2xl border border-white/10 bg-slate-panel overflow-hidden">
                <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="size-11 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
                            <span className="material-symbols-outlined">calendar_today</span>
                        </div>
                        <div>
                            <h3 className="text-white font-bold">Business Day</h3>
                            <p className="text-slate-400 text-xs mt-1">The operating date used by POS and shift management.</p>
                        </div>
                    </div>
                    <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-bold tracking-wider text-emerald-400 uppercase">
                        {businessDay?.status || 'Calendar mode'}
                    </span>
                </div>

                <div className="p-6 grid gap-6 lg:grid-cols-[1fr_340px]">
                    <div>
                        <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold">Current business date</p>
                        <p className="text-2xl font-bold text-white mt-2">
                            {loading ? 'Loading...' : formatDate(businessDay?.businessDate || calendarDate)}
                        </p>
                        <div className="mt-6 grid sm:grid-cols-3 gap-3">
                            {[
                                ['inventory_2', 'Daily stock', 'Reset today’s item limits'],
                                ['table_restaurant', 'Tables', 'Return tables to Ready'],
                                ['point_of_sale', 'Cash control', 'Ready for a new shift'],
                            ].map(([icon, title, description]) => (
                                <div key={title} className="rounded-xl border border-white/10 bg-black/10 p-4">
                                    <span className="material-symbols-outlined text-primary text-xl">{icon}</span>
                                    <p className="text-sm font-semibold text-white mt-3">{title}</p>
                                    <p className="text-[11px] leading-relaxed text-slate-500 mt-1">{description}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-xl border border-primary/25 bg-primary/[0.07] p-5 flex flex-col">
                        <div className="size-12 rounded-full bg-primary/15 text-primary flex items-center justify-center mb-4">
                            <span className="material-symbols-outlined">restart_alt</span>
                        </div>
                        <h4 className="text-lg font-bold text-white">Start New Business Day</h4>
                        <p className="text-xs leading-relaxed text-slate-400 mt-2 flex-1">
                            Use after all orders and shifts are closed. Historical sales and reports will not be deleted.
                        </p>
                        <button
                            type="button"
                            onClick={() => setShowConfirm(true)}
                            disabled={loading || starting}
                            className="mt-5 w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
                        >
                            Start New Day
                        </button>
                    </div>
                </div>
            </section>

            {showConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <button className="absolute inset-0 bg-black/70 backdrop-blur-sm cursor-default" onClick={() => !starting && setShowConfirm(false)} aria-label="Close" />
                    <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-background-dark shadow-2xl">
                        <div className="p-6">
                            <div className="size-12 rounded-full bg-amber-500/15 text-amber-400 flex items-center justify-center">
                                <span className="material-symbols-outlined">warning</span>
                            </div>
                            <h3 className="text-xl font-bold text-white mt-5">Start a new business day?</h3>
                            <p className="text-sm text-slate-400 leading-relaxed mt-2">
                                Daily item quantities and sold-out-today values will reset. All tables will return to Ready.
                            </p>
                            <p className="text-xs text-amber-300 mt-4 rounded-lg bg-amber-500/10 px-3 py-2">
                                The system will block this action if an order or shift is still open.
                            </p>
                        </div>
                        <div className="px-6 py-4 border-t border-white/10 flex gap-3">
                            <button type="button" disabled={starting} onClick={() => setShowConfirm(false)} className="flex-1 rounded-xl border border-white/10 py-3 text-sm font-semibold text-white hover:bg-white/5 cursor-pointer">
                                Cancel
                            </button>
                            <button type="button" disabled={starting} onClick={startNewDay} className="flex-1 rounded-xl bg-primary py-3 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-50 cursor-pointer">
                                {starting ? 'Starting...' : 'Confirm Start'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default function SettingsPage() {
    return (
        <RequirePermission permission="manage_shifts">
            <Settings />
        </RequirePermission>
    );
}
