import React, { useEffect, useState } from 'react';
import staffApi from '../api/staffApi';
import roleApi from '../api/roleApi';
import RequirePermission from '../components/RequirePermission';

const Staff = () => {
    const [users, setUsers] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState({ fullName: '', email: '', staffCode: '', pin: '', roleId: '' });
    const [error, setError] = useState(null);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const [usersRes, rolesRes] = await Promise.all([
                staffApi.getAll(),
                roleApi.getAll(),
            ]);
            if (usersRes?.data) setUsers(usersRes.data);
            if (rolesRes?.data) setRoles(rolesRes.data);
        } catch (err) {
            console.error(err);
            setError(err.message || 'Failed to fetch users');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const handleCreate = async (e) => {
        e.preventDefault();
        setError(null);
        setNotice('');
        setSaving(true);
        try {
            const payload = {
                fullName: form.fullName.trim(),
                email: form.email.trim(),
                staffCode: form.staffCode.trim(),
                roleId: Number(form.roleId),
            };
            if (form.pin) payload.pin = form.pin;
            if (editingId) {
                await staffApi.update(editingId, payload);
            } else {
                await staffApi.create(payload);
            }
            setShowForm(false);
            setForm({ fullName: '', email: '', staffCode: '', pin: '', roleId: '' });
            setEditingId(null);
            await fetchUsers();
            setNotice(editingId ? 'Staff updated successfully.' : 'Staff created successfully.');
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || err.message || 'Create failed');
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (user) => {
        setEditingId(user.id);
        setForm({
            fullName: user.fullName || '',
            email: user.email || '',
            staffCode: user.staffCode || '',
            pin: '',
            roleId: user.roleId ? String(user.roleId) : '',
        });
        setShowForm(true);
    };

    const handleToggleActive = async (user) => {
        try {
            await staffApi.update(user.id, { isActive: !user.isActive });
            fetchUsers();
        } catch (err) {
            console.error(err);
            setError('Failed to update user');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this user?')) return;
        try {
            await staffApi.remove(id);
            fetchUsers();
        } catch (err) {
            console.error(err);
            setError('Delete failed');
        }
    };

    return (
        <div className="p-6">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-white">Staff Management</h2>
                <button
                    onClick={() => {
                        setEditingId(null);
                        setForm({ fullName: '', email: '', staffCode: '', pin: '', roleId: '' });
                        setShowForm(true);
                    }}
                    className="bg-primary px-4 py-2 rounded text-white"
                >
                    Add New Staff
                </button>
            </div>
            {notice && <div className="mb-4 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-400">{notice}</div>}
            {!showForm && error && <div className="mb-4 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div>}

            {showForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setShowForm(false)}>
                <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-background-dark p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
                    <div className="mb-5 flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-primary">Staff account</p><h3 className="text-xl font-bold text-white">{editingId ? 'Edit Staff' : 'Create Staff'}</h3></div><button onClick={() => setShowForm(false)} className="grid size-9 place-items-center rounded-lg bg-white/5"><span className="material-symbols-outlined">close</span></button></div>
                    <form onSubmit={handleCreate} className="space-y-3">
                        <div>
                            <label className="text-sm text-slate-300">Full name</label>
                            <input name="fullName" value={form.fullName} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-background-dark border border-primary/10" />
                        </div>
                        <div>
                            <label className="text-sm text-slate-300">Email</label>
                            <input name="email" value={form.email} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-background-dark border border-primary/10" />
                        </div>
                        <div>
                            <label className="text-sm text-slate-300">Staff code</label>
                            <input name="staffCode" value={form.staffCode} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-background-dark border border-primary/10" />
                        </div>
                        <div>
                            <label className="text-sm text-slate-300">4-digit PIN</label>
                            <input name="pin" value={form.pin} onChange={handleChange} inputMode="numeric" maxLength={4} type="password" className="w-full mt-1 p-2 rounded bg-background-dark border border-primary/10" />
                        </div>
                        <div>
                            <label className="text-sm text-slate-300">Role</label>
                            <select
                                name="roleId"
                                value={form.roleId}
                                onChange={handleChange}
                                required
                                className="w-full mt-1 p-2 rounded bg-background-dark border border-primary/10 text-white"
                            >
                                <option value="">Select a role</option>
                                {roles.map(role => (
                                    <option key={role.id} value={role.id}>{role.label || role.name}</option>
                                ))}
                            </select>
                        </div>
                        {error && <div className="text-sm text-red-400">{error}</div>}
                        <div className="flex gap-3">
                            <button disabled={saving} type="submit" className="bg-emerald-600 px-4 py-2 rounded text-white disabled:opacity-40">{saving ? 'Saving...' : editingId ? 'Save' : 'Create'}</button>
                            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded border border-primary/10 text-slate-300">Cancel</button>
                        </div>
                    </form>
                </div>
                </div>
            )}

            <div className="bg-slate-panel rounded-lg p-4">
                {loading ? (
                    <div className="text-slate-400">Loading...</div>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-slate-400">
                                <th className="py-2">Name</th>
                                <th>Email</th>
                                <th>Staff Code</th>
                                <th>Role</th>
                                <th>Current Shift</th>
                                <th>Active</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users && users.length ? users.map((u) => (
                                <tr key={u.id} className="border-t border-primary/8">
                                    <td className="py-3 text-white">{u.fullName}</td>
                                    <td className="text-slate-300">{u.email}</td>
                                    <td className="text-slate-300">{u.staffCode || '-'}</td>
                                    <td className="text-slate-300">{u.role?.label || u.role?.name || 'Not assigned'}</td>
                                    <td className="text-slate-300">{u.shifts?.[0] ? (
                                        <div>
                                            <span className="text-emerald-400 font-semibold">{u.shifts[0].shiftName || 'Active'}</span>
                                            <div className="text-[10px] text-slate-500">{u.shifts[0].position || 'Staff'} · {u.shifts[0].area || 'Unassigned'}</div>
                                        </div>
                                    ) : <span className="text-slate-500">Off shift</span>}</td>
                                    <td className="text-slate-300">{
                                        <button type="button" onClick={() => handleToggleActive(u)} aria-pressed={!!u.isActive} className="inline-flex items-center gap-2">
                                            <span className={`relative h-6 w-11 rounded-full transition-colors ${u.isActive ? 'bg-emerald-500' : 'bg-slate-600'}`}><span className={`absolute top-1 size-4 rounded-full bg-white transition-all ${u.isActive ? 'left-6' : 'left-1'}`} /></span>
                                            <span className={`text-xs font-bold ${u.isActive ? 'text-emerald-400' : 'text-slate-500'}`}>{u.isActive ? 'Active' : 'Inactive'}</span>
                                        </button>
                                    }</td>
                                    <td className="text-slate-300">
                                        <div className="flex gap-2">
                                            <button onClick={() => handleEdit(u)} className="px-2 py-1 rounded border text-sm">Edit</button>
                                            <button onClick={() => handleDelete(u.id)} className="px-2 py-1 rounded border text-sm text-rose-400">Delete</button>
                                        </div>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={7} className="py-6 text-slate-400">No staff found</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

export default function StaffPage() {
    return (
        <RequirePermission permission="manage_users">
            <Staff />
        </RequirePermission>
    );
}
