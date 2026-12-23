// Test file: checks offlineSync.test behavior and protects it from later changes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { replayOfflineQueue } from '../src/services/offline/offlineSync.js';

test('reconnect replays an offline order once and the same key cannot duplicate it', async () => {
    const queue = [{ id: 'local-1', method: 'POST', url: '/orders/create', data: { tableId: 3, items: [{ productId: 8, quantity: 1 }] }, idempotencyKey: 'order-key-1' }];
    const completed = [];
    const records = new Map();
    let inserts = 0;
    const store = {
        listQueue: async () => queue.filter(item => !completed.includes(item.id)),
        completeQueueItem: async id => completed.push(id),
        failQueueItem: async () => assert.fail('the replay must not fail'),
    };
    const server = async (_url, request) => {
        const key = request.headers['Idempotency-Key'];
        if (!records.has(key)) {
            inserts += 1;
            records.set(key, { orderId: 101, payload: JSON.parse(request.body) });
        }
        return { ok: true, status: 200, json: async () => records.get(key) };
    };

    const first = await replayOfflineQueue({ store, token: 'cloud-token', apiBaseUrl: 'http://postgres-api.test/api', fetchImpl: server });
    assert.deepEqual(first, { completed: 1, failed: 0, blocked: 0, remaining: 0 });

    completed.length = 0;
    const second = await replayOfflineQueue({ store, token: 'cloud-token', apiBaseUrl: 'http://postgres-api.test/api', fetchImpl: server });
    assert.deepEqual(second, { completed: 1, failed: 0, blocked: 0, remaining: 0 });
    assert.equal(inserts, 1);
    assert.equal(records.size, 1);
});

test('stops at the first server failure and retains queued work for retry', async () => {
    const queue = [{ id: '1', method: 'POST', url: '/orders/create', data: {}, idempotencyKey: 'failure-key' }];
    let attempts = 0;
    const store = {
        listQueue: async () => queue,
        completeQueueItem: async () => assert.fail('failed work must remain queued'),
        failQueueItem: async () => { attempts += 1; },
    };
    const result = await replayOfflineQueue({ store, token: 'token', apiBaseUrl: '/api', fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({ message: 'Unavailable' }) }) });
    assert.deepEqual(result, { completed: 0, failed: 1, blocked: 0, remaining: 1 });
    assert.equal(attempts, 1);
});

test('replays a request that had no body without sending the word null', async () => {
    const queue = [{ id: '1', method: 'PUT', url: '/tables/3/clean', data: null, idempotencyKey: 'clean-key' }];
    const store = { listQueue: async () => queue, completeQueueItem: async () => queue.pop(), failQueueItem: async () => assert.fail('must not fail') };
    let body = 'unset';
    await replayOfflineQueue({ store, token: 'token', apiBaseUrl: '/api', fetchImpl: async (_url, request) => { body = request.body; return { ok: true, status: 200 }; } });
    assert.equal(body, undefined);
});

const memoryStore = queue => ({
    listQueue: async () => queue,
    completeQueueItem: async id => queue.splice(queue.findIndex(item => item.id === id), 1),
    failQueueItem: async (id, message) => { const item = queue.find(entry => entry.id === id); item.attempts = (item.attempts || 0) + 1; item.lastError = message; },
    blockQueueItem: async (id, message, outcome) => Object.assign(queue.find(entry => entry.id === id), { blocked: outcome, lastError: message }),
});
const order = (id, tableId, extra = {}) => ({ id, method: 'POST', url: '/orders/create', data: { tableId }, idempotencyKey: id, ...extra });

test('a refused action is set aside, holds its own table and lets other tables sync', async () => {
    const queue = [order('refused', 1), { id: 'pay', method: 'PUT', url: '/orders/table/1/pay', data: {}, idempotencyKey: 'pay' }, order('other', 2)];
    const sent = [];
    const fetchImpl = async (_url, request) => {
        const key = request.headers['Idempotency-Key'];
        sent.push(key);
        return key === 'refused' ? { ok: false, status: 409, json: async () => ({ message: 'Out of stock' }) } : { ok: true, status: 200 };
    };
    const options = { store: memoryStore(queue), token: 't', apiBaseUrl: '/api', fetchImpl };
    assert.deepEqual(await replayOfflineQueue(options), { completed: 1, failed: 1, blocked: 1, remaining: 2 });
    assert.deepEqual(sent, ['refused', 'other']);
    assert.equal(queue[0].blocked, 'refused');
    assert.equal(queue[0].lastError, 'Out of stock');

    await replayOfflineQueue(options);
    assert.deepEqual(sent, ['refused', 'other'], 'set-aside work and what depends on it must not be sent again');
});

test('temporary answers wait, and an action that never finishes is set aside as unknown', async () => {
    for (const [status, code] of [[401], [423], [429], [500], [409, 'IDEMPOTENCY_PENDING']]) {
        const queue = [order('a', 1), order('b', 2)];
        const result = await replayOfflineQueue({ store: memoryStore(queue), token: 't', apiBaseUrl: '/api', fetchImpl: async () => ({ ok: false, status, json: async () => ({ code }) }) });
        assert.deepEqual(result, { completed: 0, failed: 1, blocked: 0, remaining: 2 }, `status ${status}`);
    }
    for (const [attempts, code] of [[19, 'IDEMPOTENCY_PENDING'], [0, 'IDEMPOTENCY_UNKNOWN']]) {
        const queue = [order('a', 1, { attempts })];
        await replayOfflineQueue({ store: memoryStore(queue), token: 't', apiBaseUrl: '/api', fetchImpl: async () => ({ ok: false, status: 409, json: async () => ({ code }) }) });
        assert.equal(queue[0].blocked, 'unknown');
    }
});
