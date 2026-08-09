// POS page: shows Shift data and sends user actions through API helpers.
import React, { useEffect, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient';
import staffApi from '../api/staffApi';
import RequirePermission from '../components/RequirePermission';
import AppSelect from '../components/AppSelect';
import usePermissions from '../hooks/usePermissions';

const periods = ['Morning', 'Mid', 'Evening'];
const receptionPositions = ['Cashier', 'Receptionist'];
const floorPositions = ['Area Manager', 'Floor Staff'];
const emptyEditor = { staffId: '', position: '', notes: '' };

// This screen step handles shift, uses current page data, and updates the UI or backend result.
const Shift = () => {
    const [activePeriod, setActivePeriod] = useState('Morning');
    const [roster, setRoster] = useState({ assignments: [], areas: [], zones: [], businessDay: null });
    const [staff, setStaff] = useState([]);
    const [draft, setDraft] = useState([]);
    const [areaStates, setAreaStates] = useState({});
    const [selectedArea, setSelectedArea] = useState('Reception');
    const [editor, setEditor] = useState({ ...emptyEditor, position: 'Receptionist' });
    const [moveItem, setMoveItem] = useState(null);
    const [moveForm, setMoveForm] = useState({ destination: '', position: '', swapWithId: '' });
    const [busy, setBusy] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [message, setMessage] = useState(null);

    const areas = useMemo(() => [
        { id: 'reception', zoneId: null, name: 'Reception', permanent: true },
        ...roster.zones.map(zone => ({ id: `zone-${zone.id}`, zoneId: zone.id, name: zone.name, permanent: false }))
    ], [roster.zones]);

    // This screen step handles load, uses current page data, and updates the UI or backend result.
    const load = async () => {
        try {
            const [rosterResponse, staffResponse] = await Promise.all([
                axiosClient.get('/shifts/roster/current'),
                staffApi.getAll()
            ]);
            const nextRoster = rosterResponse.data || { assignments: [], areas: [], zones: [], businessDay: null };
            setRoster(nextRoster);
            setStaff((staffResponse.data || []).filter(item => item.isActive));
            const saved = nextRoster.assignments.filter(item => item.shiftName === activePeriod).map(item => ({
                localId: `saved-${item.id}`, staffId: String(item.cashierId), staff: item.cashier,
                area: item.area, position: item.position, notes: item.notes || ''
            }));
            setDraft(saved);
            setAreaStates(Object.fromEntries(nextRoster.zones.map(zone => [
                zone.id,
                nextRoster.areas.find(item => item.shiftName === activePeriod && item.zoneId === zone.id)?.isOpen ?? true
            ])));
            setDirty(false);
        } catch (error) {
            setMessage({ error: true, text: error.response?.data?.message || 'Unable to load shift roster.' });
        }
    };
    // The roster must be reloaded whenever the selected service period changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { load(); }, [activePeriod]);

    // This screen step handles is open, uses current page data, and updates the UI or backend result.
    const isOpen = area => area.permanent || areaStates[area.zoneId] !== false;
    // This screen step handles area members, uses current page data, and updates the UI or backend result.
    const areaMembers = name => draft.filter(item => item.area === name).sort((a, b) => {
        if (a.position === 'Area Manager') return -1;
        if (b.position === 'Area Manager') return 1;
        return a.position.localeCompare(b.position);
    });
    const availableStaff = staff.filter(person => !draft.some(item => item.staffId === String(person.id)));
    const currentPositions = selectedArea === 'Reception' ? receptionPositions : floorPositions;
    // This screen step handles staff name, uses current page data, and updates the UI or backend result.
    const staffName = id => staff.find(person => String(person.id) === String(id))?.fullName || `Staff #${id}`;

    // This screen step handles choose area, uses current page data, and updates the UI or backend result.
    const chooseArea = area => {
        setSelectedArea(area.name);
        setEditor({ ...emptyEditor, position: area.name === 'Reception' ? 'Receptionist' : 'Floor Staff' });
    };
    // This screen step handles toggle area, uses current page data, and updates the UI or backend result.
    const toggleArea = area => {
        if (area.permanent) return;
        const nextOpen = !isOpen(area);
        setAreaStates(current => ({ ...current, [area.zoneId]: nextOpen }));
        if (!nextOpen) setDraft(current => current.filter(item => item.area !== area.name));
        if (selectedArea === area.name && !nextOpen) chooseArea(areas[0]);
        setDirty(true);
    };
    // This screen step handles add person, uses current page data, and updates the UI or backend result.
    const addPerson = () => {
        if (!editor.staffId) return setMessage({ error: true, text: 'Select a staff member.' });
        if (!editor.position) return setMessage({ error: true, text: 'Select a position.' });
        if (selectedArea !== 'Reception' && editor.position === 'Area Manager' && draft.some(item => item.area === selectedArea && item.position === 'Area Manager')) {
            return setMessage({ error: true, text: `${selectedArea} already has an Area Manager.` });
        }
        const person = staff.find(item => String(item.id) === editor.staffId);
        setDraft(current => [...current, {
            localId: `draft-${Date.now()}`, staffId: editor.staffId,
            staff: person, area: selectedArea, position: editor.position, notes: editor.notes
        }]);
        setEditor({ ...emptyEditor, position: selectedArea === 'Reception' ? 'Receptionist' : 'Floor Staff' });
        setDirty(true);
        setMessage(null);
    };
    // This screen step handles remove person, uses current page data, and updates the UI or backend result.
    const removePerson = localId => {
        setDraft(current => current.filter(item => item.localId !== localId));
        setDirty(true);
    };
    // This screen step handles open move, uses current page data, and updates the UI or backend result.
    const openMove = item => {
        setMoveItem(item);
        setMoveForm({ destination: item.area, position: item.position, swapWithId: '' });
    };
    // This screen step handles apply move, uses current page data, and updates the UI or backend result.
    const applyMove = () => {
        if (!moveItem || !moveForm.destination) return;
        const destinationPositions = moveForm.destination === 'Reception' ? receptionPositions : floorPositions;
        const nextPosition = destinationPositions.includes(moveForm.position) ? moveForm.position : destinationPositions[1];
        setDraft(current => current.map(item => {
            if (item.localId === moveItem.localId) return { ...item, area: moveForm.destination, position: nextPosition };
            if (item.localId === moveForm.swapWithId) {
                const sourcePositions = moveItem.area === 'Reception' ? receptionPositions : floorPositions;
                return { ...item, area: moveItem.area, position: sourcePositions.includes(item.position) ? item.position : sourcePositions[1] };
            }
            return item;
        }));
        setMoveItem(null);
        setDirty(true);
    };
    // This screen step handles assign roster, uses current page data, and updates the UI or backend result.
    const assignRoster = async () => {
        const openFloorAreas = areas.filter(area => !area.permanent && isOpen(area));
        const missingManager = openFloorAreas.find(area => !draft.some(item => item.area === area.name && item.position === 'Area Manager'));
        if (missingManager) return setMessage({ error: true, text: `${missingManager.name} needs an Area Manager before assignment.` });
        if (!draft.some(item => item.area === 'Reception' && item.position === 'Receptionist')) return setMessage({ error: true, text: 'Reception needs a Receptionist.' });
        setBusy(true);
        try {
            await axiosClient.post('/shifts/roster/assign', {
                shiftName: activePeriod,
                areas: roster.zones.map(zone => ({ zoneId: zone.id, isOpen: areaStates[zone.id] !== false })),
                assignments: draft.map(item => ({ staffId: Number(item.staffId), area: item.area, position: item.position, notes: item.notes }))
            });
            setMessage({ text: `${activePeriod} deployment assigned successfully.` });
            await load();
        } catch (error) {
            setMessage({ error: true, text: error.response?.data?.message || 'Unable to assign roster.' });
        } finally { setBusy(false); }
    };

    return <div className="shift-deployment-page h-full overflow-y-auto p-6 lg:p-8">
        <div className="flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-primary">Daily staffing plan</p><h2 className="mt-2 text-3xl font-bold text-white">Shift Deployment</h2><p className="mt-2 text-sm text-slate-400">Open the required areas, prepare every position, then assign the full shift once.</p></div><span className="rounded-xl border border-white/10 bg-slate-panel px-4 py-2 text-xs text-slate-400">{roster.businessDay?.businessDate || 'No open business day'}</span></div>
        {message && <div className={`mt-5 rounded-xl border p-3 text-sm ${message.error ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}>{message.text}</div>}

        <div className="mt-6 grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-slate-panel p-2">{periods.map(period => <button key={period} onClick={() => setActivePeriod(period)} className={`h-14 rounded-xl font-black ${activePeriod === period ? 'bg-primary text-white' : 'text-slate-400 hover:bg-white/5'}`}>{period}<span className="ml-2 rounded-full bg-black/20 px-2 py-1 text-[10px]">{roster.assignments.filter(item => item.shiftName === period).length}</span></button>)}</div>

        <section className="mt-6">
            <div className="mb-3 flex items-center justify-between"><h3 className="font-bold text-white">1. Select an area to prepare</h3><span className="text-xs text-slate-500">Reception is always open</span></div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{areas.map(area => {
                const open = isOpen(area);
                const members = areaMembers(area.name);
                return <button key={area.id} onClick={() => open && chooseArea(area)} className={`rounded-2xl border p-4 text-left ${selectedArea === area.name ? 'border-primary bg-primary/10 ring-1 ring-primary/30' : open ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-white/5 bg-white/[.02] opacity-50'}`}>
                    <div className="flex items-center justify-between"><div><h4 className="font-black text-white">{area.name}</h4><p className="mt-1 text-xs text-slate-500">{members.length} assigned</p></div>{!area.permanent && <span onClick={event => { event.stopPropagation(); toggleArea(area); }} className={`relative h-7 w-12 rounded-full ${open ? 'bg-emerald-500' : 'bg-slate-600'}`}><span className={`absolute top-1 size-5 rounded-full bg-white transition-all ${open ? 'left-6' : 'left-1'}`} /></span>}</div>
                    <div className="mt-3 flex flex-wrap gap-1">{members.slice(0,4).map(item => <span key={item.localId} className="rounded-md bg-black/20 px-2 py-1 text-[9px] text-slate-300">{item.position}: {staffName(item.staffId)}</span>)}</div>
                    <p className={`mt-3 text-[10px] font-black uppercase ${open ? 'text-emerald-400' : 'text-slate-500'}`}>{open ? area.permanent ? 'Always open' : 'Open' : 'Closed · no staffing required'}</p>
                </button>;
            })}</div>
        </section>

        <section className="mt-6 rounded-2xl border border-primary/20 bg-slate-panel p-5">
            <div className="flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-wider text-primary">2. Build area team</p><h3 className="mt-1 text-xl font-black text-white">{selectedArea}</h3></div><span className="text-xs text-slate-500">{areaMembers(selectedArea).length} people prepared</span></div>
            <div className="mt-4 grid gap-3 md:grid-cols-4">
                <AppSelect value={editor.staffId} onChange={staffId => setEditor({...editor, staffId})} options={availableStaff.map(item => ({ value: item.id, label: `${item.fullName} · ${item.role?.label || item.role?.name || 'Staff'}` }))} placeholder="Select staff" icon="person" />
                <AppSelect value={editor.position} onChange={position => setEditor({...editor, position})} options={currentPositions} placeholder="Select position" icon="badge" />
                <input value={editor.notes} onChange={e => setEditor({...editor, notes:e.target.value})} placeholder="Position note (optional)" className="rounded-xl border border-white/10 bg-background-dark p-3 text-sm text-white" />
                <button onClick={addPerson} className="rounded-xl bg-primary px-5 py-3 text-sm font-black text-white">Add to {selectedArea}</button>
            </div>
            <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{areaMembers(selectedArea).map(item => <div key={item.localId} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/10 p-3"><div className="grid size-10 place-items-center rounded-full bg-primary/15 font-black text-primary">{staffName(item.staffId).slice(0,1)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-white">{staffName(item.staffId)}</p><p className="text-xs text-slate-500">{item.position}{item.notes ? ` · ${item.notes}` : ''}</p></div><button onClick={() => openMove(item)} title="Move or swap" className="grid size-8 place-items-center rounded-lg bg-blue-500/10 text-blue-400"><span className="material-symbols-outlined text-base">swap_horiz</span></button><button onClick={() => removePerson(item.localId)} className="grid size-8 place-items-center rounded-lg bg-red-500/10 text-red-400"><span className="material-symbols-outlined text-base">close</span></button></div>)}</div>
        </section>

        <div className="mt-6 flex items-center justify-between rounded-2xl border border-white/10 bg-slate-panel p-5"><div><h3 className="font-bold text-white">3. Confirm full {activePeriod} roster</h3><p className="mt-1 text-xs text-slate-500">{draft.length} people across {areas.filter(area => isOpen(area)).length} open areas. Changes remain draft until assigned.</p></div><button disabled={busy || !dirty || !roster.businessDay} onClick={assignRoster} className="rounded-xl bg-emerald-500 px-7 py-3 text-sm font-black text-white disabled:opacity-35">{busy ? 'Assigning...' : 'Assign Roster'}</button></div>

        <section className="mt-6 space-y-4">
            <div className="flex items-center justify-between"><h3 className="text-lg font-black text-white">{activePeriod} Deployment</h3><span className="text-xs text-slate-500">Grouped by area</span></div>
            {areas.filter(area => isOpen(area)).map(area => {
                const members = areaMembers(area.name);
                const manager = members.find(item => item.position === 'Area Manager');
                const regular = members.filter(item => item.position !== 'Area Manager');
                return <div key={area.id} className="overflow-hidden rounded-2xl border border-white/10 bg-slate-panel"><div className="grid grid-cols-[190px_240px_1fr] border-b border-white/10 bg-white/[.02] px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-500"><span>Area</span><span>{area.name === 'Reception' ? 'Lead position' : 'Area Manager'}</span><span>Assigned staff</span></div><div className="grid min-h-20 grid-cols-[190px_240px_1fr] items-start px-5 py-4"><div><h4 className="text-lg font-black text-white">{area.name}</h4><p className="text-xs text-slate-500">{members.length} people</p></div><div>{manager ? <PersonSummary item={manager} staffName={staffName} onMove={openMove} /> : area.name === 'Reception' ? <p className="text-xs text-slate-500">Reception team</p> : <p className="text-xs font-bold text-amber-400">Manager not assigned</p>}</div><div className="grid gap-2 md:grid-cols-2">{(area.name === 'Reception' ? members : regular).map(item => <PersonSummary key={item.localId} item={item} staffName={staffName} onMove={openMove} />)}</div></div></div>;
            })}
        </section>

        {moveItem && <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setMoveItem(null)}><div className="w-full max-w-lg rounded-2xl border border-blue-500/25 bg-background-dark p-6" onClick={e => e.stopPropagation()}><p className="text-[10px] font-black uppercase tracking-wider text-blue-400">Move or swap staff</p><h3 className="mt-1 text-xl font-black">{staffName(moveItem.staffId)} is at {moveItem.area}</h3><div className="mt-5 grid gap-3"><AppSelect className="h-12" value={moveForm.destination} onChange={destination => setMoveForm({...moveForm,destination,position:(destination==='Reception'?receptionPositions:floorPositions)[1],swapWithId:''})} options={areas.filter(area => isOpen(area)).map(area => area.name)} placeholder="Select destination" icon="location_on" /><AppSelect className="h-12" value={moveForm.position} onChange={position => setMoveForm({...moveForm,position})} options={moveForm.destination === 'Reception' ? receptionPositions : floorPositions} placeholder="Select position" icon="badge" /><AppSelect className="h-12" value={moveForm.swapWithId} onChange={swapWithId => setMoveForm({...moveForm,swapWithId})} options={[{ value: '', label: 'Move only · no swap' }, ...draft.filter(item => item.area === moveForm.destination && item.localId !== moveItem.localId).map(item => ({ value: item.localId, label: `Swap with ${staffName(item.staffId)} · ${item.position}` }))]} icon="swap_horiz" /></div><div className="mt-5 flex gap-2"><button onClick={() => setMoveItem(null)} className="h-11 flex-1 rounded-xl border border-white/10">Cancel</button><button onClick={applyMove} className="h-11 flex-1 rounded-xl bg-blue-500 font-black">Apply Change</button></div></div></div>}
    </div>;
};

const PersonSummary = ({ item, staffName, onMove }) => <button onClick={() => onMove(item)} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-black/10 p-3 text-left hover:border-blue-500/30"><div className="grid size-9 place-items-center rounded-full bg-primary/15 text-xs font-black text-primary">{staffName(item.staffId).slice(0,1)}</div><div className="min-w-0"><p className="truncate text-sm font-bold text-white">{staffName(item.staffId)}</p><p className="truncate text-[10px] text-slate-500">{item.position}{item.notes ? ` · ${item.notes}` : ''}</p></div><span className="material-symbols-outlined ml-auto text-sm text-blue-400">swap_horiz</span></button>;

export default function ShiftPage() {
    const { hasPermission } = usePermissions();
    return hasPermission('manage_shifts') ? <RequirePermission permission="manage_shifts"><Shift /></RequirePermission> : <PublishedDeployment />;
}

// This screen step handles published deployment, uses current page data, and updates the UI or backend result.
const PublishedDeployment = () => {
    const [data, setData] = useState({ assignments: [], businessDay: null });
    const [period, setPeriod] = useState('Morning');
    useEffect(() => { axiosClient.get('/shifts/roster/current').then(response => setData(response.data || {})); }, []);
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const assignments = (data.assignments || []).filter(item => item.shiftName === period);
    const mine = assignments.find(item => Number(item.cashierId) === Number(user.id));
    const groups = Object.entries(assignments.reduce((result, item) => {
        (result[item.area || 'Unassigned'] ||= []).push(item);
        return result;
    }, {}));
    return <div className="h-full overflow-y-auto p-6 lg:p-8"><p className="text-xs font-black uppercase tracking-[.2em] text-primary">Published staffing plan</p><h2 className="mt-2 text-3xl font-black text-white">Shift Deployment</h2><p className="mt-2 text-sm text-slate-500">{data.businessDay?.businessDate || 'No open business day'}</p>
        <div className="mt-6 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-slate-panel p-2">{periods.map(value => <button key={value} onClick={() => setPeriod(value)} className={`h-12 rounded-xl text-sm font-black ${period === value ? 'bg-primary text-white' : 'text-slate-500'}`}>{value}</button>)}</div>
        {mine && <div className="mt-5 rounded-2xl border border-emerald-500/25 bg-emerald-500/[.07] p-5"><p className="text-[10px] font-black uppercase text-emerald-400">Your position</p><h3 className="mt-2 text-2xl font-black text-white">{mine.position}</h3><p className="mt-1 text-sm text-slate-400">{mine.area}{mine.notes ? ` · ${mine.notes}` : ''}</p></div>}
        <div className="mt-5 space-y-3">{groups.map(([area, members]) => <section key={area} className="rounded-2xl border border-white/10 bg-slate-panel p-5"><div className="flex items-center justify-between"><h3 className="text-lg font-black text-white">{area}</h3><span className="text-xs text-slate-500">{members.length} staff</span></div><div className="mt-3 grid gap-2 md:grid-cols-2">{members.map(item => <div key={item.id} className={`rounded-xl border p-3 ${Number(item.cashierId) === Number(user.id) ? 'border-emerald-500/30 bg-emerald-500/[.06]' : 'border-white/[.07] bg-black/10'}`}><b className="text-sm text-white">{item.cashier?.fullName || `Staff #${item.cashierId}`}</b><p className="mt-1 text-xs text-slate-500">{item.position}{item.notes ? ` · ${item.notes}` : ''}</p></div>)}</div></section>)}</div>
    </div>;
};
