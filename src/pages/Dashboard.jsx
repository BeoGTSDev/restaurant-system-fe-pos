import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import dashboardApi from '../api/dashboardApi';

/* color helpers for badges / status pills */
const colorMap = {
    emerald: { badge: 'text-emerald-500 bg-emerald-500/10', icon: 'bg-emerald-500/10 text-emerald-500' },
    primary: { badge: 'text-primary bg-primary/10', icon: 'bg-primary/10 text-primary' },
    amber: { badge: 'text-amber-500 bg-amber-500/10', icon: 'bg-amber-500/10 text-amber-500' },
    blue: { badge: 'text-blue-500 bg-blue-500/10', icon: 'bg-blue-500/10 text-blue-500' },
    slate: { badge: 'text-slate-400 bg-slate-400/10', icon: 'bg-slate-400/10 text-slate-400' },
    purple: { badge: 'text-purple-500 bg-purple-500/10', icon: 'bg-purple-500/10 text-purple-500' },
};

const tableStateStyles = {
    Ready: {
        bg: 'bg-slate-700/30', border: 'border-slate-600', text: 'text-slate-400',
        iconColor: 'text-slate-500', icon: 'table_restaurant',
    },
    Escort: {
        bg: 'bg-blue-500/20', border: 'border-blue-500', text: 'text-blue-500',
        iconColor: 'text-blue-500', icon: 'person',
    },
    Order: {
        bg: 'bg-amber-500/20', border: 'border-amber-500', text: 'text-amber-500',
        iconColor: 'text-amber-500', icon: 'restaurant',
    },
    BillCheck: {
        bg: 'bg-purple-500/20', border: 'border-purple-500', text: 'text-purple-500',
        iconColor: 'text-purple-500', icon: 'receipt',
    },
    CustomerPaid: {
        bg: 'bg-emerald-500/20', border: 'border-emerald-500', text: 'text-emerald-500',
        iconColor: 'text-emerald-500', icon: 'done_all',
    },
};

const donutColors = ['text-primary', 'text-amber-500', 'text-emerald-500', 'text-blue-500', 'text-purple-500'];
const legendColors = ['bg-primary', 'bg-amber-500', 'bg-emerald-500', 'bg-blue-500', 'bg-purple-500'];

const formatCurrency = (num) => {
    if (num == null) return '0';
    return Number(num).toLocaleString('vi-VN');
};

/* ────────────────────────────────────────────────────── */

const Dashboard = () => {
    const { user, getGreeting } = useOutletContext();

    const [loading, setLoading] = useState(true);
    const [dailyRevenue, setDailyRevenue] = useState({ totalRevenue: 0, totalOrders: 0 });
    const [monthlyRevenue, setMonthlyRevenue] = useState([]);
    const [bestSellers, setBestSellers] = useState([]);
    const [tables, setTables] = useState([]);
    const [recentBills, setRecentBills] = useState([]);
    const [activeOrders, setActiveOrders] = useState(0);
    const [staffOnShift, setStaffOnShift] = useState(0);

    useEffect(() => {
        const fetchAll = async () => {
            try {
                const [dailyRes, monthlyRes, bestRes, tablesRes, ordersRes] = await Promise.all([
                    dashboardApi.getDailyRevenue().catch((e) => { console.error('daily err:', e); return null; }),
                    dashboardApi.getMonthlyRevenue(new Date().getFullYear()).catch((e) => { console.error('monthly err:', e); return null; }),
                    dashboardApi.getBestSelling(5).catch((e) => { console.error('best err:', e); return null; }),
                    dashboardApi.getAllTables().catch((e) => { console.error('tables err:', e); return null; }),
                    dashboardApi.getAllOrders().catch((e) => { console.error('orders err:', e); return null; }),
                ]);

                if (dailyRes?.data) setDailyRevenue(dailyRes.data);
                if (monthlyRes?.data) setMonthlyRevenue(monthlyRes.data);
                if (bestRes?.data) setBestSellers(bestRes.data);
                if (tablesRes?.data) setTables(tablesRes.data);

                if (ordersRes?.data) {
                    const orders = ordersRes.data;
                    setActiveOrders(orders.filter(o => ['Pending', 'Order'].includes(o.status)).length);
                    const paidOrders = orders
                        .filter(o => o.status === 'Paid')
                        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
                        .slice(0, 6);
                    setRecentBills(paidOrders);
                }

                // Try to get shift data
                try {
                    const shiftsRes = await dashboardApi.getShifts();
                    if (shiftsRes?.data) {
                        const openShifts = shiftsRes.data.filter(s => s.status === 'open');
                        setStaffOnShift(openShifts.length);
                    }
                } catch {
                    setStaffOnShift(0);
                }
            } catch (err) {
                console.error('Dashboard fetch error:', err);
            } finally {
                setLoading(false);
            }
        };
        fetchAll();
    }, []);

    // Compute KPI data
    const totalTables = tables.length;
    const occupiedTables = tables.filter(t => t.status !== 'Ready').length;

    const kpiCards = [
        {
            icon: 'payments', color: 'emerald',
            label: "Today's Revenue",
            value: formatCurrency(dailyRevenue.totalRevenue),
            unit: 'VND',
            badge: `${dailyRevenue.totalOrders} bills`,
        },
        {
            icon: 'shopping_cart', color: 'primary',
            label: 'Active Orders',
            value: String(activeOrders),
            unit: 'Tickets',
            badge: activeOrders > 0 ? 'In Progress' : 'None',
        },
        {
            icon: 'table_bar', color: 'amber',
            label: 'Tables Occupied',
            value: `${occupiedTables} / ${totalTables}`,
            unit: '',
            badge: totalTables > 0 ? `${Math.round((occupiedTables / totalTables) * 100)}%` : '0%',
        },
        {
            icon: 'badge', color: 'blue',
            label: 'Staff On Shift',
            value: String(staffOnShift),
            unit: 'Active',
            badge: staffOnShift > 0 ? 'On Duty' : 'No Shift',
        },
    ];

    // Monthly revenue chart data (last 7 months)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentMonth = new Date().getMonth() + 1;

    const revenueChartData = (() => {
        const maxRev = Math.max(...monthlyRevenue.map(m => m.totalRevenue), 1);
        return monthlyRevenue
            .sort((a, b) => a.month - b.month)
            .slice(-7)
            .map(m => ({
                month: monthNames[m.month - 1],
                height: `${Math.max((m.totalRevenue / maxRev) * 100, 5)}%`,
                active: m.month === currentMonth,
                revenue: m.totalRevenue,
            }));
    })();

    const totalMonthlyRevenue = monthlyRevenue.reduce((s, m) => s + m.totalRevenue, 0);

    // Best sellers donut data
    const totalSellerQty = bestSellers.reduce((s, b) => s + (b.totalQuantitySold || 0), 0);
    const bestSellerDonut = bestSellers.map((item, i) => {
        const pct = totalSellerQty > 0 ? Math.round((item.totalQuantitySold / totalSellerQty) * 100) : 0;
        return { name: item.productName, pct: `${pct}%`, pctNum: pct, color: legendColors[i % legendColors.length] };
    });

    // Status color map for recent bills
    const statusColorMap = { Paid: 'emerald', Pending: 'amber', Order: 'blue', BillCheck: 'purple' };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="flex flex-col items-center gap-3">
                    <span className="material-symbols-outlined text-4xl text-primary animate-spin">progress_activity</span>
                    <span className="text-slate-400 text-sm">Loading dashboard...</span>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-[1200px] mx-auto w-full p-8 space-y-8">
            {/* Row 1: Greeting */}
            <div className="bg-slate-panel border border-primary/10 rounded-xl p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-5">
                    <div className="size-14 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center">
                        <span className="material-symbols-outlined text-primary text-3xl">waving_hand</span>
                    </div>
                    <div>
                        <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                            {getGreeting()}, {user.fullName || 'User'}
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 mt-1.5 text-sm">
                            Welcome back to the dashboard — here's your daily overview
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <div className="px-4 py-2 bg-primary/10 border border-primary/30 rounded-full flex items-center gap-2">
                        <span className="material-symbols-outlined text-primary text-base">shield_person</span>
                        <span className="text-primary text-sm font-bold capitalize">
                            {user.role || 'Staff'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Row 2: KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {kpiCards.map((card) => (
                    <div key={card.label} className="bg-slate-panel border border-primary/10 p-6 rounded-xl">
                        <div className="flex justify-between items-start mb-4">
                            <div className={`p-2 rounded-lg ${colorMap[card.color].icon}`}>
                                <span className="material-symbols-outlined">{card.icon}</span>
                            </div>
                            <span className={`text-xs font-bold px-2 py-1 rounded ${colorMap[card.color].badge}`}>
                                {card.badge}
                            </span>
                        </div>
                        <p className="text-slate-400 text-sm font-medium">{card.label}</p>
                        <h3 className="text-2xl font-bold mt-1">
                            {card.value}{' '}
                            {card.unit && <span className="text-sm font-normal text-slate-500">{card.unit}</span>}
                        </h3>
                    </div>
                ))}
            </div>

            {/* Row 3: Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Monthly Revenue Bar Chart */}
                <div className="lg:col-span-2 bg-slate-panel border border-primary/10 rounded-xl p-6">
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h4 className="text-lg font-bold">Monthly Revenue</h4>
                            <p className="text-sm text-slate-400">
                                Total {formatCurrency(totalMonthlyRevenue)} VND this year
                            </p>
                        </div>
                    </div>
                    {revenueChartData.length > 0 ? (
                        <div className="h-[240px] flex items-end justify-between gap-4 px-2">
                            {revenueChartData.map((m) => (
                                <div key={m.month} className="flex-1 flex flex-col items-center gap-2 group relative">
                                    <div className="absolute -top-8 bg-charcoal border border-primary/20 text-xs font-bold px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                                        {formatCurrency(m.revenue)} VND
                                    </div>
                                    <div
                                        className={`w-full rounded-t-lg transition-all ${
                                            m.active
                                                ? 'bg-primary shadow-[0_0_15px_rgba(116,47,55,0.3)]'
                                                : 'bg-primary/20 group-hover:bg-primary/40'
                                        }`}
                                        style={{ height: m.height }}
                                    />
                                    <span className={`text-xs font-bold ${m.active ? 'text-slate-200' : 'text-slate-500'}`}>
                                        {m.month}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="h-[240px] flex items-center justify-center text-slate-500 text-sm">
                            No revenue data available
                        </div>
                    )}
                </div>

                {/* Top Best Sellers Donut */}
                <div className="bg-slate-panel border border-primary/10 rounded-xl p-6">
                    <h4 className="text-lg font-bold mb-6">Top Best Sellers</h4>
                    {bestSellerDonut.length > 0 ? (
                        <>
                            <div className="relative size-48 mx-auto mb-8">
                                <svg className="size-full -rotate-90" viewBox="0 0 36 36">
                                    <path
                                        className="text-primary/10"
                                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                        fill="transparent" stroke="currentColor" strokeWidth="4"
                                    />
                                    {(() => {
                                        let offset = 0;
                                        return bestSellerDonut.map((item, i) => {
                                            const dash = item.pctNum;
                                            const el = (
                                                <path
                                                    key={item.name}
                                                    className={donutColors[i % donutColors.length]}
                                                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                                    fill="transparent" stroke="currentColor"
                                                    strokeDasharray={`${dash}, 100`}
                                                    strokeDashoffset={`${-offset}`}
                                                    strokeLinecap="round" strokeWidth="4"
                                                />
                                            );
                                            offset += dash;
                                            return el;
                                        });
                                    })()}
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-2xl font-black">{formatCurrency(totalSellerQty)}</span>
                                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                                        Total Sold
                                    </span>
                                </div>
                            </div>
                            <div className="space-y-3">
                                {bestSellerDonut.map((item) => (
                                    <div key={item.name} className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className={`size-2 rounded-full ${item.color}`} />
                                            <span className="text-xs font-medium text-slate-300">{item.name}</span>
                                        </div>
                                        <span className="text-xs font-bold">{item.pct}</span>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="h-[200px] flex items-center justify-center text-slate-500 text-sm">
                            No sales data yet
                        </div>
                    )}
                </div>
            </div>

            {/* Row 4: Recent Bills & Table Floor Map */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-8">
                {/* Recent Bills */}
                <div className="bg-slate-panel border border-primary/10 rounded-xl overflow-hidden flex flex-col">
                    <div className="p-6 border-b border-primary/10 flex items-center justify-between">
                        <h4 className="text-lg font-bold">Recent Bills</h4>
                        <span className="text-xs text-slate-400">Paid orders</span>
                    </div>
                    {recentBills.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="text-slate-500 bg-charcoal/30">
                                        <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">Bill ID</th>
                                        <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">Table</th>
                                        <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">Status</th>
                                        <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-primary/5">
                                    {recentBills.map((bill) => (
                                        <tr key={bill.id} className="hover:bg-primary/5 transition-colors">
                                            <td className="px-6 py-4 font-medium">#{bill.id}</td>
                                            <td className="px-6 py-4 text-slate-400">{bill.table?.name || `T-${bill.tableId}`}</td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${colorMap[statusColorMap[bill.status] || 'slate'].badge}`}>
                                                    {bill.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 font-bold text-slate-200">{formatCurrency(bill.totalPrice)} </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex-1 flex items-center justify-center py-12 text-slate-500 text-sm">
                            No bills yet today
                        </div>
                    )}
                </div>

                {/* Floor Map */}
                <div className="bg-slate-panel border border-primary/10 rounded-xl p-6 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <h4 className="text-lg font-bold">Floor Map</h4>
                        <span className="text-xs text-slate-400">{tables.length} tables total</span>
                    </div>
                    {tables.length > 0 ? (
                        <div className="grid grid-cols-5 gap-3 flex-1 min-h-[200px]">
                            {tables.map((t) => {
                                const s = tableStateStyles[t.status] || tableStateStyles.Ready;
                                return (
                                    <div
                                        key={t.id}
                                        className={`rounded-lg ${s.bg} border ${s.border} flex items-center justify-center flex-col gap-1 cursor-pointer hover:scale-105 transition-transform`}
                                    >
                                        <span className={`text-[10px] font-bold leading-none ${s.text}`}>
                                            {t.name}
                                        </span>
                                        <span className={`material-symbols-outlined text-xs ${s.iconColor}`}>
                                            {s.icon}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
                            No tables configured
                        </div>
                    )}
                    <div className="mt-6 flex flex-wrap gap-4 pt-4 border-t border-primary/10">
                        {[
                            { color: 'bg-slate-700 border border-slate-600', label: 'Ready' },
                            { color: 'bg-blue-500', label: 'Escort' },
                            { color: 'bg-amber-500', label: 'Order' },
                            { color: 'bg-purple-500', label: 'BillCheck' },
                            { color: 'bg-emerald-500', label: 'Paid' },
                        ].map((legend) => (
                            <div key={legend.label} className="flex items-center gap-1.5">
                                <span className={`size-2.5 rounded ${legend.color}`} />
                                <span className="text-[10px] text-slate-400 font-bold uppercase">
                                    {legend.label}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;