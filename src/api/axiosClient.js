import axios from 'axios';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').trim().replace(/\/$/, '');
const offline = () => window.electronAPI?.offline;
const mutationAllowList = [
    /^\/tables\/\d+\/(open|clean|transfer)$/,
    /^\/orders\/create$/,
    /^\/orders\/table\/\d+\/pay$/,
    /^\/orders\/table\/\d+\/bill-adjustments$/,
    /^\/orders\/items\/\d+\/(status|cancel)$/,
    /^\/orders\/\d+\/transfer-items$/,
    /^\/system\/business-day\/cash-movements$/,
];

const updateCachedEnvelope = async (key, updater) => {
    const cached = await offline()?.getCache?.(key);
    if (!cached?.data) return;
    const next = structuredClone(cached.data);
    updater(next);
    await offline().setCache(key, next);
};

const applyOptimisticMutation = async (method, url, data) => {
    const tableMatch = url.match(/^\/tables\/(\d+)\/(open|clean)$/);
    if (tableMatch) {
        const tableId = Number(tableMatch[1]);
        await updateCachedEnvelope('GET:/tables', envelope => {
            const table = envelope.data?.find?.(item => item.id === tableId);
            if (!table) return;
            if (tableMatch[2] === 'open') Object.assign(table, data, { status: 'Escort', openTime: new Date().toISOString() });
            else Object.assign(table, { status: 'Ready', guestCount: 0, nationality: null, specialNote: null, openTime: null });
        });
    }

    if (url === '/orders/create') {
        const localId = -Date.now();
        const productCache = await offline().getCache('GET:/products');
        const products = productCache?.data?.data || [];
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
        await updateCachedEnvelope('GET:/orders', envelope => {
            if (!Array.isArray(envelope.data)) envelope.data = [];
            envelope.data.push({ id: localId, tableId: data.tableId, status: 'Pending', items, totalPrice: items.reduce((sum, item) => sum + item.price * item.quantity, 0), createdAt: new Date().toISOString(), offline: true });
        });
        return { orderId: localId };
    }

    const payMatch = url.match(/^\/orders\/table\/(\d+)\/pay$/);
    if (payMatch) {
        const tableId = Number(payMatch[1]);
        await updateCachedEnvelope('GET:/orders', envelope => {
            if (Array.isArray(envelope.data)) envelope.data = envelope.data.filter(order => order.tableId !== tableId);
        });
        await updateCachedEnvelope('GET:/tables', envelope => {
            const table = envelope.data?.find?.(item => item.id === tableId);
            if (table) table.status = 'CustomerPaid';
        });
    }
    return null;
};

const axiosClient = axios.create({
    baseURL: apiBaseUrl,
    headers: { 'Content-Type': 'application/json' },
});

const parseBody = (value) => {
    if (value == null || typeof value !== 'string') return value;
    try { return JSON.parse(value); } catch { return value; }
};

const cacheKey = (config) => {
    const params = new URLSearchParams();
    Object.entries(config.params || {}).sort(([a], [b]) => a.localeCompare(b)).forEach(([key, value]) => {
        if (key !== 'refresh' && value != null) params.set(key, String(value));
    });
    return `${String(config.method || 'get').toUpperCase()}:${config.url}${params.size ? `?${params}` : ''}`;
};

const publishSyncState = async (online = navigator.onLine) => {
    const queued = await offline()?.listQueue?.() || [];
    window.dispatchEvent(new CustomEvent('pos:sync-status', { detail: { online, queued: queued.length } }));
};

const flushSyncQueue = async () => {
    if (!navigator.onLine || !offline()) return publishSyncState(false);
    const activeToken = sessionStorage.getItem('token');
    const token = activeToken?.startsWith('offline:') ? sessionStorage.getItem('offline-sync-token') : activeToken;
    if (!token) return publishSyncState(true);
    const queue = await offline().listQueue();
    for (const item of queue) {
        try {
            const response = await fetch(`${apiBaseUrl}${item.url}`, {
                method: item.method,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                    'Idempotency-Key': item.idempotencyKey,
                },
                body: ['GET', 'HEAD'].includes(item.method) ? undefined : JSON.stringify(item.data),
            });
            if (!response.ok) throw new Error((await response.json().catch(() => null))?.message || `HTTP ${response.status}`);
            await offline().completeQueueItem(item.id);
        } catch (error) {
            await offline().failQueueItem(item.id, error instanceof Error ? error.message : 'Sync failed');
            break;
        }
    }
    await publishSyncState(true);
};

if (typeof window !== 'undefined') {
    window.addEventListener('online', flushSyncQueue);
    window.addEventListener('offline', () => publishSyncState(false));
    window.setInterval(flushSyncQueue, 15000);
    window.setTimeout(() => publishSyncState(navigator.onLine), 0);
}

axiosClient.interceptors.request.use(async (config) => {
    const activeToken = sessionStorage.getItem('token');
    const token = activeToken?.startsWith('offline:') ? sessionStorage.getItem('offline-sync-token') : activeToken;
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

axiosClient.interceptors.response.use(
    async (response) => {
        const method = String(response.config.method || 'get').toUpperCase();
        if (method === 'GET' && offline()) await offline().setCache(cacheKey(response.config), response.data);

        const url = String(response.config.url || '');
        if (/\/auth\/(staff-login|login)$/.test(url) && offline()) {
            const request = parseBody(response.config.data) || {};
            const loginKey = request.staffCode || request.email;
            const secret = request.pin || request.password;
            if (loginKey && secret) await offline().saveAccount(loginKey, secret, response.data);
            if (response.data?.token) sessionStorage.setItem('offline-sync-token', response.data.token);
        }
        flushSyncQueue();
        return response?.data ?? response;
    },
    async (error) => {
        const config = error?.config || {};
        const method = String(config.method || 'get').toUpperCase();
        const url = String(config.url || '');
        const networkFailure = !error?.response;

        if (networkFailure && offline()) {
            if (method === 'GET') {
                const cached = await offline().getCache(cacheKey(config));
                if (cached) {
                    await publishSyncState(false);
                    return cached.data;
                }
            }

            if (method === 'POST' && /\/auth\/(staff-login|login)$/.test(url)) {
                const request = parseBody(config.data) || {};
                const cachedAccount = await offline().authenticate(request.staffCode || request.email, request.pin || request.password);
                if (cachedAccount) {
                    await publishSyncState(false);
                    return cachedAccount;
                }
            }

            if (mutationAllowList.some(pattern => pattern.test(url))) {
                const data = parseBody(config.data);
                const optimisticResult = await applyOptimisticMutation(method, url, data || {});
                const queued = await offline().enqueue({ method, url, data: parseBody(config.data) });
                await publishSyncState(false);
                return { success: true, offline: true, queued: true, ...(optimisticResult || {}), data: { offline: true, queued: true, operationId: queued.id } };
            }
        }

        const status = error?.response?.status;
        const message = String(error?.response?.data?.message || '');
        const authenticationFailed = status === 401 || /invalid token|session expired|no token provided/i.test(message);
        const isLoginRequest = /\/auth\/login|\/staff-login/i.test(url);
        if (authenticationFailed && !isLoginRequest) {
            sessionStorage.removeItem('token');
            localStorage.removeItem('user');
            localStorage.removeItem('permissions');
            localStorage.setItem('sessionMessage', 'Your session expired. Please log in again.');
            if (window.location.hash !== '#/login') window.location.hash = '#/login';
        }
        return Promise.reject(error);
    }
);

export { flushSyncQueue };
export default axiosClient;
