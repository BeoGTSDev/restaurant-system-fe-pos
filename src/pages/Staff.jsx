// POS page: shows Staff data and sends user actions through API helpers.
import React, { useEffect, useMemo, useState } from 'react';
import staffApi from '../api/staffApi';
import roleApi from '../api/roleApi';
import RequirePermission from '../components/RequirePermission';
import AppSelect from '../components/AppSelect';

const PAGE_SIZE = 5;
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
    const [pages, setPages] = useState({});
    const [fullRole, setFullRole] = useState(null);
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

    const groupedUsers = useMemo(() => {
        const groups = [];
        roles.forEach(role => {
            const members = users.filter(user => Number(user.roleId) === Number(role.id));
            if (members.length) groups.push({ key: String(role.id), role, members });
        });
        const unassigned = users.filter(user => !user.roleId || !roles.some(role => Number(role.id) === Number(user.roleId)));
        if (unassigned.length) groups.push({ key: 'unassigned', role: { name: 'Not assigned', label: 'Not assigned' }, members: unassigned });
        return groups;
    }, [roles, users]);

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
        if (!window.confirm(`Delete ${user.fullName}?\n\nThis action cannot be undone.`)) return;
        setError('');
        try {
            await staffApi.remove(user.id);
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
            <div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-primary"><span className="material-symbols-outlined text-base">groups</span>Team administration</p><h2 className="mt-1 text-3xl font-black tracking-tight text-white">Staff Management</h2><p className="mt-1 text-sm text-slate-500">Staff are grouped by role. Use the ⋮ button on a row (or right-click) to edit, sign in as, or delete.</p></div>
            <button onClick={openCreate} className="flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-lg shadow-primary/10 hover:brightness-110"><span className="material-symbols-outlined text-xl">person_add</span>Add staff</button>
        </header>

        {notice && <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"><span className="material-symbols-outlined text-lg">check_circle</span>{notice}</div>}
        {!showForm && error && <div className="mt-5 flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300"><span className="material-symbols-outlined text-lg">error</span>{error}</div>}

        <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
                ['Total staff', users.length, 'badge', 'text-white'],
                ['Active', users.filter(user => user.isActive).length, 'check_circle', 'text-emerald-400'],
                ['Inactive', users.filter(user => !user.isActive).length, 'pause_circle', 'text-slate-400'],
                ['Roles staffed', groupedUsers.length, 'work', 'text-primary']
            ].map(([label, value, icon, color]) => <div key={label} className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-slate-panel p-4"><span className={`material-symbols-outlined grid size-10 place-items-center rounded-xl bg-white/[.08] ${color}`}>{icon}</span><div><p className={`text-2xl font-black leading-none ${color}`}>{value}</p><p className="mt-1 text-xs text-slate-400">{label}</p></div></div>)}
        </section>

        {loading ? <div className="grid min-h-64 place-items-center text-slate-500"><span className="material-symbols-outlined animate-spin text-3xl">progress_activity</span></div>
            : <div className="mt-5 space-y-4">{groupedUsers.map(group => {
                const totalPages = Math.max(1, Math.ceil(group.members.length / PAGE_SIZE));
                const page = Math.min(pages[group.key] || 1, totalPages);
                const members = group.members.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
                return <RoleGroup key={group.key} group={group} members={members} page={page} totalPages={totalPages} onPage={next => setPages(current => ({ ...current, [group.key]: next }))} onViewFull={() => setFullRole(group)} onToggle={handleToggleActive} onContextMenu={showContextMenu} togglingId={togglingId} />;
            })}{!groupedUsers.length && <div className="rounded-2xl border border-dashed border-white/10 py-16 text-center text-slate-500"><span className="material-symbols-outlined text-5xl">group_off</span><p className="mt-3 text-sm font-bold">No staff accounts found</p></div>}</div>}

        {showForm && <StaffForm form={form} roles={roles} editingId={editingId} saving={saving} error={error} onChange={handleChange} onSubmit={handleSave} onClose={() => { setShowForm(false); setError(''); }} />}
        {fullRole && <FullRoleModal group={fullRole} onClose={() => setFullRole(null)} onToggle={handleToggleActive} onContextMenu={showContextMenu} togglingId={togglingId} />}

        {contextMenu && <div onClick={event => event.stopPropagation()} className="fixed z-[80] w-44 overflow-hidden rounded-xl border border-primary/30 bg-slate-panel p-1.5 shadow-2xl" style={{ left: contextMenu.x, top: contextMenu.y }}>
            <p className="truncate border-b border-white/[.06] px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">{contextMenu.user.fullName}</p>
            <button onClick={() => handleEdit(contextMenu.user)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-200 hover:bg-white/[.06]"><span className="material-symbols-outlined text-lg">edit</span>Edit staff</button>
            {isAdmin && contextMenu.user.role?.name !== 'Admin' && <button onClick={() => loginAs(contextMenu.user)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-emerald-300 hover:bg-emerald-500/10"><span className="material-symbols-outlined text-lg">login</span>Login to this account</button>}
            <button onClick={() => handleDelete(contextMenu.user)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-red-400 hover:bg-red-500/10"><span className="material-symbols-outlined text-lg">delete</span>Delete staff</button>
        </div>}
    </div>;
};

// This screen step handles role group, uses current page data, and updates the UI or backend result.
const RoleGroup = ({ group, members, page, totalPages, onPage, onViewFull, onToggle, onContextMenu, togglingId }) => <section className="overflow-hidden rounded-2xl border border-primary/20 bg-slate-panel">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.07] px-4 py-3">
        <div className="flex items-center gap-3"><span className="material-symbols-outlined grid size-9 place-items-center rounded-xl bg-primary/10 text-xl text-primary">supervisor_account</span><div><h3 className="text-sm font-black text-white">{group.role.label || group.role.name}</h3><p className="text-xs text-slate-500">{group.members.length} staff member{group.members.length === 1 ? '' : 's'}</p></div></div>
        <div className="flex items-center gap-2">
            {group.members.length > PAGE_SIZE && <><button disabled={page === 1} onClick={() => onPage(page - 1)} className="material-symbols-outlined grid size-8 place-items-center rounded-lg border border-white/[.08] text-lg text-slate-400 disabled:opacity-25">chevron_left</button><span className="min-w-10 text-center text-xs font-bold text-slate-500">{page}/{totalPages}</span><button disabled={page === totalPages} onClick={() => onPage(page + 1)} className="material-symbols-outlined grid size-8 place-items-center rounded-lg border border-white/[.08] text-lg text-slate-400 disabled:opacity-25">chevron_right</button><button onClick={onViewFull} className="ml-1 h-8 rounded-lg bg-white/[.05] px-3 text-xs font-bold text-slate-300 hover:bg-white/10">View full list</button></>}
        </div>
    </div>
    <div className="hidden grid-cols-[minmax(180px,1.1fr)_minmax(190px,1fr)_105px_minmax(145px,.8fr)_112px] gap-4 border-b border-white/[.05] px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 md:grid"><span>Name</span><span>Email</span><span>Staff code</span><span>Current shift</span><span className="text-center">Active</span></div>
    <div className="divide-y divide-white/[.05]">{members.map(user => <StaffRow key={user.id} user={user} onToggle={onToggle} onContextMenu={onContextMenu} toggling={togglingId === user.id} />)}</div>
</section>;

// This screen step handles staff row, uses current page data, and updates the UI or backend result.
const StaffRow = ({ user, onToggle, onContextMenu, toggling }) => {
    const shift = user.shifts?.[0];
    const initials = String(user.fullName || '?').split(/\s+/).slice(-2).map(part => part[0]).join('').toUpperCase();
    return <div onContextMenu={event => onContextMenu(event, user)} className="grid items-center gap-3 px-4 py-3 transition hover:bg-white/[.025] md:grid-cols-[minmax(180px,1.1fr)_minmax(190px,1fr)_105px_minmax(145px,.8fr)_112px] md:gap-4">
        <div className="flex min-w-0 items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-black text-primary">{initials}</span><div className="min-w-0"><p className="truncate text-sm font-bold text-white">{user.fullName}</p><p className="text-xs text-slate-600 md:hidden">{roleName(user)}</p></div></div>
        <p className="truncate text-xs text-slate-400">{user.email}</p>
        <span className="w-fit rounded-lg bg-white/[.045] px-2 py-1 font-mono text-xs font-bold tracking-wider text-slate-300">{user.staffCode || '—'}</span>
        <div>{shift ? <><p className="text-xs font-bold text-emerald-400">{shift.shiftName || 'On shift'}</p><p className="truncate text-xs text-slate-600">{shift.position || 'Staff'} · {shift.area || 'Unassigned'}</p></> : <span className="text-xs text-slate-600">Off shift</span>}</div>
        <div className="flex items-center justify-center gap-2"><button type="button" onClick={event => { event.stopPropagation(); const box = event.currentTarget.getBoundingClientRect(); onContextMenu({ preventDefault() {}, clientX: box.left, clientY: box.bottom }, user); }} aria-label={`Actions for ${user.fullName}`} aria-haspopup="menu" title="Edit, sign in as, or delete" className="material-symbols-outlined grid size-10 place-items-center rounded-lg border border-white/[.08] text-xl text-slate-300 hover:bg-white/[.06]">more_vert</button><button disabled={toggling} onClick={() => onToggle(user)} title={user.isActive ? 'Deactivate staff' : 'Activate staff'} aria-pressed={Boolean(user.isActive)} className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 ${user.isActive ? 'bg-emerald-500' : 'bg-slate-700'}`}><span className={`absolute top-1 size-4 rounded-full bg-white shadow transition-all ${user.isActive ? 'left-6' : 'left-1'}`} /></button></div>
    </div>;
};

// This screen step handles staff form, uses current page data, and updates the UI or backend result.
const StaffForm = ({ form, roles, editingId, saving, error, onChange, onSubmit, onClose }) => <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
    <div className="relative w-full max-w-xl overflow-visible rounded-2xl border border-primary/30 bg-slate-panel shadow-2xl" onClick={event => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Staff account</p><h3 className="mt-1 text-xl font-black text-white">{editingId ? 'Edit staff' : 'Add new staff'}</h3></div><button onClick={onClose} className="material-symbols-outlined grid size-9 place-items-center rounded-xl text-slate-500 hover:bg-white/5 hover:text-white">close</button></div>
        <form onSubmit={onSubmit}>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
                <Field label="Full name" className="sm:col-span-2"><input autoFocus required name="fullName" value={form.fullName} onChange={onChange} className="staff-field" placeholder="Enter full name" /></Field>
                <Field label="Email" hint="Suggested from name; you can edit it"><input required name="email" type="email" value={form.email} onChange={onChange} className="staff-field" placeholder="name@rms.com" /></Field>
                <Field label="Staff code" hint={editingId ? 'Must remain unique' : 'Generated automatically'}><div className="relative"><input required name="staffCode" value={form.staffCode} onChange={onChange} className="staff-field pr-10 font-mono tracking-widest" placeholder="Generating..." /><span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-lg text-emerald-500">verified</span></div></Field>
                <Field label="Role"><AppSelect value={form.roleId} onChange={value => onChange({ target: { name: 'roleId', value } })} options={roles.map(role => ({ value: role.id, label: role.label || role.name }))} placeholder="Select a role" icon="work" /></Field>
                <Field label={editingId ? 'New PIN' : '4-digit PIN'} hint={editingId ? 'Leave blank to keep current PIN' : 'Required for staff login'}><input name="pin" value={form.pin} onChange={onChange} inputMode="numeric" maxLength={4} type="password" className="staff-field tracking-[.5em]" placeholder="••••" /></Field>
                {error && <div className="sm:col-span-2 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}
            </div>
            <div className="flex gap-2 border-t border-white/[.07] px-5 py-4"><button type="button" onClick={onClose} className="h-11 flex-1 rounded-xl border border-white/10 text-sm font-bold text-slate-300">Cancel</button><button disabled={saving} className="h-11 flex-1 rounded-xl bg-primary text-sm font-bold text-white disabled:opacity-50">{saving ? 'Saving...' : editingId ? 'Save changes' : 'Create staff'}</button></div>
        </form>
    </div>
</div>;

// This screen step handles field, uses current page data, and updates the UI or backend result.
const Field = ({ label, hint, className = '', children }) => <label className={className}><span className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-slate-500"><span>{label}</span>{hint && <span className="normal-case tracking-normal text-slate-600">{hint}</span>}</span>{children}</label>;

// This screen step handles full role modal, uses current page data, and updates the UI or backend result.
const FullRoleModal = ({ group, onClose, onToggle, onContextMenu, togglingId }) => <div className="fixed inset-0 z-40 grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}><div className="flex max-h-[82vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-primary/30 bg-slate-panel" onClick={event => event.stopPropagation()}><div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4"><div><p className="text-xs font-bold uppercase tracking-wider text-primary">Full staff list</p><h3 className="mt-1 text-xl font-black text-white">{group.role.label || group.role.name} <span className="text-sm text-slate-400">({group.members.length})</span></h3></div><button onClick={onClose} className="material-symbols-outlined grid size-9 place-items-center rounded-xl text-slate-400 hover:bg-white/5">close</button></div><div className="hidden grid-cols-[minmax(180px,1.1fr)_minmax(190px,1fr)_105px_minmax(145px,.8fr)_112px] gap-4 border-b border-white/[.05] px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary md:grid"><span>Name</span><span>Email</span><span>Staff code</span><span>Current shift</span><span className="text-center">Active</span></div><div className="divide-y divide-white/[.05] overflow-y-auto">{group.members.map(user => <StaffRow key={user.id} user={user} onToggle={onToggle} onContextMenu={onContextMenu} toggling={togglingId === user.id} />)}</div></div></div>;

export default function StaffPage() {
    return <RequirePermission permission="manage_users"><Staff /></RequirePermission>;
}
