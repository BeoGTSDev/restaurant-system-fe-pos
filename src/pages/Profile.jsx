// POS page: shows Profile data and sends user actions through API helpers.
import React, { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({ currentPin: '', newPin: '', confirmPin: '' });
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { axiosClient.get('/users/me').then(response => setUser(response.data)); }, []);
  // This screen step handles change pin, uses current page data, and updates the UI or backend result.
  const changePin = async () => {
    if (!/^\d{4}$/.test(form.currentPin) || !/^\d{4}$/.test(form.newPin) || form.newPin !== form.confirmPin) return setMessage({ error: true, text: 'Enter the current PIN and matching new 4-digit PIN.' });
    setBusy(true);
    try {
      await axiosClient.patch('/users/me/pin', { currentPin: form.currentPin, newPin: form.newPin });
      setForm({ currentPin: '', newPin: '', confirmPin: '' });
      setMessage({ text: 'Your login PIN has been changed.' });
    } catch (error) { setMessage({ error: true, text: error.response?.data?.message || 'Could not change PIN.' }); }
    finally { setBusy(false); }
  };
  return <div className="h-full overflow-y-auto p-6 lg:p-8"><p className="text-xs font-black uppercase tracking-[.2em] text-primary">Account</p><h2 className="mt-2 text-3xl font-black text-white">My Profile</h2>
    <div className="mt-7 grid max-w-4xl gap-6 md:grid-cols-[1fr_1.1fr]">
      <section className="rounded-2xl border border-white/10 bg-slate-panel p-6"><div className="grid size-16 place-items-center rounded-full bg-primary/15 text-2xl font-black text-primary">{user?.fullName?.slice(0,2).toUpperCase() || '—'}</div><h3 className="mt-5 text-2xl font-black text-white">{user?.fullName || 'Loading...'}</h3><p className="mt-1 text-sm text-slate-500">{user?.role?.label || user?.role?.name}</p><div className="mt-6 space-y-3 text-sm"><Info label="Email" value={user?.email} /><Info label="Staff code" value={user?.staffCode || 'Admin account'} /><Info label="Account status" value={user?.isActive ? 'Active' : 'Inactive'} /></div></section>
      <section className="rounded-2xl border border-white/10 bg-slate-panel p-6"><p className="text-[10px] font-black uppercase tracking-wider text-primary">Security</p><h3 className="mt-1 text-xl font-black text-white">Change 4-digit PIN</h3><p className="mt-1 text-xs text-slate-500">Only your login PIN can be changed here. Account role and access remain read-only.</p>{message && <div className={`mt-4 rounded-xl border p-3 text-sm ${message.error?'border-red-500/25 bg-red-500/10 text-red-300':'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'}`}>{message.text}</div>}<div className="mt-5 space-y-3"><PinField label="Current PIN" value={form.currentPin} onChange={currentPin => setForm({...form,currentPin})} /><PinField label="New PIN" value={form.newPin} onChange={newPin => setForm({...form,newPin})} /><PinField label="Confirm new PIN" value={form.confirmPin} onChange={confirmPin => setForm({...form,confirmPin})} /></div><button disabled={busy} onClick={changePin} className="mt-5 h-11 w-full rounded-xl bg-primary text-sm font-black text-white disabled:opacity-40">{busy?'Updating...':'Change PIN'}</button></section>
    </div>
  </div>;
}
const Info = ({ label, value }) => <div className="flex justify-between border-b border-white/[.06] pb-3"><span className="text-slate-500">{label}</span><b className="text-white">{value || '—'}</b></div>;
const PinField = ({ label, value, onChange }) => <label className="block text-[10px] font-bold uppercase text-slate-500">{label}<input type="password" inputMode="numeric" maxLength="4" value={value} onChange={event => onChange(event.target.value.replace(/\D/g,'').slice(0,4))} className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-background-dark px-4 text-center text-xl tracking-[.5em] text-white outline-none focus:border-primary" placeholder="••••" /></label>;
