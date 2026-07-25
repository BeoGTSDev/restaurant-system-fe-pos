import React, { useEffect, useState } from 'react';
import dashboardApi from '../api/dashboardApi';
import RequirePermission from '../components/RequirePermission';

const money = value => Number(value || 0).toLocaleString('vi-VN');
const TH = ({ children, className = '' }) => <th className={`p-4 ${className}`}>{children}</th>;

const Reports = () => {
    const [report, setReport] = useState(null);
    const [tab, setTab] = useState('shifts');
    const [error, setError] = useState('');
    useEffect(() => {
        dashboardApi.getOperationsReport().then(response => setReport(response.data)).catch(requestError => setError(requestError.response?.data?.message || 'Unable to load report.'));
    }, []);
    if (!report) return <div className="p-8 text-slate-400">{error || 'Loading operations report...'}</div>;
    const { summary, businessDay } = report;
    return <div className="h-full overflow-auto p-6 lg:p-8">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-primary">Business Day Report</p>
        <div className="mt-2 flex items-end justify-between"><div><h2 className="text-3xl font-bold text-white">Operations & Revenue</h2><p className="mt-2 text-sm text-slate-400">{businessDay.businessDate} · {businessDay.status}</p></div><button onClick={() => window.print()} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-white">Print Report</button></div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[['Revenue',money(summary.revenue),'VND'],['Paid orders',summary.paidOrders],['Active shifts',summary.activeShifts],['Transfers',summary.transfers],['Expected cash',money(summary.expectedCash),'VND']].map(([label,value,unit]) => <div key={label} className="rounded-xl border border-white/10 bg-slate-panel p-4"><p className="text-[10px] uppercase tracking-wider text-slate-500">{label}</p><p className="mt-2 text-xl font-bold text-white">{value} <small className="text-[10px] text-primary">{unit}</small></p></div>)}</div>
        <div className="mt-6 flex gap-2 border-b border-white/10">{[['shifts','Staff Shifts'],['transfers','Transfers'],['cashMovements','Cash Movements'],['orders','Order Audit']].map(([key,label]) => <button key={key} onClick={() => setTab(key)} className={`border-b-2 px-4 py-3 text-sm font-bold ${tab===key?'border-primary text-white':'border-transparent text-slate-500'}`}>{label}</button>)}</div>
        <div className="overflow-x-auto rounded-b-2xl border border-t-0 border-white/10 bg-slate-panel">
            {tab === 'shifts' && <table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><TH>Staff</TH><TH>Shift</TH><TH>Position</TH><TH>Area</TH><TH>Status</TH></tr></thead><tbody>{report.shifts.map(item => <tr key={item.id} className="border-t border-white/5 text-slate-300"><td className="p-4 font-bold text-white">{item.cashier?.fullName || `#${item.cashierId}`}</td><td className="p-4">{item.shiftName}</td><td className="p-4">{item.position || '—'}</td><td className="p-4">{item.area || '—'}</td><td className="p-4">{item.status}</td></tr>)}</tbody></table>}
            {tab === 'transfers' && <table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><TH>Time</TH><TH>Staff</TH><TH>Items</TH><TH>Amount</TH><TH>Reason</TH><TH>Status</TH></tr></thead><tbody>{report.transfers.map(item => <tr key={item.id} className="border-t border-white/5 text-slate-300"><td className="p-4">{new Date(item.createdAt).toLocaleString()}</td><td className="p-4">{item.staff?.fullName || 'System'}</td><td className="p-4">{item.transferredItemCount}</td><td className="p-4">{money(item.transferredAmount)} VND</td><td className="p-4">{item.reason}</td><td className="p-4">{item.status}</td></tr>)}</tbody></table>}
            {tab === 'cashMovements' && <table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><TH>Time</TH><TH>Type</TH><TH>Amount</TH><TH>Reason</TH></tr></thead><tbody>{report.cashMovements.map(item => <tr key={item.id} className="border-t border-white/5 text-slate-300"><td className="p-4">{new Date(item.createdAt).toLocaleString()}</td><td className={`p-4 ${item.type==='in'?'text-emerald-400':'text-red-400'}`}>Cash {item.type}</td><td className="p-4">{money(item.amount)} VND</td><td className="p-4">{item.reason}</td></tr>)}</tbody></table>}
            {tab === 'orders' && <table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><TH>Order</TH><TH>Table</TH><TH>Ordered by account</TH><TH>Cashout by account</TH><TH>Status</TH><TH>Total</TH></tr></thead><tbody>{report.orders.map(item => <tr key={item.id} className="border-t border-white/5 text-slate-300"><td className="p-4">#{item.dayOrderNumber || item.id}</td><td className="p-4">{item.tableId}</td><td className="p-4 font-bold text-white">{item.creator?.fullName || 'Customer/System'}</td><td className="p-4 font-bold text-emerald-300">{item.paymentStaff?.fullName || '—'}</td><td className="p-4">{item.status}</td><td className="p-4">{money(item.totalPrice)} VND</td></tr>)}</tbody></table>}
        </div>
    </div>;
};
export default function ReportsPage() { return <RequirePermission permission="view_reports"><Reports /></RequirePermission>; }
