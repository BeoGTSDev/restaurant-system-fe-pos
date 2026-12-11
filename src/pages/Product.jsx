// POS page: shows Product data and sends user actions through API helpers.
import React, { useState, useEffect, useCallback, useRef } from 'react';
import productApi from '../api/productApi';
import categoryApi from '../api/categoryApi';
import usePermissions from '../hooks/usePermissions';
import { sortMenuByAvailability } from '../utils/menuAvailability';

/* ── Status helpers ── */
const statusConfig = {
    'In Stock':     { bg: 'bg-emerald-500/15', text: 'text-emerald-400', label: 'Available',      icon: 'check_circle' },
    'Out of Stock': { bg: 'bg-red-500/15',     text: 'text-red-400',     label: 'Sold Out Today', icon: 'block' },
    'Disabled':     { bg: 'bg-slate-500/15',   text: 'text-slate-400',   label: 'Unavailable',    icon: 'block' },
};
const defaultSt = { bg: 'bg-slate-500/15', text: 'text-slate-400', label: 'Unknown', icon: 'help' };
const legacyAvailabilityModalEnabled = false;

/* ────────────────────────────────────────── */
// This screen step handles products, uses current page data, and updates the UI or backend result.
const Products = () => {
    const { hasPermission } = usePermissions();
    const canManageProducts = hasPermission('manage_products');
    const canSetAvailability = hasPermission('set_menu_availability');
    const canManageCategories = hasPermission('manage_categories');

    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [activeCategory, setActiveCategory] = useState('all');

    // Toast
    const [toast, setToast] = useState(null);
    // This screen step handles show toast, uses current page data, and updates the UI or backend result.
    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3500);
    };

    // Modals
    const [showAddItem, setShowAddItem] = useState(false);
    const [showAddCategory, setShowAddCategory] = useState(false);
    const [showCreateMenu, setShowCreateMenu] = useState(false);
    const [showSoldOut, setShowSoldOut] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [soldOutProduct, setSoldOutProduct] = useState(null);

    // Add / Edit item form
    const [itemForm, setItemForm] = useState({ name: '', internalName: '', displayName: '', description: '', price: '', categoryId: '', status: 'In Stock' });
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    // Add category form
    const [catForm, setCatForm] = useState({ name: '', description: '' });
    // Confirm dialog
    const [confirmDialog, setConfirmDialog] = useState(null);
    // Action loading
    const [actionLoading, setActionLoading] = useState(false);
    const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
    const categoryDropdownRef = useRef(null);

    // Sold-out keypad state
    const [soldOutStatus, setSoldOutStatus] = useState('Out of Stock');
    const [remainingQty, setRemainingQty] = useState('');

    // This screen step handles handle keypad, uses current page data, and updates the UI or backend result.
    const handleKeypad = (key) => {
        if (key === 'C') { setRemainingQty(''); return; }
        if (key === 'backspace') { setRemainingQty(q => q.slice(0, -1)); return; }
        if (remainingQty.length < 4) setRemainingQty(q => q + key);
    };

    /* ── Fetch ── */
    const fetchData = useCallback(async () => {
        try {
            const [prodRes, catRes] = await Promise.all([
                productApi.getAll(),
                categoryApi.getAll(),
            ]);
            if (prodRes?.data) setProducts(prodRes.data);
            if (catRes?.data) setCategories(catRes.data);
        } catch (err) {
            console.error('Fetch failed:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    useEffect(() => {
        if (!isCategoryDropdownOpen) return;

        // This screen step handles handle outside click, uses current page data, and updates the UI or backend result.
        const handleOutsideClick = (event) => {
            if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target)) {
                setIsCategoryDropdownOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [isCategoryDropdownOpen]);

    /* ── Filter logic ── */
    const filtered = sortMenuByAvailability(products.filter((p) => {
        const matchCat = activeCategory === 'all' || p.categoryId === Number(activeCategory);
        const combined = `${p.name || ''} ${p.internalName || ''} ${p.displayName || ''}`.toLowerCase();
        const matchSearch = combined.includes(search.toLowerCase());
        return matchCat && matchSearch;
    }));

    const stats = {
        total: products.length,
        active: products.filter(p => p.status === 'In Stock').length,
        soldOut: products.filter(p => p.status !== 'In Stock').length,
    };
    const configuredProducts = sortMenuByAvailability(products.filter(product =>
        product.availabilityDate ||
        product.remainingQty != null ||
        product.status !== 'In Stock'
    ));

    /* ── Handlers ── */
    // This screen step handles open add item, uses current page data, and updates the UI or backend result.
    const openAddItem = () => {
        setEditingProduct(null);
        setItemForm({ name: '', internalName: '', displayName: '', description: '', price: '', categoryId: categories[0]?.id || '', status: 'In Stock' });
        setImageFile(null);
        setImagePreview(null);
        setIsCategoryDropdownOpen(false);
        setShowAddItem(true);
    };

    // This screen step handles open edit item, uses current page data, and updates the UI or backend result.
    const openEditItem = (product) => {
        setEditingProduct(product);
        setItemForm({
            name: product.name,
            internalName: product.internalName || '',
            displayName: product.displayName || '',
            description: product.description || '',
            price: product.price,
            categoryId: product.categoryId,
            status: product.status,
        });
        setImageFile(null);
        setImagePreview(product.imageUrl ? `http://localhost:5001/${product.imageUrl}` : null);
        setIsCategoryDropdownOpen(false);
        setShowAddItem(true);
    };

    // This screen step handles handle save item, uses current page data, and updates the UI or backend result.
    const handleSaveItem = async () => {
        if (!itemForm.name.trim() || !itemForm.price || !itemForm.categoryId) {
            showToast('Please fill in name, price & category', 'error');
            return;
        }
        setActionLoading(true);
        try {
            const formData = new FormData();
            formData.append('name', itemForm.name.trim());
            if (itemForm.internalName !== undefined) formData.append('internalName', itemForm.internalName.trim());
            if (itemForm.displayName !== undefined) formData.append('displayName', itemForm.displayName.trim());
            formData.append('description', itemForm.description.trim());
            formData.append('price', Number(itemForm.price));
            formData.append('categoryId', Number(itemForm.categoryId));
            formData.append('status', itemForm.status);
            if (imageFile) formData.append('image', imageFile);

            if (editingProduct) {
                await productApi.update(editingProduct.id, formData);
                showToast('Product updated successfully');
            } else {
                await productApi.create(formData);
                showToast('Product created successfully');
            }
            setShowAddItem(false);
            fetchData();
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to save product', 'error');
        } finally {
            setActionLoading(false);
        }
    };

    // This screen step handles handle delete product, uses current page data, and updates the UI or backend result.
    const handleDeleteProduct = (product) => {
        setConfirmDialog({
            title: 'Delete Product',
            message: `Are you sure you want to delete "${product.name}"?`,
            onConfirm: async () => {
                setConfirmDialog(null);
                try {
                    await productApi.delete(product.id);
                    showToast('Product deleted');
                    fetchData();
                } catch {
                    showToast('Failed to delete product', 'error');
                }
            },
        });
    };

    // This screen step handles handle save category, uses current page data, and updates the UI or backend result.
    const handleSaveCategory = async () => {
        if (!catForm.name.trim()) {
            showToast('Category name is required', 'error');
            return;
        }
        setActionLoading(true);
        try {
            await categoryApi.create({ name: catForm.name.trim(), description: catForm.description.trim() });
            showToast('Category created');
            setShowAddCategory(false);
            setCatForm({ name: '', description: '' });
            fetchData();
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to create category', 'error');
        } finally {
            setActionLoading(false);
        }
    };

    /* ── Sold Out panel ── */
    // This screen step handles open sold out, uses current page data, and updates the UI or backend result.
    const openSoldOut = (product) => {
        if (!canSetAvailability) return;
        setSoldOutProduct(product);
        setSoldOutStatus(product.status);
        setRemainingQty(product.remainingQty != null ? String(product.remainingQty) : '');
        setShowSoldOut(true);
    };

    // This screen step handles handle confirm sold out, uses current page data, and updates the UI or backend result.
    const handleConfirmSoldOut = async () => {
        if (!soldOutProduct) return;
        setActionLoading(true);
        try {
            const payload = {
                status: soldOutStatus,
                remainingQty: soldOutStatus === 'In Stock' ? remainingQty : '',
            };
            const response = await productApi.setAvailability(soldOutProduct.id, payload);
            showToast(`${soldOutProduct.name} → ${statusConfig[soldOutStatus]?.label || soldOutStatus}`);
            if (response?.product) setSoldOutProduct(response.product);
            await fetchData();
        } catch {
            showToast('Failed to update status', 'error');
        } finally {
            setActionLoading(false);
        }
    };

    // This screen step handles handle set status, uses current page data, and updates the UI or backend result.
    // eslint-disable-next-line no-unused-vars
    const handleSetStatus = async (status) => {
        if (!soldOutProduct) return;
        setActionLoading(true);
        try {
            const payload = { status };
            if (status === 'In Stock') payload.remainingQty = '';
            await productApi.setAvailability(soldOutProduct.id, payload);
            showToast(`${soldOutProduct.name} → ${statusConfig[status]?.label || status}`);
            setShowSoldOut(false);
            fetchData();
        } catch {
            showToast('Failed to update status', 'error');
        } finally {
            setActionLoading(false);
        }
    };

    /* ── Loading skeleton ── */
    if (loading) {
        return (
            <div className="flex-1 flex flex-col h-full">
                <header className="h-20 flex items-center justify-between px-8 border-b border-primary/10 flex-shrink-0">
                    <div className="h-8 w-52 bg-slate-panel rounded-lg animate-pulse" />
                    <div className="flex gap-3">
                        <div className="h-11 w-36 bg-slate-panel rounded-xl animate-pulse" />
                        <div className="h-11 w-28 bg-slate-panel rounded-xl animate-pulse" />
                    </div>
                </header>
                <div className="flex-1 p-8 space-y-3">
                    {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="bg-slate-panel rounded-2xl h-16 animate-pulse" />
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="menu-management-page flex-1 flex flex-col h-full overflow-hidden">
            {/* ── Top Bar ── */}
            <header className="h-20 flex items-center justify-between px-8 border-b border-primary/10 flex-shrink-0">
                <h1 className="text-2xl font-bold text-charcoal">Menu Management</h1>
                <div className="flex items-center gap-4 flex-1 max-w-xl px-8">
                    <div className="relative w-full">
                        <span className="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl leading-none text-slate-500">search</span>
                        <input
                            type="text"
                            placeholder="Search menu items..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-white border border-primary/20 rounded-xl pl-12 pr-4 py-3 text-sm text-charcoal placeholder:text-slate-500 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {(canManageCategories || canManageProducts) && (
                        <button
                            type="button"
                            onClick={() => setShowCreateMenu(true)}
                            className="flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white transition-all hover:bg-primary/90 cursor-pointer"
                        >
                            <span className="material-symbols-outlined text-lg leading-none">add</span>
                            <span>Add</span>
                        </button>
                    )}
                </div>
            </header>

            {/* ── Main body ── */}
            <div className="flex-1 flex flex-col overflow-hidden px-8 pt-6 pb-8 hide-scrollbar">
                {/* Pinned category filter */}
                <div className="flex-shrink-0 pb-4 border-b border-primary/15 bg-background-light/95 backdrop-blur-md z-20 -mx-8 px-8">
                    <section className="flex flex-wrap items-start gap-3 max-h-28 overflow-y-auto pb-2 hide-scrollbar">
                        <button
                            onClick={() => setActiveCategory('all')}
                            className={`h-[44px] px-8 rounded-full font-semibold whitespace-nowrap transition-all cursor-pointer ${
                                activeCategory === 'all'
                                    ? 'bg-primary text-white shadow-lg shadow-primary/20'
                                    : 'bg-white text-charcoal border border-primary/15 hover:text-primary hover:border-primary/40'
                            }`}
                        >
                            All
                        </button>
                        {categories.map((cat) => (
                            <button
                                key={cat.id}
                                onClick={() => setActiveCategory(String(cat.id))}
                                className={`h-[44px] px-8 rounded-full font-semibold whitespace-nowrap transition-all cursor-pointer ${
                                    activeCategory === String(cat.id)
                                        ? 'bg-primary text-white shadow-lg shadow-primary/20'
                                        : 'bg-white text-charcoal border border-primary/15 hover:text-primary hover:border-primary/40'
                                }`}
                            >
                                {cat.name}
                            </button>
                        ))}
                        </section>
                </div>

                {/* Menu list — this is the only part that scrolls */}
                <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_300px] gap-4 pt-5 xl:grid-cols-[minmax(0,1fr)_320px_320px]">
                <div className="overflow-y-auto hide-scrollbar pr-1">
                    {filtered.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-24 text-slate-500">
                            <span className="material-symbols-outlined text-6xl mb-4">restaurant_menu</span>
                            <p className="text-lg font-semibold">No items found</p>
                            <p className="text-sm mt-1">Try adjusting your search or category filter</p>
                        </div>
                    ) : (
                        <section className="space-y-3">
                            {filtered.map((product) => {
                                const st = statusConfig[product.status] || defaultSt;
                                const catName = categories.find(c => c.id === product.categoryId)?.name || '';
                                return (
                                    <article
                                        key={product.id}
                                        onClick={() => canSetAvailability && openSoldOut(product)}
                                        onKeyDown={(event) => {
                                            if (canSetAvailability && (event.key === 'Enter' || event.key === ' ')) openSoldOut(product);
                                        }}
                                        role="button"
                                        tabIndex={0}
                                        className={`bg-slate-panel rounded-xl border flex items-center gap-3 px-4 py-3 transition-all group ${canSetAvailability ? 'cursor-pointer' : 'cursor-default'} ${
                                            soldOutProduct?.id === product.id
                                                ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                                                : 'border-primary/10 hover:border-primary/30'
                                        } ${product.status !== 'In Stock' ? 'opacity-70' : ''
                                        }`}
                                    >
                                        {product.remainingQty != null && (
                                            <div className={`flex size-12 flex-shrink-0 flex-col items-center justify-center rounded-lg border ${
                                                product.status === 'Out of Stock'
                                                    ? 'border-red-500/30 bg-red-500/10 text-red-400'
                                                    : 'border-amber-500/25 bg-amber-500/10 text-amber-300'
                                            }`}>
                                                <span className="text-2xl font-black leading-none tabular-nums">{product.remainingQty}</span>
                                                <span className="mt-0.5 text-xs font-black uppercase tracking-wider">Left</span>
                                            </div>
                                        )}
                                        {/* Left: name + category + description */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-0.5">
                                                <h3 className="text-sm font-bold text-charcoal truncate">{product.name}</h3>
                                                <span className="px-2 py-0.5 bg-palette-green/25 rounded-full text-xs font-bold uppercase tracking-wider text-primary flex-shrink-0">
                                                    {catName}
                                                </span>
                                                {product.remainingQty != null && (
                                                    <span className="hidden px-3 py-0.5 bg-amber-500/10 border border-amber-500/20 rounded-full text-xs font-bold text-amber-400 flex-shrink-0">
                                                        Còn {product.remainingQty}
                                                    </span>
                                                )}
                                            </div>
                                            {product.description && (
                                                <p className="text-xs text-slate-500 truncate">{product.description}</p>
                                            )}
                                        </div>

                                        {/* Status badge */}
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex-shrink-0 ${st.bg} ${st.text}`}>
                                            {st.label}
                                        </span>

                                        {/* Actions */}
                                        <div className="flex items-center gap-2 flex-shrink-0">
                                            {canManageProducts && (
                                                <button
                                                    onClick={(event) => { event.stopPropagation(); openEditItem(product); }}
                                                    className="size-9 rounded-lg border border-white/10 flex items-center justify-center hover:bg-white/5 transition-colors cursor-pointer"
                                                >
                                                    <span className="material-symbols-outlined text-base leading-none text-charcoal">edit</span>
                                                </button>
                                            )}
                                        </div>
                                    </article>
                                );
                            })}
                        </section>
                    )}
                </div>
                {/* Below xl the two side panels stack in one column so the list keeps its width. */}
                <div className="grid min-h-0 grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 xl:contents">
                <aside className="availability-panel min-h-0 overflow-hidden rounded-2xl border border-primary/15 bg-slate-panel">
                    <div className="availability-panel-header border-b border-white/10 px-4 py-3">
                        <p className="text-xs font-black uppercase tracking-[0.2em] text-primary">Daily availability</p>
                        <h2 className="mt-1 truncate text-base font-bold text-charcoal">{soldOutProduct ? soldOutProduct.name : 'Select a menu item'}</h2>
                    </div>
                    {!canSetAvailability ? (
                        <div className="flex min-h-52 flex-col items-center justify-center px-8 text-center text-slate-500"><span className="material-symbols-outlined text-5xl">visibility</span><p className="mt-3 text-sm font-semibold text-slate-300">Menu is read only</p><p className="mt-1 text-xs">A Leader or a role with Set menu availability can change daily stock.</p></div>
                    ) : showSoldOut && soldOutProduct ? (
                        <div className="availability-controls space-y-3 p-4">
                            <div className="availability-statuses grid grid-cols-1 gap-2">
                                <button type="button" onClick={() => setSoldOutStatus('In Stock')} className={`flex h-10 items-center gap-2 rounded-lg border px-3 cursor-pointer ${soldOutStatus === 'In Stock' ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400' : 'border-white/10 text-slate-400'}`}><span className="material-symbols-outlined text-base leading-none">check_circle</span><span className="text-xs font-black uppercase">Available</span></button>
                                <button type="button" onClick={() => { setSoldOutStatus('Out of Stock'); setRemainingQty('0'); }} className={`flex h-10 items-center gap-2 rounded-lg border px-3 cursor-pointer ${soldOutStatus === 'Out of Stock' ? 'border-red-500 bg-red-500/15 text-red-400' : 'border-white/10 text-slate-400'}`}><span className="material-symbols-outlined text-base leading-none">event_busy</span><span className="text-xs font-black uppercase">Sold out today</span></button>
                                <button type="button" onClick={() => { setSoldOutStatus('Disabled'); setRemainingQty(''); }} className={`flex h-10 items-center gap-2 rounded-lg border px-3 cursor-pointer ${soldOutStatus === 'Disabled' ? 'border-slate-400 bg-slate-500/15 text-slate-300' : 'border-white/10 text-slate-400'}`}><span className="material-symbols-outlined text-base leading-none">block</span><span className="text-xs font-black uppercase">Sold out everyday</span></button>
                            </div>
                            <div className="availability-remaining rounded-lg border border-white/10 bg-background-dark/70 p-3 text-center">
                                <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Remaining today</p>
                                <p className="mt-1 text-3xl font-black tabular-nums text-white">{remainingQty || '—'}</p>
                                <p className="text-xs text-slate-500">{remainingQty === '' ? 'Unlimited' : 'units'}</p>
                            </div>
                            <div className="availability-keypad grid grid-cols-3 gap-2">
                                {['1','2','3','4','5','6','7','8','9'].map(key => <button key={key} type="button" onClick={() => { setSoldOutStatus('In Stock'); handleKeypad(key); }} className="h-10 rounded-lg border border-white/10 bg-white/[0.04] text-base font-bold text-white hover:border-primary/50 cursor-pointer">{key}</button>)}
                                <button type="button" onClick={() => setRemainingQty('')} className="h-10 rounded-lg border border-red-500/20 bg-red-500/10 text-sm font-black text-red-400 cursor-pointer">C</button>
                                <button type="button" onClick={() => { setSoldOutStatus('In Stock'); handleKeypad('0'); }} className="h-10 rounded-lg border border-white/10 bg-white/[0.04] text-base font-bold text-white cursor-pointer">0</button>
                                <button type="button" onClick={() => handleKeypad('backspace')} className="flex h-10 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white cursor-pointer"><span className="material-symbols-outlined text-base leading-none">backspace</span></button>
                            </div>
                            <button type="button" onClick={handleConfirmSoldOut} disabled={actionLoading} className="h-10 w-full rounded-lg bg-primary text-xs font-black uppercase tracking-wider text-white disabled:opacity-50 cursor-pointer">{actionLoading ? 'Saving…' : 'Save availability'}</button>
                        </div>
                    ) : (
                        <div className="flex min-h-52 flex-col items-center justify-center px-8 text-center text-slate-500"><span className="material-symbols-outlined text-5xl">touch_app</span><p className="mt-3 text-sm font-semibold">Choose a dish from the menu list</p></div>
                    )}
                </aside>
                <aside className="min-h-0 overflow-hidden rounded-2xl border border-primary/15 bg-slate-panel">
                    <div className="h-full">
                        <div className="flex items-center justify-between px-5 py-4"><div><p className="text-sm font-black text-charcoal">Items already set</p><p className="text-xs text-slate-500">Daily limits and unavailable items</p></div><span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-black text-primary">{configuredProducts.length}</span></div>
                        <div className="h-[calc(100%-76px)] overflow-y-auto px-3 pb-3 hide-scrollbar">
                            {configuredProducts.length > 0 ? configuredProducts.map(product => {
                                const config = statusConfig[product.status] || defaultSt;
                                return <button key={product.id} type="button" onClick={() => canSetAvailability && openSoldOut(product)} className={`mb-2 flex w-full items-center gap-3 rounded-xl border border-primary/10 bg-palette-green/15 px-3 py-3 text-left ${canSetAvailability ? 'cursor-pointer hover:border-primary/35 hover:bg-palette-green/25' : 'cursor-default'}`}><span className={`flex size-8 items-center justify-center rounded-lg ${config.bg} ${config.text}`}><span className="material-symbols-outlined text-base">{config.icon}</span></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-charcoal">{product.name}</span><span className={`text-xs font-semibold ${config.text}`}>{config.label}</span></span>{product.remainingQty != null && <span className={`flex size-12 items-center justify-center rounded-xl text-2xl font-black tabular-nums ${config.bg} ${config.text}`}>{product.remainingQty}</span>}</button>;
                            }) : <p className="px-3 pb-5 text-center text-xs text-slate-600">No items have been set yet.</p>}
                        </div>
                    </div>
                </aside>
                </div>
                </div>
            </div>

            {/* ── Bottom summary bar ── */}
            <footer className="h-14 bg-slate-panel border-t border-primary/10 px-8 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-6 text-sm">
                    <span className="text-slate-400">Total: <span className="font-bold text-charcoal">{stats.total}</span></span>
                    <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald-500" /> Active: <span className="font-bold text-charcoal">{stats.active}</span></span>
                    <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-red-500" /> Sold Out: <span className="font-bold text-charcoal">{stats.soldOut}</span></span>
                </div>
                <button onClick={fetchData} className="flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer">
                    <span className="material-symbols-outlined text-lg">sync</span> Refresh
                </button>
            </footer>

            {/* ═══════════════════════════════════════════ */}
            {/* ── SOLD OUT POPUP (centered modal)        ── */}
            {/* ═══════════════════════════════════════════ */}
            {legacyAvailabilityModalEnabled && showSoldOut && soldOutProduct && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowSoldOut(false)} />
                    <div className="relative w-full max-w-4xl bg-slate-panel rounded-2xl shadow-2xl border border-white/5 flex flex-col max-h-[560px] overflow-hidden animate-slide-in">

                        {/* Header */}
                        <div className="px-5 py-3.5 border-b border-white/10 flex justify-between items-center flex-shrink-0">
                            <h2 className="text-lg font-bold text-white tracking-tight">Set Item Availability</h2>
                            <button onClick={() => setShowSoldOut(false)} className="text-white/50 hover:text-white cursor-pointer">
                                <span className="material-symbols-outlined text-2xl">close</span>
                            </button>
                        </div>

                        {/* Main content: left + right */}
                        <div className="flex flex-1 overflow-hidden">

                            {/* Left column — Item info + status toggles + remaining qty */}
                            <div className="w-[60%] p-5 border-r border-white/10 overflow-y-auto hide-scrollbar">
                                {/* Item info card */}
                                <div className="flex gap-4 mb-4 bg-background-dark/50 p-4 rounded-xl border border-white/5">
                                    <div className="size-12 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
                                        <span className="material-symbols-outlined text-2xl text-primary">restaurant</span>
                                    </div>
                                    <div className="flex flex-col justify-center min-w-0">
                                        <span className="text-xs font-semibold uppercase tracking-widest text-primary mb-0.5">
                                            {categories.find(c => c.id === soldOutProduct.categoryId)?.name || 'Item'}
                                        </span>
                                        <h3 className="text-lg font-bold text-white truncate">{soldOutProduct.name}</h3>
                                    </div>
                                </div>

                                {/* Status toggles */}
                                <label className="block text-xs font-medium text-white/40 uppercase tracking-widest mb-2">Update Status</label>
                                <div className="space-y-2">
                                    {/* Sold Out Today */}
                                    <button
                                        onClick={() => setSoldOutStatus('Out of Stock')}
                                        className={`w-full min-h-[48px] flex items-center justify-between px-5 rounded-xl text-left transition-all cursor-pointer border-2 ${
                                            soldOutStatus === 'Out of Stock'
                                                ? 'bg-red-900/20 border-red-800'
                                                : 'bg-white/[0.03] border-white/10 hover:border-red-800/50'
                                        }`}
                                    >
                                        <div className="flex flex-col">
                                            <span className={`text-sm font-bold ${soldOutStatus === 'Out of Stock' ? 'text-red-500' : 'text-white/80'}`}>Sold Out Today</span>
                                            <span className={`text-xs ${soldOutStatus === 'Out of Stock' ? 'text-red-500/70' : 'text-white/40'}`}>Reset automatically tomorrow</span>
                                        </div>
                                        {soldOutStatus === 'Out of Stock' && (
                                            <div className="bg-red-800 rounded-full p-1">
                                                <span className="material-symbols-outlined text-white text-lg">check</span>
                                            </div>
                                        )}
                                    </button>

                                    {/* Sold Out Everyday */}
                                    <button
                                        onClick={() => setSoldOutStatus('Disabled')}
                                        className={`w-full min-h-[48px] flex items-center justify-between px-5 rounded-xl text-left transition-all cursor-pointer border-2 ${
                                            soldOutStatus === 'Disabled'
                                                ? 'bg-slate-600/20 border-slate-500'
                                                : 'bg-white/[0.03] border-white/10 hover:border-slate-500/50'
                                        }`}
                                    >
                                        <div className="flex flex-col">
                                            <span className={`text-sm font-bold ${soldOutStatus === 'Disabled' ? 'text-slate-400' : 'text-white/80'}`}>Sold Out Everyday</span>
                                            <span className={`text-xs ${soldOutStatus === 'Disabled' ? 'text-slate-400/70' : 'text-white/40'}`}>Manual toggle to reactivate</span>
                                        </div>
                                        {soldOutStatus === 'Disabled' && (
                                            <div className="bg-slate-500 rounded-full p-1">
                                                <span className="material-symbols-outlined text-white text-lg">check</span>
                                            </div>
                                        )}
                                    </button>

                                    {/* Available */}
                                    <button
                                        onClick={() => setSoldOutStatus('In Stock')}
                                        className={`w-full min-h-[48px] flex items-center justify-between px-5 rounded-xl text-left transition-all cursor-pointer border-2 ${
                                            soldOutStatus === 'In Stock'
                                                ? 'bg-emerald-600/10 border-emerald-600'
                                                : 'bg-white/[0.03] border-white/10 hover:border-emerald-600/50'
                                        }`}
                                    >
                                        <div className="flex flex-col">
                                            <span className={`text-sm font-bold ${soldOutStatus === 'In Stock' ? 'text-emerald-500' : 'text-white/80'}`}>Available</span>
                                            <span className={`text-xs ${soldOutStatus === 'In Stock' ? 'text-emerald-500/70' : 'text-white/40'}`}>Set a daily quantity below, or leave blank for unlimited</span>
                                        </div>
                                        {soldOutStatus === 'In Stock' && (
                                            <div className="bg-emerald-600 rounded-full p-1">
                                                <span className="material-symbols-outlined text-white text-lg">check</span>
                                            </div>
                                        )}
                                    </button>
                                </div>

                                {/* Remaining Quantity */}
                                <div className="mt-4">
                                    <label className="block text-xs font-medium text-white/40 uppercase tracking-widest mb-1.5">Remaining Quantity</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            readOnly
                                            value={remainingQty}
                                            placeholder="0"
                                            className="w-full bg-background-dark border-2 border-white/10 rounded-xl py-3 px-5 text-2xl font-mono text-white focus:outline-none focus:border-primary"
                                        />
                                        <div className="absolute right-4 top-1/2 -translate-y-1/2 text-white/20 text-sm">Units</div>
                                    </div>
                                </div>
                            </div>

                            {/* Right column — Numeric keypad */}
                            <div className="w-[40%] bg-background-dark/30 p-5 flex flex-col justify-center">
                                {/* Display above keypad */}
                                <div className="mb-4 p-3 bg-background-dark rounded-xl border border-white/10 text-center">
                                    <span className="text-xs text-white/40 block mb-0.5">Keypad Entry</span>
                                    <div className="text-3xl font-bold tracking-widest text-primary">{remainingQty || '0'}</div>
                                </div>

                                {/* Keypad grid */}
                                <div className="grid grid-cols-3 gap-2">
                                    {['1','2','3','4','5','6','7','8','9'].map(k => (
                                        <button
                                            key={k}
                                            onClick={() => handleKeypad(k)}
                                            className="h-[52px] flex items-center justify-center text-xl font-semibold bg-slate-panel rounded-xl border border-white/5 hover:bg-white/5 active:bg-primary/30 transition-colors cursor-pointer text-white"
                                        >
                                            {k}
                                        </button>
                                    ))}
                                    <button
                                        onClick={() => handleKeypad('C')}
                                        className="h-[52px] flex items-center justify-center text-xl font-semibold bg-red-900/10 text-red-500 rounded-xl border border-red-800/30 hover:bg-red-900/20 active:bg-red-900/40 transition-colors cursor-pointer"
                                    >
                                        C
                                    </button>
                                    <button
                                        onClick={() => handleKeypad('0')}
                                        className="h-[52px] flex items-center justify-center text-xl font-semibold bg-slate-panel rounded-xl border border-white/5 hover:bg-white/5 active:bg-primary/30 transition-colors cursor-pointer text-white"
                                    >
                                        0
                                    </button>
                                    <button
                                        onClick={() => handleKeypad('backspace')}
                                        className="h-[52px] flex items-center justify-center bg-slate-panel rounded-xl border border-white/5 hover:bg-white/5 active:bg-primary/30 transition-colors cursor-pointer"
                                    >
                                        <span className="material-symbols-outlined text-xl text-white">backspace</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="px-5 py-3.5 bg-background-dark/80 border-t border-white/10 flex justify-end gap-3 flex-shrink-0">
                            <button
                                onClick={() => setShowSoldOut(false)}
                                className="px-8 py-3 border-2 border-white/20 rounded-xl text-sm font-bold uppercase tracking-wider hover:bg-white/5 transition-colors cursor-pointer text-white"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmSoldOut}
                                disabled={actionLoading}
                                className="px-8 py-3 bg-primary rounded-xl text-sm font-bold uppercase tracking-wider hover:brightness-110 transition-all shadow-lg shadow-primary/20 cursor-pointer text-white disabled:opacity-50"
                            >
                                {actionLoading ? 'Saving...' : 'Confirm Changes'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══════════════════════════════════════════ */}
            {/* ── ADD / EDIT ITEM MODAL ──                */}
            {/* ═══════════════════════════════════════════ */}
            {showCreateMenu && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                    <button
                        type="button"
                        aria-label="Close add menu"
                        className="absolute inset-0 bg-black/65 backdrop-blur-sm cursor-default"
                        onClick={() => setShowCreateMenu(false)}
                    />
                    <div className="relative w-full max-w-sm rounded-2xl border border-primary/20 bg-background-dark p-5 shadow-2xl">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-black uppercase tracking-[0.2em] text-primary">Create new</p>
                                <h2 className="mt-1 text-lg font-bold text-white">What do you want to add?</h2>
                            </div>
                            <button type="button" onClick={() => setShowCreateMenu(false)} className="flex size-9 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:text-white cursor-pointer">
                                <span className="material-symbols-outlined text-lg leading-none">close</span>
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            {canManageCategories && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCreateMenu(false);
                                        setCatForm({ name: '', description: '' });
                                        setShowAddCategory(true);
                                    }}
                                    className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] text-slate-300 transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-white cursor-pointer"
                                >
                                    <span className="material-symbols-outlined text-3xl leading-none text-primary">category</span>
                                    <span className="text-sm font-bold">Category</span>
                                </button>
                            )}
                            {canManageProducts && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCreateMenu(false);
                                        openAddItem();
                                    }}
                                    className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] text-slate-300 transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-white cursor-pointer"
                                >
                                    <span className="material-symbols-outlined text-3xl leading-none text-primary">restaurant_menu</span>
                                    <span className="text-sm font-bold">Menu Item</span>
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {showAddItem && (
                <div className="fixed inset-0 z-50 flex items-center justify-center">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddItem(false)} />
                    <div className="relative bg-background-dark border border-primary/20 rounded-2xl w-full max-w-3xl mx-4 animate-slide-in">
                        {/* Header */}
                        <div className="px-8 py-6 border-b border-primary/10 flex items-center justify-between">
                            <h2 className="text-xl font-bold text-white">{editingProduct ? 'Edit Item' : 'Add New Item'}</h2>
                            <button onClick={() => setShowAddItem(false)} className="size-10 rounded-xl border border-white/10 flex items-center justify-center hover:bg-white/5 cursor-pointer">
                                <span className="material-symbols-outlined text-white">close</span>
                            </button>
                        </div>
                        {/* Body — 2-column layout */}
                        <div className="px-8 py-6">
                            <div className="grid grid-cols-2 gap-6">
                                {/* Left column */}
                                <div className="space-y-5">
                                    {/* Name */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-2">Item Name *</label>
                                        <input
                                            type="text"
                                            value={itemForm.name}
                                            onChange={(e) => setItemForm(f => ({ ...f, name: e.target.value }))}
                                            placeholder="e.g. Grilled Wagyu Ribeye"
                                            className="w-full bg-slate-panel border border-primary/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50"
                                        />
                                    </div>
                                    {/* Internal / Display names */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-2">Internal Name (staff)</label>
                                        <input
                                            type="text"
                                            value={itemForm.internalName}
                                            onChange={(e) => setItemForm(f => ({ ...f, internalName: e.target.value }))}
                                            placeholder="Optional internal name"
                                            className="w-full bg-slate-panel border border-primary/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-2">Display Name (customer)</label>
                                        <input
                                            type="text"
                                            value={itemForm.displayName}
                                            onChange={(e) => setItemForm(f => ({ ...f, displayName: e.target.value }))}
                                            placeholder="Optional customer-facing name"
                                            className="w-full bg-slate-panel border border-primary/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50"
                                        />
                                    </div>
                                    {/* Category */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-2">Category *</label>
                                        <div ref={categoryDropdownRef} className="relative">
                                            <button
                                                type="button"
                                                onClick={() => setIsCategoryDropdownOpen(v => !v)}
                                                className={`w-full bg-slate-panel border border-primary/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer flex items-center justify-between transition-colors ${isCategoryDropdownOpen ? 'ring-2 ring-primary/50' : ''}`}
                                            >
                                                <span className={itemForm.categoryId ? 'text-white' : 'text-slate-500'}>
                                                    {itemForm.categoryId
                                                        ? (categories.find(c => String(c.id) === String(itemForm.categoryId))?.name || 'Select category')
                                                        : 'Select category'}
                                                </span>
                                                <span className={`material-symbols-outlined text-slate-500 transition-transform ${isCategoryDropdownOpen ? 'rotate-180' : ''}`}>
                                                    expand_more
                                                </span>
                                            </button>

                                            {isCategoryDropdownOpen && (
                                                <div className="absolute z-20 mt-2 w-full max-h-52 overflow-y-auto rounded-xl border border-primary/20 bg-background-dark shadow-2xl hide-scrollbar">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setItemForm(f => ({ ...f, categoryId: '' }));
                                                            setIsCategoryDropdownOpen(false);
                                                        }}
                                                        className={`w-full px-4 py-3 text-left text-sm transition-colors cursor-pointer ${!itemForm.categoryId ? 'bg-primary/15 text-primary' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                                                    >
                                                        Select category
                                                    </button>
                                                    {categories.map(c => {
                                                        const active = String(c.id) === String(itemForm.categoryId);
                                                        return (
                                                            <button
                                                                key={c.id}
                                                                type="button"
                                                                onClick={() => {
                                                                    setItemForm(f => ({ ...f, categoryId: String(c.id) }));
                                                                    setIsCategoryDropdownOpen(false);
                                                                }}
                                                                className={`w-full px-4 py-3 text-left text-sm transition-colors cursor-pointer flex items-center justify-between ${active ? 'bg-primary/15 text-primary' : 'text-white hover:bg-white/5'}`}
                                                            >
                                                                <span>{c.name}</span>
                                                                {active && <span className="material-symbols-outlined text-base">check</span>}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {/* Price */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-2">Price (VND) *</label>
                                        <input
                                            type="number"
                                            value={itemForm.price}
                                            onChange={(e) => setItemForm(f => ({ ...f, price: e.target.value }))}
                                            placeholder="e.g. 120000"
                                            className="w-full bg-slate-panel border border-primary/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50"
                                        />
                                    </div>
                                </div>
                                {/* Right column */}
                                <div className="space-y-5">
                                    {/* Description */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-2">Description</label>
                                        <textarea
                                            value={itemForm.description}
                                            onChange={(e) => setItemForm(f => ({ ...f, description: e.target.value }))}
                                            placeholder="Optional description..."
                                            rows={3}
                                            className="w-full bg-slate-panel border border-primary/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
                                        />
                                    </div>
                                    {/* Status */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-2">Status</label>
                                        <div className="flex gap-3">
                                            {[{ v: 'In Stock', l: 'Available', c: 'emerald' }, { v: 'Out of Stock', l: 'Sold Out', c: 'red' }, { v: 'Disabled', l: 'Unavailable', c: 'slate' }].map(s => (
                                                <button
                                                    key={s.v}
                                                    type="button"
                                                    onClick={() => setItemForm(f => ({ ...f, status: s.v }))}
                                                    className={`flex-1 py-3 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                                                        itemForm.status === s.v
                                                            ? s.c === 'emerald'
                                                                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                                                                : s.c === 'red'
                                                                    ? 'border-red-500 bg-red-500/15 text-red-400'
                                                                    : 'border-slate-500 bg-slate-500/15 text-slate-400'
                                                            : 'border-white/10 text-slate-400 hover:bg-white/5'
                                                    }`}
                                                >
                                                    {s.l}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    {/* Image Upload */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-400 mb-2">Image</label>
                                        <div
                                            onClick={() => document.getElementById('item-image-input').click()}
                                            className="w-full h-28 bg-slate-panel border-2 border-dashed border-primary/20 rounded-xl flex items-center justify-center cursor-pointer hover:border-primary/40 transition-colors overflow-hidden"
                                        >
                                            {imagePreview ? (
                                                <div className="relative w-full h-full">
                                                    <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); setImageFile(null); setImagePreview(''); }}
                                                        className="absolute top-2 right-2 size-7 bg-black/60 rounded-full flex items-center justify-center hover:bg-black/80 cursor-pointer"
                                                    >
                                                        <span className="material-symbols-outlined text-white text-sm">close</span>
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="text-center">
                                                    <span className="material-symbols-outlined text-3xl text-primary/40">add_photo_alternate</span>
                                                    <p className="text-xs text-slate-500 mt-1">Click to upload</p>
                                                </div>
                                            )}
                                        </div>
                                        <input
                                            id="item-image-input"
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                const file = e.target.files[0];
                                                if (file) {
                                                    setImageFile(file);
                                                    setImagePreview(URL.createObjectURL(file));
                                                }
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        {/* Footer */}
                        <div className="px-8 py-5 border-t border-primary/10 flex items-center gap-3">
                            {editingProduct && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAddItem(false);
                                        handleDeleteProduct(editingProduct);
                                    }}
                                    className="py-3.5 px-5 rounded-xl border border-red-500/30 bg-red-500/10 text-sm font-semibold text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer"
                                >
                                    Delete Item
                                </button>
                            )}
                            <button
                                onClick={() => setShowAddItem(false)}
                                className="flex-1 py-3.5 rounded-xl border border-white/10 text-sm font-semibold text-white hover:bg-white/5 transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveItem}
                                disabled={actionLoading}
                                className="flex-1 py-3.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-50"
                            >
                                {actionLoading ? 'Saving...' : editingProduct ? 'Update' : 'Create'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══════════════════════════════════════════ */}
            {/* ── ADD CATEGORY MODAL ──                   */}
            {/* ═══════════════════════════════════════════ */}
            {showAddCategory && (
                <div className="fixed inset-0 z-50 flex items-center justify-center">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddCategory(false)} />
                    <div className="relative bg-background-dark border border-primary/20 rounded-2xl w-full max-w-md mx-4 animate-slide-in">
                        <div className="px-8 py-6 border-b border-primary/10 flex items-center justify-between">
                            <h2 className="text-xl font-bold text-white">Add Category</h2>
                            <button onClick={() => setShowAddCategory(false)} className="size-10 rounded-xl border border-white/10 flex items-center justify-center hover:bg-white/5 cursor-pointer">
                                <span className="material-symbols-outlined text-white">close</span>
                            </button>
                        </div>
                        <div className="px-8 py-6 space-y-5">
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-2">Category Name *</label>
                                <input
                                    type="text"
                                    value={catForm.name}
                                    onChange={(e) => setCatForm(f => ({ ...f, name: e.target.value }))}
                                    placeholder="e.g. Appetizers"
                                    className="w-full bg-slate-panel border border-primary/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-2">Description</label>
                                <input
                                    type="text"
                                    value={catForm.description}
                                    onChange={(e) => setCatForm(f => ({ ...f, description: e.target.value }))}
                                    placeholder="Optional description..."
                                    className="w-full bg-slate-panel border border-primary/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50"
                                />
                            </div>
                        </div>
                        <div className="px-8 py-5 border-t border-primary/10 flex items-center gap-3">
                            <button
                                onClick={() => setShowAddCategory(false)}
                                className="flex-1 py-3.5 rounded-xl border border-white/10 text-sm font-semibold text-white hover:bg-white/5 transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveCategory}
                                disabled={actionLoading}
                                className="flex-1 py-3.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-50"
                            >
                                {actionLoading ? 'Creating...' : 'Create'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── CONFIRM DIALOG ─── */}
            {confirmDialog && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setConfirmDialog(null)} />
                    <div className="relative bg-background-dark border border-primary/20 rounded-2xl w-full max-w-sm mx-4 p-8 text-center animate-slide-in">
                        <div className="size-16 mx-auto mb-4 rounded-full bg-red-500/15 flex items-center justify-center">
                            <span className="material-symbols-outlined text-3xl text-red-400">warning</span>
                        </div>
                        <h3 className="text-lg font-bold text-white mb-2">{confirmDialog.title}</h3>
                        <p className="text-sm text-slate-400 mb-6">{confirmDialog.message}</p>
                        <div className="flex gap-3">
                            <button onClick={() => setConfirmDialog(null)} className="flex-1 py-3 rounded-xl border border-white/10 text-sm font-semibold text-white hover:bg-white/5 transition-colors cursor-pointer">
                                Cancel
                            </button>
                            <button onClick={confirmDialog.onConfirm} className="flex-1 py-3 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors cursor-pointer">
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── TOAST ─── */}
            {toast && (
                <div className={`fixed bottom-6 right-6 z-[70] px-6 py-3 rounded-xl shadow-2xl text-sm font-semibold animate-slide-in ${
                    toast.type === 'error' ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
                }`}>
                    {toast.message}
                </div>
            )}
        </div>
    );
};

export default Products;
