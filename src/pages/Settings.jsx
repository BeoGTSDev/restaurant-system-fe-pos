import React from 'react';
import RequirePermission from '../components/RequirePermission';

const Settings = () => {
    return (
        <div className="p-6">
            <h2 className="text-2xl font-bold text-white mb-4">Settings</h2>
            <div className="bg-slate-panel rounded p-4 text-slate-300">Profile & System Preferences will be managed here.</div>
        </div>
    );
};

export default function SettingsPage() {
    return (
        <RequirePermission permission="manage_roles">
            <Settings />
        </RequirePermission>
    );
}
