// Test file: checks offlineStore.test behavior and protects it from later changes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, beforeEach, describe, test } = require('node:test');

const OfflineStore = require('../electron/offlineStore');

describe('OfflineStore', () => {
    let directory;
    let store;
    const tokenProtection = {
        encrypt: token => Buffer.from(`protected:${token}`).toString('base64'),
        decrypt: token => Buffer.from(token, 'base64').toString('utf8').replace(/^protected:/, ''),
    };

    beforeEach(() => {
        directory = fs.mkdtempSync(path.join(os.tmpdir(), 'maison-lucas-offline-test-'));
        store = new OfflineStore(directory, tokenProtection);
    });

    afterEach(() => {
        store?.close();
        fs.rmSync(directory, { recursive: true, force: true });
    });

    test('stores, reads and replaces cached API responses', () => {
        assert.equal(store.getCache('GET:/products'), null);

        store.setCache('GET:/products', { data: [{ id: 1, name: 'Pizza' }] });
        const first = store.getCache('GET:/products');
        assert.deepEqual(first.data, { data: [{ id: 1, name: 'Pizza' }] });
        assert.match(first.updatedAt, /^\d{4}-\d{2}-\d{2}T/);

        store.setCache('GET:/products', { data: [{ id: 2, name: 'Salad' }] });
        assert.deepEqual(store.getCache('GET:/products').data, { data: [{ id: 2, name: 'Salad' }] });
    });

    test('queues a mutation with its payload and generated idempotency key', () => {
        const result = store.enqueue({ method: 'POST', url: '/orders', data: { tableId: 3 } });
        const queue = store.listQueue();

        assert.equal(queue.length, 1);
        assert.equal(queue[0].id, result.id);
        assert.equal(queue[0].idempotencyKey, result.idempotencyKey);
        assert.equal(queue[0].method, 'POST');
        assert.equal(queue[0].url, '/orders');
        assert.deepEqual(queue[0].data, { tableId: 3 });
        assert.equal(queue[0].attempts, 0);
    });

    test('rejects duplicate idempotency keys', () => {
        store.enqueue({ method: 'POST', url: '/orders', data: {}, idempotencyKey: 'same-operation' });

        assert.throws(
            () => store.enqueue({ method: 'POST', url: '/orders', data: {}, idempotencyKey: 'same-operation' }),
            /UNIQUE constraint failed/
        );
        assert.equal(store.listQueue().length, 1);
    });

    test('records failed synchronization attempts and removes completed work', () => {
        const { id } = store.enqueue({ method: 'PATCH', url: '/tables/2', data: { status: 'Occupied' } });

        store.failQueueItem(id, 'Network unavailable');
        store.failQueueItem(id, 'Server unavailable');
        const failed = store.listQueue()[0];
        assert.equal(failed.attempts, 2);
        assert.equal(failed.lastError, 'Server unavailable');

        store.completeQueueItem(id);
        assert.deepEqual(store.listQueue(), []);
    });

    test('sets actions aside, and gives a new key only when the server refused them', () => {
        const refused = store.enqueue({ method: 'POST', url: '/orders/create', data: { tableId: 1 } });
        const unknown = store.enqueue({ method: 'POST', url: '/orders/create', data: { tableId: 2 } });
        store.blockQueueItem(refused.id, 'Out of stock', 'refused');
        store.blockQueueItem(unknown.id, 'No answer', 'unknown');
        const blocked = Object.fromEntries(store.listQueue().map(item => [item.id, item]));
        assert.equal(blocked[refused.id].blocked, 'refused');
        assert.equal(blocked[refused.id].lastError, 'Out of stock');
        assert.equal(blocked[unknown.id].blocked, 'unknown');

        store.retryQueueItem(refused.id);
        store.retryQueueItem(unknown.id);
        const retried = Object.fromEntries(store.listQueue().map(item => [item.id, item]));
        assert.equal(retried[refused.id].blocked, null);
        assert.notEqual(retried[refused.id].idempotencyKey, refused.idempotencyKey);
        assert.equal(retried[unknown.id].idempotencyKey, unknown.idempotencyKey);
    });

    test('adds the new column to a queue saved by an older version', () => {
        store.enqueue({ method: 'POST', url: '/orders', data: { tableId: 1 }, idempotencyKey: 'old-item' });
        store.database.exec('ALTER TABLE sync_queue DROP COLUMN blocked');
        store.close();
        store = new OfflineStore(directory, tokenProtection);
        assert.equal(store.listQueue()[0].idempotencyKey, 'old-item');
        assert.equal(store.listQueue()[0].blocked, null);
    });

    test('authenticates a cached account without storing its plaintext secret or cloud token', () => {
        store.saveAccount('  ADMIN@RMS.COM ', 'admin123', {
            token: 'cloud-jwt-token',
            user: { id: 1, email: 'admin@rms.com', permissions: ['orders.view'] },
        });

        const row = store.database.prepare('SELECT * FROM offline_accounts').get();
        assert.equal(row.login_key, 'admin@rms.com');
        assert.notEqual(row.secret_hash, 'admin123');
        assert.equal(row.response_payload.includes('cloud-jwt-token'), false);

        const response = store.authenticateOffline('ADMIN@RMS.COM', 'admin123');
        assert.equal(response.offline, true);
        assert.equal(response.token, 'offline:admin@rms.com');
        assert.equal(response.cloudSyncToken, 'cloud-jwt-token');
        assert.equal(response.user.id, 1);
    });

    test('rejects an incorrect offline secret and an unknown account', () => {
        store.saveAccount('0001', '1234', { token: 'staff-token', user: { id: 2 } });

        assert.equal(store.authenticateOffline('0001', '9999'), null);
        assert.equal(store.authenticateOffline('9999', '1234'), null);
    });

    test('replaces cached account credentials after an online login', () => {
        store.saveAccount('0001', '1234', { token: 'old-token', user: { id: 2 } });
        store.saveAccount('0001', '5678', { token: 'new-token', user: { id: 2 } });

        assert.equal(store.authenticateOffline('0001', '1234'), null);
        assert.equal(store.authenticateOffline('0001', '5678').cloudSyncToken, 'new-token');
    });

    test('preserves cache, queue and offline accounts after the database is reopened', () => {
        store.setCache('GET:/tables', { data: [{ id: 10 }] });
        store.enqueue({ method: 'POST', url: '/orders', data: { tableId: 10 }, idempotencyKey: 'persisted-operation' });
        store.saveAccount('0002', '2468', { token: 'persisted-token', user: { id: 3 } });
        store.close();

        store = new OfflineStore(directory, tokenProtection);

        assert.deepEqual(store.getCache('GET:/tables').data, { data: [{ id: 10 }] });
        assert.equal(store.listQueue()[0].idempotencyKey, 'persisted-operation');
        assert.equal(store.authenticateOffline('0002', '2468').cloudSyncToken, 'persisted-token');
    });
});
