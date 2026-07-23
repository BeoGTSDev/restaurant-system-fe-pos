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
        try {
            if (editingId) {
                await staffApi.update(editingId, form);
            } else {
                await staffApi.create(form);
            }
            setShowForm(false);
            setForm({ fullName: '', email: '', staffCode: '', pin: '', roleId: '' });
            setEditingId(null);
            fetchUsers();
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || err.message || 'Create failed');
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

            {showForm && (
                <div className="mb-6 p-4 bg-slate-panel rounded-lg">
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
                            <button type="submit" className="bg-emerald-600 px-4 py-2 rounded text-white">{editingId ? 'Save' : 'Create'}</button>
                            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded border border-primary/10 text-slate-300">Cancel</button>
                        </div>
                    </form>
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
                                    <td className="text-slate-300">{
                                        <label className="inline-flex items-center gap-2">
                                            <input type="checkbox" checked={!!u.isActive} onChange={() => handleToggleActive(u)} />
                                            <span className="text-sm">{u.isActive ? 'Active' : 'Inactive'}</span>
                                        </label>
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
                                    <td colSpan={6} className="py-6 text-slate-400">No staff found</td>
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
