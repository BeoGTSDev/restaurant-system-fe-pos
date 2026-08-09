// Electron code for trusted desktop work outside the browser page.
// Store cached API data and queued writes in local SQLite while the cloud server is offline.
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

class OfflineStore {
    constructor(userDataPath, tokenProtection = {}) {
        this.encryptToken = tokenProtection.encrypt;
        this.decryptToken = tokenProtection.decrypt;
        this.database = new DatabaseSync(path.join(userDataPath, 'maison-lucas-pos.sqlite'));
        this.database.exec(`
            PRAGMA journal_mode = WAL;
            PRAGMA foreign_keys = ON;
            CREATE TABLE IF NOT EXISTS api_cache (
                cache_key TEXT PRIMARY KEY,
                payload TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sync_queue (
                id TEXT PRIMARY KEY,
                method TEXT NOT NULL,
                url TEXT NOT NULL,
                payload TEXT,
                idempotency_key TEXT NOT NULL UNIQUE,
                created_at TEXT NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                last_error TEXT
            );
            CREATE TABLE IF NOT EXISTS offline_accounts (
                login_key TEXT PRIMARY KEY,
                secret_hash TEXT NOT NULL,
                secret_salt TEXT NOT NULL,
                response_payload TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
        `);
    }

    getCache(key) {
        const row = this.database.prepare('SELECT payload, updated_at FROM api_cache WHERE cache_key = ?').get(key);
        return row ? { data: JSON.parse(row.payload), updatedAt: row.updated_at } : null;
    }

    setCache(key, data) {
        this.database.prepare(`INSERT INTO api_cache(cache_key,payload,updated_at) VALUES(?,?,?)
            ON CONFLICT(cache_key) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at`)
            .run(key, JSON.stringify(data), new Date().toISOString());
        return true;
    }

    enqueue(request) {
        const id = crypto.randomUUID();
        const idempotencyKey = request.idempotencyKey || crypto.randomUUID();
        this.database.prepare(`INSERT INTO sync_queue(id,method,url,payload,idempotency_key,created_at)
            VALUES(?,?,?,?,?,?)`).run(id, request.method, request.url, JSON.stringify(request.data ?? null), idempotencyKey, new Date().toISOString());
        return { id, idempotencyKey };
    }

    listQueue() {
        return this.database.prepare('SELECT * FROM sync_queue ORDER BY created_at, id').all().map(row => ({
            id: row.id, method: row.method, url: row.url, data: JSON.parse(row.payload || 'null'),
            idempotencyKey: row.idempotency_key, createdAt: row.created_at, attempts: row.attempts, lastError: row.last_error,
        }));
    }

    completeQueueItem(id) {
        this.database.prepare('DELETE FROM sync_queue WHERE id = ?').run(id);
        return true;
    }

    failQueueItem(id, message) {
        this.database.prepare('UPDATE sync_queue SET attempts=attempts+1,last_error=? WHERE id=?').run(String(message || 'Sync failed'), id);
        return true;
    }

    saveAccount(loginKey, secret, response) {
        const normalizedLoginKey = String(loginKey || '').trim().toLowerCase();
        const salt = crypto.randomBytes(16).toString('hex');
        const hash = crypto.scryptSync(String(secret), salt, 64).toString('hex');
        const storedResponse = { ...response };
        if (storedResponse.token) {
            storedResponse.protectedCloudToken = this.encryptToken?.(storedResponse.token) || null;
            delete storedResponse.token;
        }
        this.database.prepare(`INSERT INTO offline_accounts(login_key,secret_hash,secret_salt,response_payload,updated_at)
            VALUES(?,?,?,?,?) ON CONFLICT(login_key) DO UPDATE SET secret_hash=excluded.secret_hash,
            secret_salt=excluded.secret_salt,response_payload=excluded.response_payload,updated_at=excluded.updated_at`)
            .run(normalizedLoginKey, hash, salt, JSON.stringify(storedResponse), new Date().toISOString());
        return true;
    }

    authenticateOffline(loginKey, secret) {
        const normalizedLoginKey = String(loginKey || '').trim().toLowerCase();
        const row = this.database.prepare('SELECT * FROM offline_accounts WHERE login_key=?').get(normalizedLoginKey);
        if (!row) return null;
        const actual = crypto.scryptSync(String(secret), row.secret_salt, 64);
        const expected = Buffer.from(row.secret_hash, 'hex');
        if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
        const response = JSON.parse(row.response_payload);
        const cloudSyncToken = response.protectedCloudToken ? this.decryptToken?.(response.protectedCloudToken) : null;
        delete response.protectedCloudToken;
        return {
            ...response,
            cloudSyncToken,
            token: `offline:${normalizedLoginKey}`,
            offline: true,
        };
    }

    close() {
        this.database.close();
    }
}

module.exports = OfflineStore;
