// API helper: sends axiosClient requests to the backend and returns data to a page.
// All POS HTTP calls pass here. Add the token, call the backend, or use safe offline work.
import axios from 'axios';
import { replayOfflineQueue } from '../services/offline/offlineSync';
import { applyOptimisticMutation } from '../services/offline/offlineMutations';
import { getOfflineMutationDecision } from '../services/offline/offlinePolicy';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').trim().replace(/\/$/, '');
// API step: runs the offline step, then returns backend data to the calling page.
const offline = () => window.electronAPI?.offline;
const READ_TIMEOUT_MS = 4000;
// A slow write may still succeed on the server, so give it longer before queueing.
const WRITE_TIMEOUT_MS = 10000;
const axiosClient = axios.create({
    baseURL: apiBaseUrl,
    headers: { 'Content-Type': 'application/json' },
    // Do not leave the POS waiting for the operating-system network timeout.
    // If a network adapter looks connected but the API is unreachable, fall
    // back to the local SQLite cache after this short bounded attempt.
    timeout: READ_TIMEOUT_MS,
});

// API step: creates one key per user action so the server can recognise a retry of it.
const createIdempotencyKey = () => globalThis.crypto.randomUUID?.()
    ?? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');

// API step: turns input values into parse body, then returns backend data to the calling page.
const parseBody = (value) => {
    if (value == null || typeof value !== 'string') return value;
    try { return JSON.parse(value); } catch { return value; }
};

// API step: runs the cache key step, then returns backend data to the calling page.
const cacheKey = (config) => {
    const params = new URLSearchParams();
    Object.entries(config.params || {}).sort(([a], [b]) => a.localeCompare(b)).forEach(([key, value]) => {
        if (key !== 'refresh' && value != null) params.set(key, String(value));
    });
    return `${String(config.method || 'get').toUpperCase()}:${config.url}${params.size ? `?${params}` : ''}`;
};

// API step: runs the publish sync state step, then returns backend data to the calling page.
const publishSyncState = async (online = navigator.onLine) => {
    const queued = await offline()?.listQueue?.() || [];
    window.dispatchEvent(new CustomEvent('pos:sync-status', { detail: { online, queued: queued.length, blocked: queued.filter(item => item.blocked).length } }));
};

// API step: sends queued work, then returns backend data to the calling page.
const runSyncQueue = async () => {
    if (!navigator.onLine || !offline()) return publishSyncState(false);
    const activeToken = sessionStorage.getItem('token');
    const token = activeToken?.startsWith('offline:') ? sessionStorage.getItem('offline-sync-token') : activeToken;
    if (!token) return publishSyncState(true);
    await replayOfflineQueue({ store: offline(), token, apiBaseUrl });
    await publishSyncState(true);
};

// Every response starts a flush, so share one run instead of sending the same item several times.
let activeFlush = null;
const flushSyncQueue = () => {
    activeFlush ||= runSyncQueue().finally(() => { activeFlush = null; });
    return activeFlush;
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

    // The queued retry reuses this key, so a request that did reach the server
    // before timing out is replayed instead of being executed twice.
    if (getOfflineMutationDecision(config.method, config.url, parseBody(config.data) || {}).allowed) {
        config.headers['Idempotency-Key'] ||= createIdempotencyKey();
        config.timeout = WRITE_TIMEOUT_MS;
    }

    // navigator.onLine changes immediately when Wi-Fi/Ethernet is disabled.
    // Rejecting here deliberately sends the request to the existing offline
    // response handler, which serves GET cache or queues an allowed mutation.
    if (!navigator.onLine && offline()) {
        const error = new Error('POS is offline; using the local data store.');
        error.code = 'ERR_POS_OFFLINE';
        error.config = config;
        return Promise.reject(error);
    }
    return config;
});

axiosClient.interceptors.response.use(
    async (response) => {
        const method = String(response.config.method || 'get').toUpperCase();
        if (method === 'GET' && !response.config.skipOfflineCache && offline()) await offline().setCache(cacheKey(response.config), response.data);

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
            if (method === 'GET' && !config.skipOfflineCache) {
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

            const data = parseBody(config.data) || {};
            const decision = getOfflineMutationDecision(method, url, data);
            if (decision.reason) {
                const offlineTenderError = new Error(decision.reason);
                offlineTenderError.code = decision.code;
                offlineTenderError.offline = true;
                return Promise.reject(offlineTenderError);
            }
            if (decision.allowed) {
                const optimisticResult = await applyOptimisticMutation(offline(), method, url, data);
                const queued = await offline().enqueue({ method, url, data: parseBody(config.data), idempotencyKey: config.headers?.['Idempotency-Key'] });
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
