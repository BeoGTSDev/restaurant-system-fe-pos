import React, { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import tableApi from '../api/tableApi';
import staffApi from '../api/staffApi';
import RequirePermission from '../components/RequirePermission';

const tabs = [
    { key: 'table', label: 'Table Transfers', icon: 'table_restaurant' },
    { key: 'item', label: 'Item Transfers', icon: 'restaurant_menu' },
    { key: 'staff', label: 'Staff Responsibility', icon: 'badge' }
];
const Transfers = () => {
    const [active, setActive] = useState('table');
    const [records, setRecords] = useState([]);
    const [tables, setTables] = useState([]);
    const [staff, setStaff] = useState([]);
    const [form, setForm] = useState({ tableId: '', staffId: '', reason: '' });
    const [error, setError] = useState('');
    const load = async () => {
        setError('');
        try {
            if (active === 'item') {
                const response = await axiosClient.get('/order-transfers/all');
                setRecords(response.data || []);
            } else {
                const response = await axiosClient.get(`/operational-transfers?type=${active}`);
                setRecords(response.data || []);
            }
        } catch (e) { setError(e.response?.data?.message || 'Unable to load transfers.'); }
    };
    useEffect(() => { load(); }, [active]);
    useEffect(() => {
        Promise.all([tableApi.getAllTables(), staffApi.getAll()]).then(([t, s]) => {
            setTables(t.data || []);
            setStaff(s.data || []);
        }).catch(() => {});
    }, []);
    const assign = async () => {
        try {
            await axiosClient.post('/operational-transfers/staff', {
                tableId: Number(form.tableId), toStaffId: Number(form.staffId), reason: form.reason
            });
            setForm({ tableId: '', staffId: '', reason: '' });
            load();
        } catch (e) { setError(e.response?.data?.message || 'Assignment failed.'); }
    };
    return <RequirePermission permission="view_orders"><div className="h-full overflow-auto p-6 lg:p-8">
        <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">Operations audit</p>
        <h2 className="mt-2 text-3xl font-bold text-white">Transfers</h2>
        <div className="mt-6 grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-slate-panel p-2">
            {tabs.map(tab => <button key={tab.key} onClick={() => setActive(tab.key)} className={`flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-bold ${active === tab.key ? 'bg-primary text-white' : 'text-slate-400 hover:bg-white/5'}`}>
                <span className="material-symbols-outlined text-lg">{tab.icon}</span>{tab.label}
            </button>)}
        </div>
        {active === 'staff' && <div className="mt-5 grid grid-cols-4 gap-3 rounded-2xl border border-primary/20 bg-slate-panel p-4">
            <select value={form.tableId} onChange={e => setForm({...form, tableId:e.target.value})} className="rounded-xl border border-white/10 bg-background-dark px-3 text-white"><option value="">Select table</option>{tables.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            <select value={form.staffId} onChange={e => setForm({...form, staffId:e.target.value})} className="rounded-xl border border-white/10 bg-background-dark px-3 text-white"><option value="">Assign staff</option>{staff.filter(s => s.isActive).map(s => <option key={s.id} value={s.id}>{s.fullName}</option>)}</select>
            <input value={form.reason} onChange={e => setForm({...form, reason:e.target.value})} placeholder="Reason / handover note" className="rounded-xl border border-white/10 bg-background-dark px-3 text-white" />
            <button disabled={!form.tableId || !form.staffId} onClick={assign} className="rounded-xl bg-primary font-bold text-white disabled:opacity-30">Assign & Record</button>
        </div>}
        {error && <p className="mt-5 text-red-300">{error}</p>}
        <div className="mt-5 overflow-x-auto rounded-2xl border border-white/10 bg-slate-panel">
            <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="p-4">Time</th><th>Movement</th><th>Performed by</th><th>Business context</th><th>Reason</th><th>Status</th></tr></thead>
            <tbody>{records.length ? records.map(r => <tr key={r.id} className="border-t border-white/5 text-slate-300">
                <td className="p-4">{new Date(r.createdAt).toLocaleString()}</td>
                <td className="font-semibold text-white">{active === 'item' ? `Table ${r.originalOrder?.tableId} → Table ${r.newOrder?.tableId} · ${r.transferredItemCount} item(s)` : active === 'table' ? `Table ${r.sourceTableId} → Table ${r.targetTableId}` : `${r.fromStaff?.fullName || 'Unassigned'} → ${r.toStaff?.fullName || 'Unassigned'} · Table ${r.sourceTableId}`}</td>
                <td>{r.staff?.fullName || r.performer?.fullName || 'System'}</td>
                <td className="text-xs text-slate-500">{r.shift?.shiftName || 'No shift'} · {r.businessDay?.businessDate || 'Current day'}</td>
                <td>{r.reason || '—'}</td><td><span className="rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] uppercase text-emerald-400">{r.status}</span></td>
            </tr>) : <tr><td colSpan="6" className="p-10 text-center text-slate-500">No records in this section.</td></tr>}</tbody></table>
        </div>
    </div></RequirePermission>;
};
export default Transfers;
