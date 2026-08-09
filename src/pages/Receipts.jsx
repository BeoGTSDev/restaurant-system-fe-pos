// POS page: shows Receipts data and sends user actions through API helpers.
import React, { useState } from 'react';
import axiosClient from '../api/axiosClient';
import RequirePermission from '../components/RequirePermission';
import AppSelect from '../components/AppSelect';

// This screen step handles money, uses current page data, and updates the UI or backend result.
const money = value => Number(value || 0).toLocaleString('vi-VN');
// This screen step handles iso date, uses current page data, and updates the UI or backend result.
const isoDate = date => date.toISOString().slice(0, 10);

// This screen step handles receipts, uses current page data, and updates the UI or backend result.
const Receipts = () => {
    const today = isoDate(new Date());
    const [filters, setFilters] = useState({ startDate: today, endDate: today, paymentMethod: '', receiptNumber: '' });
    const [receipts, setReceipts] = useState([]);
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    const [error, setError] = useState('');

    // This screen step handles search, uses current page data, and updates the UI or backend result.
    const search = async () => {
        setLoading(true);
        setError('');
        try {
            const response = await axiosClient.get('/receipts', { params: filters });
            setReceipts(response.data || []);
            setSearched(true);
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Could not search receipts.');
        } finally { setLoading(false); }
    };

    // This screen step handles open receipt, uses current page data, and updates the UI or backend result.
    const openReceipt = async receipt => {
        setError('');
        try {
            const response = await axiosClient.get(`/receipts/${receipt.id}`);
            setSelected(response.data);
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Could not load receipt details.');
        }
    };

    return <div className="h-full overflow-auto bg-background-light p-5 lg:p-7">
        <header><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-primary"><span className="material-symbols-outlined text-base">receipt_long</span>Payment archive</p><h2 className="mt-1 text-3xl font-black tracking-tight text-white">Receipt List</h2><p className="mt-1 text-sm text-slate-500">Search completed payments from the most recent 30 days.</p></header>

        <section className="mt-6 rounded-2xl border border-primary/20 bg-slate-panel p-4">
            <div className="grid items-end gap-3 md:grid-cols-[1fr_1fr_1fr_1.2fr_auto]">
                <DateField label="From" value={filters.startDate} max={today} onChange={startDate => setFilters({...filters, startDate})} />
                <DateField label="To" value={filters.endDate} max={today} onChange={endDate => setFilters({...filters, endDate})} />
                <label><Label text="Payment method" /><AppSelect value={filters.paymentMethod} onChange={paymentMethod => setFilters({...filters, paymentMethod})} options={[{value:'',label:'All methods'},'Cash','Card','Bank Transfer','Other']} icon="payments" /></label>
                <label><Label text="Receipt number" /><div className="flex h-11 items-center gap-2 rounded-xl border border-white/[.09] bg-white/[.035] px-3 focus-within:border-primary"><span className="material-symbols-outlined text-lg text-slate-500">search</span><input value={filters.receiptNumber} onChange={event => setFilters({...filters, receiptNumber:event.target.value})} placeholder="ML-20260726-..." className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none" /></div></label>
                <button disabled={loading} onClick={search} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-black text-white disabled:opacity-50"><span className={`material-symbols-outlined text-lg ${loading ? 'animate-spin' : ''}`}>{loading ? 'progress_activity' : 'manage_search'}</span>{loading ? 'Searching' : 'Search'}</button>
            </div>
            <p className="mt-3 text-[10px] text-slate-600">Select a valid period within the last 30 days, then press Search to load results.</p>
        </section>

        {error && <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}

        <section className="mt-5 overflow-hidden rounded-2xl border border-primary/20 bg-slate-panel">
            <div className="grid grid-cols-[1.15fr_.8fr_.65fr_.8fr_.75fr_40px] gap-4 border-b border-white/[.07] px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-slate-600"><span>Receipt</span><span>Table</span><span>Payment</span><span>Voucher</span><span className="text-right">Total</span><span /></div>
            {receipts.map(receipt => <button key={receipt.id} onClick={() => openReceipt(receipt)} className="grid w-full grid-cols-[1.15fr_.8fr_.65fr_.8fr_.75fr_40px] items-center gap-4 border-b border-white/[.05] px-4 py-3 text-left hover:bg-white/[.025]">
                <div><p className="text-sm font-black text-white">{receipt.receiptNumber}</p><p className="mt-1 text-[10px] text-slate-600">{new Date(receipt.paidAt).toLocaleString('en-GB')}</p></div>
                <div><p className="text-xs font-bold text-slate-300">{receipt.tableName}</p><p className="text-[10px] text-slate-600">{receipt.paymentStaff?.fullName || 'System'}</p></div>
                <span className="w-fit rounded-lg bg-white/[.05] px-2 py-1 text-[10px] font-bold text-slate-300">{receipt.paymentMethod}</span>
                <span className={receipt.voucherCode ? 'text-xs font-bold text-amber-300' : 'text-xs text-slate-700'}>{receipt.voucherCode || '—'}</span>
                <div className="text-right"><p className="text-sm font-black text-white">{money(receipt.totalAmount)} ₫</p>{Number(receipt.discountAmount) > 0 && <p className="text-[9px] text-emerald-400">-{money(receipt.discountAmount)} ₫</p>}</div>
                <span className="material-symbols-outlined text-xl text-slate-600">chevron_right</span>
            </button>)}
            {searched && !receipts.length && <div className="py-16 text-center"><span className="material-symbols-outlined text-5xl text-slate-700">receipt</span><p className="mt-3 text-sm font-bold text-slate-400">No receipts found for this filter</p></div>}
            {!searched && <div className="py-16 text-center"><span className="material-symbols-outlined text-5xl text-slate-700">manage_search</span><p className="mt-3 text-sm font-bold text-slate-400">Choose a period and press Search</p></div>}
        </section>

        {selected && <ReceiptDetail receipt={selected} onClose={() => setSelected(null)} />}
    </div>;
};

// This screen step handles label, uses current page data, and updates the UI or backend result.
const Label = ({ text }) => <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-500">{text}</span>;
// This screen step handles date field, uses current page data, and updates the UI or backend result.
const DateField = ({ label, value, max, onChange }) => <label><Label text={label} /><input type="date" value={value} max={max} onChange={event => onChange(event.target.value)} className="h-11 w-full rounded-xl border border-white/[.09] bg-white/[.035] px-3 text-sm text-white outline-none [color-scheme:dark] focus:border-primary" /></label>;

// This screen step handles receipt detail, uses current page data, and updates the UI or backend result.
const ReceiptDetail = ({ receipt, onClose }) => <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}><div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-primary/30 bg-slate-panel" onClick={event => event.stopPropagation()}>
    <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4"><div><p className="text-[10px] font-bold uppercase tracking-wider text-primary">Receipt detail</p><h3 className="mt-1 text-xl font-black text-white">{receipt.receiptNumber}</h3></div><button onClick={onClose} className="material-symbols-outlined grid size-9 place-items-center rounded-xl text-slate-500 hover:bg-white/5">close</button></div>
    <div className="overflow-y-auto p-5">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[.07] bg-black/10 p-4 text-xs"><Info label="Table" value={receipt.tableName} /><Info label="Paid at" value={new Date(receipt.paidAt).toLocaleString('en-GB')} /><Info label="Payment" value={receipt.paymentMethod} /><Info label="Cashier" value={receipt.paymentStaff?.fullName || 'System'} />{receipt.paymentMethod === 'Cash' && <><Info label="Cash received" value={`${money(receipt.cashReceived)} ₫`} /><Info label="Change" value={`${money(receipt.changeDue)} ₫`} /></>}</div>
        <h4 className="mt-5 text-[10px] font-black uppercase tracking-wider text-slate-500">Bill items</h4>
        <div className="mt-2 divide-y divide-white/[.05] rounded-xl border border-white/[.07]">{(receipt.items || []).map(item => <div key={item.id} className="flex gap-3 px-4 py-3"><div className="min-w-0 flex-1"><p className="text-sm font-bold text-white">{item.productName}</p>{item.note && <p className="mt-1 text-[10px] text-amber-300">{item.note}</p>}<p className="mt-1 text-[10px] text-slate-600">{money(item.unitPrice)} ₫ × {item.quantity}</p></div><p className="text-sm font-black text-white">{money(item.lineTotal)} ₫</p></div>)}</div>
        <div className="mt-5 space-y-2 text-sm"><TotalRow label="Item total" value={receipt.subtotal} />{receipt.voucherCode && <TotalRow label={`Voucher ${receipt.voucherCode}`} value={-(Number(receipt.discountAmount) - Number(receipt.billDiscountAmount || 0))} accent />}{Number(receipt.billDiscountAmount) > 0 && <TotalRow label={`${receipt.billDiscountReason} · ${receipt.billDiscountPercent}%`} value={-Number(receipt.billDiscountAmount)} accent />}{Number(receipt.foodVatAmount) > 0 && <TotalRow label="Food VAT" value={receipt.foodVatAmount} />}{Number(receipt.alcoholVatAmount) > 0 && <TotalRow label="Alcohol VAT" value={receipt.alcoholVatAmount} />}{Number(receipt.serviceChargeAmount) > 0 && <TotalRow label={receipt.serviceChargeName || 'Service charge'} value={receipt.serviceChargeAmount} />}<div className="flex items-center justify-between border-t border-white/10 pt-3 text-lg font-black text-white"><span>Total paid</span><span>{money(receipt.totalAmount)} ₫</span></div></div>
    </div>
</div></div>;
// This screen step handles info, uses current page data, and updates the UI or backend result.
const Info = ({ label, value }) => <div><p className="text-[9px] font-bold uppercase text-slate-600">{label}</p><p className="mt-1 font-bold text-slate-300">{value}</p></div>;
const TotalRow = ({ label, value, accent }) => <div className={`flex justify-between ${accent ? 'text-emerald-400' : 'text-slate-400'}`}><span>{label}</span><b>{value < 0 ? '-' : ''}{money(Math.abs(value))} ₫</b></div>;

export default function ReceiptsPage() {
    return <RequirePermission permission="view_receipts"><Receipts /></RequirePermission>;
}
