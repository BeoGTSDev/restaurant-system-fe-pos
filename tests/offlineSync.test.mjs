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
    assert.deepEqual(first, { completed: 1, failed: 0, remaining: 0 });

    completed.length = 0;
    const second = await replayOfflineQueue({ store, token: 'cloud-token', apiBaseUrl: 'http://postgres-api.test/api', fetchImpl: server });
    assert.deepEqual(second, { completed: 1, failed: 0, remaining: 0 });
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
    assert.deepEqual(result, { completed: 0, failed: 1, remaining: 1 });
    assert.equal(attempts, 1);
});

test('replays a request that had no body without sending the word null', async () => {
    const queue = [{ id: '1', method: 'PUT', url: '/tables/3/clean', data: null, idempotencyKey: 'clean-key' }];
    const store = { listQueue: async () => queue, completeQueueItem: async () => queue.pop(), failQueueItem: async () => assert.fail('must not fail') };
    let body = 'unset';
    await replayOfflineQueue({ store, token: 'token', apiBaseUrl: '/api', fetchImpl: async (_url, request) => { body = request.body; return { ok: true, status: 200 }; } });
    assert.equal(body, undefined);
});
