// POS page: shows Roles data and sends user actions through API helpers.
import React, { useEffect, useMemo, useState } from 'react';
import roleApi from '../api/roleApi';
import RequirePermission from '../components/RequirePermission';

const MODULES = [
    ['Overview', ['view_dashboard']],
    ['Menu', ['view_menu','manage_products','set_menu_availability','manage_categories']],
    ['Tables & Orders', ['view_tables','manage_tables','create_order','view_orders','update_order','delete_order','update_order_status']],
    ['Dish Up', ['view_dishup','manage_expeditor','work_kitchen_station','view_kitchen_logs']],
    ['Transfers', ['view_transfers']],
    ['Staff & Shifts', ['manage_users','manage_shifts','approve_booking']],
    ['Inventory', ['manage_inventory']],
    ['Payments', ['cashout','approve_bill_discount','manage_vouchers','view_receipts','manage_cash_day']],
    ['Reports', ['view_reports']],
    ['System Access', ['manage_roles']]
];

// This screen step handles roles, uses current page data, and updates the UI or backend result.
const Roles = () => {
    const [roles, setRoles] = useState([]);
    const [permissions, setPermissions] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [selectedNames, setSelectedNames] = useState([]);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);

    // This screen step handles load, uses current page data, and updates the UI or backend result.
    const load = async () => {
        try {
            const [roleResponse, permissionResponse] = await Promise.all([roleApi.getAll(), roleApi.getPermissions()]);
            const nextRoles = roleResponse.data || [];
            setRoles(nextRoles);
            setPermissions(permissionResponse.data || []);
            if (nextRoles.length) {
                setSelectedId(nextRoles[0].id);
                setSelectedNames((nextRoles[0].Permissions || []).map(item => item.name));
            }
        } catch (error) {
            setMessage({ error: true, text: error.response?.data?.message || 'Could not load access roles.' });
        }
    };
    useEffect(() => { load(); }, []);
    const selectedRole = roles.find(role => role.id === selectedId);
    const permissionMap = useMemo(() => Object.fromEntries(permissions.map(item => [item.name, item])), [permissions]);

    // This screen step handles choose role, uses current page data, and updates the UI or backend result.
    const chooseRole = role => {
        setSelectedId(role.id);
        setSelectedNames((role.Permissions || []).map(item => item.name));
        setMessage(null);
    };
    // This screen step handles toggle, uses current page data, and updates the UI or backend result.
    const toggle = name => {
        if (selectedRole?.name === 'Admin') return;
        setSelectedNames(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name]);
    };
    // This screen step handles save, uses current page data, and updates the UI or backend result.
    const save = async () => {
        setSaving(true);
        setMessage(null);
        try {
            const response = await roleApi.updatePermissions(selectedId, selectedNames);
            setRoles(current => current.map(role => role.id === selectedId ? response.data : role));
            setMessage({ text: `${selectedRole.label || selectedRole.name} access updated.` });
        } catch (error) {
            setMessage({ error: true, text: error.response?.data?.message || 'Could not update role permissions.' });
        } finally { setSaving(false); }
    };

    return <div className="h-full overflow-auto bg-background-light p-5 lg:p-7">
        <header><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-primary"><span className="material-symbols-outlined text-base">admin_panel_settings</span>System security</p><h2 className="mt-1 text-3xl font-black tracking-tight text-white">Roles & Access</h2><p className="mt-1 text-sm text-slate-500">Define exactly which POS modules and actions each position can access.</p></header>
        {message && <div className={`mt-5 rounded-xl border px-4 py-3 text-sm ${message.error ? 'border-red-500/20 bg-red-500/10 text-red-300' : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300'}`}>{message.text}</div>}
        <div className="mt-6 grid gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
            <aside className="h-fit overflow-hidden rounded-2xl border border-primary/20 bg-slate-panel">
                <div className="border-b border-white/[.07] px-4 py-3"><h3 className="text-sm font-black text-white">Restaurant positions</h3><p className="mt-1 text-[10px] text-slate-500">{roles.length} configured roles</p></div>
                <div className="p-2">{roles.filter(role => role.name !== 'Customer').map(role => <button key={role.id} onClick={() => chooseRole(role)} className={`mb-1 flex w-full items-center gap-3 rounded-xl p-3 text-left ${selectedId === role.id ? 'bg-primary text-white' : 'text-slate-400 hover:bg-white/[.04] hover:text-white'}`}><span className="material-symbols-outlined grid size-9 place-items-center rounded-xl bg-black/10 text-xl">badge</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{role.label || role.name}</p><p className={`text-[9px] ${selectedId === role.id ? 'text-white/60' : 'text-slate-600'}`}>{(role.Permissions || []).length} permissions</p></div><span className="material-symbols-outlined text-lg opacity-50">chevron_right</span></button>)}</div>
            </aside>
            {selectedRole && <main className="overflow-hidden rounded-2xl border border-primary/20 bg-slate-panel">
                <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4"><div><p className="text-[10px] font-bold uppercase tracking-wider text-primary">Access profile</p><h3 className="mt-1 text-xl font-black text-white">{selectedRole.label || selectedRole.name}</h3><p className="mt-1 text-xs text-slate-500">{selectedRole.name === 'Admin' ? 'Admin always retains full system access.' : `${selectedNames.length} permissions selected`}</p></div><button disabled={saving || selectedRole.name === 'Admin'} onClick={save} className="flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white disabled:opacity-35"><span className={`material-symbols-outlined text-lg ${saving ? 'animate-spin' : ''}`}>{saving ? 'progress_activity' : 'save'}</span>{saving ? 'Saving' : 'Save access'}</button></div>
                <div className="grid gap-4 p-5 lg:grid-cols-2">{MODULES.map(([module, names]) => {
                    const available = names.filter(name => permissionMap[name]);
                    if (!available.length) return null;
                    return <section key={module} className="overflow-hidden rounded-xl border border-white/[.07] bg-black/10"><div className="border-b border-white/[.05] px-4 py-3"><h4 className="text-xs font-black text-white">{module}</h4></div><div className="divide-y divide-white/[.045]">{available.map(name => {
                        const permission = permissionMap[name];
                        const active = selectedRole.name === 'Admin' || selectedNames.includes(name);
                        return <button disabled={selectedRole.name === 'Admin'} onClick={() => toggle(name)} key={name} className="flex w-full items-center gap-3 px-4 py-3 text-left disabled:cursor-default"><span className={`material-symbols-outlined text-xl ${active ? 'text-emerald-400' : 'text-slate-700'}`}>{active ? 'check_circle' : 'radio_button_unchecked'}</span><div className="min-w-0 flex-1"><p className={`text-xs font-bold ${active ? 'text-white' : 'text-slate-500'}`}>{name.split('_').map(word => word[0].toUpperCase() + word.slice(1)).join(' ')}</p><p className="mt-1 text-[9px] text-slate-600">{permission.description}</p></div><span className={`relative h-5 w-9 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-700'}`}><span className={`absolute top-1 size-3 rounded-full bg-white transition-all ${active ? 'left-5' : 'left-1'}`} /></span></button>;
                    })}</div></section>;
                })}</div>
            </main>}
        </div>
    </div>;
};

export default function RolesPage() {
    return <RequirePermission permission="manage_roles"><Roles /></RequirePermission>;
}
