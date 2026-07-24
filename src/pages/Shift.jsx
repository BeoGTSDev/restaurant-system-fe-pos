import React, { useEffect, useState } from 'react';
import dashboardApi from '../api/dashboardApi';
import staffApi from '../api/staffApi';
import RequirePermission from '../components/RequirePermission';

const Shift = () => {
    const [shifts, setShifts] = useState([]);
    const [staff, setStaff] = useState([]);
    const [form, setForm] = useState({ staffId: '', shiftName: 'Morning', position: '', area: '', notes: '' });
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);

    const load = async () => {
        try {
            const [shiftResponse, staffResponse] = await Promise.all([dashboardApi.getShifts(), staffApi.getAll()]);
            setShifts(shiftResponse.data || []);
            setStaff((staffResponse.data || []).filter(item => item.isActive));
        } catch (error) {
            setMessage({ error: true, text: error.response?.data?.message || 'Unable to load shifts.' });
        }
    };
    useEffect(() => { load(); }, []);

    const openShift = async () => {
        if (!form.staffId) return setMessage({ error: true, text: 'Select a staff member.' });
        setBusy(true);
        try {
            await dashboardApi.openShift(form);
            setMessage({ text: 'Staff shift started.' });
            setForm({ staffId: '', shiftName: 'Morning', position: '', area: '', notes: '' });
            await load();
        } catch (error) {
            setMessage({ error: true, text: error.response?.data?.message || 'Unable to open shift.' });
        } finally { setBusy(false); }
    };

    const closeShift = async (shiftId) => {
        if (!window.confirm('Clock out and close this staff shift?')) return;
        setBusy(true);
        try {
            await dashboardApi.closeShift({ shiftId });
            setMessage({ text: 'Staff clocked out.' });
            await load();
        } catch (error) {
            setMessage({ error: true, text: error.response?.data?.message || 'Unable to close shift.' });
        } finally { setBusy(false); }
    };

    return (
        <div className="h-full overflow-auto p-6 lg:p-8">
            <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">Operations</p>
            <h2 className="text-3xl font-bold text-white mt-2">Staff Shift Management</h2>
            <p className="text-sm text-slate-400 mt-2">Clock staff in, assign their position and area, then track active work.</p>
            {message && <div className={`mt-5 rounded-xl border p-3 text-sm ${message.error ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}>{message.text}</div>}

            <section className="mt-6 rounded-2xl border border-white/10 bg-slate-panel p-5">
                <h3 className="font-bold text-white">Clock In Staff</h3>
                <div className="mt-4 grid md:grid-cols-5 gap-3">
                    <select value={form.staffId} onChange={e => setForm({ ...form, staffId: e.target.value })} className="rounded-xl bg-background-dark border border-white/10 p-3 text-sm text-white">
                        <option value="">Select staff</option>{staff.map(item => <option key={item.id} value={item.id}>{item.fullName} · {item.role?.label || item.role?.name || 'Staff'}</option>)}
                    </select>
                    <select value={form.shiftName} onChange={e => setForm({ ...form, shiftName: e.target.value })} className="rounded-xl bg-background-dark border border-white/10 p-3 text-sm text-white">
                        {['Morning', 'Afternoon', 'Evening', 'Custom'].map(name => <option key={name}>{name}</option>)}
                    </select>
                    <input value={form.position} onChange={e => setForm({ ...form, position: e.target.value })} placeholder="Position (Waiter, Cashier...)" className="rounded-xl bg-background-dark border border-white/10 p-3 text-sm text-white" />
                    <input value={form.area} onChange={e => setForm({ ...form, area: e.target.value })} placeholder="Area / station" className="rounded-xl bg-background-dark border border-white/10 p-3 text-sm text-white" />
                    <button disabled={busy} onClick={openShift} className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white disabled:opacity-50">Clock In</button>
                </div>
            </section>

            <section className="mt-6 rounded-2xl border border-white/10 bg-slate-panel overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10 flex justify-between"><h3 className="font-bold text-white">Shift Records</h3><span className="text-xs text-emerald-400">{shifts.filter(item => item.status === 'open').length} active</span></div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead><tr className="text-left text-slate-500 border-b border-white/5"><th className="p-4">Staff</th><th>Shift</th><th>Position</th><th>Area</th><th>Clock In</th><th>Status</th><th className="pr-4 text-right">Action</th></tr></thead>
                        <tbody>{shifts.map(shift => <tr key={shift.id} className="border-b border-white/5 text-slate-300">
                            <td className="p-4"><b className="text-white">{shift.cashier?.fullName || `Staff #${shift.cashierId}`}</b><p className="text-[10px] text-slate-500">{shift.cashier?.staffCode}</p></td>
                            <td>{shift.shiftName || 'General'}</td><td>{shift.position || '—'}</td><td>{shift.area || '—'}</td>
                            <td>{shift.openedAt ? new Date(shift.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                            <td><span className={`rounded-full px-2 py-1 text-[10px] uppercase font-bold ${shift.status === 'open' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-500/15 text-slate-400'}`}>{shift.status}</span></td>
                            <td className="pr-4 text-right">{shift.status === 'open' && <button disabled={busy} onClick={() => closeShift(shift.id)} className="rounded-lg border border-red-500/30 px-3 py-2 text-xs font-bold text-red-300">Clock Out</button>}</td>
                        </tr>)}</tbody>
                    </table>
                </div>
            </section>
        </div>
    );
};

export default function ShiftPage() {
    return <RequirePermission permission="manage_shifts"><Shift /></RequirePermission>;
}
