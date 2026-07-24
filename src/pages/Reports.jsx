import React, { useEffect, useState } from 'react';
import dashboardApi from '../api/dashboardApi';
import RequirePermission from '../components/RequirePermission';

const money = value => Number(value || 0).toLocaleString('vi-VN');

const Reports = () => {
    const [report, setReport] = useState(null);
    const [tab, setTab] = useState('shifts');
    const [error, setError] = useState('');
    useEffect(() => {
        dashboardApi.getOperationsReport()
            .then(response => setReport(response.data))
            .catch(requestError => setError(requestError.response?.data?.message || 'Unable to load report.'));
    }, []);

    if (!report) return <div className="p-8 text-slate-400">{error || 'Loading operations report...'}</div>;
    const { summary, businessDay } = report;
    return (
        <div className="h-full overflow-auto p-6 lg:p-8">
            <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">Business Day Report</p>
            <div className="flex items-end justify-between mt-2"><div><h2 className="text-3xl font-bold text-white">Operations & Revenue</h2><p className="text-sm text-slate-400 mt-2">{businessDay.businessDate} · {businessDay.status}</p></div><button onClick={() => window.print()} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-white">Print Report</button></div>
            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {[['Revenue', money(summary.revenue), 'VND'], ['Paid orders', summary.paidOrders], ['Active shifts', summary.activeShifts], ['Transfers', summary.transfers], ['Expected cash', money(summary.expectedCash), 'VND']].map(([label, value, unit]) => <div key={label} className="rounded-xl border border-white/10 bg-slate-panel p-4"><p className="text-[10px] uppercase tracking-wider text-slate-500">{label}</p><p className="text-xl font-bold text-white mt-2">{value} <small className="text-[10px] text-primary">{unit}</small></p></div>)}
            </div>
            <div className="mt-6 flex gap-2 border-b border-white/10">{[['shifts','Staff Shifts'],['transfers','Transfers'],['cashMovements','Cash Movements'],['orders','Orders']].map(([key,label]) => <button key={key} onClick={() => setTab(key)} className={`px-4 py-3 text-sm font-bold border-b-2 ${tab === key ? 'border-primary text-white' : 'border-transparent text-slate-500'}`}>{label}</button>)}</div>
            <div className="rounded-b-2xl border border-t-0 border-white/10 bg-slate-panel overflow-x-auto">
                {tab === 'shifts' && <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="p-4">Staff</th><th>Shift</th><th>Position</th><th>Area</th><th>Status</th><th>Revenue</th></tr></thead><tbody>{report.shifts.map(item => <tr key={item.id} className="border-t border-white/5 text-slate-300"><td className="p-4 text-white">{item.cashier?.fullName || `#${item.cashierId}`}</td><td>{item.shiftName}</td><td>{item.position || '—'}</td><td>{item.area || '—'}</td><td>{item.status}</td><td>{money(item.totalRevenue)} VND</td></tr>)}</tbody></table>}
                {tab === 'transfers' && <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="p-4">Time</th><th>Staff</th><th>Items</th><th>Amount</th><th>Reason</th><th>Status</th></tr></thead><tbody>{report.transfers.map(item => <tr key={item.id} className="border-t border-white/5 text-slate-300"><td className="p-4">{new Date(item.createdAt).toLocaleString()}</td><td>{item.staff?.fullName || 'System'}</td><td>{item.transferredItemCount}</td><td>{money(item.transferredAmount)} VND</td><td>{item.reason}</td><td>{item.status}</td></tr>)}</tbody></table>}
                {tab === 'cashMovements' && <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="p-4">Time</th><th>Type</th><th>Amount</th><th>Reason</th></tr></thead><tbody>{report.cashMovements.map(item => <tr key={item.id} className="border-t border-white/5 text-slate-300"><td className="p-4">{new Date(item.createdAt).toLocaleString()}</td><td className={item.type === 'in' ? 'text-emerald-400' : 'text-red-400'}>Cash {item.type}</td><td>{money(item.amount)} VND</td><td>{item.reason}</td></tr>)}</tbody></table>}
                {tab === 'orders' && <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="p-4">Order</th><th>Table</th><th>Created by</th><th>Paid by</th><th>Status</th><th>Total</th></tr></thead><tbody>{report.orders.map(item => <tr key={item.id} className="border-t border-white/5 text-slate-300"><td className="p-4">#{item.id}</td><td>{item.tableId}</td><td>{item.creator?.fullName || 'Customer/System'}</td><td>{item.paymentStaff?.fullName || '—'}</td><td>{item.status}</td><td>{money(item.totalPrice)} VND</td></tr>)}</tbody></table>}
            </div>
        </div>
    );
};
export default function ReportsPage() { return <RequirePermission permission="view_reports"><Reports /></RequirePermission>; }
