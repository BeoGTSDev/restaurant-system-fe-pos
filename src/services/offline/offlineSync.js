// Offline domain logic. Independent of React pages and Axios transport.
// About five minutes of 15-second retries before an unfinished action is set aside.
const MAX_PENDING_ATTEMPTS = 20;

// Tables that a queued action touches. Later actions on a table must not run
// before an earlier one that is still waiting for staff.
export const tablesOf = ({ url, data }) => [
    url.match(/^\/(?:tables|orders\/table)\/(\d+)/)?.[1], data?.tableId, data?.targetTableId,
].filter(value => value != null).map(Number);

// Decide what a failed replay means: wait and try again, or set the action aside.
const classify = (status, code, attempts) => {
    const pending = code === 'IDEMPOTENCY_PENDING';
    if (pending) return attempts + 1 >= MAX_PENDING_ATTEMPTS ? 'unknown' : 'wait';
    if (code === 'IDEMPOTENCY_UNKNOWN') return 'unknown';
    // 401 needs a new login and 423 means the business day is not open yet.
    if (status >= 500 || [401, 408, 423, 425, 429].includes(status)) return 'wait';
    return 'refused';
};

export async function replayOfflineQueue({ store, token, apiBaseUrl, fetchImpl = fetch }) {
    if (!store || !token) return { completed: 0, failed: 0, blocked: 0, remaining: 0 };
    const queue = await store.listQueue();
    const heldTables = new Set();
    let completed = 0;
    let failed = 0;
    let blocked = 0;
    for (const item of queue) {
        const tables = tablesOf(item);
        if (item.blocked || tables.some(id => heldTables.has(id))) {
            tables.forEach(id => heldTables.add(id));
            continue;
        }
        let response;
        let body = null;
        try {
            response = await fetchImpl(`${apiBaseUrl}${item.url}`, {
                method: item.method,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                    'Idempotency-Key': item.idempotencyKey,
                },
                // A request sent without a body (e.g. clean table) is stored as null.
                body: ['GET', 'HEAD'].includes(item.method) || item.data == null ? undefined : JSON.stringify(item.data),
            });
            if (!response.ok) body = await response.json().catch(() => null);
        } catch (error) {
            await store.failQueueItem(item.id, error instanceof Error ? error.message : 'Sync failed');
            failed += 1;
            break;
        }
        if (response.ok) {
            await store.completeQueueItem(item.id);
            completed += 1;
            continue;
        }
        const message = body?.message || `HTTP ${response.status}`;
        const outcome = classify(response.status, body?.code, item.attempts || 0);
        failed += 1;
        if (outcome === 'wait') {
            await store.failQueueItem(item.id, message);
            break;
        }
        await store.blockQueueItem(item.id, message, outcome);
        blocked += 1;
        tables.forEach(id => heldTables.add(id));
    }
    const remaining = (await store.listQueue()).length;
    return { completed, failed, blocked, remaining };
}
