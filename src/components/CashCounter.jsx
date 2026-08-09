// Shared UI component used by several pages.
import React, { useMemo, useState } from 'react';

const DENOMINATIONS = [500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];
// UI helper: runs the money step and gives the result or state back to the component.
const money = (value) => Number(value || 0).toLocaleString('vi-VN');

// UI helper: runs the cash counter step and gives the result or state back to the component.
const CashCounter = ({ title, description, confirmLabel, busy, onCancel, onConfirm }) => {
    const [counts, setCounts] = useState({});
    const total = useMemo(
        () => DENOMINATIONS.reduce((sum, denomination) => sum + denomination * Number(counts[denomination] || 0), 0),
        [counts]
    );

    // UI helper: changes and saves update and gives the result or state back to the component.
    const update = (denomination, value) => {
        const count = Math.max(0, Math.floor(Number(value) || 0));
        setCounts(current => ({ ...current, [denomination]: count }));
    };

    return (
        <div className="w-full max-w-5xl rounded-2xl border border-white/10 bg-background-dark shadow-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
                <div>
                    <p className="text-primary text-[10px] font-bold tracking-[0.2em] uppercase">Cash drawer</p>
                    <h2 className="text-2xl font-bold text-white mt-1">{title}</h2>
                    <p className="text-xs text-slate-400 mt-1">{description}</p>
                </div>
                <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Total cash</p>
                    <p className="text-3xl font-black text-white">{money(total)} <small className="text-sm text-primary">VND</small></p>
                </div>
            </div>
            <div className="p-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[55vh] overflow-y-auto">
                {DENOMINATIONS.map(denomination => (
                    <label key={denomination} className="rounded-xl border border-white/10 bg-slate-panel p-3 flex items-center gap-3 focus-within:border-primary/60">
                        <span className="flex-1 text-sm font-semibold text-slate-200">VND {money(denomination)}</span>
                        <button type="button" onClick={() => update(denomination, Number(counts[denomination] || 0) - 1)} className="size-8 rounded-lg bg-white/5 text-slate-300 hover:bg-white/10">−</button>
                        <input
                            inputMode="numeric"
                            value={counts[denomination] || ''}
                            onChange={event => update(denomination, event.target.value)}
                            className="w-14 h-9 rounded-lg bg-black/20 border border-white/10 text-center text-white font-bold outline-none"
                            placeholder="0"
                        />
                        <button type="button" onClick={() => update(denomination, Number(counts[denomination] || 0) + 1)} className="size-8 rounded-lg bg-primary/20 text-primary hover:bg-primary/30">+</button>
                    </label>
                ))}
            </div>
            <div className="px-6 py-5 border-t border-white/10 flex justify-end gap-3">
                {onCancel && <button type="button" disabled={busy} onClick={onCancel} className="px-6 py-3 rounded-xl border border-white/10 text-white font-semibold hover:bg-white/5">Cancel</button>}
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => onConfirm({ total, denominations: counts })}
                    className="px-8 py-3 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 disabled:opacity-50"
                >
                    {busy ? 'Processing...' : confirmLabel}
                </button>
            </div>
        </div>
    );
};

export default CashCounter;
