import { useEffect, useState } from 'react';

export default function useSyncStatus() {
    const [status, setStatus] = useState({ online: navigator.onLine, queued: 0 });

    useEffect(() => {
        const update = event => setStatus(event.detail || { online: navigator.onLine, queued: 0 });
        const offline = () => setStatus(current => ({ ...current, online: false }));
        const online = () => setStatus(current => ({ ...current, online: true }));
        window.addEventListener('pos:sync-status', update);
        window.addEventListener('offline', offline);
        window.addEventListener('online', online);
        window.electronAPI?.offline?.listQueue?.().then(queue => setStatus({ online: navigator.onLine, queued: queue.length }));
        return () => {
            window.removeEventListener('pos:sync-status', update);
            window.removeEventListener('offline', offline);
            window.removeEventListener('online', online);
        };
    }, []);

    return status;
}
