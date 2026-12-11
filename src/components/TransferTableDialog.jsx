import React, { useMemo, useState } from 'react';

// Colour tone and label per table status. The .tone-* classes live in index.css and match the Tables page.
const STATUS_TONE = {
    Ready: 'ready',
    Escort: 'escort',
    Order: 'order',
    OrderCheck: 'order-check',
    BillCheck: 'bill-check',
    CustomerPaid: 'paid',
};
const STATUS_LABEL = {
    Ready: 'Available',
    Escort: 'Escort',
    Order: 'Occupied',
    OrderCheck: 'Order check',
    BillCheck: 'Bill check',
    CustomerPaid: 'Paid',
};

const NO_ZONE = 'No Zone';
const zoneOf = (table) => table.zone?.name || NO_ZONE;
const money = (value) => `${Number(value || 0).toLocaleString('vi-VN')}đ`;

const chipClass = (active) => `h-9 cursor-pointer rounded-full border px-3.5 text-sm font-bold transition-colors ${
    active
        ? 'border-primary bg-primary text-white'
        : 'border-primary/20 bg-primary/5 text-slate-300 hover:bg-primary/10'
}`;

/**
 * Moves the whole order of one table to an empty table.
 * The staff member first picks a table (nothing is sent yet), then confirms with the summary in view.
 * Render it only while it is open so its state starts fresh each time.
 */
const TransferTableDialog = ({ source, itemCount, total, tables, onClose, onConfirm }) => {
    const [zone, setZone] = useState('all');
    const [targetId, setTargetId] = useState(null);
    const [showInUse, setShowInUse] = useState(false);
    const [busy, setBusy] = useState(false);

    const candidates = useMemo(() => tables.filter(table => table.id !== source.id), [tables, source.id]);
    const freeCount = candidates.filter(table => table.status === 'Ready').length;
    const inUseCount = candidates.length - freeCount;

    // Zones that still have something to show, with how many empty tables each has.
    const zones = useMemo(() => {
        const map = new Map();
        candidates.forEach(table => {
            const name = zoneOf(table);
            const entry = map.get(name) || { name, free: 0, total: 0 };
            entry.total += 1;
            if (table.status === 'Ready') entry.free += 1;
            map.set(name, entry);
        });
        return [...map.values()].filter(entry => showInUse || entry.free > 0);
    }, [candidates, showInUse]);

    const activeZone = zones.some(entry => entry.name === zone) ? zone : 'all';
    const sections = zones
        .filter(entry => activeZone === 'all' || entry.name === activeZone)
        .map(entry => ({
            ...entry,
            tables: candidates.filter(table => zoneOf(table) === entry.name && (showInUse || table.status === 'Ready')),
        }));

    const target = candidates.find(table => table.id === targetId && table.status === 'Ready') || null;

    const confirm = async () => {
        if (!target || busy) return;
        setBusy(true);
        const done = await onConfirm(target);
        if (!done) setBusy(false);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
            <div className="flex max-h-[90vh] w-[580px] max-w-full flex-col rounded-2xl border border-primary/20 bg-background-dark shadow-2xl" onClick={event => event.stopPropagation()}>
                <div className="flex items-start justify-between gap-4 px-6 pt-5">
                    <div>
                        <h3 className="text-xl font-black">Transfer table</h3>
                        <p className="mt-0.5 text-sm text-slate-400">Move the whole order to an empty table.</p>
                    </div>
                    <button type="button" aria-label="Close" onClick={onClose} className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg bg-primary/5 transition-colors hover:bg-primary/10">
                        <span aria-hidden="true" className="material-symbols-outlined text-xl text-slate-400">close</span>
                    </button>
                </div>

                {/* From → To summary */}
                <div className="mx-6 mt-4 grid grid-cols-[1fr_auto_1fr] items-stretch gap-3">
                    <div className="rounded-xl border border-primary/15 bg-primary/5 px-4 py-3">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">From</p>
                        <p className="truncate text-2xl font-black leading-tight">{source.name}</p>
                        <p className="truncate text-sm text-slate-400">{itemCount} {itemCount === 1 ? 'item' : 'items'} · {money(total)}</p>
                    </div>
                    <span aria-hidden="true" className="material-symbols-outlined self-center text-2xl text-slate-400">arrow_forward</span>
                    <div aria-live="polite" className={`rounded-xl px-4 py-3 ${target ? 'border border-primary bg-primary/10' : 'border border-dashed border-primary/30'}`}>
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">To</p>
                        {target ? (
                            <>
                                <p className="truncate text-2xl font-black leading-tight">{target.name}</p>
                                <p className="truncate text-sm text-slate-400">{zoneOf(target)}</p>
                            </>
                        ) : (
                            <p className="py-1.5 text-base font-semibold text-slate-400">Pick a table below</p>
                        )}
                    </div>
                </div>

                {/* Zone filter */}
                {zones.length > 1 && (
                    <div role="group" aria-label="Filter by zone" className="mt-4 flex flex-wrap gap-2 px-6">
                        <button type="button" aria-pressed={activeZone === 'all'} onClick={() => setZone('all')} className={chipClass(activeZone === 'all')}>
                            All zones <span className="ml-1.5 tabular-nums">{showInUse ? candidates.length : freeCount}</span>
                        </button>
                        {zones.map(entry => (
                            <button key={entry.name} type="button" aria-pressed={activeZone === entry.name} onClick={() => setZone(entry.name)} className={chipClass(activeZone === entry.name)}>
                                {entry.name} <span className="ml-1.5 tabular-nums">{showInUse ? entry.total : entry.free}</span>
                            </button>
                        ))}
                    </div>
                )}

                {/* Tables */}
                <div className="mt-4 min-h-[150px] flex-1 overflow-y-auto px-6 pb-2 hide-scrollbar">
                    {sections.every(section => section.tables.length === 0) ? (
                        <div className="grid h-full min-h-[130px] place-items-center rounded-xl border border-dashed border-primary/25 px-4 text-center">
                            <div>
                                <p className="text-base font-bold">No empty tables right now</p>
                                {inUseCount > 0 && !showInUse && <p className="mt-1 text-sm text-slate-400">Turn on “Show tables in use” to see why.</p>}
                            </div>
                        </div>
                    ) : sections.map(section => (
                        <section key={section.name} className="mb-5 last:mb-0">
                            {activeZone === 'all' && (
                                <h4 className="mb-2 flex items-baseline gap-2 text-sm font-black">
                                    {section.name}
                                    <span className="text-xs font-semibold text-slate-400">{section.free} available</span>
                                </h4>
                            )}
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2">
                                {section.tables.map(table => {
                                    const free = table.status === 'Ready';
                                    const selected = target?.id === table.id;
                                    return (
                                        <button
                                            key={table.id}
                                            type="button"
                                            disabled={!free}
                                            aria-pressed={free ? selected : undefined}
                                            title={free ? `Select ${table.name}` : `${table.name} - ${STATUS_LABEL[table.status] || table.status}`}
                                            aria-label={`${table.name}, ${STATUS_LABEL[table.status] || table.status}${free ? '' : ', not available'}`}
                                            onClick={() => setTargetId(table.id)}
                                            className={`relative h-14 overflow-hidden rounded-xl border text-lg font-black transition-all ${
                                                selected
                                                    ? 'cursor-pointer border-primary bg-primary shadow-lg ring-2 ring-primary/40'
                                                    : free
                                                        ? 'cursor-pointer border-primary/25 bg-primary/5 hover:-translate-y-0.5 hover:border-primary/60 hover:bg-primary/10'
                                                        : 'cursor-not-allowed border-white/5 bg-white/[.02] text-slate-500 opacity-40'
                                            }`}
                                        >
                                            {!free && <span aria-hidden="true" className={`tone-${STATUS_TONE[table.status] || 'unknown'} absolute inset-x-0 top-0 h-1.5`} />}
                                            {table.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                    ))}
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-primary/15 px-6 py-4">
                    {inUseCount > 0 ? (
                        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-400">
                            <input type="checkbox" checked={showInUse} onChange={event => setShowInUse(event.target.checked)} className="size-4 cursor-pointer" />
                            Show tables in use ({inUseCount})
                        </label>
                    ) : <span />}
                    <div className="flex gap-2">
                        <button type="button" onClick={onClose} className="h-11 cursor-pointer rounded-xl border border-primary/25 px-5 text-sm font-bold transition-colors hover:bg-primary/10">Cancel</button>
                        <button type="button" disabled={!target || busy} onClick={confirm} className="h-11 cursor-pointer rounded-xl bg-primary px-5 text-sm font-black text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40">
                            {busy ? 'Transferring…' : target ? `Transfer to ${target.name}` : 'Choose a table'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TransferTableDialog;
