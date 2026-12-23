// Shared UI component used by several pages.
import React, { useState } from 'react';
import receiptApi from '../api/receiptApi';
import usePaymentReviews from '../hooks/usePaymentReviews';

const money = value => Number(value || 0).toLocaleString('vi-VN');

// Lists bank transfers that arrived but did not settle a bill, so staff can refund or match them.
const PaymentReviews = () => {
    const { reviews, refresh } = usePaymentReviews(true);
    const [openKey, setOpenKey] = useState(null);
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    if (!reviews.length) return null;

    // This screen step saves what staff did with the transfer, then reloads the list.
    const resolve = async (review) => {
        setSaving(true);
        setError('');
        try {
            await receiptApi.resolvePaymentReview(review.paymentId, { transferId: review.transferId, note: note.trim() });
            setOpenKey(null);
            await refresh();
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Could not close this review.');
        } finally { setSaving(false); }
    };

    return <section aria-label="Bank transfers to review" className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/[.06] p-4">
        <h3 className="text-sm font-black text-red-300">Bank transfers to review ({reviews.length})</h3>
        <p className="mt-1 text-xs text-slate-400">This money reached the bank account but did not pay a bill. If the bill is still open, settle it as &quot;Other&quot;. If it was already paid, refund the guest.</p>
        <div className="mt-3 space-y-2">
            {reviews.map(review => {
                const key = `${review.paymentId}:${review.transferId}`;
                return <div key={key} className="rounded-xl border border-white/[.07] bg-slate-panel px-4 py-3">
                    <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                            <p className="text-sm font-black text-white">{money(review.amount)} ₫ · {review.tableName}</p>
                            <p className="mt-1 text-xs text-slate-400">{review.reason}</p>
                            <p className="mt-1 text-xs text-slate-500">{review.reference} · {new Date(review.receivedAt).toLocaleString('en-GB')} · bill {money(review.requestedAmount)} ₫</p>
                        </div>
                        {openKey !== key && <button onClick={() => { setOpenKey(key); setNote(''); setError(''); }} className="h-9 shrink-0 cursor-pointer rounded-lg border border-white/10 px-4 text-xs font-bold text-slate-200">Mark as handled</button>}
                    </div>
                    {openKey === key && <div className="mt-3 flex gap-2">
                        <input aria-label="What was done" value={note} maxLength={255} onChange={event => setNote(event.target.value)} placeholder="What was done, e.g. refunded in cash" className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white outline-none focus:border-primary" />
                        <button disabled={saving || note.trim().length < 3} onClick={() => resolve(review)} className="h-10 cursor-pointer rounded-lg bg-primary px-4 text-xs font-black text-white disabled:opacity-40">Save</button>
                        <button disabled={saving} onClick={() => setOpenKey(null)} className="h-10 cursor-pointer rounded-lg border border-white/10 px-4 text-xs font-bold text-slate-300">Cancel</button>
                    </div>}
                    {openKey === key && error && <p className="mt-2 text-xs text-red-300">{error}</p>}
                </div>;
            })}
        </div>
    </section>;
};

export default PaymentReviews;
