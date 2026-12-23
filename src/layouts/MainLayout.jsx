// Shared UI component used by several pages.
import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import usePermissions from '../hooks/usePermissions';
import { useEffect, useState } from 'react';
import ThemeSwitcher from '../theme/ThemeSwitcher.jsx';
import useSyncStatus from '../hooks/useSyncStatus.js';
import usePaymentReviews from '../hooks/usePaymentReviews.js';
import SyncIssuesDialog from '../components/SyncIssuesDialog.jsx';
import { APP_ICON_URL } from '../config/assets.js';

const navItems = [
    { key: '/', label: 'Dashboard', perms: [] },
    { key: '/products', label: 'Menu', perms: ['view_menu', 'manage_products', 'create_order'] },
    { key: '/tables', label: 'Tables', perms: ['view_tables', 'manage_tables', 'create_order'] },
    { key: '/transfers', label: 'Transfers', perms: ['update_order', 'view_orders'] },
    { key: '/staff', label: 'Staff', perms: ['manage_users'] },
    { key: '/inventory', label: 'Inventory', perms: ['manage_inventory'] },
    { key: '/receipts', label: 'Receipt List', perms: ['view_receipts', 'cashout', 'view_reports'] },
    { key: '/vouchers', label: 'Vouchers', perms: ['manage_vouchers'] },
    { key: '/reports', label: 'Reports', perms: ['view_reports'] },
    { key: '/shift', label: 'Shift', perms: [] },
    { key: '/settings', label: 'Cash & Day', perms: ['manage_cash_day', 'manage_shifts', 'cashout'] },
    { key: '/roles', label: 'Roles & Access', perms: ['manage_roles'] },
];

// UI helper: runs the main layout step and gives the result or state back to the component.
const MainLayout = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const { hasPermission } = usePermissions();
    const isAdminRole = !!(user.role && String(user.role).toLowerCase().includes('admin'));
    const hasAdminReturnSession = Boolean(sessionStorage.getItem('admin-original-session'));
    const syncStatus = useSyncStatus();
    const [showSyncIssues, setShowSyncIssues] = useState(false);
    const { reviews } = usePaymentReviews(hasPermission('cashout'));

    useEffect(() => {
        // If permissions not stored but a valid token exists, decode token payload and sync to localStorage
        try {
            const token = sessionStorage.getItem('token');
            const storedPermissions = localStorage.getItem('permissions');
            if (token && storedPermissions === null) {
                const parts = token.split('.');
                if (parts.length === 3) {
                    const payload = JSON.parse(atob(parts[1]));
                    if (payload && Array.isArray(payload.permissions)) {
                        localStorage.setItem('permissions', JSON.stringify(payload.permissions));
                        // also set user if missing
                        const existingUser = JSON.parse(localStorage.getItem('user') || 'null');
                        if (!existingUser || !existingUser.id) {
                            localStorage.setItem('user', JSON.stringify({ id: payload.id, role: payload.role || 'Staff' }));
                        }
                        // Force a reload so UI picks up new permissions (HMR/dev friendly)
                        window.location.reload();
                    }
                }
            }
        } catch {
            // ignore parsing errors
        }
    }, []);

    // UI helper: handles the handle logout action and gives the result or state back to the component.
    const handleLogout = () => {
        localStorage.clear();
        sessionStorage.clear();
        navigate('/login');
    };

    // UI helper: runs the return to admin step and gives the result or state back to the component.
    const returnToAdmin = () => {
        try {
            const original = JSON.parse(sessionStorage.getItem('admin-original-session') || '{}');
            if (!original.token) return handleLogout();
            sessionStorage.setItem('token', original.token);
            if (original.user) localStorage.setItem('user', original.user);
            if (original.permissions) localStorage.setItem('permissions', original.permissions);
            sessionStorage.removeItem('admin-original-session');
            window.location.hash = '#/staff';
            window.location.reload();
        } catch { handleLogout(); }
    };

    // UI helper: loads get greeting data and gives the result or state back to the component.
    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        if (hour < 18) return 'Good afternoon';
        return 'Good evening';
    };

    return (
        <div className="h-screen flex overflow-hidden bg-background-light">
            {/* Sidebar */}
            <aside className="pos-sidebar w-64 bg-charcoal border-r border-slate-200 flex flex-col flex-shrink-0 h-screen overflow-hidden">
                <div className="pos-sidebar-brand p-6 flex items-center gap-3">
                    <img src={APP_ICON_URL} alt="Maison Lucas POS" className="size-11 rounded-xl object-cover shadow-md ring-1 ring-white/15" />
                    <div>
                        <h1 className="text-white text-lg font-bold leading-none">Maison Lucas</h1>
                        <p className="text-slate-400 text-xs mt-1">POS Management</p>
                    </div>
                </div>

                <nav aria-label="Main navigation" className="pos-sidebar-nav min-h-0 flex-1 px-4 space-y-2 mt-4 overflow-y-auto">
                    {navItems.map((item) => {
                        // If item has perms defined, ensure user has at least one.
                        // If user is admin or permissions are empty but user role is admin, allow showing items.
                        if (item.perms && item.perms.length > 0) {
                            const allowed = item.perms.some(p => hasPermission(p));
                            if (!allowed && !isAdminRole) return null;
                        }
                        const isActive = location.pathname === item.key;
                        return (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => navigate(item.key)}
                                aria-current={isActive ? 'page' : undefined}
                                className={`pos-sidebar-link relative flex w-full items-center gap-3 px-4 py-3 rounded-xl text-left cursor-pointer transition-colors ${
                                    isActive
                                        ? 'bg-primary/10 text-primary'
                                        : 'text-slate-400 hover:bg-primary/5 hover:text-primary'
                                }`}
                            >
                                <span className="text-sm font-medium">{item.label}</span>
                                {item.key === '/receipts' && reviews.length > 0 && <span title="Bank transfers to review" className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs font-black text-white">{reviews.length}</span>}
                            </button>
                        );
                    })}
                </nav>

                {/* User Profile */}
                <div className="pos-sidebar-footer p-4 mt-auto flex-shrink-0">
                    <div className="mb-2 flex items-stretch gap-2">
                        <div className={`flex min-w-0 flex-1 items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${syncStatus.online ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>
                            <span className="flex min-w-0 items-center gap-2 whitespace-nowrap">{syncStatus.online ? 'Cloud connected' : 'Offline cash mode'}</span>
                            {syncStatus.queued > 0 && <span className="ml-2 whitespace-nowrap">{syncStatus.queued} queued</span>}
                        </div>
                        <ThemeSwitcher />
                    </div>
                    {syncStatus.blocked > 0 && <button onClick={() => setShowSyncIssues(true)} className="mb-2 flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 text-xs font-black text-red-300">{syncStatus.blocked} not saved · Review</button>}
                    {hasAdminReturnSession && <button onClick={returnToAdmin} className="mb-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-black text-amber-300">Return to Admin</button>}
                    <div className="flex items-center gap-3 bg-slate-panel rounded-xl px-3 py-2.5 border border-slate-200">
                        <div
                            onClick={() => navigate('/profile')}
                            className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer hover:opacity-80 transition-opacity"
                        >
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-200 leading-none truncate">
                                    {user.fullName || 'User'}
                                </p>
                                <p className="text-xs text-slate-400 mt-0.5 capitalize">
                                    {user.role || 'Staff'}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="size-8 flex items-center justify-center text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer flex-shrink-0"
                            title="Sign Out"
                        >
                            <span className="material-symbols-outlined text-lg">logout</span>
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col overflow-hidden h-screen min-h-0">
                <div className="flex-1 min-h-0 overflow-hidden">
                    <Outlet context={{ user, getGreeting }} />
                </div>
                {showSyncIssues && <SyncIssuesDialog onClose={() => setShowSyncIssues(false)} />}
            </main>
        </div>
    );
};

export default MainLayout;
