// POS page: shows Staff data and sends user actions through API helpers.
import React, { useEffect, useMemo, useState } from 'react';
import staffApi from '../api/staffApi';
import roleApi from '../api/roleApi';
import RequirePermission from '../components/RequirePermission';
import AppSelect from '../components/AppSelect';

const PAGE_SIZE = 10;
const emptyForm = { fullName: '', email: '', staffCode: '', pin: '', roleId: '' };

// This screen step handles email from name, uses current page data, and updates the UI or backend result.
const emailFromName = name => {
    const slug = String(name || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '');
    return slug ? `${slug}@rms.com` : '';
};

// This screen step handles role name, uses current page data, and updates the UI or backend result.
const roleName = user => user.role?.label || user.role?.name || 'Not assigned';

// This screen step handles staff, uses current page data, and updates the UI or backend result.
const Staff = () => {
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
    const isAdmin = String(currentUser.role || '').toLowerCase() === 'admin';
    const [users, setUsers] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [emailTouched, setEmailTouched] = useState(false);
    const [error, setError] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');
    const [page, setPage] = useState(1);
    const [query, setQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [contextMenu, setContextMenu] = useState(null);
    const [togglingId, setTogglingId] = useState(null);

    // This screen step handles fetch users, uses current page data, and updates the UI or backend result.
    const fetchUsers = async () => {
        setLoading(true);
        try {
            const [usersRes, rolesRes] = await Promise.all([staffApi.getAll(), roleApi.getAll()]);
            setUsers((usersRes?.data || []).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
            setRoles(rolesRes?.data || []);
        } catch (requestError) {
            setError(requestError.response?.data?.message || requestError.message || 'Failed to fetch staff.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchUsers(); }, []);
    useEffect(() => {
        if (!notice) return undefined;
        const timer = setTimeout(() => setNotice(''), 4000);
        return () => clearTimeout(timer);
    }, [notice]);
    useEffect(() => {
        // This screen step handles close menu, uses current page data, and updates the UI or backend result.
        const closeMenu = () => setContextMenu(null);
        window.addEventListener('click', closeMenu);
        window.addEventListener('scroll', closeMenu, true);
        return () => {
            window.removeEventListener('click', closeMenu);
            window.removeEventListener('scroll', closeMenu, true);
        };
    }, []);

    // This screen step handles login as, uses current page data, and updates the UI or backend result.
    const loginAs = async user => {
        if (!isAdmin || user.role?.name === 'Admin') return;
        try {
            const response = await staffApi.impersonate(user.id);
            sessionStorage.setItem('admin-original-session', JSON.stringify({
                token: sessionStorage.getItem('token'),
                user: localStorage.getItem('user'),
                permissions: localStorage.getItem('permissions')
            }));
            sessionStorage.setItem('token', response.token);
            localStorage.setItem('user', JSON.stringify(response.user));
            localStorage.setItem('permissions', JSON.stringify(response.user.permissions || []));
            window.location.hash = '#/';
            window.location.reload();
        } catch (requestError) {
            setContextMenu(null);
            setError(requestError.response?.data?.message || 'Could not log in to this account.');
        }
    };

    const roleKeyOf = user => (user.roleId && roles.some(role => Number(role.id) === Number(user.roleId))) ? String(user.roleId) : 'unassigned';

    // One entry per role that has staff, plus a "Not assigned" entry, used for the filter chips.
    const roleChips = useMemo(() => {
        const chips = roles
            .map(role => ({ key: String(role.id), label: role.label || role.name, count: users.filter(user => Number(user.roleId) === Number(role.id)).length }))
            .filter(chip => chip.count);
        const unassigned = users.filter(user => roleKeyOf(user) === 'unassigned').length;
        if (unassigned) chips.push({ key: 'unassigned', label: 'Not assigned', count: unassigned });
        return chips;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [roles, users]);

    // Staff after the role filter and search, ordered by role and then by name.
    const visibleUsers = useMemo(() => {
        const text = query.trim().toLowerCase();
        const roleOrder = new Map(roleChips.map((chip, index) => [chip.key, index]));
        return users
            .filter(user => roleFilter === 'all' || roleKeyOf(user) === roleFilter)
            .filter(user => !text || [user.fullName, user.email, user.staffCode].some(value => String(value || '').toLowerCase().includes(text)))
            .sort((a, b) => (roleOrder.get(roleKeyOf(a)) ?? 99) - (roleOrder.get(roleKeyOf(b)) ?? 99) || String(a.fullName).localeCompare(String(b.fullName)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [users, roleChips, roleFilter, query]);

    const totalPages = Math.max(1, Math.ceil(visibleUsers.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pageUsers = visibleUsers.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
    const activeCount = users.filter(user => user.isActive).length;

    // This screen step handles open create, uses current page data, and updates the UI or backend result.
    const openCreate = async () => {
        setError('');
        setNotice('');
        setEditingId(null);
        setEmailTouched(false);
        setForm(emptyForm);
        setShowForm(true);
        try {
            const response = await staffApi.getNextCode();
            setForm(current => ({ ...current, staffCode: response?.data?.staffCode || '' }));
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Could not generate the next staff code.');
        }
    };

    // This screen step handles handle change, uses current page data, and updates the UI or backend result.
    const handleChange = event => {
        const { name, value } = event.target;
        if (name === 'fullName') {
            setForm(current => ({ ...current, fullName: value, email: emailTouched ? current.email : emailFromName(value) }));
            return;
        }
        if (name === 'email') setEmailTouched(true);
        const normalized = name === 'pin' ? value.replace(/\D/g, '').slice(0, 4) : value;
        setForm(current => ({ ...current, [name]: normalized }));
    };

    // This screen step handles handle save, uses current page data, and updates the UI or backend result.
    const handleSave = async event => {
        event.preventDefault();
        setError('');
        setNotice('');
        if (!form.fullName.trim() || !form.email.trim() || !form.staffCode.trim() || !form.roleId) {
            setError('Name, email, staff code and role are required.');
            return;
        }
        if (!editingId && !/^\d{4}$/.test(form.pin)) {
            setError('A 4-digit PIN is required.');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                fullName: form.fullName.trim(),
                email: form.email.trim().toLowerCase(),
                staffCode: form.staffCode.trim(),
                roleId: Number(form.roleId)
            };
            if (form.pin) payload.pin = form.pin;
            editingId ? await staffApi.update(editingId, payload) : await staffApi.create(payload);
            const wasEditing = Boolean(editingId);
            setShowForm(false);
            setEditingId(null);
            setForm(emptyForm);
            await fetchUsers();
            setNotice(wasEditing ? 'Staff details updated.' : 'New staff account created.');
        } catch (requestError) {
            setError(requestError.response?.data?.message || requestError.message || 'Could not save staff.');
        } finally {
            setSaving(false);
        }
    };

    // This screen step handles handle edit, uses current page data, and updates the UI or backend result.
    const handleEdit = user => {
        setContextMenu(null);
        setError('');
        setEditingId(user.id);
        setEmailTouched(true);
        setForm({
            fullName: user.fullName || '',
            email: user.email || '',
            staffCode: user.staffCode || '',
            pin: '',
            roleId: user.roleId ? String(user.roleId) : ''
        });
        setShowForm(true);
    };

    // This screen step handles handle toggle active, uses current page data, and updates the UI or backend result.
    const handleToggleActive = async user => {
        if (togglingId) return;
        setTogglingId(user.id);
        setError('');
        const nextValue = !user.isActive;
        setUsers(current => current.map(item => item.id === user.id ? { ...item, isActive: nextValue } : item));
        try {
            const response = await staffApi.setActive(user.id, nextValue);
            const savedValue = Boolean(response?.data?.isActive);
            setUsers(current => current.map(item => item.id === user.id ? { ...item, isActive: savedValue } : item));
            setNotice(`${user.fullName} is now ${nextValue ? 'active' : 'inactive'}.`);
        } catch (requestError) {
            setUsers(current => current.map(item => item.id === user.id ? { ...item, isActive: !nextValue } : item));
            setError(requestError.response?.data?.message || 'Could not update staff status.');
        } finally {
            setTogglingId(null);
        }
    };

    // This screen step handles handle delete, uses current page data, and updates the UI or backend result.
    const handleDelete = async user => {
        setContextMenu(null);
        if (!window.confirm(`Delete ${user.fullName}?\n\nSomeone with work history is deactivated instead, so past receipts keep their name.`)) return;
        setError('');
        try {
            const response = await staffApi.remove(user.id);
            if (response?.archived) {
                setUsers(current => current.map(item => item.id === user.id ? { ...item, isActive: false } : item));
                setNotice(`${user.fullName} has work history, so the account was deactivated.`);
                return;
            }
            setUsers(current => current.filter(item => item.id !== user.id));
            setNotice(`${user.fullName} was deleted.`);
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Could not delete this staff account.');
        }
    };

    // This screen step handles show context menu, uses current page data, and updates the UI or backend result.
    const showContextMenu = (event, user) => {
        event.preventDefault();
        const width = 180;
        const height = isAdmin && user.role?.name !== 'Admin' ? 164 : 122;
        setContextMenu({
            user,
            x: Math.min(event.clientX, window.innerWidth - width - 12),
            y: Math.min(event.clientY, window.innerHeight - height - 12)
        });
    };

    return <div className="staff-management-page h-full overflow-auto bg-background-light p-5 lg:p-7">
        <header className="flex flex-wrap items-center justify-between gap-4">
            <div><h2 className="text-3xl font-black tracking-tight text-white">Staff Management</h2><p className="mt-1 text-sm text-slate-500">{users.length} staff · {activeCount} active</p></div>
            <button onClick={openCreate} className="flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-lg shadow-primary/10 hover:brightness-110">Add staff</button>
        </header>

        {notice && <div role="status" className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300"><span>{notice}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice('')} className="text-xs font-bold underline">Dismiss</button></div>}
        {!showForm && error && <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">{error}</div>}

        <div className="mt-5 flex flex-wrap items-center gap-3">
            <input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} aria-label="Search staff" placeholder="Search name, email or code" className="staff-field h-10 w-full max-w-xs" />
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by role">
                {[{ key: 'all', label: 'All', count: users.length }, ...roleChips].map(chip => <button key={chip.key} type="button" aria-pressed={roleFilter === chip.key} onClick={() => { setRoleFilter(chip.key); setPage(1); }} className={`h-10 rounded-full border px-4 text-sm font-bold transition ${roleFilter === chip.key ? 'border-primary bg-primary text-white' : 'border-white/10 text-slate-300 hover:bg-white/[.06]'}`}>{chip.label} <span className="opacity-70">{chip.count}</span></button>)}
            </div>
        </div>

        {loading ? <div className="grid min-h-64 place-items-center text-slate-500"><span className="material-symbols-outlined animate-spin text-3xl">progress_activity</span></div>
            : <section className="staff-table mt-4 overflow-hidden rounded-2xl border">
                <div className="staff-table__head hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,.7fr)_72px_minmax(0,.9fr)_104px] gap-4 border-b px-5 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 md:grid"><span>Name</span><span>Email</span><span>Role</span><span>Code</span><span>Shift</span><span className="text-center">Active</span></div>
                <div className="staff-table__rows">{pageUsers.map(user => <StaffRow key={user.id} user={user} onToggle={handleToggleActive} onContextMenu={showContextMenu} toggling={togglingId === user.id} />)}</div>
                {!visibleUsers.length && <p className="py-14 text-center text-sm font-bold text-slate-500">{users.length ? 'No staff match your search' : 'No staff accounts found'}</p>}
                {visibleUsers.length > PAGE_SIZE && <div className="flex items-center justify-between border-t border-white/[.07] px-4 py-3 text-xs font-bold text-slate-500"><span>{(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, visibleUsers.length)} of {visibleUsers.length}</span><div className="flex items-center gap-2"><button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="h-9 rounded-lg border border-white/[.08] px-3 text-slate-300 disabled:opacity-30">Previous</button><span>{currentPage}/{totalPages}</span><button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)} className="h-9 rounded-lg border border-white/[.08] px-3 text-slate-300 disabled:opacity-30">Next</button></div></div>}
            </section>}

        {showForm && <StaffForm form={form} roles={roles} editingId={editingId} saving={saving} error={error} onChange={handleChange} onSubmit={handleSave} onClose={() => { setShowForm(false); setError(''); }} />}

        {contextMenu && <div onClick={event => event.stopPropagation()} className="fixed z-[80] w-44 overflow-hidden rounded-xl border border-primary/30 bg-slate-panel p-1.5 shadow-2xl" style={{ left: contextMenu.x, top: contextMenu.y }}>
            <p className="truncate border-b border-white/[.06] px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">{contextMenu.user.fullName}</p>
            <button onClick={() => handleEdit(contextMenu.user)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-200 hover:bg-white/[.06]">Edit staff</button>
            {isAdmin && contextMenu.user.role?.name !== 'Admin' && <button onClick={() => loginAs(contextMenu.user)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-emerald-300 hover:bg-emerald-500/10">Login to this account</button>}
            <button onClick={() => handleDelete(contextMenu.user)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-red-400 hover:bg-red-500/10">Delete staff</button>
        </div>}
    </div>;
};

// This screen step handles staff row, uses current page data, and updates the UI or backend result.
const StaffRow = ({ user, onToggle, onContextMenu, toggling }) => {
    const shift = user.shifts?.[0];
    const initials = String(user.fullName || '?').split(/\s+/).slice(-2).map(part => part[0]).join('').toUpperCase();
    return <div onContextMenu={event => onContextMenu(event, user)} className="staff-table__row grid items-center gap-2 px-5 py-3.5 transition md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,.7fr)_72px_minmax(0,.9fr)_104px] md:gap-4">
        <div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-black text-primary">{initials}</span><p className="truncate text-[15px] font-semibold text-white">{user.fullName}</p></div>
        <p className="truncate text-sm text-slate-400">{user.email}</p>
        <span className="w-fit rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">{roleName(user)}</span>
        <span className="font-mono text-sm font-bold tracking-wider text-slate-300">{user.staffCode || '—'}</span>
        <div className="min-w-0">{shift ? <div className="flex items-center gap-2"><span className="size-2 shrink-0 rounded-full bg-emerald-500" /><div className="min-w-0"><p className="truncate text-sm font-bold text-emerald-400">{shift.shiftName || 'On shift'}</p><p className="truncate text-xs text-slate-500">{shift.position || 'Staff'} · {shift.area || 'Unassigned'}</p></div></div> : <span className="inline-flex items-center gap-2 text-sm text-slate-500"><span className="size-2 shrink-0 rounded-full bg-slate-400" />Off shift</span>}</div>
        <div className="flex items-center justify-end gap-2"><button type="button" onClick={event => { event.stopPropagation(); const box = event.currentTarget.getBoundingClientRect(); onContextMenu({ preventDefault() {}, clientX: box.left, clientY: box.bottom }, user); }} aria-label={`Actions for ${user.fullName}`} aria-haspopup="menu" title="Edit, sign in as, or delete" className="material-symbols-outlined grid size-10 place-items-center rounded-lg border border-transparent text-xl text-slate-400 hover:bg-white/[.06] hover:text-white">more_vert</button><button disabled={toggling} onClick={() => onToggle(user)} title={user.isActive ? 'Deactivate staff' : 'Activate staff'} aria-pressed={Boolean(user.isActive)} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${user.isActive ? 'bg-emerald-500' : 'bg-slate-700'}`}><span className={`absolute top-1 size-4 rounded-full bg-white shadow transition-all ${user.isActive ? 'left-6' : 'left-1'}`} /></button></div>
    </div>;
};

// This screen step handles staff form, uses current page data, and updates the UI or backend result.
const StaffForm = ({ form, roles, editingId, saving, error, onChange, onSubmit, onClose }) => <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
    <div className="relative w-full max-w-lg overflow-visible rounded-2xl border border-primary/30 bg-slate-panel shadow-2xl" onClick={event => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4"><h3 className="text-xl font-black text-white">{editingId ? 'Edit staff' : 'Add new staff'}</h3><button aria-label="Close" onClick={onClose} className="material-symbols-outlined grid size-9 place-items-center rounded-xl text-slate-500 hover:bg-white/5 hover:text-white">close</button></div>
        <form onSubmit={onSubmit}>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
                <Field label="Full name"><input autoFocus required name="fullName" value={form.fullName} onChange={onChange} className="staff-field" placeholder="Enter full name" /></Field>
                <Field label="Email"><input required name="email" type="email" value={form.email} onChange={onChange} className="staff-field" placeholder="name@rms.com" /></Field>
                <div className="grid gap-4 sm:col-span-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
                    <Field label="Role"><AppSelect value={form.roleId} onChange={value => onChange({ target: { name: 'roleId', value } })} options={roles.map(role => ({ value: role.id, label: role.label || role.name }))} placeholder="Select a role" /></Field>
                    <Field label="Staff code"><input required name="staffCode" value={form.staffCode} onChange={onChange} className="staff-field font-mono tracking-widest" placeholder="Generating..." /></Field>
                    <Field label={editingId ? 'New PIN' : '4-digit PIN'}><input name="pin" value={form.pin} onChange={onChange} inputMode="numeric" maxLength={4} type="password" className="staff-field tracking-[.5em] placeholder:tracking-normal" placeholder={editingId ? 'Keep current' : '••••'} /></Field>
                </div>
                {error && <div className="sm:col-span-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}
            </div>
            <div className="flex gap-2 border-t border-white/[.07] px-5 py-4"><button type="button" onClick={onClose} className="h-11 flex-1 rounded-xl border border-white/10 text-sm font-bold text-slate-300">Cancel</button><button disabled={saving} className="h-11 flex-1 rounded-xl bg-primary text-sm font-bold text-white disabled:opacity-50">{saving ? 'Saving...' : editingId ? 'Save changes' : 'Create staff'}</button></div>
        </form>
    </div>
</div>;

// This screen step handles field, uses current page data, and updates the UI or backend result.
const Field = ({ label, hint, className = '', children }) => <label className={className}><span className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-slate-500"><span>{label}</span>{hint && <span className="normal-case tracking-normal text-slate-600">{hint}</span>}</span>{children}</label>;

export default function StaffPage() {
    return <RequirePermission permission="manage_users"><Staff /></RequirePermission>;
}
