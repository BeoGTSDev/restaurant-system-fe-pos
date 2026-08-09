// API helper: sends offlineMutations requests to the backend and returns data to a page.
// API step: changes and saves update cached envelope, then returns backend data to the calling page.
const updateCachedEnvelope = async (store, key, updater) => {
    const cached = await store?.getCache?.(key);
    if (!cached?.data) return;
    const next = structuredClone(cached.data);
    updater(next);
    await store.setCache(key, next);
};

export const applyOptimisticMutation = async (store, method, url, data) => {
    const tableMatch = url.match(/^\/tables\/(\d+)\/(open|clean)$/);
    if (tableMatch) {
        const tableId = Number(tableMatch[1]);
        await updateCachedEnvelope(store, 'GET:/tables', envelope => {
            const table = envelope.data?.find?.(item => item.id === tableId);
            if (!table) return;
            if (tableMatch[2] === 'open') Object.assign(table, data, { status: 'Escort', openTime: new Date().toISOString() });
            else Object.assign(table, { status: 'Ready', guestCount: 0, nationality: null, specialNote: null, openTime: null });
        });
    }

    if (url === '/orders/create') {
        const localId = -Date.now();
        const productCache = await store?.getCache?.('GET:/products');
        const products = productCache?.data?.data || [];
        // API step: runs the items step, then returns backend data to the calling page.
        const items = (data.items || []).map((item, index) => {
            const product = products.find(candidate => candidate.id === item.productId) || {};
            return {
                id: localId - index - 1,
                productId: item.productId,
                quantity: item.quantity,
                note: item.note || null,
                price: Number(product.price || 0),
                status: 'Pending',
                product,
            };
        });
        await updateCachedEnvelope(store, 'GET:/orders', envelope => {
            if (!Array.isArray(envelope.data)) envelope.data = [];
            envelope.data.push({ id: localId, tableId: data.tableId, status: 'Pending', items, totalPrice: items.reduce((sum, item) => sum + item.price * item.quantity, 0), createdAt: new Date().toISOString(), offline: true });
        });
        return { orderId: localId };
    }

    const payMatch = url.match(/^\/orders\/table\/(\d+)\/pay$/);
    if (payMatch) {
        const tableId = Number(payMatch[1]);
        await updateCachedEnvelope(store, 'GET:/orders', envelope => {
            if (Array.isArray(envelope.data)) envelope.data = envelope.data.filter(order => order.tableId !== tableId);
        });
        await updateCachedEnvelope(store, 'GET:/tables', envelope => {
            const table = envelope.data?.find?.(item => item.id === tableId);
            if (table) table.status = 'CustomerPaid';
        });
    }
    return null;
};
