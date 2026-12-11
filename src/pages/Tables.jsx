// POS page: shows Tables data and sends user actions through API helpers.
// Read zones/tables, open or clean them, then move an open table to the service screen.
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import tableApi from '../api/tableApi';
import usePermissions from '../hooks/usePermissions';
import QRCode from 'qrcode';

const CUSTOMER_WEB_URL = (import.meta.env.VITE_CUSTOMER_WEB_URL || 'http://localhost:3000').replace(/\/$/, '');

/* ── Status config ── one source for the card colour bar and the legend ── */
const statusConfig = {
    Ready: { label: 'Available', tone: 'ready' },
    Escort: { label: 'Escort', tone: 'escort' },
    Order: { label: 'Occupied', tone: 'order' },
    OrderCheck: { label: 'Order Check', tone: 'order-check' },
    BillCheck: { label: 'Bill Check', tone: 'bill-check' },
    CustomerPaid: { label: 'Paid', tone: 'paid' },
};

const defaultStatus = { label: 'Unknown', tone: 'unknown' };

// Special-request marker shown on the card: icon, colour and the label read out by screen readers.
const noteIcon = {
    VIP: { icon: 'star', color: 'text-amber-400', label: 'VIP' },
    BIRTHDAY: { icon: 'cake', color: 'text-pink-400', label: 'Birthday' },
    ANNIVERSARY: { icon: 'favorite', color: 'text-red-400', label: 'Anniversary' },
    BUSINESS: { icon: 'work', color: 'text-blue-400', label: 'Business' },
};
const natLabel = { VN: 'VN', US: 'EN', JP: 'JP', KR: 'KR', CN: 'CN', FR: 'FR', TH: 'TH', RU: 'RU', OTHER: 'Other', Vietnamese: 'VN', American: 'EN', Japanese: 'JP', Korean: 'KR', Chinese: 'CN' };

// This screen step handles elapsed, uses current page data, and updates the UI or backend result.
const elapsed = (iso) => {
    if (!iso) return '';
    const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (diff < 1) return 'now';
    if (diff < 60) return `${diff}m`;
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return m ? `${h}h${m}m` : `${h}h`;
};

// Wall-clock time (HH:mm) a table was opened.
const clockTime = (iso) => {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

// This screen step handles tables, uses current page data, and updates the UI or backend result.
const Tables = () => {
    const navigate = useNavigate();
    const { hasPermission } = usePermissions();
    const canManageTables = hasPermission('manage_tables');
    const longPressTimerRef = useRef(null);
    const longPressTriggeredRef = useRef(false);

    const [zones, setZones] = useState([]);
    const [tables, setTables] = useState([]);
    const [activeZone, setActiveZone] = useState('all');
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');

    // Modals
    const [showAddTable, setShowAddTable] = useState(false);
    const [showAddZone, setShowAddZone] = useState(false);
    const [showAddMenu, setShowAddMenu] = useState(false);
    const [newTableName, setNewTableName] = useState('');
    const [newTableZone, setNewTableZone] = useState('');
    const [newZoneName, setNewZoneName] = useState('');
    const [newZoneDesc, setNewZoneDesc] = useState('');
    const [actionLoading, setActionLoading] = useState(null);
    const [zoneDropdownOpen, setZoneDropdownOpen] = useState(false);
    const [qrPreview, setQrPreview] = useState(null);

    // Open Table modal
    const [showOpenTable, setShowOpenTable] = useState(false);
    const [openTableId, setOpenTableId] = useState(null);
    const [openTableName, setOpenTableName] = useState('');
    const [guestCount, setGuestCount] = useState(null);
    const [nationality, setNationality] = useState('');
    const [specialNote, setSpecialNote] = useState('');

    // Toast notification
    const [toast, setToast] = useState(null);
    // This screen step handles show toast, uses current page data, and updates the UI or backend result.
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

    useEffect(() => {
        fetchData();
        const syncTimer = window.setInterval(fetchData, 5000);
        return () => window.clearInterval(syncTimer);
    }, [fetchData]);
    useEffect(() => () => window.clearTimeout(longPressTimerRef.current), []);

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
        { code: 'FR', label: 'French', flag: 'FR' },
        { code: 'TH', label: 'Thai', flag: 'TH' },
        { code: 'RU', label: 'Russian', flag: 'RU' },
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
    // This screen step handles prompt open table, uses current page data, and updates the UI or backend result.
    const promptOpenTable = (id, name) => {
        setOpenTableId(id);
        setOpenTableName(name);
        setGuestCount(null);
        setNationality('');
        setSpecialNote('');
        setShowOpenTable(true);
    };

    // This screen step handles start table long press, uses current page data, and updates the UI or backend result.
    const startTableLongPress = (table) => {
        if (table.status !== 'Ready') return;
        longPressTriggeredRef.current = false;
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = window.setTimeout(() => {
            longPressTriggeredRef.current = true;
            showToast(`Reserve ${table.name} — Coming Soon!`, 'success');
        }, 1000);
    };

    // This screen step handles cancel table long press, uses current page data, and updates the UI or backend result.
    const cancelTableLongPress = () => {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
    };

    // This screen step handles handle table click, uses current page data, and updates the UI or backend result.
    const handleTableClick = (table, isLoading) => {
        cancelTableLongPress();
        if (longPressTriggeredRef.current) {
            longPressTriggeredRef.current = false;
            return;
        }
        if (isLoading) return;

        if (table.status === 'CustomerPaid') {
            if (!canManageTables) {
                showToast('Permission denied', 'error');
                return;
            }
            setConfirmDialog({
                message: `${table.name} has been paid. Do you want to mark this table as Ready?`,
                onConfirm: async () => {
                    setConfirmDialog(null);
                    await handleCleanTable(table.id);
                },
            });
            return;
        }

        if (table.status === 'Ready') {
            promptOpenTable(table.id, table.name);
            return;
        }

        navigate(`/tables/${table.id}`);
    };

    // This screen step handles handle open table confirm, uses current page data, and updates the UI or backend result.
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

    // This screen step handles handle clean table, uses current page data, and updates the UI or backend result.
    const handleCleanTable = async (id) => {
        setActionLoading(id);
        try {
            await tableApi.cleanTable(id);
            await fetchData();
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to clean table');
        } finally { setActionLoading(null); }
    };

    // This screen step handles show table qr, uses current page data, and updates the UI or backend result.
    const showTableQr = async (event, table) => {
        event.stopPropagation();
        try {
            const url = `${CUSTOMER_WEB_URL}?qr=${encodeURIComponent(table.qrCode)}`;
            const image = await QRCode.toDataURL(url, { width: 360, margin: 2, color: { dark: '#263b2e', light: '#ffffff' } });
            setQrPreview({ table, url, image });
        } catch {
            showToast('Could not generate this table QR code');
        }
    };

    // This screen step handles handle add table, uses current page data, and updates the UI or backend result.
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

    // This screen step handles handle add zone, uses current page data, and updates the UI or backend result.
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
                <div className="flex gap-2 p-1.5 bg-primary/5 rounded-xl overflow-x-auto hide-scrollbar">
                    <button
                        onClick={() => setActiveZone('all')}
                        className={`px-7 py-3 rounded-lg text-base font-bold whitespace-nowrap transition-colors ${activeZone === 'all' ? 'bg-primary text-white' : 'text-slate-400 hover:text-primary'}`}
                    >
                        All Zones
                    </button>
                    {zones.map(z => (
                        <button
                            key={z.id}
                            onClick={() => setActiveZone(String(z.id))}
                            className={`px-7 py-3 rounded-lg text-base font-bold whitespace-nowrap transition-colors ${activeZone === String(z.id) ? 'bg-primary text-white' : 'text-slate-400 hover:text-primary'}`}
                        >
                            {z.name}
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-4">
                    <div className="relative">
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
                            onClick={() => setShowAddMenu(true)}
                            className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium transition-all cursor-pointer"
                        >
                            Add
                        </button>
                    )}
                </div>
            </div>

            {/* Legend */}
            <div className="px-8 py-3 flex items-center gap-6 text-xs font-medium text-slate-500 border-b border-primary/5 flex-shrink-0">
                {Object.entries(statusConfig).map(([key, item]) => (
                    <div key={key} className="flex items-center gap-2"><span className={`tone-${item.tone} size-3 rounded-full`} /> {item.label}</div>
                ))}
            </div>

            {/* Scrollable Table Cards Grid */}
            <div className="flex-1 overflow-y-auto p-4 xl:p-5 hide-scrollbar">
                {filteredTables.length > 0 ? (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3">
                        {filteredTables.map(table => {
                            const cfg = statusConfig[table.status] || defaultStatus;
                            const isLoading = actionLoading === table.id;
                            const isOccupied = table.status !== 'Ready';
                            // This screen step handles total bill, uses current page data, and updates the UI or backend result.
                            const totalBill = (table.orders || []).reduce((s, o) => s + (o.totalPrice || 0), 0);
                            const billText = isOccupied && totalBill > 0 ? `${Number(totalBill).toLocaleString('vi-VN')}đ` : '';
                            const openedAt = table.qrSessionOpenedAt || table.updatedAt;
                            const openedClock = isOccupied ? clockTime(openedAt) : '';
                            const openedAgo = openedClock ? elapsed(openedAt) : '';
                            const note = noteIcon[table.specialNote];
                            const allergyList = Array.isArray(table.guestAllergies) ? table.guestAllergies : [];
                            const allergyText = allergyList.length > 0 ? allergyList.join(', ') : table.allergyNote?.startsWith('ALLERGY:') ? table.allergyNote.replace('ALLERGY:', '').trim() : '';
                            const nationality = natLabel[table.nationality];
                            const guests = table.guestCount;
                            const hasDetails = isOccupied && Boolean(guests || nationality || note || allergyText);
                            const summary = [
                                openedClock && `opened ${openedClock}`,
                                billText,
                                guests && (guests === 'Party' ? 'party' : `${guests} guests`),
                                nationality,
                                note?.label,
                                allergyText && `allergy ${allergyText}`,
                            ].filter(Boolean).join(', ');
                            const qrButton = table.qrCode ? (
                                <button
                                    type="button"
                                    onClick={event => showTableQr(event, table)}
                                    title={`Show QR for ${table.name}`}
                                    aria-label={`Show QR for ${table.name}`}
                                    className="grid size-10 shrink-0 place-items-center rounded-lg border border-primary/15 text-slate-400 hover:bg-primary/10 hover:text-white"
                                >
                                    <span aria-hidden="true" className="material-symbols-outlined text-xl">qr_code_2</span>
                                </button>
                            ) : null;
                            return (
                                <div
                                    key={table.id}
                                    onPointerDown={() => startTableLongPress(table)}
                                    onPointerUp={cancelTableLongPress}
                                    onPointerLeave={cancelTableLongPress}
                                    onPointerCancel={cancelTableLongPress}
                                    onContextMenu={(event) => event.preventDefault()}
                                    onClick={() => handleTableClick(table, isLoading)}
                                    role="button"
                                    tabIndex={isLoading ? -1 : 0}
                                    aria-disabled={isLoading || undefined}
                                    aria-label={`${table.name}, ${cfg.label}${summary ? `, ${summary}` : ''}`}
                                    onKeyDown={(event) => {
                                        // Only react to keys pressed on the card itself, not on the QR button inside it.
                                        if (event.target !== event.currentTarget) return;
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            handleTableClick(table, isLoading);
                                        }
                                    }}
                                    className={`table-card relative flex min-h-[132px] cursor-pointer flex-col gap-1 overflow-hidden rounded-xl border border-primary/10 bg-primary/5 px-3 pb-3 pt-4 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg hover:shadow-black/10 ${isLoading ? 'pointer-events-none opacity-60' : ''}`}
                                >
                                    {/* Status colour bar: only for tables that are open */}
                                    {isOccupied && <span aria-hidden="true" title={cfg.label} className={`tone-${cfg.tone} absolute inset-x-0 top-0 h-2`} />}
                                    {isOccupied ? (
                                        <>
                                            {/* Row 1: table name and opening time */}
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="min-w-0 truncate text-2xl font-black leading-tight tracking-tight">{table.name}</p>
                                                {openedClock && (
                                                    <span title={`Opened ${openedClock}${openedAgo ? ` · ${openedAgo === 'now' ? 'just now' : `${openedAgo} ago`}` : ''}`} className="shrink-0 pt-1 text-sm font-semibold tabular-nums text-slate-400">{openedClock}</span>
                                                )}
                                            </div>
                                            {/* Row 2: bill and QR */}
                                            <div className="flex flex-1 items-center justify-between gap-2">
                                                <p className="min-w-0 truncate text-base font-bold tabular-nums text-slate-300">{billText || '—'}</p>
                                                {qrButton}
                                            </div>
                                            {/* Row 3: guests, nationality, special requests, spread across the card */}
                                            {hasDetails && (
                                                <div className="flex min-h-6 items-center justify-between gap-2 text-slate-300">
                                                    {guests && (
                                                        <span title={guests === 'Party' ? 'Party' : `${guests} guests`} className="inline-flex items-center gap-1 text-sm font-bold tabular-nums">
                                                            <span aria-hidden="true" className="material-symbols-outlined text-base">group</span>{guests}
                                                        </span>
                                                    )}
                                                    {nationality && <span title="Guest nationality" className="rounded-md border border-primary/20 px-1.5 py-0.5 text-xs font-bold leading-none">{nationality}</span>}
                                                    {note && <span title={note.label} role="img" aria-label={note.label} className={`material-symbols-outlined text-lg ${note.color}`}>{note.icon}</span>}
                                                    {allergyText && <span title={`Allergy: ${allergyText}`} role="img" aria-label={`Allergy: ${allergyText}`} className="material-symbols-outlined text-lg text-red-400">warning</span>}
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div className="flex flex-1 items-center justify-between gap-2">
                                            <p className="min-w-0 truncate text-2xl font-black leading-tight tracking-tight">{table.name}</p>
                                            {qrButton}
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-3">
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
                        <span className="text-xs text-slate-500 uppercase font-bold tracking-tight">Total Tables</span>
                        <span className="text-lg font-bold">{totalTables}</span>
                    </div>
                    <div className="flex flex-col border-l border-primary/10 pl-8">
                        <span className="text-xs text-slate-500 uppercase font-bold tracking-tight">Available</span>
                        <span className="text-lg font-bold text-emerald-500">{availableCount}</span>
                    </div>
                    <div className="flex flex-col border-l border-primary/10 pl-8">
                        <span className="text-xs text-slate-500 uppercase font-bold tracking-tight">Occupied</span>
                        <span className="text-lg font-bold text-primary">{occupiedCount}</span>
                    </div>
                    <div className="flex flex-col border-l border-primary/10 pl-8">
                        <span className="text-xs text-slate-500 uppercase font-bold tracking-tight">Billing</span>
                        <span className="text-lg font-bold text-purple-500">{billCount}</span>
                    </div>
                </div>
                <button
                    onClick={async () => { setActionLoading('refresh'); await fetchData(); setActionLoading(null); showToast('Tables refreshed', 'success'); }}
                    disabled={actionLoading === 'refresh'}
                    className="px-4 py-2 text-sm font-semibold bg-primary text-white rounded-lg hover:bg-primary/90 cursor-pointer flex items-center gap-2"
                >
                    {actionLoading === 'refresh' ? 'Refreshing...' : 'Refresh'}
                </button>
            </footer>

            {showAddMenu && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowAddMenu(false)}>
                    <div className="w-full max-w-sm rounded-2xl border border-primary/20 bg-background-dark p-6" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-bold">Add to table layout</h3>
                        <p className="mt-1 text-xs text-slate-500">Choose what you want to create.</p>
                        <div className="mt-5 grid grid-cols-2 gap-3">
                            <button onClick={() => { setShowAddMenu(false); setNewTableZone(activeZone !== 'all' ? activeZone : ''); setShowAddTable(true); }} className="flex min-h-28 flex-col items-center justify-center rounded-xl border border-primary/20 bg-primary/5 font-bold hover:bg-primary/15">New Table</button>
                            <button onClick={() => { setShowAddMenu(false); setShowAddZone(true); }} className="flex min-h-28 flex-col items-center justify-center rounded-xl border border-primary/20 bg-primary/5 font-bold hover:bg-primary/15">New Area</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Open Table Modal */}
            {showOpenTable && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowOpenTable(false)}>
                    <div className="open-table-modal bg-background-dark border border-primary/20 rounded-xl p-6 w-[480px] max-w-[90vw] max-h-[90vh] overflow-y-auto hide-scrollbar" onClick={e => e.stopPropagation()}>
                        {/* Header */}
                        <div className="open-table-modal__header flex items-center gap-3 mb-5">
                            <div>
                                <h3 className="text-lg font-bold">Open Table</h3>
                                <p className="text-xs text-slate-500">Setting up <span className="text-primary font-semibold">{openTableName}</span></p>
                            </div>
                        </div>

                        {/* Guest Count */}
                        <div className="open-table-modal__section mb-5">
                            <label className="text-xs font-bold text-slate-400 uppercase block mb-2 flex items-center gap-1.5">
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
                                    Party
                                </button>
                            </div>
                            {guestCount === 'Party' && (
                                <p className="text-xs text-amber-400 mt-1.5 flex items-center gap-1">
                                    Party mode: 10+ guests — banquet service
                                </p>
                            )}
                        </div>

                        {/* Nationality */}
                        <div className="open-table-modal__section mb-5">
                            <label className="text-xs font-bold text-slate-400 uppercase block mb-2 flex items-center gap-1.5">
                                Nationality
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                                {nationalities.filter(n => n.code !== 'OTHER').map(n => (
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
                        <div className="open-table-modal__section mb-6">
                            <label className="text-xs font-bold text-slate-400 uppercase block mb-2 flex items-center gap-1.5">
                                Special Note
                            </label>
                            <div className="grid grid-cols-5 gap-2">
                                {specialNotes.map(s => (
                                    <button
                                        key={s.value}
                                        type="button"
                                        onClick={() => setSpecialNote(specialNote === s.value ? '' : s.value)}
                                        className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer border flex flex-col items-center gap-1 ${
                                            specialNote === s.value
                                                ? noteColorMap[s.color].active
                                                : 'bg-primary/5 border-primary/15 text-slate-400 hover:border-primary/40 hover:bg-primary/10'
                                        }`}
                                    >
                                        <span className="w-full min-w-0 whitespace-normal text-center text-xs leading-tight">{s.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Buttons */}
                        <div className="open-table-modal__actions flex gap-3">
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
                                                No Zone
                                            </div>
                                            {zones.map(z => (
                                                <div
                                                    key={z.id}
                                                    onClick={() => { setNewTableZone(String(z.id)); setZoneDropdownOpen(false); }}
                                                    className={`px-4 py-2.5 text-sm cursor-pointer flex items-center gap-2 transition-colors ${String(newTableZone) === String(z.id) ? 'bg-primary/10 text-primary' : 'hover:bg-primary/5 text-slate-300'}`}
                                                >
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
            {qrPreview && <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setQrPreview(null)}><div className="w-full max-w-md rounded-2xl border border-white/10 bg-background-dark p-6 text-center shadow-2xl" onClick={event => event.stopPropagation()}><div className="flex items-start justify-between text-left"><div><p className="text-xs font-bold uppercase tracking-wider text-primary">Customer ordering QR</p><h3 className="mt-1 text-2xl font-black text-white">{qrPreview.table.name}</h3></div><button aria-label="Close" onClick={() => setQrPreview(null)} className="material-symbols-outlined grid size-9 place-items-center rounded-xl text-slate-500 hover:bg-white/5">close</button></div><div className="mx-auto mt-5 w-fit rounded-2xl bg-white p-3"><img src={qrPreview.image} alt={`QR code for ${qrPreview.table.name}`} className="size-64" /></div><div className={`mx-auto mt-4 w-fit rounded-full px-3 py-1 text-xs font-black uppercase ${qrPreview.table.qrSessionActive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-500/10 text-slate-500'}`}>{qrPreview.table.qrSessionActive ? 'Session active · guests can join' : 'Session closed · open table to enable'}</div><p className="mt-3 break-all text-xs text-slate-600">{qrPreview.url}</p><button onClick={() => navigator.clipboard?.writeText(qrPreview.url).then(() => showToast('QR link copied', 'success'))} className="mt-4 h-11 w-full rounded-xl bg-primary text-sm font-bold text-white">Copy customer link</button></div></div>}

            {toast && (
                <div className="fixed left-1/2 top-5 z-[100] -translate-x-1/2 animate-slide-in">
                    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg shadow-lg border backdrop-blur-md ${
                        toast.type === 'success'
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                            : 'bg-red-500/15 border-red-500/30 text-red-400'
                    }`}>
                        <span className="text-xs font-medium">{toast.message}</span>
                        <button aria-label="Close" onClick={() => setToast(null)} className="ml-1 opacity-60 hover:opacity-100 cursor-pointer">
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
                            <h3 className="text-lg font-bold">Table Paid</h3>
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
                                className="flex-1 py-2.5 bg-teal-500 text-white rounded-lg text-sm font-medium hover:bg-teal-600 cursor-pointer"
                            >
                                Mark Ready
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Tables;
