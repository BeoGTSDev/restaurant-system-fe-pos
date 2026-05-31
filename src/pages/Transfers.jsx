import React, { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import RequirePermission from '../components/RequirePermission';

const Transfers = () => {
    const [transfers, setTransfers] = useState([]);

    useEffect(() => {
        const load = async () => {
            try {
                const res = await axiosClient.get('/order-transfers/all');
                if (res && res.data) setTransfers(res.data);
            } catch (err) {
                console.error(err);
            }
        };
        load();
    }, []);

    return (
        <RequirePermission permission="view_orders">
            <div className="p-6">
                <h2 className="text-2xl font-bold text-white mb-4">Order Transfer History</h2>
                <div className="bg-slate-panel rounded p-4">
                    {transfers.length === 0 ? (
                        <div className="text-slate-400">No transfers found</div>
                    ) : (
                        <ul className="space-y-3">
                            {transfers.map(t => (
                                <li key={t.id} className="p-3 border rounded bg-background-dark text-slate-300">
                                    <div className="font-semibold text-white">{t.id} — {t.reason || ''}</div>
                                    <div className="text-xs">{t.createdAt}</div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </RequirePermission>
    );
};

export default Transfers;
