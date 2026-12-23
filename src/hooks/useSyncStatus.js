// React hook that shares state or behavior with components.
import { useEffect, useState } from 'react';

export default function useSyncStatus() {
    const [status, setStatus] = useState({ online: navigator.onLine, queued: 0, blocked: 0 });

    useEffect(() => {
        // UI helper: changes and saves update and gives the result or state back to the component.
        const update = event => setStatus(event.detail || { online: navigator.onLine, queued: 0, blocked: 0 });
        // UI helper: runs the offline step and gives the result or state back to the component.
        const offline = () => setStatus(current => ({ ...current, online: false }));
        // UI helper: handles the online action and gives the result or state back to the component.
        const online = () => setStatus(current => ({ ...current, online: true }));
        window.addEventListener('pos:sync-status', update);
        window.addEventListener('offline', offline);
        window.addEventListener('online', online);
        window.electronAPI?.offline?.listQueue?.().then(queue => setStatus({ online: navigator.onLine, queued: queue.length, blocked: queue.filter(item => item.blocked).length }));
        return () => {
            window.removeEventListener('pos:sync-status', update);
            window.removeEventListener('offline', offline);
            window.removeEventListener('online', online);
        };
    }, []);

    return status;
}
