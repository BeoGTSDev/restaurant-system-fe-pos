import React, { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import RequirePermission from '../components/RequirePermission';

const Inventory = () => {
    const [data, setData] = useState({ ingredients: [], movements: [] });
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});
    const [error, setError] = useState('');
    const load = () => axiosClient.get('/inventory')
        .then(response => setData({
            ingredients: response?.ingredients || response?.data?.ingredients || [],
            movements: response?.movements || response?.data?.movements || []
        }))
        .catch(e => setError(e.response?.data?.message || 'Unable to load inventory.'));
    useEffect(load, []);
    const openNewIngredient = () => {
        setError('');
        setModal('new');
        setForm({ unit: 'kg', quantity: 0, reorderLevel: 0 });
    };
    const saveIngredient = async () => {
        setError('');
        try {
            await axiosClient.post('/inventory', form);
            setModal(null); setForm({}); load();
        } catch (e) {
            setError(e.response?.data?.message || 'Unable to create ingredient.');
        }
    };
    const saveMovement = async () => {
        setError('');
        try {
            await axiosClient.post(`/inventory/${modal.id}/movements`, form);
            setModal(null); setForm({}); load();
        } catch (e) {
            setError(e.response?.data?.message || 'Unable to update stock.');
        }
    };
    return <RequirePermission permission="manage_inventory"><div className="h-full overflow-auto p-6 lg:p-8">
        <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-primary">Supply management</p><h2 className="mt-2 text-3xl font-bold">Ingredient Inventory</h2></div><button onClick={openNewIngredient} className="rounded-xl bg-primary px-5 py-3 font-bold">Add Ingredient</button></div>
        {error && <p className="mt-4 text-red-400">{error}</p>}
        {!data.ingredients.length && <div className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-primary/30 bg-slate-panel/60 px-6 text-center">
            <span className="material-symbols-outlined text-6xl text-primary/60">inventory_2</span>
            <h3 className="mt-4 text-xl font-bold text-white">No ingredients in inventory</h3>
            <p className="mt-2 max-w-md text-sm text-slate-400">Menu items are finished dishes, so they are not copied here automatically. Add raw ingredients such as salmon, flour, cheese, wine or bottled drinks.</p>
            <button onClick={openNewIngredient} className="mt-5 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white">Create first ingredient</button>
        </div>}
        <div className="mt-6 grid grid-cols-1 gap-3 xl:grid-cols-2">{data.ingredients.map(i => {
            const low = Number(i.quantity) <= Number(i.reorderLevel);
            return <button key={i.id} onClick={() => {setModal(i);setForm({type:'in',quantity:'',reason:''})}} className={`flex items-center rounded-2xl border p-4 text-left ${low ? 'border-red-500/35 bg-red-500/5' : 'border-white/10 bg-slate-panel'}`}>
                <div className={`grid size-16 place-items-center rounded-xl text-2xl font-black ${low ? 'bg-red-500/15 text-red-400' : 'bg-primary/15 text-primary'}`}>{Number(i.quantity)}</div>
                <div className="ml-4 flex-1"><h3 className="font-bold text-white">{i.name}</h3><p className="text-xs text-slate-500">{i.supplier || 'No supplier'} · Reorder at {Number(i.reorderLevel)} {i.unit}</p></div><span className="font-bold text-slate-300">{i.unit}</span>
            </button>})}</div>
        {!!data.ingredients.length && <><h3 className="mt-8 text-lg font-bold">Recent stock movements</h3>
        <div className="mt-3 rounded-2xl border border-white/10 bg-slate-panel">{data.movements.length ? data.movements.map(m => <div key={m.id} className="grid grid-cols-5 border-b border-white/5 p-3 text-sm"><b>{m.ingredient?.name}</b><span className="uppercase text-primary">{m.type}</span><span>{Number(m.beforeQuantity)} → {Number(m.afterQuantity)} {m.ingredient?.unit}</span><span>{m.performer?.fullName || 'System'}</span><span className="text-slate-500">{m.reason}</span></div>) : <p className="p-6 text-center text-sm text-slate-500">No stock movements recorded yet.</p>}</div></>}
        {modal && <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setModal(null)}><div className="w-full max-w-md rounded-2xl border border-white/10 bg-background-dark p-6" onClick={e=>e.stopPropagation()}>
            <h3 className="text-xl font-bold">{modal === 'new' ? 'Add ingredient' : `Update ${modal.name}`}</h3>
            {modal === 'new' ? <div className="mt-4 grid gap-3"><input className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-white" placeholder="Ingredient name" onChange={e=>setForm({...form,name:e.target.value})}/><input className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-white" placeholder="Unit (kg, bottle, piece)" value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})}/><input className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-white" type="number" placeholder="Opening quantity" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})}/><input className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-white" type="number" placeholder="Reorder level" value={form.reorderLevel} onChange={e=>setForm({...form,reorderLevel:e.target.value})}/><input className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-white" placeholder="Supplier" onChange={e=>setForm({...form,supplier:e.target.value})}/></div>
            : <div className="mt-4 grid gap-3"><div className="grid grid-cols-3 gap-2">{['in','out','adjust'].map(t=><button key={t} onClick={()=>setForm({...form,type:t})} className={`rounded-lg py-2 uppercase ${form.type===t?'bg-primary':'bg-white/5'}`}>{t}</button>)}</div><input className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-white" type="number" placeholder={form.type==='adjust'?'New stock quantity':'Quantity'} value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})}/><input className="h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-white" placeholder="Reason" value={form.reason} onChange={e=>setForm({...form,reason:e.target.value})}/></div>}
            {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
            <div className="mt-5 flex gap-2"><button onClick={()=>setModal(null)} className="h-11 flex-1 rounded-xl border border-white/10">Cancel</button><button onClick={modal==='new'?saveIngredient:saveMovement} className="h-11 flex-1 rounded-xl bg-primary font-bold">Save</button></div>
        </div></div>}
    </div></RequirePermission>;
};
export default Inventory;
