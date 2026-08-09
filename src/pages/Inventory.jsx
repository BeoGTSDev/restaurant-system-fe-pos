// POS page: shows Inventory data and sends user actions through API helpers.
import React, { useEffect, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient';
import RequirePermission from '../components/RequirePermission';
import AppSelect from '../components/AppSelect';

const CATEGORY_ICONS = {
    Produce: 'nutrition',
    'Dairy & Cheese': 'grocery',
    Meat: 'kebab_dining',
    Seafood: 'set_meal',
    'Dry Goods': 'grain',
    'Sauces & Oils': 'water_drop',
    Beverages: 'local_cafe',
    Bar: 'local_bar',
    Other: 'inventory_2'
};

// Screen action: runs the number step. It reads page state, may call the backend, and updates the UI state.
const number = value => Number(value || 0);
// Screen action: turns input values into format quantity. It reads page state, may call the backend, and updates the UI state.
const formatQuantity = value => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

// Screen action: runs the inventory step. It reads page state, may call the backend, and updates the UI state.
const Inventory = () => {
    const [data, setData] = useState({ ingredients: [], movements: [] });
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [search, setSearch] = useState('');

    // Screen action: loads load data. It reads page state, may call the backend, and updates the UI state.
    const load = () => axiosClient.get('/inventory', { params: { refresh: Date.now() } })
        .then(response => setData({
            ingredients: response?.ingredients || response?.data?.ingredients || [],
            movements: response?.movements || response?.data?.movements || []
        }))
        .catch(e => setError(e.response?.data?.message || 'Unable to load inventory.'))
        .finally(() => setLoading(false));

    useEffect(() => { load(); }, []);

    const categories = useMemo(() => ['All', ...new Set(data.ingredients.map(item => item.category || 'Other'))], [data.ingredients]);
    const alerts = useMemo(() => data.ingredients
        .filter(item => number(item.quantity) <= Math.max(number(item.reorderLevel) * 1.5, number(item.reorderLevel) + 1))
        .sort((a, b) => (number(a.quantity) / Math.max(number(a.reorderLevel), 0.001)) - (number(b.quantity) / Math.max(number(b.reorderLevel), 0.001))), [data.ingredients]);
    const visibleIngredients = useMemo(() => {
        const query = search.trim().toLowerCase();
        return data.ingredients.filter(item => {
            const inCategory = selectedCategory === 'All' || (item.category || 'Other') === selectedCategory;
            const matches = !query || [item.name, item.supplier, item.category, item.unit].some(value => String(value || '').toLowerCase().includes(query));
            return inCategory && matches;
        });
    }, [data.ingredients, selectedCategory, search]);

    // Screen action: creates or starts open new ingredient. It reads page state, may call the backend, and updates the UI state.
    const openNewIngredient = () => {
        setError('');
        setModal('new');
        setForm({ unit: 'kg', quantity: 0, reorderLevel: 0, category: 'Produce' });
    };
    // Screen action: creates or starts open movement. It reads page state, may call the backend, and updates the UI state.
    const openMovement = (ingredient, reason = '') => {
        setError('');
        setModal(ingredient);
        setForm({ type: 'in', quantity: '', reason });
    };
    // Screen action: changes and saves save ingredient. It reads page state, may call the backend, and updates the UI state.
    const saveIngredient = async () => {
        setError('');
        try {
            await axiosClient.post('/inventory', form);
            setModal(null);
            setForm({});
            load();
        } catch (e) {
            setError(e.response?.data?.message || 'Unable to create ingredient.');
        }
    };
    // Screen action: changes and saves save movement. It reads page state, may call the backend, and updates the UI state.
    const saveMovement = async () => {
        setError('');
        try {
            await axiosClient.post(`/inventory/${modal.id}/movements`, form);
            setModal(null);
            setForm({});
            load();
        } catch (e) {
            setError(e.response?.data?.message || 'Unable to update stock.');
        }
    };

    if (loading) return <RequirePermission permission="manage_inventory"><div className="grid h-full place-items-center text-slate-400"><div className="flex items-center gap-3"><span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>Loading inventory...</div></div></RequirePermission>;

    return <RequirePermission permission="manage_inventory">
        <div className="inventory-page h-full overflow-auto bg-background-light p-5 lg:p-7">
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-primary">
                        <span className="material-symbols-outlined text-base">warehouse</span>Supply management
                    </div>
                    <h2 className="mt-1 text-3xl font-black tracking-tight text-white">Ingredient Inventory</h2>
                    <p className="mt-1 text-sm text-slate-500">Track stock, recipe usage and replenishment in one place.</p>
                </div>
                <button onClick={openNewIngredient} className="flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-lg shadow-primary/10 hover:brightness-110">
                    <span className="material-symbols-outlined text-xl">add</span>Add ingredient
                </button>
            </header>

            {error && !modal && <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}

            {!!data.ingredients.length && <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                    { label: 'Total ingredients', value: data.ingredients.length, icon: 'inventory_2', color: 'text-white' },
                    { label: 'Categories', value: Math.max(categories.length - 1, 0), icon: 'category', color: 'text-blue-300' },
                    { label: 'Stock alerts', value: alerts.length, icon: 'notification_important', color: alerts.length ? 'text-amber-300' : 'text-emerald-300' },
                    { label: 'Recipe links', value: data.ingredients.reduce((sum, item) => sum + (item.productLinks?.length || 0), 0), icon: 'restaurant_menu', color: 'text-primary' }
                ].map(card => <div key={card.label} className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-slate-panel p-4">
                    <span className={`material-symbols-outlined grid size-10 place-items-center rounded-xl bg-white/[.05] ${card.color}`}>{card.icon}</span>
                    <div><p className={`text-2xl font-black leading-none ${card.color}`}>{card.value}</p><p className="mt-1 text-xs text-slate-500">{card.label}</p></div>
                </div>)}
            </section>}

            {!data.ingredients.length ? <div className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-primary/40 bg-slate-panel px-6 text-center">
                <span className="material-symbols-outlined text-6xl text-primary/60">inventory_2</span>
                <h3 className="mt-4 text-xl font-bold text-white">No ingredients in inventory</h3>
                <p className="mt-2 max-w-md text-sm text-slate-400">Create raw ingredients and connect them to menu recipes.</p>
                <button onClick={openNewIngredient} className="mt-5 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white">Create first ingredient</button>
            </div> : <>
                <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
                    <main className="min-w-0">
                        <div className="rounded-2xl border border-primary/20 bg-slate-panel">
                            <div className="flex flex-wrap items-center gap-3 border-b border-white/[.07] p-3">
                                <label className="flex h-10 min-w-56 flex-1 items-center gap-2 rounded-xl border border-white/[.08] bg-black/15 px-3">
                                    <span className="material-symbols-outlined text-xl text-slate-500">search</span>
                                    <input value={search} onChange={e => setSearch(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-600" placeholder="Search ingredient, supplier or unit..." />
                                    {search && <button onClick={() => setSearch('')} className="material-symbols-outlined text-lg text-slate-500">close</button>}
                                </label>
                                <span className="whitespace-nowrap px-2 text-xs font-bold text-slate-500">{visibleIngredients.length} result{visibleIngredients.length === 1 ? '' : 's'}</span>
                            </div>
                            <div className="hide-scrollbar flex gap-1 overflow-x-auto border-b border-white/[.07] px-3 py-2">
                                {categories.map(category => {
                                    const count = category === 'All' ? data.ingredients.length : data.ingredients.filter(item => (item.category || 'Other') === category).length;
                                    return <button key={category} onClick={() => setSelectedCategory(category)} className={`flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-xs font-bold transition ${selectedCategory === category ? 'bg-primary text-white' : 'text-slate-400 hover:bg-white/[.05] hover:text-white'}`}>
                                        <span className="material-symbols-outlined text-base">{category === 'All' ? 'apps' : CATEGORY_ICONS[category] || CATEGORY_ICONS.Other}</span>{category}<span className={`rounded-md px-1.5 py-0.5 text-[9px] ${selectedCategory === category ? 'bg-black/20' : 'bg-white/[.05]'}`}>{count}</span>
                                    </button>;
                                })}
                            </div>

                            <div className="hidden grid-cols-[minmax(190px,1.2fr)_130px_120px_minmax(170px,1fr)_44px] gap-4 border-b border-white/[.06] px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-600 md:grid">
                                <span>Ingredient</span><span>On hand</span><span>Status</span><span>Recipe usage</span><span />
                            </div>
                            <div className="divide-y divide-white/[.055]">
                                {visibleIngredients.map(item => {
                                    const low = number(item.quantity) <= number(item.reorderLevel);
                                    const near = !low && alerts.some(alert => alert.id === item.id);
                                    return <button key={item.id} onClick={() => openMovement(item)} className="grid w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[.025] md:grid-cols-[minmax(190px,1.2fr)_130px_120px_minmax(170px,1fr)_44px] md:gap-4">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="material-symbols-outlined grid size-10 shrink-0 place-items-center rounded-xl bg-white/[.045] text-xl text-slate-400">{CATEGORY_ICONS[item.category] || CATEGORY_ICONS.Other}</span>
                                            <div className="min-w-0"><h3 className="truncate text-sm font-bold text-white">{item.name}</h3><p className="truncate text-[11px] text-slate-500">{item.category || 'Other'} · {item.supplier || 'No supplier'}</p></div>
                                        </div>
                                        <div><span className={`text-xl font-black ${low ? 'text-red-400' : near ? 'text-amber-300' : 'text-white'}`}>{formatQuantity(item.quantity)}</span><span className="ml-1 text-xs font-bold text-slate-500">{item.unit}</span><p className="text-[10px] text-slate-600">Reorder at {formatQuantity(item.reorderLevel)}</p></div>
                                        <div><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${low ? 'bg-red-500/10 text-red-400' : near ? 'bg-amber-500/10 text-amber-300' : 'bg-emerald-500/10 text-emerald-400'}`}><span className="size-1.5 rounded-full bg-current" />{low ? 'Low stock' : near ? 'Reorder soon' : 'Healthy'}</span></div>
                                        <div className="min-w-0"><p className="text-xs font-bold text-slate-300">{item.productLinks?.length || 0} menu item{item.productLinks?.length === 1 ? '' : 's'}</p><p className="truncate text-[10px] text-slate-600">{item.productLinks?.length ? item.productLinks.slice(0, 3).map(link => link.product?.displayName || link.product?.name).join(', ') : 'No recipe linked'}</p></div>
                                        <span className="material-symbols-outlined text-xl text-slate-600">chevron_right</span>
                                    </button>;
                                })}
                                {!visibleIngredients.length && <div className="py-14 text-center"><span className="material-symbols-outlined text-4xl text-slate-700">search_off</span><p className="mt-2 text-sm font-bold text-slate-400">No matching ingredients</p><button onClick={() => { setSearch(''); setSelectedCategory('All'); }} className="mt-2 text-xs font-bold text-primary">Clear filters</button></div>}
                            </div>
                        </div>
                    </main>

                    <aside className="h-fit overflow-hidden rounded-2xl border border-primary/20 bg-slate-panel xl:sticky xl:top-0">
                        <div className="flex items-start justify-between border-b border-white/[.07] p-4">
                            <div><div className="flex items-center gap-2"><span className={`material-symbols-outlined ${alerts.length ? 'text-amber-400' : 'text-emerald-400'}`}>notification_important</span><h3 className="font-black text-white">Stock alerts</h3></div><p className="mt-1 text-[11px] text-slate-500">Items requiring attention</p></div>
                            <span className={`grid size-7 place-items-center rounded-lg text-xs font-black ${alerts.length ? 'bg-amber-500/10 text-amber-300' : 'bg-emerald-500/10 text-emerald-300'}`}>{alerts.length}</span>
                        </div>
                        <div className="max-h-[570px] overflow-y-auto p-2">
                            {alerts.length ? alerts.map(item => {
                                const low = number(item.quantity) <= number(item.reorderLevel);
                                return <button key={item.id} onClick={() => openMovement(item, 'Restock')} className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-white/[.035]">
                                    <span className={`material-symbols-outlined grid size-9 shrink-0 place-items-center rounded-xl ${low ? 'bg-red-500/10 text-red-400' : 'bg-amber-500/10 text-amber-300'}`}>{low ? 'error' : 'warning'}</span>
                                    <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-white">{item.name}</p><p className="text-[10px] text-slate-600">Minimum {formatQuantity(item.reorderLevel)} {item.unit}</p></div>
                                    <div className={`text-right text-base font-black ${low ? 'text-red-400' : 'text-amber-300'}`}>{formatQuantity(item.quantity)}<p className="text-[9px] font-bold text-slate-600">{item.unit}</p></div>
                                </button>;
                            }) : <div className="px-5 py-12 text-center"><span className="material-symbols-outlined grid size-14 place-items-center rounded-full bg-emerald-500/10 text-3xl text-emerald-400 mx-auto">check_circle</span><p className="mt-3 text-sm font-bold text-white">Everything looks good</p><p className="mt-1 text-xs leading-5 text-slate-500">No ingredients are near their reorder level.</p></div>}
                        </div>
                    </aside>
                </div>

                <section className="mt-5 overflow-hidden rounded-2xl border border-primary/20 bg-slate-panel">
                    <div className="flex items-center justify-between border-b border-white/[.07] px-4 py-3"><div><h3 className="text-sm font-black text-white">Recent stock movements</h3><p className="mt-0.5 text-[10px] text-slate-500">Latest inventory changes and responsible staff</p></div><span className="material-symbols-outlined text-slate-600">history</span></div>
                    {data.movements.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-xs"><thead className="text-[9px] uppercase tracking-wider text-slate-600"><tr><th className="px-4 py-2">Ingredient</th><th>Operation</th><th>Stock change</th><th>Performed by</th><th className="pr-4">Reason</th></tr></thead><tbody className="divide-y divide-white/[.05]">{data.movements.map(m => <tr key={m.id} className="text-slate-400"><td className="px-4 py-3 font-bold text-white">{m.ingredient?.name}</td><td><span className="rounded-md bg-primary/10 px-2 py-1 text-[9px] font-black uppercase text-primary">{m.type}</span></td><td>{formatQuantity(m.beforeQuantity)} <span className="mx-1 text-slate-700">→</span> <b className="text-slate-200">{formatQuantity(m.afterQuantity)} {m.ingredient?.unit}</b></td><td>{m.performer?.fullName || 'System'}</td><td className="max-w-52 truncate pr-4 text-slate-500">{m.reason || '—'}</td></tr>)}</tbody></table></div> : <p className="p-8 text-center text-sm text-slate-500">No stock movements recorded yet.</p>}
                </section>
            </>}

            {modal && <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={() => setModal(null)}>
                <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-primary/30 bg-slate-panel shadow-2xl" onClick={event => event.stopPropagation()}>
                    <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4"><div><p className="text-[10px] font-bold uppercase tracking-wider text-primary">{modal === 'new' ? 'Inventory setup' : 'Stock operation'}</p><h3 className="mt-1 text-xl font-black text-white">{modal === 'new' ? 'Add ingredient' : modal.name}</h3></div><button onClick={() => setModal(null)} className="material-symbols-outlined grid size-9 place-items-center rounded-xl text-slate-500 hover:bg-white/5 hover:text-white">close</button></div>
                    <div className="p-5">
                        {modal === 'new' ? <div className="grid gap-3 sm:grid-cols-2">
                            <label className="sm:col-span-2"><FieldLabel text="Ingredient name" /><input className="field" placeholder="e.g. Atlantic Salmon" onChange={e => setForm({ ...form, name: e.target.value })} /></label>
                            <label><FieldLabel text="Category" /><AppSelect value={form.category} onChange={value => setForm({ ...form, category: value })} options={Object.keys(CATEGORY_ICONS)} icon="category" /></label>
                            <label><FieldLabel text="Unit" /><input className="field" placeholder="kg, bottle, piece" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} /></label>
                            <label><FieldLabel text="Opening quantity" /><input className="field" type="number" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} /></label>
                            <label><FieldLabel text="Reorder level" /><input className="field" type="number" value={form.reorderLevel} onChange={e => setForm({ ...form, reorderLevel: e.target.value })} /></label>
                            <label className="sm:col-span-2"><FieldLabel text="Supplier" /><input className="field" placeholder="Supplier name" onChange={e => setForm({ ...form, supplier: e.target.value })} /></label>
                        </div> : <div className="grid gap-4">
                            <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[.07] bg-black/10 p-3"><div><p className="text-[9px] font-bold uppercase text-slate-600">Current stock</p><p className="mt-1 text-xl font-black text-white">{formatQuantity(modal.quantity)} <span className="text-xs text-slate-500">{modal.unit}</span></p></div><div><p className="text-[9px] font-bold uppercase text-slate-600">Reorder level</p><p className="mt-1 text-xl font-black text-white">{formatQuantity(modal.reorderLevel)} <span className="text-xs text-slate-500">{modal.unit}</span></p></div></div>
                            <div className="max-h-36 overflow-y-auto rounded-xl border border-white/[.07] bg-black/10 p-3"><p className="mb-2 text-[9px] font-black uppercase tracking-wider text-primary">Linked recipes ({modal.productLinks?.length || 0})</p>{modal.productLinks?.length ? modal.productLinks.map(link => <div key={link.id} className="flex justify-between gap-3 border-t border-white/[.05] py-2 text-xs"><span className="text-slate-300">{link.product?.displayName || link.product?.name}</span><b className="whitespace-nowrap text-white">{formatQuantity(link.quantityPerServing)} {link.unit} / serving</b></div>) : <p className="text-xs text-slate-500">Not linked to a menu item.</p>}</div>
                            <div className="grid grid-cols-3 gap-2">{['in', 'out', 'adjust'].map(type => <button key={type} onClick={() => setForm({ ...form, type })} className={`h-10 rounded-xl text-xs font-black uppercase ${form.type === type ? 'bg-primary text-white' : 'bg-white/[.05] text-slate-500 hover:text-white'}`}>{type === 'in' ? 'Stock in' : type === 'out' ? 'Stock out' : 'Adjust'}</button>)}</div>
                            <label><FieldLabel text={form.type === 'adjust' ? 'New stock quantity' : 'Quantity'} /><input className="field" type="number" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} /></label>
                            <label><FieldLabel text="Reason" /><input className="field" placeholder="Enter operation reason" value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} /></label>
                        </div>}
                        {error && <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
                    </div>
                    <div className="flex gap-2 border-t border-white/[.07] px-5 py-4"><button onClick={() => setModal(null)} className="h-11 flex-1 rounded-xl border border-white/10 text-sm font-bold text-slate-300">Cancel</button><button onClick={modal === 'new' ? saveIngredient : saveMovement} className="h-11 flex-1 rounded-xl bg-primary text-sm font-bold text-white">{modal === 'new' ? 'Create ingredient' : 'Save movement'}</button></div>
                </div>
            </div>}
        </div>
    </RequirePermission>;
};

// Screen action: runs the field label step. It reads page state, may call the backend, and updates the UI state.
const FieldLabel = ({ text }) => <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-500">{text}</span>;

export default Inventory;
