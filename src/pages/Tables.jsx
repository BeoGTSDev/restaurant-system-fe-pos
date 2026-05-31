import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import tableApi from '../api/tableApi';
import usePermissions from '../hooks/usePermissions';

/* ── Status config ── */
const statusConfig = {
    Ready: { color: 'emerald', label: 'Available', bgHeader: 'bg-emerald-500/10', borderCircle: 'border-emerald-500/30', badgeBg: 'bg-emerald-500', subtitle: 'Ready for guests' },
    Escort: { color: 'blue', label: 'Escort', bgHeader: 'bg-blue-500/10', borderCircle: 'border-blue-500/30', badgeBg: 'bg-blue-500', subtitle: 'Guest arriving' },
    Order: { color: 'primary', label: 'Occupied', bgHeader: 'bg-primary/10', borderCircle: 'border-primary/30', badgeBg: 'bg-primary', subtitle: 'Order in progress' },
    OrderCheck: { color: 'amber', label: 'Order Check', bgHeader: 'bg-amber-500/10', borderCircle: 'border-amber-500/30', badgeBg: 'bg-amber-500', subtitle: 'Checking order' },
    BillCheck: { color: 'purple', label: 'Bill Check', bgHeader: 'bg-purple-500/10', borderCircle: 'border-purple-500/30', badgeBg: 'bg-purple-500', subtitle: 'Awaiting payment' },
    CustomerPaid: { color: 'teal', label: 'Paid', bgHeader: 'bg-teal-500/10', borderCircle: 'border-teal-500/30', badgeBg: 'bg-teal-500', subtitle: 'Needs cleaning' },
};

const defaultStatus = { color: 'slate', label: 'Unknown', bgHeader: 'bg-slate-500/10', borderCircle: 'border-slate-500/30', badgeBg: 'bg-slate-500', subtitle: '' };

const noteIcon = { VIP: 'star', BIRTHDAY: 'cake', ANNIVERSARY: 'favorite', BUSINESS: 'work' };
const noteColor = { VIP: 'text-amber-400', BIRTHDAY: 'text-pink-400', ANNIVERSARY: 'text-red-400', BUSINESS: 'text-blue-400' };
const flagMap = { VN: '🇻🇳', US: '🇺🇸', JP: '🇯🇵', KR: '🇰🇷', CN: '🇨🇳', OTHER: '🌐' };
const natLabel = { VN: 'VN', US: 'US', JP: 'JP', KR: 'KR', CN: 'CN', OTHER: 'Other', Vietnamese: 'VN', American: 'US', Japanese: 'JP', Korean: 'KR', Chinese: 'CN' };

const elapsed = (iso) => {
    if (!iso) return '';
    const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (diff < 1) return 'now';
    if (diff < 60) return `${diff}m`;
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return m ? `${h}h${m}m` : `${h}h`;
};

const Tables = () => {
    const navigate = useNavigate();
    const { hasPermission } = usePermissions();
    const canManageTables = hasPermission('manage_tables');
    const canCreateOrder = hasPermission('create_order');
    const canUpdateOrder = hasPermission('update_order');

    const [zones, setZones] = useState([]);
    const [tables, setTables] = useState([]);
    const [activeZone, setActiveZone] = useState('all');
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');

    // Modals
    const [showAddTable, setShowAddTable] = useState(false);
    const [showAddZone, setShowAddZone] = useState(false);
    const [newTableName, setNewTableName] = useState('');
    const [newTableZone, setNewTableZone] = useState('');
    const [newZoneName, setNewZoneName] = useState('');
    const [newZoneDesc, setNewZoneDesc] = useState('');
    const [actionLoading, setActionLoading] = useState(null);
    const [zoneDropdownOpen, setZoneDropdownOpen] = useState(false);

    // Open Table modal
    const [showOpenTable, setShowOpenTable] = useState(false);
    const [openTableId, setOpenTableId] = useState(null);
    const [openTableName, setOpenTableName] = useState('');
    const [guestCount, setGuestCount] = useState(null);
    const [nationality, setNationality] = useState('');
    const [specialNote, setSpecialNote] = useState('');

    // Toast notification
    const [toast, setToast] = useState(null);
    const showToast = (message, type = 'error') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3500);
    };

    // Confirm dialog
    const [confirmDialog, setConfirmDialog] = useState(null);

    const fetchData = useCallback(async () => {
        try {
            const [tablesRes, zonesRes] = await Promise.all([
                tableApi.getAllTables(),
                tableApi.getAllZones(),
            ]);
            if (tablesRes?.data) setTables([...tablesRes.data].sort((a, b) => a.id - b.id));
            if (zonesRes?.data) setZones([...zonesRes.data].sort((a, b) => a.id - b.id));
        } catch (err) {
            console.error('Failed to fetch tables/zones:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    // Filtered tables
    const filteredTables = tables.filter(t => {
        const matchZone = activeZone === 'all' || t.zoneId === Number(activeZone);
        const matchSearch = !search || t.name.toLowerCase().includes(search.toLowerCase());
        return matchZone && matchSearch;
    });

    // Stats
    const totalTables = tables.length;
    const availableCount = tables.filter(t => t.status === 'Ready').length;
    const occupiedCount = tables.filter(t => ['Order', 'Escort', 'OrderCheck'].includes(t.status)).length;
    const billCount = tables.filter(t => ['BillCheck', 'CustomerPaid'].includes(t.status)).length;

    // Nationalities
    const nationalities = [
        { code: 'VN', label: 'Vietnamese', flag: '🇻🇳' },
        { code: 'US', label: 'American', flag: '🇺🇸' },
        { code: 'JP', label: 'Japanese', flag: '🇯🇵' },
        { code: 'KR', label: 'Korean', flag: '🇰🇷' },
        { code: 'CN', label: 'Chinese', flag: '🇨🇳' },
        { code: 'OTHER', label: 'Other', flag: '🌐' },
    ];

    // Special notes
    const noteColorMap = {
        amber: { active: 'bg-amber-500/20 text-amber-400 border-amber-500/40 shadow-lg', icon: 'text-amber-400' },
        pink: { active: 'bg-pink-500/20 text-pink-400 border-pink-500/40 shadow-lg', icon: 'text-pink-400' },
        red: { active: 'bg-red-500/20 text-red-400 border-red-500/40 shadow-lg', icon: 'text-red-400' },
        blue: { active: 'bg-blue-500/20 text-blue-400 border-blue-500/40 shadow-lg', icon: 'text-blue-400' },
        slate: { active: 'bg-slate-500/20 text-slate-400 border-slate-500/40 shadow-lg', icon: 'text-slate-400' },
    };
    const specialNotes = [
        { value: 'VIP', label: 'VIP', icon: 'star', color: 'amber' },
        { value: 'BIRTHDAY', label: 'Birthday', icon: 'cake', color: 'pink' },
        { value: 'ANNIVERSARY', label: 'Anniversary', icon: 'favorite', color: 'red' },
        { value: 'BUSINESS', label: 'Business', icon: 'work', color: 'blue' },
        { value: 'NONE', label: 'None', icon: 'remove_circle_outline', color: 'slate' },
    ];

    // Actions
    const promptOpenTable = (id, name) => {
        setOpenTableId(id);
        setOpenTableName(name);
        setGuestCount(null);
        setNationality('');
        setSpecialNote('');
        setShowOpenTable(true);
    };

    const handleOpenTableConfirm = async () => {
        if (!guestCount) return;
        setShowOpenTable(false);
        setActionLoading(openTableId);
        try {
            await tableApi.openTable(openTableId, {
                guestCount: guestCount === 'Party' ? 'Party' : Number(guestCount),
                nationality: nationality || undefined,
                specialNote: specialNote || undefined,
            });
            navigate(`/tables/${openTableId}`);
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to open table');
        } finally { setActionLoading(null); }
    };

    const handleCleanTable = async (id) => {
        setActionLoading(id);
        try {
            await tableApi.cleanTable(id);
            await fetchData();
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to clean table');
        } finally { setActionLoading(null); }
    };

    const handleDeleteTable = (id, name) => {
        setConfirmDialog({
            message: `Delete table "${name}"? This action cannot be undone.`,
            onConfirm: async () => {
                setConfirmDialog(null);
                setActionLoading(id);
                try {
                    await tableApi.deleteTable(id);
                    await fetchData();
                    showToast('Table deleted successfully', 'success');
                } catch (err) {
                    showToast(err.response?.data?.message || 'Failed to delete table');
                } finally { setActionLoading(null); }
            },
        });
    };

    const handleAddTable = async (e) => {
        e.preventDefault();
        if (!newTableName.trim()) return;
        try {
            await tableApi.createTable({ name: newTableName.trim(), zoneId: newTableZone || undefined });
            setNewTableName('');
            setNewTableZone('');
            setShowAddTable(false);
            await fetchData();
            showToast('Table created successfully!', 'success');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to create table');
        }
    };

    const handleAddZone = async (e) => {
        e.preventDefault();
        if (!newZoneName.trim()) return;
        try {
            await tableApi.createZone({ name: newZoneName.trim(), description: newZoneDesc.trim() || undefined });
            setNewZoneName('');
            setNewZoneDesc('');
            setShowAddZone(false);
            await fetchData();
            showToast('Zone created successfully!', 'success');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to create zone');
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="flex flex-col items-center gap-3">
                    <span className="material-symbols-outlined text-4xl text-primary animate-spin">progress_activity</span>
                    <span className="text-slate-400 text-sm">Loading tables...</span>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full overflow-hidden">
            {/* Zone Tabs & Controls */}
            <div className="px-8 py-4 flex items-center justify-between border-b border-primary/10 flex-shrink-0">
                <div className="flex gap-2 p-1 bg-primary/5 rounded-xl overflow-x-auto hide-scrollbar">
                    <button
                        onClick={() => setActiveZone('all')}
                        className={`px-6 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${activeZone === 'all' ? 'bg-primary text-white' : 'text-slate-500 hover:text-primary'}`}
                    >
                        All Zones
                    </button>
                    {zones.map(z => (
                        <button
                            key={z.id}
                            onClick={() => setActiveZone(String(z.id))}
                            className={`px-6 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${activeZone === String(z.id) ? 'bg-primary text-white' : 'text-slate-500 hover:text-primary'}`}
                        >
                            {z.name}
                        </button>
                    ))}
                    {canManageTables && (
                        <button
                            onClick={() => setShowAddZone(true)}
                            className="px-3 py-2 rounded-lg text-sm font-medium text-slate-400 hover:text-primary transition-colors flex items-center gap-1"
                        >
                            <span className="material-symbols-outlined text-sm">add</span>
                        </button>
                    )}
                </div>
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-10 pr-4 py-2 bg-primary/5 border border-primary/20 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none text-sm w-56"
                            placeholder="Search tables..."
                            type="text"
                        />
                    </div>
                    {canManageTables && (
                        <button
                            onClick={() => { setNewTableZone(activeZone !== 'all' ? activeZone : ''); setShowAddTable(true); }}
                            className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium transition-all cursor-pointer"
                        >
                            <span className="material-symbols-outlined text-sm">add</span>
                            Add Table
                        </button>
                    )}
                </div>
            </div>

            {/* Legend */}
            <div className="px-8 py-3 flex items-center gap-6 text-xs font-medium text-slate-500 border-b border-primary/5 flex-shrink-0">
                <div className="flex items-center gap-2"><span className="size-3 rounded-full bg-emerald-500" /> Available</div>
                <div className="flex items-center gap-2"><span className="size-3 rounded-full bg-blue-500" /> Escort</div>
                <div className="flex items-center gap-2"><span className="size-3 rounded-full bg-primary" /> Occupied</div>
                <div className="flex items-center gap-2"><span className="size-3 rounded-full bg-amber-500" /> Order Check</div>
                <div className="flex items-center gap-2"><span className="size-3 rounded-full bg-purple-500" /> Bill Check</div>
                <div className="flex items-center gap-2"><span className="size-3 rounded-full bg-teal-500" /> Paid</div>
            </div>

            {/* Scrollable Table Cards Grid */}
            <div className="flex-1 overflow-y-auto p-8 hide-scrollbar">
                {filteredTables.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                        {filteredTables.map(table => {
                            const cfg = statusConfig[table.status] || defaultStatus;
                            const isLoading = actionLoading === table.id;
                            const isOccupied = table.status !== 'Ready';
                            const totalBill = (table.orders || []).reduce((s, o) => s + (o.totalPrice || 0), 0);
                            return (
                                <div
                                    key={table.id}
                                    onClick={() => { if (isOccupied) navigate(`/tables/${table.id}`); }}
                                    className={`relative bg-primary/5 border border-primary/10 rounded-xl overflow-hidden hover:border-primary/30 transition-all flex flex-col h-[200px] ${isOccupied ? 'cursor-pointer' : ''}`}
                                >
                                    {/* Top status bar with label */}
                                    <div className={`${cfg.badgeBg} flex-shrink-0 h-8 px-3 flex items-center justify-between`}>
                                        <span className="text-xs font-bold uppercase tracking-wider text-white">{cfg.label}</span>
                                            {isOccupied && (
                                            <span className="text-[10px] text-white/70 flex items-center gap-0.5">
                                                <span className="material-symbols-outlined text-[10px]">schedule</span>
                                                {elapsed(table.updatedAt)}
                                            </span>
                                        )}
                                    </div>

                                    {/* Content */}
                                    <div className="p-4 flex flex-col flex-1">
                                        {/* Row 1: Table icon + zone + Price */}
                                        <div className="flex items-center justify-between mb-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className={`size-11 rounded-lg ${cfg.bgHeader} border ${cfg.borderCircle} flex items-center justify-center font-bold text-sm flex-shrink-0`}>
                                                    {table.name}
                                                </div>
                                                <p className="text-[11px] text-slate-500">{table.zone?.name || 'No Zone'}</p>
                                            </div>
                                            {isOccupied && (
                                                <span className="text-sm font-bold flex-shrink-0">
                                                    {totalBill > 0 ? `${Number(totalBill).toLocaleString('vi-VN')}đ` : '—'}
                                                </span>
                                            )}
                                        </div>

                                        {/* Row 2: Info strip (occupied only) */}
                                        {isOccupied && (
                                            <div className="grid grid-cols-3 gap-2 bg-white/[0.03] rounded-lg px-3 py-2 mb-3 text-[11px]">
                                                <span className="inline-flex items-center gap-1 text-slate-300">
                                                    <span className="material-symbols-outlined text-xs text-slate-500">groups</span>
                                                    {table.guestCount || '—'}
                                                </span>
                                                <span className="inline-flex items-center gap-1 text-slate-300 justify-center">
                                                    {natLabel[table.nationality] || '—'}
                                                </span>
                                                <span className="inline-flex items-center justify-end">
                                                    {table.specialNote && table.specialNote !== 'NONE' && noteIcon[table.specialNote] ? (
                                                        <span className={`material-symbols-outlined text-sm ${noteColor[table.specialNote] || 'text-slate-400'}`}>
                                                            {noteIcon[table.specialNote]}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-500">—</span>
                                                    )}
                                                </span>
                                            </div>
                                        )}

                                        {/* Spacer pushes buttons to bottom */}
                                        <div className="flex-1" />

                                        {/* Action buttons — always pinned at bottom, always 2 cols */}
                                        <div className="grid grid-cols-2 gap-2" onClick={e => e.stopPropagation()}>
                                            {table.status === 'Ready' && (
                                                <>
                                                    <button
                                                        onClick={() => promptOpenTable(table.id, table.name)}
                                                        disabled={isLoading}
                                                        className="flex items-center justify-center gap-1.5 h-9 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 transition-colors cursor-pointer"
                                                    >
                                                        <span className="material-symbols-outlined text-base">person_add</span>
                                                        <span className="text-[10px] font-bold">ESCORT</span>
                                                    </button>
                                                    <button
                                                        onClick={() => showToast('🚧 Reserve — Coming Soon!', 'success')}
                                                        disabled={isLoading}
                                                        className="flex items-center justify-center gap-1.5 h-9 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 transition-colors cursor-pointer"
                                                    >
                                                        <span className="material-symbols-outlined text-base">bookmark_add</span>
                                                        <span className="text-[10px] font-bold">RESERVE</span>
                                                    </button>
                                                </>
                                            )}
                                            {['Escort', 'Order', 'OrderCheck', 'BillCheck'].includes(table.status) && (
                                                <>
                                                    <button
                                                        onClick={() => canManageTables ? handleCleanTable(table.id) : null}
                                                        disabled={isLoading || !canManageTables}
                                                        className={`flex items-center justify-center gap-1.5 h-9 rounded-lg transition-colors ${canManageTables ? 'bg-white/5 hover:bg-white/10 text-slate-400 cursor-pointer' : 'bg-white/[0.02] text-slate-600 cursor-not-allowed'}`}
                                                    >
                                                        <span className="material-symbols-outlined text-base">cleaning_services</span>
                                                        <span className="text-[10px] font-bold">CLEAN</span>
                                                    </button>
                                                    <button
                                                        onClick={() => canUpdateOrder ? navigate(`/tables/${table.id}`, { state: { openTransfer: true } }) : showToast('Permission denied', 'error')}
                                                        className={`flex items-center justify-center gap-1.5 h-9 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 transition-colors ${canUpdateOrder ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
                                                    >
                                                        <span className="material-symbols-outlined text-base">swap_horiz</span>
                                                        <span className="text-[10px] font-bold">TRANSFER</span>
                                                    </button>
                                                </>
                                            )}
                                            {table.status === 'CustomerPaid' && canManageTables && (
                                                <button
                                                    onClick={() => handleCleanTable(table.id)}
                                                    disabled={isLoading}
                                                    className="col-span-2 flex items-center justify-center gap-2 h-9 rounded-lg bg-teal-500 text-white hover:bg-teal-600 transition-colors cursor-pointer"
                                                >
                                                    <span className="material-symbols-outlined text-base">cleaning_services</span>
                                                    <span className="text-[10px] font-bold uppercase">Mark as Available</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {/* Add Table Placeholder */}
                        <button
                            onClick={() => { setNewTableZone(activeZone !== 'all' ? activeZone : ''); setShowAddTable(true); }}
                            className="border-2 border-dashed border-primary/20 rounded-xl flex flex-col items-center justify-center gap-2 text-slate-400 hover:border-primary/50 hover:text-primary transition-all h-[200px] cursor-pointer"
                        >
                            <span className="material-symbols-outlined text-4xl">add_circle</span>
                            <span className="font-medium text-sm">New Table</span>
                        </button>
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-3">
                        <span className="material-symbols-outlined text-5xl">table_restaurant</span>
                        <p className="text-sm">No tables found</p>
                        <button
                            onClick={() => { setNewTableZone(activeZone !== 'all' ? activeZone : ''); setShowAddTable(true); }}
                            className="mt-2 bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg text-sm font-medium cursor-pointer"
                        >
                            Create First Table
                        </button>
                    </div>
                )}
            </div>

            {/* Footer Stats */}
            <footer className="h-16 border-t border-primary/20 px-8 flex items-center justify-between flex-shrink-0">
                <div className="flex gap-8">
                    <div className="flex flex-col">
                        <span className="text-[10px] text-slate-500 uppercase font-bold tracking-tight">Total Tables</span>
                        <span className="text-lg font-bold">{totalTables}</span>
                    </div>
                    <div className="flex flex-col border-l border-primary/10 pl-8">
                        <span className="text-[10px] text-slate-500 uppercase font-bold tracking-tight">Available</span>
                        <span className="text-lg font-bold text-emerald-500">{availableCount}</span>
                    </div>
                    <div className="flex flex-col border-l border-primary/10 pl-8">
                        <span className="text-[10px] text-slate-500 uppercase font-bold tracking-tight">Occupied</span>
                        <span className="text-lg font-bold text-primary">{occupiedCount}</span>
                    </div>
                    <div className="flex flex-col border-l border-primary/10 pl-8">
                        <span className="text-[10px] text-slate-500 uppercase font-bold tracking-tight">Billing</span>
                        <span className="text-lg font-bold text-purple-500">{billCount}</span>
                    </div>
                </div>
                <button
                    onClick={fetchData}
                    className="px-4 py-2 text-sm font-semibold bg-primary text-white rounded-lg hover:bg-primary/90 cursor-pointer flex items-center gap-2"
                >
                    <span className="material-symbols-outlined text-sm">refresh</span>
                    Refresh
                </button>
            </footer>

            {/* Open Table Modal */}
            {showOpenTable && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowOpenTable(false)}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[480px] max-w-[90vw] max-h-[90vh] overflow-y-auto hide-scrollbar" onClick={e => e.stopPropagation()}>
                        {/* Header */}
                        <div className="flex items-center gap-3 mb-5">
                            <div className="size-10 rounded-full bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                                <span className="material-symbols-outlined text-emerald-500">person_add</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold">Open Table</h3>
                                <p className="text-xs text-slate-500">Setting up <span className="text-primary font-semibold">{openTableName}</span></p>
                            </div>
                        </div>

                        {/* Guest Count */}
                        <div className="mb-5">
                            <label className="text-xs font-bold text-slate-400 uppercase block mb-2 flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-sm">groups</span>
                                Number of Guests <span className="text-red-400">*</span>
                            </label>
                            <div className="grid grid-cols-6 gap-2">
                                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                                    <button
                                        key={n}
                                        type="button"
                                        onClick={() => setGuestCount(n)}
                                        className={`py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer border ${
                                            guestCount === n
                                                ? 'bg-primary text-white border-primary shadow-lg shadow-primary/25'
                                                : 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10'
                                        }`}
                                    >
                                        {n}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => setGuestCount('Party')}
                                    className={`col-span-2 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer border flex items-center justify-center gap-1.5 ${
                                        guestCount === 'Party'
                                            ? 'bg-primary text-white border-primary shadow-lg shadow-primary/25'
                                            : 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10'
                                    }`}
                                >
                                    <span className="material-symbols-outlined text-sm">celebration</span>
                                    Party
                                </button>
                            </div>
                            {guestCount === 'Party' && (
                                <p className="text-[10px] text-amber-400 mt-1.5 flex items-center gap-1">
                                    <span className="material-symbols-outlined text-[10px]">info</span>
                                    Party mode: 10+ guests — banquet service
                                </p>
                            )}
                        </div>

                        {/* Nationality */}
                        <div className="mb-5">
                            <label className="text-xs font-bold text-slate-400 uppercase block mb-2 flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-sm">public</span>
                                Nationality
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                                {nationalities.map(n => (
                                    <button
                                        key={n.code}
                                        type="button"
                                        onClick={() => setNationality(nationality === n.code ? '' : n.code)}
                                        className={`py-2.5 px-3 rounded-lg text-sm font-medium transition-all cursor-pointer border flex items-center gap-2 ${
                                            nationality === n.code
                                                ? 'bg-primary text-white border-primary shadow-lg shadow-primary/25'
                                                : 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10'
                                        }`}
                                    >
                                        <span className="text-base">{n.flag}</span>
                                        <span className="truncate">{n.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Special Note */}
                        <div className="mb-6">
                            <label className="text-xs font-bold text-slate-400 uppercase block mb-2 flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-sm">edit_note</span>
                                Special Note
                            </label>
                            <div className="grid grid-cols-5 gap-2">
                                {specialNotes.map(s => (
                                    <button
                                        key={s.value}
                                        type="button"
                                        onClick={() => setSpecialNote(specialNote === s.value ? '' : s.value)}
                                        className={`py-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer border flex flex-col items-center gap-1 ${
                                            specialNote === s.value
                                                ? noteColorMap[s.color].active
                                                : 'bg-primary/5 border-primary/15 text-slate-400 hover:border-primary/40 hover:bg-primary/10'
                                        }`}
                                    >
                                        <span className={`material-symbols-outlined text-base ${
                                            specialNote === s.value ? noteColorMap[s.color].icon : ''
                                        }`}>{s.icon}</span>
                                        {s.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Buttons */}
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setShowOpenTable(false)}
                                className="flex-1 py-2.5 border border-primary/20 rounded-lg text-sm font-medium hover:bg-primary/5 cursor-pointer transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleOpenTableConfirm}
                                disabled={!guestCount}
                                className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                    guestCount
                                        ? 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-lg shadow-emerald-500/25'
                                        : 'bg-slate-700 text-slate-500 cursor-not-allowed'
                                }`}
                            >
                                <span className="material-symbols-outlined text-sm">door_open</span>
                                Open Table
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Table Modal */}
            {showAddTable && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => { setShowAddTable(false); setZoneDropdownOpen(false); }}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[400px] max-w-[90vw]" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                            <span className="material-symbols-outlined text-primary">add_circle</span>
                            Add New Table
                        </h3>
                        <form onSubmit={handleAddTable} className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Table Name</label>
                                <input
                                    value={newTableName}
                                    onChange={e => setNewTableName(e.target.value)}
                                    placeholder="e.g. T01, Table A1..."
                                    className="w-full px-4 py-2 bg-primary/5 border border-primary/20 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none text-sm"
                                    required
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Zone</label>
                                <div className="relative">
                                    <button
                                        type="button"
                                        onClick={() => setZoneDropdownOpen(!zoneDropdownOpen)}
                                        className="w-full px-4 py-2 bg-primary/5 border border-primary/20 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none text-sm text-left flex items-center justify-between cursor-pointer"
                                    >
                                        <span className={newTableZone ? '' : 'text-slate-500'}>
                                            {newTableZone ? zones.find(z => String(z.id) === String(newTableZone))?.name || 'No Zone' : 'No Zone'}
                                        </span>
                                        <span className={`material-symbols-outlined text-sm text-slate-400 transition-transform ${zoneDropdownOpen ? 'rotate-180' : ''}`}>expand_more</span>
                                    </button>
                                    {zoneDropdownOpen && (
                                        <div className="absolute z-10 mt-1 w-full bg-background-dark border border-primary/20 rounded-lg shadow-xl overflow-hidden">
                                            <div
                                                onClick={() => { setNewTableZone(''); setZoneDropdownOpen(false); }}
                                                className={`px-4 py-2.5 text-sm cursor-pointer flex items-center gap-2 transition-colors ${!newTableZone ? 'bg-primary/10 text-primary' : 'hover:bg-primary/5 text-slate-400'}`}
                                            >
                                                <span className="material-symbols-outlined text-sm">block</span>
                                                No Zone
                                            </div>
                                            {zones.map(z => (
                                                <div
                                                    key={z.id}
                                                    onClick={() => { setNewTableZone(String(z.id)); setZoneDropdownOpen(false); }}
                                                    className={`px-4 py-2.5 text-sm cursor-pointer flex items-center gap-2 transition-colors ${String(newTableZone) === String(z.id) ? 'bg-primary/10 text-primary' : 'hover:bg-primary/5 text-slate-300'}`}
                                                >
                                                    <span className="material-symbols-outlined text-sm">location_on</span>
                                                    {z.name}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => { setShowAddTable(false); setZoneDropdownOpen(false); }} className="flex-1 py-2 border border-primary/20 rounded-lg text-sm font-medium hover:bg-primary/5 cursor-pointer">
                                    Cancel
                                </button>
                                <button type="submit" className="flex-1 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 cursor-pointer">
                                    Create Table
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Add Zone Modal */}
            {showAddZone && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowAddZone(false)}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[400px] max-w-[90vw]" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                            <span className="material-symbols-outlined text-primary">add_circle</span>
                            Add New Zone
                        </h3>
                        <form onSubmit={handleAddZone} className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Zone Name</label>
                                <input
                                    value={newZoneName}
                                    onChange={e => setNewZoneName(e.target.value)}
                                    placeholder="e.g. Indoor, Outdoor, VIP..."
                                    className="w-full px-4 py-2 bg-primary/5 border border-primary/20 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none text-sm"
                                    required
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Description (optional)</label>
                                <input
                                    value={newZoneDesc}
                                    onChange={e => setNewZoneDesc(e.target.value)}
                                    placeholder="Brief description..."
                                    className="w-full px-4 py-2 bg-primary/5 border border-primary/20 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none text-sm"
                                />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowAddZone(false)} className="flex-1 py-2 border border-primary/20 rounded-lg text-sm font-medium hover:bg-primary/5 cursor-pointer">
                                    Cancel
                                </button>
                                <button type="submit" className="flex-1 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 cursor-pointer">
                                    Create Zone
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Toast Notification */}
            {toast && (
                <div className="fixed top-4 right-4 z-[60] animate-slide-in">
                    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg shadow-lg border backdrop-blur-md ${
                        toast.type === 'success'
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                            : 'bg-red-500/15 border-red-500/30 text-red-400'
                    }`}>
                        <span className="material-symbols-outlined text-base">
                            {toast.type === 'success' ? 'check_circle' : 'error'}
                        </span>
                        <span className="text-xs font-medium">{toast.message}</span>
                        <button onClick={() => setToast(null)} className="ml-1 opacity-60 hover:opacity-100 cursor-pointer">
                            <span className="material-symbols-outlined text-xs">close</span>
                        </button>
                    </div>
                </div>
            )}

            {/* Confirm Dialog */}
            {confirmDialog && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60]">
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[380px] max-w-[90vw] shadow-2xl">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="size-10 rounded-full bg-red-500/10 flex items-center justify-center flex-shrink-0">
                                <span className="material-symbols-outlined text-red-500">warning</span>
                            </div>
                            <h3 className="text-lg font-bold">Confirm</h3>
                        </div>
                        <p className="text-sm text-slate-400 mb-6">{confirmDialog.message}</p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setConfirmDialog(null)}
                                className="flex-1 py-2.5 border border-primary/20 rounded-lg text-sm font-medium hover:bg-primary/5 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDialog.onConfirm}
                                className="flex-1 py-2.5 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 cursor-pointer"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Tables;
