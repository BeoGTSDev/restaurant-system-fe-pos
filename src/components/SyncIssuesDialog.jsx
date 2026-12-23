// Shared UI component used by several pages.
import React, { useCallback, useEffect, useState } from 'react';
import { flushSyncQueue } from '../api/axiosClient';
import { tablesOf } from '../services/offline/offlineSync';

const ACTIONS = [
    [/\/orders\/create$/, 'Send order'],
    [/\/pay$/, 'Cash payment'],
    [/\/bill-adjustments$/, 'Voucher or discount'],
    [/\/open$/, 'Open table'],
    [/\/clean$/, 'Clean table'],
    [/\/transfer$/, 'Move table'],
    [/\/transfer-items$/, 'Move items'],
    [/\/items\/\d+\/status$/, 'Update item status'],
    [/\/cash-movements$/, 'Cash movement'],
];
const store = () => window.electronAPI?.offline;

// Lists offline actions that the server refused, with the later actions waiting behind them.
const SyncIssuesDialog = ({ onClose }) => {
    const [items, setItems] = useState([]);
    const [tableNames, setTableNames] = useState({});
    const [discardId, setDiscardId] = useState(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        const [queue, tables] = await Promise.all([store()?.listQueue?.() || [], store()?.getCache?.('GET:/tables')]);
        setTableNames(Object.fromEntries((tables?.data?.data || []).map(table => [table.id, table.name])));
        const held = new Set();
        setItems(queue.filter(item => {
            const ids = tablesOf(item);
            const stopped = item.blocked || ids.some(id => held.has(id));
            if (stopped) ids.forEach(id => held.add(id));
            return stopped;
        }));
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // UI helper: changes one queued action, sends the queue again and refreshes the list.
    const run = async (action) => {
        setBusy(true);
        try {
            await action();
            await flushSyncQueue();
            // A run that was already going may have read the queue before this change.
            await flushSyncQueue();
            await load();
        } finally {
            setDiscardId(null);
            setBusy(false);
        }
    };

    return <div className="fixed inset-0 z-[120] grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
        <div role="dialog" aria-modal="true" aria-label="Actions not saved on the server" className="flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-red-500/30 bg-slate-panel" onClick={event => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4">
                <div><h3 className="text-lg font-black text-white">Actions not saved on the server</h3><p className="mt-1 text-xs text-slate-500">Check the table before you retry or discard an action.</p></div>
                <button aria-label="Close" onClick={onClose} className="material-symbols-outlined grid size-9 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-white/5">close</button>
            </div>
            <div className="space-y-3 overflow-y-auto p-5">
                {!items.length && <p className="py-8 text-center text-sm text-slate-400">Everything has been saved.</p>}
                {items.map(item => {
                    const label = ACTIONS.find(([pattern]) => pattern.test(item.url))?.[1] || `${item.method} ${item.url}`;
                    const tables = tablesOf(item).map(id => tableNames[id] || `Table ${id}`).join(' to ');
                    return <div key={item.id} className="rounded-xl border border-white/[.08] bg-black/10 p-4">
                        <p className="text-sm font-black text-white">{label}{tables && ` · ${tables}`}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{new Date(item.createdAt).toLocaleString('en-GB')}</p>
                        <p className="mt-2 text-xs font-bold text-red-300">{item.blocked ? item.lastError : 'Waiting for the earlier action on this table.'}</p>
                        {item.blocked === 'unknown' && <p className="mt-1 text-xs text-amber-300">The server may already have saved this. Discard it only after you find it there, or do it again by hand.</p>}
                        {discardId === item.id ? <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3">
                            <p className="text-xs text-red-300">This removes the action from this computer for good. It will not reach the server.</p>
                            <div className="mt-2 flex gap-2">
                                <button disabled={busy} onClick={() => run(() => store().completeQueueItem(item.id))} className="h-9 cursor-pointer rounded-lg bg-red-500 px-4 text-xs font-black text-white disabled:opacity-40">Discard action</button>
                                <button disabled={busy} onClick={() => setDiscardId(null)} className="h-9 cursor-pointer rounded-lg border border-white/10 px-4 text-xs font-bold text-slate-300">Keep it</button>
                            </div>
                        </div> : <div className="mt-3 flex gap-2">
                            {item.blocked && <button disabled={busy} onClick={() => run(() => store().retryQueueItem(item.id))} className="h-9 cursor-pointer rounded-lg bg-primary px-4 text-xs font-black text-white disabled:opacity-40">Retry</button>}
                            <button disabled={busy} onClick={() => setDiscardId(item.id)} className="h-9 cursor-pointer rounded-lg border border-white/10 px-4 text-xs font-bold text-slate-300 disabled:opacity-40">Discard</button>
                        </div>}
                    </div>;
                })}
            </div>
        </div>
    </div>;
};

export default SyncIssuesDialog;
