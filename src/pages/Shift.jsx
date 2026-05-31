import React, { useEffect, useState } from 'react';
import dashboardApi from '../api/dashboardApi';
import usePermissions from '../hooks/usePermissions';

const Shift = () => {
    const [shifts, setShifts] = useState([]);
        const [opening, setOpening] = useState(false);
        const [closing, setClosing] = useState(false);
        const [cashIn, setCashIn] = useState('');
    const { hasPermission } = usePermissions();
    const canManageShifts = hasPermission('manage_shifts');

    useEffect(() => {
        const load = async () => {
            try {
                const res = await dashboardApi.getShifts();
                if (res && res.data) setShifts(res.data);
            } catch (err) {
                console.error(err);
            }
        };
        load();
    }, []);

        const handleOpen = async () => {
            if (!cashIn) return alert('Enter opening cash');
            setOpening(true);
            try {
                await dashboardApi.openShift({ cashIn });
                const res = await dashboardApi.getShifts();
                if (res && res.data) setShifts(res.data);
                setCashIn('');
            } catch (err) {
                console.error(err);
                alert('Failed to open shift');
            } finally {
                setOpening(false);
            }
        };

        const handleClose = async (shiftId) => {
            const cashOut = prompt('Enter closing cash amount');
            if (cashOut === null) return;
            setClosing(true);
            try {
                await dashboardApi.closeShift({ shiftId, cashOut });
                const res = await dashboardApi.getShifts();
                if (res && res.data) setShifts(res.data);
            } catch (err) {
                console.error(err);
                alert('Failed to close shift');
            } finally {
                setClosing(false);
            }
        };

    return (
        <div className="p-6">
            <h2 className="text-2xl font-bold text-white mb-4">Shift & Cash Management</h2>
            <div className="bg-slate-panel rounded p-4 space-y-4">
                <div className="flex items-center gap-3">
                    <input placeholder="Opening cash" value={cashIn} onChange={(e) => setCashIn(e.target.value)} className="p-2 rounded bg-background-dark border border-primary/10" />
                    <button onClick={handleOpen} disabled={opening || !canManageShifts} className="bg-emerald-600 px-4 py-2 rounded text-white">{opening ? 'Opening...' : 'Open Shift'}</button>
                </div>

                {shifts.length === 0 ? (
                    <div className="text-slate-400">No shift records</div>
                ) : (
                    <ul className="space-y-2">
                        {shifts.map(s => (
                            <li key={s.id} className="p-2 border rounded bg-background-dark text-slate-300 flex items-center justify-between">
                                <div>
                                    <div className="font-semibold text-white">{s.id} — {s.cashIn}</div>
                                    <div className="text-xs">{s.shiftDate} — {s.status}</div>
                                </div>
                                <div>
                                    {s.status === 'open' && canManageShifts && (
                                            <button onClick={() => handleClose(s.id)} disabled={closing} className="bg-rose-500 px-3 py-1 rounded text-white">{closing ? 'Closing...' : 'Close Shift'}</button>
                                        )}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
};

export default Shift;
