import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import tableApi from '../api/tableApi';
import orderApi from '../api/orderApi';
import categoryApi from '../api/categoryApi';
import productApi from '../api/productApi';
import usePermissions from '../hooks/usePermissions';

/* ── Helpers ── */
const formatCurrency = (n) => Number(n || 0).toLocaleString('vi-VN');
const formatTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

const itemStatusConfig = {
    Pending:   { bg: 'bg-slate-500/15', text: 'text-slate-400', label: 'Pending' },
    Fired:     { bg: 'bg-orange-500/15', text: 'text-orange-400', label: 'Fired' },
    Cooking:   { bg: 'bg-amber-500/15', text: 'text-amber-400', label: 'Cooking' },
    Ready:     { bg: 'bg-emerald-500/15', text: 'text-emerald-400', label: 'Ready' },
    Served:    { bg: 'bg-blue-500/15', text: 'text-blue-400', label: 'Served' },
    Cancelled: { bg: 'bg-red-500/15', text: 'text-red-400', label: 'Cancelled' },
    Remake:    { bg: 'bg-purple-500/15', text: 'text-purple-400', label: 'Remake' },
    Fail:      { bg: 'bg-red-500/15', text: 'text-red-400', label: 'Fail' },
};

const statusLabel = {
    Ready: 'Available',
    Escort: 'Escort',
    Order: 'Occupied',
    OrderCheck: 'Order Check',
    BillCheck: 'Bill Check',
    CustomerPaid: 'Paid',
};

const statusDot = {
    Ready: 'bg-emerald-500',
    Escort: 'bg-blue-500',
    Order: 'bg-primary',
    OrderCheck: 'bg-amber-500',
    BillCheck: 'bg-purple-500',
    CustomerPaid: 'bg-teal-500',
};

const statusText = {
    Ready: 'text-emerald-400',
    Escort: 'text-blue-400',
    Order: 'text-primary',
    OrderCheck: 'text-amber-400',
    BillCheck: 'text-purple-400',
    CustomerPaid: 'text-teal-400',
};

const noteBadge = {
    VIP:         { icon: 'star',                  bg: 'bg-amber-500/10',  border: 'border-amber-500/20',  text: 'text-amber-400',  hover: 'hover:border-amber-500/40' },
    BIRTHDAY:    { icon: 'cake',                  bg: 'bg-pink-500/10',   border: 'border-pink-500/20',   text: 'text-pink-400',   hover: 'hover:border-pink-500/40' },
    ANNIVERSARY: { icon: 'favorite',              bg: 'bg-red-500/10',    border: 'border-red-500/20',    text: 'text-red-400',    hover: 'hover:border-red-500/40' },
    BUSINESS:    { icon: 'work',                  bg: 'bg-blue-500/10',   border: 'border-blue-500/20',   text: 'text-blue-400',   hover: 'hover:border-blue-500/40' },
    NONE:        { icon: 'remove_circle_outline', bg: 'bg-primary/5',     border: 'border-primary/10',    text: 'text-slate-500',  hover: 'hover:border-primary/30' },
};

const TableView = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    /* ── State ── */
    const [table, setTable] = useState(null);
    const [allTables, setAllTables] = useState([]);
    const [orders, setOrders] = useState([]);
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeCategory, setActiveCategory] = useState('all');
    const [menuSearch, setMenuSearch] = useState('');
    const [cart, setCart] = useState([]);
    const [actionLoading, setActionLoading] = useState(false);

    // Popups
    const location = useLocation();
    const [showTableSwitcher, setShowTableSwitcher] = useState(!!location.state?.openTransfer);
    const [showGuestEdit, setShowGuestEdit] = useState(false);
    const [newGuestCount, setNewGuestCount] = useState(null);
    const [showNationalityEdit, setShowNationalityEdit] = useState(false);
    const [newNationality, setNewNationality] = useState(null);
    const [showNoteEdit, setShowNoteEdit] = useState(false);
    const [newNote, setNewNote] = useState(null);

    // Options
    const nationalities = [
        { code: 'VN', label: 'Vietnamese', flag: '🇻🇳' },
        { code: 'US', label: 'American', flag: '🇺🇸' },
        { code: 'JP', label: 'Japanese', flag: '🇯🇵' },
        { code: 'KR', label: 'Korean', flag: '🇰🇷' },
        { code: 'CN', label: 'Chinese', flag: '🇨🇳' },
        { code: 'OTHER', label: 'Other', flag: '🌐' },
    ];
    const natFull = { VN: 'Vietnamese', US: 'American', JP: 'Japanese', KR: 'Korean', CN: 'Chinese', OTHER: 'Other', Vietnamese: 'Vietnamese', American: 'American', Japanese: 'Japanese', Korean: 'Korean', Chinese: 'Chinese' };
    const noteColorMap = {
        amber: { active: 'bg-amber-500/20 text-amber-400 border-amber-500/40 shadow-lg', idle: 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10' },
        pink: { active: 'bg-pink-500/20 text-pink-400 border-pink-500/40 shadow-lg', idle: 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10' },
        red: { active: 'bg-red-500/20 text-red-400 border-red-500/40 shadow-lg', idle: 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10' },
        blue: { active: 'bg-blue-500/20 text-blue-400 border-blue-500/40 shadow-lg', idle: 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10' },
        slate: { active: 'bg-slate-500/20 text-slate-400 border-slate-500/40 shadow-lg', idle: 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10' },
    };
    const specialNotes = [
        { value: 'VIP', label: 'VIP', icon: 'star', color: 'amber' },
        { value: 'BIRTHDAY', label: 'Birthday', icon: 'cake', color: 'pink' },
        { value: 'ANNIVERSARY', label: 'Anniversary', icon: 'favorite', color: 'red' },
        { value: 'BUSINESS', label: 'Business', icon: 'work', color: 'blue' },
        { value: 'NONE', label: 'None', icon: 'remove_circle_outline', color: 'slate' },
    ];

    // Toast
    const [toast, setToast] = useState(null);
    const showToast = (message, type = 'error') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3500);
    };

    const { hasPermission } = usePermissions();
    const canManageTables = hasPermission('manage_tables');
    const canCreateOrder = hasPermission('create_order');
    const canUpdateOrder = hasPermission('update_order');
    const canCashout = hasPermission('cashout');

    /* ── Fetch ── */
    const fetchData = useCallback(async () => {
        try {
            const [tablesRes, ordersRes, catsRes, prodsRes] = await Promise.all([
                tableApi.getAllTables(),
                orderApi.getAllOrders(),
                categoryApi.getAll(),
                productApi.getAll(),
            ]);

            const allTablesData = tablesRes?.data ? [...tablesRes.data].sort((a, b) => a.id - b.id) : [];
            setAllTables(allTablesData);
            const currentTable = allTablesData.find(t => t.id === Number(id));
            setTable(currentTable || null);

            // Filter orders for this table that are active
            const tableOrders = (ordersRes?.data || []).filter(
                o => o.tableId === Number(id) && ['Pending', 'Order'].includes(o.status)
            );
            setOrders(tableOrders);

            if (catsRes?.data) setCategories(catsRes.data);
            if (prodsRes?.data) setProducts(prodsRes.data);
        } catch (err) {
            console.error('Failed to fetch table view data:', err);
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => { fetchData(); }, [fetchData]);

    /* ── Derived ── */
    const allOrderItems = orders.flatMap(order =>
        (order.items || []).map(item => ({ ...item, orderId: order.id, orderCreatedAt: order.createdAt }))
    );

    const totalBill = orders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);

    const isStaff = canCreateOrder; // POS staff have create_order permission
    const filteredProducts = products.filter(p => {
        const matchCat = activeCategory === 'all' || p.categoryId === Number(activeCategory);
        const nameToShow = isStaff ? (p.internalName || p.name) : (p.displayName || p.name);
        const matchSearch = !menuSearch || nameToShow.toLowerCase().includes(menuSearch.toLowerCase());
        const inStock = p.status === 'In Stock';
        return matchCat && matchSearch && inStock;
    });

    /* ── Cart actions ── */
    const addToCart = (product) => {
        setCart(prev => {
            const idx = prev.findIndex(c => c.productId === product.id);
            if (idx >= 0) {
                const updated = [...prev];
                updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + 1 };
                return updated;
            }
            const nameToStore = isStaff ? (product.internalName || product.name) : (product.displayName || product.name);
            return [...prev, { productId: product.id, name: nameToStore, price: product.price, quantity: 1, imageUrl: product.imageUrl }];
        });
    };

    const updateCartQty = (productId, delta) => {
        setCart(prev => prev.map(c => c.productId === productId ? { ...c, quantity: Math.max(1, c.quantity + delta) } : c));
    };

    const removeFromCart = (productId) => {
        setCart(prev => prev.filter(c => c.productId !== productId));
    };

    const cartTotal = cart.reduce((s, c) => s + c.price * c.quantity, 0);

    /* ── Actions ── */
    const handleSendOrder = async () => {
        if (cart.length === 0) return;
        setActionLoading(true);
        try {
            await orderApi.createOrder({
                tableId: Number(id),
                items: cart.map(c => ({ productId: c.productId, quantity: c.quantity })),
            });
            setCart([]);
            await fetchData();
            showToast('Order sent successfully!', 'success');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to send order');
        } finally { setActionLoading(false); }
    };

    const handleOrderCheck = async () => {
        setActionLoading(true);
        try {
            await orderApi.checkBill(Number(id));
            await fetchData();
            showToast('Bill requested!', 'success');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to request bill');
        } finally { setActionLoading(false); }
    };

    const handlePay = async () => {
        setActionLoading(true);
        try {
            await orderApi.payBill(Number(id));
            await fetchData();
            showToast('Payment completed!', 'success');
            setTimeout(() => navigate('/tables'), 800);
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to pay');
        } finally { setActionLoading(false); }
    };

    /* ── Loading ── */
    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="flex flex-col items-center gap-3">
                    <span className="material-symbols-outlined text-4xl text-primary animate-spin">progress_activity</span>
                    <span className="text-slate-400 text-sm">Loading table view...</span>
                </div>
            </div>
        );
    }

    if (!table) {
        return (
            <div className="flex flex-col items-center justify-center h-full gap-4">
                <span className="material-symbols-outlined text-5xl text-slate-500">error</span>
                <p className="text-slate-400">Table not found</p>
                <button onClick={() => navigate('/tables')} className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 cursor-pointer">
                    Back to Tables
                </button>
            </div>
        );
    }

    const tableStatus = table.status;
    const canOrder = ['Escort', 'Order', 'OrderCheck'].includes(tableStatus) && canCreateOrder;
    const canCheckBill = (['Order', 'Escort'].includes(tableStatus) && allOrderItems.length > 0) && (canUpdateOrder || canCreateOrder);
    const canPay = tableStatus === 'BillCheck' && canCashout;

    return (
        <div className="flex h-full overflow-hidden">
            {/* ═══════════════ LEFT — MENU (6/10) ═══════════════ */}
            <div className="w-[60%] flex flex-col border-r border-primary/10 h-full">
                {/* Menu Header */}
                <div className="px-6 py-4 border-b border-primary/10 flex items-center justify-between flex-shrink-0">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigate('/tables')}
                            className="p-2 rounded-lg hover:bg-primary/10 transition-colors cursor-pointer"
                        >
                            <span className="material-symbols-outlined text-slate-400">arrow_back</span>
                        </button>
                        <div>
                            <h2 className="text-lg font-bold flex items-center gap-2">
                                <span className="material-symbols-outlined text-primary">restaurant_menu</span>
                                Menu
                            </h2>
                            <p className="text-xs text-slate-500">Pick items for <span className="text-primary font-semibold">{table.name}</span></p>
                        </div>
                    </div>
                    <div className="relative">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
                        <input
                            value={menuSearch}
                            onChange={e => setMenuSearch(e.target.value)}
                            className="pl-10 pr-4 py-2 bg-primary/5 border border-primary/20 rounded-lg focus:ring-1 focus:ring-primary focus:outline-none text-sm w-52"
                            placeholder="Search menu..."
                            type="text"
                        />
                    </div>
                </div>

                {/* Category Tabs */}
                <div className="px-6 py-3 flex gap-2 overflow-x-auto hide-scrollbar flex-shrink-0 border-b border-primary/5">
                    <button
                        onClick={() => setActiveCategory('all')}
                        className={`px-4 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            activeCategory === 'all' ? 'bg-primary text-white' : 'bg-primary/5 text-slate-400 hover:text-primary'
                        }`}
                    >
                        All
                    </button>
                    {categories.map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => setActiveCategory(String(cat.id))}
                            className={`px-4 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                                activeCategory === String(cat.id) ? 'bg-primary text-white' : 'bg-primary/5 text-slate-400 hover:text-primary'
                            }`}
                        >
                            {cat.name}
                        </button>
                    ))}
                </div>

                {/* Product Grid */}
                <div className="flex-1 overflow-y-auto p-6 hide-scrollbar">
                    {filteredProducts.length > 0 ? (
                        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {filteredProducts.map(product => {
                                const inCart = cart.find(c => c.productId === product.id);
                                const nameToShow = isStaff ? (product.internalName || product.name) : (product.displayName || product.name);
                                return (
                                    <button
                                                key={product.id}
                                                onClick={() => canOrder ? addToCart(product) : showToast('Permission denied', 'error')}
                                                disabled={!canOrder}
                                        className={`group relative bg-white dark:bg-primary/5 border border-primary/10 rounded-xl overflow-hidden text-left transition-all cursor-pointer ${
                                            canOrder ? 'hover:border-primary/40 hover:shadow-md active:scale-[0.98]' : 'opacity-50 cursor-not-allowed'
                                        }`}
                                    >
                                        {/* Image */}
                                        <div className="h-28 bg-slate-800 flex items-center justify-center overflow-hidden">
                                            {product.imageUrl ? (
                                                <img src={`http://localhost:5001${product.imageUrl}`} alt={nameToShow} className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="material-symbols-outlined text-3xl text-slate-600">fastfood</span>
                                            )}
                                        </div>
                                        {/* Info */}
                                        <div className="p-3">
                                            <h4 className="text-sm font-bold truncate">{nameToShow}</h4>
                                            <p className="text-xs text-slate-500 mt-0.5">{product.category?.name || ''}</p>
                                            <p className="text-sm font-bold text-primary mt-1">{formatCurrency(product.price)} <span className="text-[10px] text-slate-500 font-normal">VND</span></p>
                                        </div>
                                        {/* Cart badge */}
                                        {inCart && (
                                            <div className="absolute top-2 right-2 bg-primary text-white text-[10px] font-black size-6 rounded-full flex items-center justify-center shadow-lg">
                                                {inCart.quantity}
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-2">
                            <span className="material-symbols-outlined text-4xl">search_off</span>
                            <p className="text-sm">No items found</p>
                        </div>
                    )}
                </div>

                {/* Cart Bar (sticky bottom) */}
                {cart.length > 0 && (
                    <div className="border-t border-primary/10 bg-charcoal px-6 py-4 flex-shrink-0">
                        <div className="flex items-center justify-between mb-3">
                            <h4 className="text-sm font-bold flex items-center gap-2">
                                <span className="material-symbols-outlined text-primary text-base">shopping_cart</span>
                                Cart ({cart.reduce((s, c) => s + c.quantity, 0)} items)
                            </h4>
                            <button onClick={() => setCart([])} className="text-xs text-red-400 hover:text-red-300 cursor-pointer font-medium">
                                Clear All
                            </button>
                        </div>
                        <div className="max-h-32 overflow-y-auto hide-scrollbar space-y-2 mb-3">
                            {cart.map(item => (
                                <div key={item.productId} className="flex items-center justify-between bg-primary/5 rounded-lg px-3 py-2">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-bold truncate">{item.name}</p>
                                        <p className="text-[10px] text-slate-500">{formatCurrency(item.price)} VND</p>
                                    </div>
                                    <div className="flex items-center gap-2 ml-3">
                                        <button onClick={(e) => { e.stopPropagation(); updateCartQty(item.productId, -1); }} className="size-6 rounded bg-primary/10 flex items-center justify-center hover:bg-primary/20 cursor-pointer">
                                            <span className="material-symbols-outlined text-xs">remove</span>
                                        </button>
                                        <span className="text-xs font-bold w-5 text-center">{item.quantity}</span>
                                        <button onClick={(e) => { e.stopPropagation(); updateCartQty(item.productId, 1); }} className="size-6 rounded bg-primary/10 flex items-center justify-center hover:bg-primary/20 cursor-pointer">
                                            <span className="material-symbols-outlined text-xs">add</span>
                                        </button>
                                        <button onClick={(e) => { e.stopPropagation(); removeFromCart(item.productId); }} className="size-6 rounded bg-red-500/10 flex items-center justify-center hover:bg-red-500/20 text-red-400 cursor-pointer ml-1">
                                            <span className="material-symbols-outlined text-xs">close</span>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="flex items-center justify-between">
                            <p className="text-sm font-bold">Total: <span className="text-primary">{formatCurrency(cartTotal)} VND</span></p>
                            <button
                                onClick={() => { if (canCreateOrder) handleSendOrder(); else showToast('Permission denied', 'error'); }}
                                disabled={actionLoading || !canCreateOrder}
                                className={`bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-500/25 ${!canCreateOrder ? 'opacity-60 cursor-not-allowed' : ''}`}
                            >
                                <span className="material-symbols-outlined text-sm">send</span>
                                Send Order
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* ═══════════════ RIGHT — ORDER DETAIL (4/10) ═══════════════ */}
            <div className="w-[40%] flex flex-col h-full bg-charcoal">
                {/* Table Info Header */}
                <div className="px-6 py-4 border-b border-primary/10 flex-shrink-0 space-y-3">
                    {/* Row 1: Table name + Total Bill */}
                    <div className="flex items-center justify-between">
                        <button
                            onClick={() => setShowTableSwitcher(true)}
                            className="font-bold text-lg hover:text-primary transition-colors cursor-pointer text-left flex items-center gap-1"
                        >
                            {table.name}
                            <span className="material-symbols-outlined text-sm text-slate-400">unfold_more</span>
                        </button>
                        <div className="text-right">
                            <p className="text-[10px] text-slate-500 uppercase font-bold">Total Bill</p>
                            <p className="text-xl font-black text-primary">{formatCurrency(totalBill)} <span className="text-xs text-slate-500 font-normal">VND</span></p>
                        </div>
                    </div>
                    {/* Row 2: Table info badges */}
                    <div className="flex items-center gap-2 flex-wrap">
                        {/* Zone & Status */}
                        <span className="px-2.5 py-1 rounded-lg bg-primary/5 border border-primary/10 text-slate-400 text-[10px] font-bold tracking-wide flex items-center gap-1">
                            <span className="material-symbols-outlined text-xs">location_on</span>
                            {table.zone?.name || 'No Zone'}
                        </span>
                        <span className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold uppercase tracking-wide flex items-center gap-1 ${statusText[table.status] || 'text-slate-400'} bg-primary/5 border-primary/10`}>
                            <span className={`size-1.5 rounded-full ${statusDot[table.status] || 'bg-slate-500'}`} />
                            {statusLabel[table.status] || table.status}
                        </span>
                        {/* Guest Count */}
                        <button
                            onClick={() => { if (canManageTables) { setNewGuestCount(table.guestCount || null); setShowGuestEdit(true); } else showToast('Permission denied', 'error'); }}
                            className={`px-2.5 py-1 rounded-lg ${canManageTables ? 'bg-primary/5 border border-primary/15 hover:border-primary/40 hover:bg-primary/10 cursor-pointer text-slate-300' : 'bg-primary/10 border border-primary/8 text-slate-600 cursor-not-allowed'}`}
                        >
                            <span className="material-symbols-outlined text-xs">groups</span>
                            {table.guestCount || '—'}
                        </button>
                        {/* Nationality */}
                        <button
                            onClick={() => { if (canManageTables) { setNewNationality(table.nationality || null); setShowNationalityEdit(true); } else showToast('Permission denied', 'error'); }}
                            className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold tracking-wide flex items-center gap-1 ${table.nationality ? 'bg-sky-500/10 border-sky-500/20 text-sky-400' : 'bg-primary/5 border-primary/10 text-slate-500'}`}
                        >
                            <span className="material-symbols-outlined text-xs">flag</span>
                            {natFull[table.nationality] || table.nationality || 'No Show'}
                        </button>
                        {/* Special Note */}
                        {(() => {
                            const nb = noteBadge[table.specialNote] || noteBadge.NONE;
                            return (
                                <button
                                    onClick={() => { if (canManageTables) { setNewNote(table.specialNote || null); setShowNoteEdit(true); } else showToast('Permission denied', 'error'); }}
                                    className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold uppercase tracking-wide flex items-center gap-1 ${nb.bg} ${nb.border} ${nb.text}`}
                                >
                                    <span className="material-symbols-outlined text-xs">{nb.icon}</span>
                                    {table.specialNote || 'None'}
                                </button>
                            );
                        })()}
                    </div>
                </div>

                {/* Order Items List */}
                <div className="flex-1 overflow-y-auto hide-scrollbar">
                    {allOrderItems.length > 0 ? (
                        <div className="px-6 py-4 space-y-3">
                            <div className="flex items-center justify-between mb-2">
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-sm">receipt_long</span>
                                    Order Items ({allOrderItems.length})
                                </h4>
                            </div>
                            {allOrderItems.map((item, idx) => {
                                const sCfg = itemStatusConfig[item.status] || itemStatusConfig.Pending;
                                return (
                                    <div key={item.id || idx} className="bg-primary/5 border border-primary/10 rounded-xl p-3 hover:border-primary/25 transition-colors">
                                        <div className="flex items-start justify-between gap-3">
                                            {/* Left: item info */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <h5 className="text-sm font-bold truncate">{item.product?.name || `Item #${item.id}`}</h5>
                                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${sCfg.bg} ${sCfg.text}`}>
                                                        {sCfg.label}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-500">
                                                    <span className="flex items-center gap-1">
                                                        <span className="material-symbols-outlined text-[11px]">schedule</span>
                                                        {formatTime(item.createdAt)}
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <span className="material-symbols-outlined text-[11px]">person</span>
                                                        Staff
                                                    </span>
                                                    {item.note && (
                                                        <span className="flex items-center gap-1 text-amber-400">
                                                            <span className="material-symbols-outlined text-[11px]">sticky_note_2</span>
                                                            {item.note}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            {/* Right: qty & price */}
                                            <div className="text-right flex-shrink-0">
                                                <p className="text-xs text-slate-400">x{item.quantity}</p>
                                                <p className="text-sm font-bold">{formatCurrency(item.price * item.quantity)} <span className="text-[10px] text-slate-500 font-normal">VND</span></p>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center h-full text-slate-500 gap-3 py-16">
                            <span className="material-symbols-outlined text-5xl">receipt_long</span>
                            <p className="text-sm">No orders yet</p>
                            <p className="text-xs text-slate-600">Pick items from the menu to start</p>
                        </div>
                    )}
                </div>

                {/* Bottom Action Buttons */}
                <div className="border-t border-primary/10 px-6 py-4 flex-shrink-0 space-y-3">
                    {/* Summary */}
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500 uppercase font-bold">Grand Total</span>
                        <span className="text-lg font-black text-primary">{formatCurrency(totalBill)} VND</span>
                    </div>

                    {/* Buttons */}
                    <div className="flex gap-3">
                        {canCheckBill && (
                            <button
                                onClick={handleOrderCheck}
                                disabled={actionLoading}
                                className="flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-all cursor-pointer"
                            >
                                <span className="material-symbols-outlined text-base">fact_check</span>
                                Order Check
                            </button>
                        )}
                        {canPay && (
                            <button
                                onClick={handlePay}
                                disabled={actionLoading}
                                className="flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 bg-emerald-500 text-white hover:bg-emerald-600 transition-all cursor-pointer shadow-lg shadow-emerald-500/25"
                            >
                                <span className="material-symbols-outlined text-base">payments</span>
                                Pay Bill
                            </button>
                        )}
                        {!canCheckBill && !canPay && allOrderItems.length === 0 && (
                            <div className="flex-1 py-3 rounded-xl text-sm text-slate-600 text-center border border-primary/10">
                                Add items from menu to start ordering
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Transfer Table Popup */}
            {showTableSwitcher && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowTableSwitcher(false)}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[520px] max-w-[90vw] max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-5">
                            <div className="flex items-center gap-3">
                                <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                    <span className="material-symbols-outlined text-primary">swap_horiz</span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold">Transfer Table</h3>
                                    <p className="text-xs text-slate-500">Select an empty table to transfer to</p>
                                </div>
                            </div>
                            <button onClick={() => setShowTableSwitcher(false)} className="size-8 rounded-lg bg-primary/5 flex items-center justify-center hover:bg-primary/10 cursor-pointer transition-colors">
                                <span className="material-symbols-outlined text-sm text-slate-400">close</span>
                            </button>
                        </div>
                        <div className="overflow-y-auto hide-scrollbar flex-1">
                            <div className="grid grid-cols-4 gap-2">
                                {allTables.filter(t => t.id !== Number(id)).map(t => {
                                    const isReady = t.status === 'Ready';
                                    return (
                                    <button
                                        key={t.id}
                                        onClick={async () => {
                                            if (!isReady) {
                                                showToast(`${t.name} is occupied — cannot transfer`, 'error');
                                                return;
                                            }
                                            try {
                                                await tableApi.transferTable(Number(id), t.id);
                                                setShowTableSwitcher(false);
                                                showToast(`Transferred to ${t.name}`, 'success');
                                                navigate(`/tables/${t.id}`);
                                            } catch (err) {
                                                showToast(err?.response?.data?.message || 'Transfer failed', 'error');
                                            }
                                        }}
                                        className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all cursor-pointer ${
                                            isReady
                                                ? 'border-primary/10 text-slate-400 hover:border-primary/30 hover:bg-primary/5'
                                                : 'border-primary/20 text-slate-200 opacity-60 hover:border-red-400/40'
                                        }`}
                                    >
                                        <span className={`size-3 rounded-full ${statusDot[t.status] || 'bg-slate-500'}`} />
                                        <span className="font-bold text-sm">{t.name}</span>
                                        <span className="text-[10px] text-slate-500 uppercase">{statusLabel[t.status] || t.status}</span>
                                    </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Guest Count Edit Popup */}
            {showGuestEdit && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowGuestEdit(false)}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[380px] max-w-[90vw]" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-5">
                            <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                <span className="material-symbols-outlined text-primary">groups</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold">Guest Count</h3>
                                <p className="text-xs text-slate-500">Update guests for <span className="text-primary font-semibold">{table.name}</span></p>
                            </div>
                        </div>
                        <div className="grid grid-cols-6 gap-2 mb-4">
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                                <button
                                    key={n}
                                    type="button"
                                    onClick={() => setNewGuestCount(n)}
                                    className={`py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer border ${
                                        newGuestCount === n
                                            ? 'bg-primary text-white border-primary shadow-lg shadow-primary/25'
                                            : 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10'
                                    }`}
                                >
                                    {n}
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={() => setNewGuestCount('Party')}
                                className={`col-span-2 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer border flex items-center justify-center gap-1.5 ${
                                    newGuestCount === 'Party'
                                        ? 'bg-primary text-white border-primary shadow-lg shadow-primary/25'
                                        : 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10'
                                }`}
                            >
                                <span className="material-symbols-outlined text-sm">celebration</span>
                                Party
                            </button>
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setShowGuestEdit(false)}
                                className="flex-1 py-2.5 border border-primary/20 rounded-lg text-sm font-medium hover:bg-primary/5 cursor-pointer transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    if (!newGuestCount) return;
                                    setShowGuestEdit(false);
                                    try {
                                        await tableApi.updateTable(Number(id), {
                                            guestCount: newGuestCount === 'Party' ? 'Party' : Number(newGuestCount),
                                        });
                                        await fetchData();
                                        showToast('Guest count updated!', 'success');
                                    } catch (err) {
                                        showToast(err.response?.data?.message || 'Failed to update guest count');
                                    }
                                }}
                                disabled={!newGuestCount}
                                className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                    newGuestCount
                                        ? 'bg-primary text-white hover:bg-primary/90 shadow-lg shadow-primary/25'
                                        : 'bg-slate-700 text-slate-500 cursor-not-allowed'
                                }`}
                            >
                                <span className="material-symbols-outlined text-sm">check</span>
                                Update
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Nationality Edit Popup */}
            {showNationalityEdit && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowNationalityEdit(false)}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[380px] max-w-[90vw]" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-5">
                            <div className="size-10 rounded-full bg-sky-500/10 flex items-center justify-center flex-shrink-0">
                                <span className="material-symbols-outlined text-sky-400">flag</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold">Nationality</h3>
                                <p className="text-xs text-slate-500">Update nationality for <span className="text-primary font-semibold">{table.name}</span></p>
                            </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 mb-4">
                            {nationalities.map(n => (
                                <button
                                    key={n.code}
                                    type="button"
                                    onClick={() => setNewNationality(n.label)}
                                    className={`py-3 rounded-lg text-sm font-bold transition-all cursor-pointer border flex flex-col items-center gap-1.5 ${
                                        newNationality === n.label
                                            ? 'bg-sky-500/15 text-sky-400 border-sky-500/40 shadow-lg shadow-sky-500/10'
                                            : 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10'
                                    }`}
                                >
                                    <span className="text-xl">{n.flag}</span>
                                    <span>{n.label}</span>
                                </button>
                            ))}
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setShowNationalityEdit(false)}
                                className="flex-1 py-2.5 border border-primary/20 rounded-lg text-sm font-medium hover:bg-primary/5 cursor-pointer transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    setShowNationalityEdit(false);
                                    try {
                                        await tableApi.updateTable(Number(id), { nationality: newNationality || '' });
                                        await fetchData();
                                        showToast('Nationality updated!', 'success');
                                    } catch (err) {
                                        showToast(err.response?.data?.message || 'Failed to update nationality');
                                    }
                                }}
                                className="flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer bg-sky-500 text-white hover:bg-sky-600 shadow-lg shadow-sky-500/25"
                            >
                                <span className="material-symbols-outlined text-sm">check</span>
                                Update
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Special Note Edit Popup */}
            {showNoteEdit && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowNoteEdit(false)}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[380px] max-w-[90vw]" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-5">
                            <div className="size-10 rounded-full bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                                <span className="material-symbols-outlined text-amber-400">star</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold">Special Note</h3>
                                <p className="text-xs text-slate-500">Update note for <span className="text-primary font-semibold">{table.name}</span></p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-2 mb-4">
                            {specialNotes.map(s => {
                                const colors = noteColorMap[s.color];
                                const isActive = newNote === s.value || (!newNote && s.value === 'NONE');
                                return (
                                    <button
                                        key={s.value}
                                        type="button"
                                        onClick={() => setNewNote(s.value)}
                                        className={`py-3 px-4 rounded-lg text-sm font-bold transition-all cursor-pointer border flex items-center gap-3 ${
                                            isActive ? colors.active : colors.idle
                                        }`}
                                    >
                                        <span className="material-symbols-outlined text-lg">{s.icon}</span>
                                        {s.label}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setShowNoteEdit(false)}
                                className="flex-1 py-2.5 border border-primary/20 rounded-lg text-sm font-medium hover:bg-primary/5 cursor-pointer transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    setShowNoteEdit(false);
                                    try {
                                        await tableApi.updateTable(Number(id), {
                                            specialNote: newNote === 'NONE' ? '' : (newNote || ''),
                                        });
                                        await fetchData();
                                        showToast('Special note updated!', 'success');
                                    } catch (err) {
                                        showToast(err.response?.data?.message || 'Failed to update special note');
                                    }
                                }}
                                className="flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer bg-amber-500 text-white hover:bg-amber-600 shadow-lg shadow-amber-500/25"
                            >
                                <span className="material-symbols-outlined text-sm">check</span>
                                Update
                            </button>
                        </div>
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
        </div>
    );
};

export default TableView;
