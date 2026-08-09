// API helper: sends offlineSync requests to the backend and returns data to a page.
export async function replayOfflineQueue({ store, token, apiBaseUrl, fetchImpl = fetch }) {
    if (!store || !token) return { completed: 0, failed: 0, remaining: 0 };
    const queue = await store.listQueue();
    let completed = 0;
    let failed = 0;
    for (const item of queue) {
        try {
            const response = await fetchImpl(`${apiBaseUrl}${item.url}`, {
                method: item.method,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                    'Idempotency-Key': item.idempotencyKey,
                },
                body: ['GET', 'HEAD'].includes(item.method) ? undefined : JSON.stringify(item.data),
            });
            if (!response.ok) throw new Error((await response.json().catch(() => null))?.message || `HTTP ${response.status}`);
            await store.completeQueueItem(item.id);
            completed += 1;
        } catch (error) {
            await store.failQueueItem(item.id, error instanceof Error ? error.message : 'Sync failed');
            failed += 1;
            break;
        }
    }
    const remaining = (await store.listQueue()).length;
    return { completed, failed, remaining };
}
