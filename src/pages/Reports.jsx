// POS page: shows Reports data and sends user actions through API helpers.
import React, { useEffect, useState } from 'react';
import dashboardApi from '../api/dashboardApi';
import RequirePermission from '../components/RequirePermission';

// This screen step handles money, uses current page data, and updates the UI or backend result.
const money = value => Number(value || 0).toLocaleString('vi-VN');
// This screen step handles th, uses current page data, and updates the UI or backend result.
const TH = ({ children }) => <th className="p-4">{children}</th>;
// This screen step handles row, uses current page data, and updates the UI or backend result.
const Row = ({ children }) => <tr className="border-t border-white/5 text-slate-300">{children}</tr>;
// This screen step handles cell, uses current page data, and updates the UI or backend result.
const Cell = ({ children, className = '' }) => <td className={`p-4 ${className}`}>{children}</td>;

// This screen step handles reports, uses current page data, and updates the UI or backend result.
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
    const primaryMetrics = [
        ['Net revenue', money(summary.revenue), 'VND'],
        ['Paid bills', summary.paidOrders, ''],
        ['Active shifts', summary.activeShifts, ''],
        ['Cash sales', money(summary.cashSales), 'VND'],
        ['Expected cash', money(summary.expectedCash), 'VND']
    ];
    const adjustmentMetrics = [
        ['Gross sales', summary.grossSales],
        ['Discounts', -Number(summary.discounts || 0)],
        ['Food VAT', summary.foodVat],
        ['Alcohol VAT', summary.alcoholVat],
        ['Service charge', summary.serviceCharge]
    ];
    const tabs = [
        ['shifts', 'Staff Shifts'],
        ['receipts', 'Receipts'],
        ['transfers', 'Transfers'],
        ['cashMovements', 'Cash Movements'],
        ['orders', 'Order Audit']
    ];

    return <div className="h-full overflow-auto p-6 lg:p-8">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-primary">Business Day Report</p>
        <div className="mt-2 flex items-end justify-between">
            <div>
                <h2 className="text-3xl font-bold text-white">Operations & Revenue</h2>
                <p className="mt-2 text-sm text-slate-400">{businessDay.businessDate} &middot; {businessDay.status}</p>
            </div>
            <button onClick={() => window.print()} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-white">Print Report</button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {primaryMetrics.map(([label, value, unit]) => <div key={label} className="rounded-xl border border-white/10 bg-slate-panel p-4">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">{label}</p>
                <p className="mt-2 text-xl font-bold text-white">{value} <small className="text-[10px] text-primary">{unit}</small></p>
            </div>)}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {adjustmentMetrics.map(([label, value]) => <div key={label} className="rounded-xl border border-white/[.07] bg-black/10 px-4 py-3">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-600">{label}</p>
                <p className={`mt-1 text-sm font-black ${Number(value) < 0 ? 'text-emerald-400' : 'text-slate-300'}`}>
                    {Number(value) < 0 ? '-' : ''}{money(Math.abs(Number(value || 0)))} VND
                </p>
            </div>)}
        </div>

        <div className="mt-6 flex gap-2 overflow-x-auto border-b border-white/10">
            {tabs.map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold ${tab === key ? 'border-primary text-white' : 'border-transparent text-slate-500'}`}>{label}</button>)}
        </div>
        <div className="overflow-x-auto rounded-b-2xl border border-t-0 border-white/10 bg-slate-panel">
            {tab === 'shifts' && <table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><TH>Staff</TH><TH>Shift</TH><TH>Position</TH><TH>Area</TH><TH>Status</TH></tr></thead><tbody>{report.shifts.map(item => <Row key={item.id}><Cell className="font-bold text-white">{item.cashier?.fullName || `#${item.cashierId}`}</Cell><Cell>{item.shiftName}</Cell><Cell>{item.position || <>&mdash;</>}</Cell><Cell>{item.area || <>&mdash;</>}</Cell><Cell>{item.status}</Cell></Row>)}</tbody></table>}

            {tab === 'receipts' && <table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><TH>Receipt</TH><TH>Paid at</TH><TH>Table</TH><TH>Payment</TH><TH>Cashier</TH><TH>Discount</TH><TH>Total paid</TH></tr></thead><tbody>{(report.receipts || []).map(item => <Row key={item.id}><Cell className="font-bold text-white">{item.receiptNumber}</Cell><Cell>{new Date(item.paidAt).toLocaleString('en-GB')}</Cell><Cell>{item.tableName}</Cell><Cell>{item.paymentMethod}</Cell><Cell>{item.paymentStaff?.fullName || 'System'}</Cell><Cell className="text-emerald-400">-{money(item.discountAmount)} VND</Cell><Cell className="font-black text-white">{money(item.totalAmount)} VND</Cell></Row>)}</tbody></table>}

            {tab === 'transfers' && <table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><TH>Time</TH><TH>Staff</TH><TH>Items</TH><TH>Amount</TH><TH>Reason</TH><TH>Status</TH></tr></thead><tbody>{report.transfers.map(item => <Row key={item.id}><Cell>{new Date(item.createdAt).toLocaleString()}</Cell><Cell>{item.staff?.fullName || 'System'}</Cell><Cell>{item.transferredItemCount}</Cell><Cell>{money(item.transferredAmount)} VND</Cell><Cell>{item.reason}</Cell><Cell>{item.status}</Cell></Row>)}</tbody></table>}

            {tab === 'cashMovements' && <table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><TH>Time</TH><TH>Type</TH><TH>Amount</TH><TH>Reason</TH></tr></thead><tbody>{report.cashMovements.map(item => <Row key={item.id}><Cell>{new Date(item.createdAt).toLocaleString()}</Cell><Cell className={item.type === 'in' ? 'text-emerald-400' : 'text-red-400'}>Cash {item.type}</Cell><Cell>{money(item.amount)} VND</Cell><Cell>{item.reason}</Cell></Row>)}</tbody></table>}

            {tab === 'orders' && <table className="w-full text-left text-sm"><thead className="text-slate-500"><tr><TH>Order</TH><TH>Table</TH><TH>Ordered by account</TH><TH>Cashout by account</TH><TH>Status</TH><TH>Gross order value</TH></tr></thead><tbody>{report.orders.map(item => <Row key={item.id}><Cell>#{item.dayOrderNumber || item.id}</Cell><Cell>{item.tableId}</Cell><Cell className="font-bold text-white">{item.creator?.fullName || 'Customer/System'}</Cell><Cell className="font-bold text-emerald-300">{item.paymentStaff?.fullName || <>&mdash;</>}</Cell><Cell>{item.status}</Cell><Cell>{money(item.totalPrice)} VND</Cell></Row>)}</tbody></table>}
        </div>
    </div>;
};

export default function ReportsPage() {
    return <RequirePermission permission="view_reports"><Reports /></RequirePermission>;
}
