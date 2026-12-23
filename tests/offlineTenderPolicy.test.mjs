// Test file: checks offlineTenderPolicy.test behavior and protects it from later changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import { applyOptimisticMutation } from '../src/services/offline/offlineMutations.js';
import { getOfflineMutationDecision } from '../src/services/offline/offlinePolicy.js';

const require = createRequire(import.meta.url);
const OfflineStore = require('../electron/offlineStore');

test('TC38 blocks every non-cash settlement while offline', () => {
    for (const paymentMethod of ['Card', 'Bank Transfer', 'Other', 'SePay']) {
        const decision = getOfflineMutationDecision('PUT', '/orders/table/12/pay', { paymentMethod });
        assert.equal(decision.allowed, false);
        assert.equal(decision.code, 'OFFLINE_TENDER_REQUIRES_ONLINE');
        assert.match(decision.reason, /requires an online provider verification/i);
    }
});

test('cancellation is never queued, so the supervisor PIN is not stored', () => {
    const decision = getOfflineMutationDecision('POST', '/orders/items/5/cancel', { approverPin: '0000' });
    assert.equal(decision.allowed, false);
    assert.equal(decision.code, 'CANCELLATION_REQUIRES_ONLINE');
});

test('TC39 completes the local cash settlement state and persists its replay operation', async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'maison-lucas-tc39-'));
    let store = new OfflineStore(directory);
    try {
        await store.setCache('GET:/orders', { data: [{ id: 71, tableId: 12, status: 'Pending' }] });
        await store.setCache('GET:/tables', { data: [{ id: 12, status: 'BillCheck' }] });

        const payload = { paymentMethod: 'Cash', cashReceived: 500000 };
        const decision = getOfflineMutationDecision('PUT', '/orders/table/12/pay', payload);
        assert.equal(decision.allowed, true);
        await applyOptimisticMutation(store, 'PUT', '/orders/table/12/pay', payload);
        const queued = store.enqueue({ method: 'PUT', url: '/orders/table/12/pay', data: payload, idempotencyKey: 'tc39-cash-settlement' });

        assert.equal((await store.getCache('GET:/orders')).data.data.length, 0);
        assert.equal((await store.getCache('GET:/tables')).data.data[0].status, 'CustomerPaid');
        assert.equal(queued.idempotencyKey, 'tc39-cash-settlement');

        store.close();
        store = new OfflineStore(directory);
        const persisted = store.listQueue();
        assert.equal(persisted.length, 1);
        assert.equal(persisted[0].data.paymentMethod, 'Cash');
        assert.equal(persisted[0].url, '/orders/table/12/pay');
    } finally {
        store.close();
        fs.rmSync(directory, { recursive: true, force: true });
    }
});
