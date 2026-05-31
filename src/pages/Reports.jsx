import React, { useEffect, useState } from 'react';
import dashboardApi from '../api/dashboardApi';
import RequirePermission from '../components/RequirePermission';

const Reports = () => {
    const [daily, setDaily] = useState(null);
    const [best, setBest] = useState([]);

    useEffect(() => {
        const load = async () => {
            try {
                const rev = await dashboardApi.getDailyRevenue();
                if (rev && rev.data) setDaily(rev.data);

                const bs = await dashboardApi.getBestSelling(5);
                if (bs && bs.data) setBest(bs.data);
            } catch (err) {
                console.error(err);
            }
        };
        load();
    }, []);

    return (
        <RequirePermission permission="view_reports">
            <div className="p-6">
                <h2 className="text-2xl font-bold text-white mb-4">Revenue & Reports</h2>
                <div className="grid grid-cols-3 gap-4 mb-6">
                    <div className="bg-slate-panel p-4 rounded">Total Revenue: <div className="text-white">{daily?.totalRevenue || '—'}</div></div>
                    <div className="bg-slate-panel p-4 rounded">Total Orders: <div className="text-white">{daily?.totalOrders || '—'}</div></div>
                    <div className="bg-slate-panel p-4 rounded">Date: <div className="text-white">{daily?.date || '—'}</div></div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-panel p-4 rounded">
                        <h3 className="text-white font-semibold mb-3">Best Selling Products</h3>
                        {best.length === 0 ? (
                            <div className="text-slate-400">No data</div>
                        ) : (
                            <ul className="space-y-2 text-slate-300">
                                {best.map((b) => (
                                    <li key={b.productId} className="flex justify-between">
                                        <div>
                                            <div className="text-white font-medium">{b.productName}</div>
                                            <div className="text-xs">{b.category} — {b.totalQuantitySold} units</div>
                                        </div>
                                        <div className="text-white">{b.totalRevenue}</div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <div className="bg-slate-panel p-4 rounded">
                        <h3 className="text-white font-semibold mb-3">Monthly Summary</h3>
                        <div className="text-slate-300">Use monthly report for deeper analysis.</div>
                    </div>
                </div>
            </div>
        </RequirePermission>
    );
};

export default Reports;
