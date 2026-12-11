const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('node:assert/strict');
const { test, mock } = require('node:test');

// Execute the actual POS interceptor bodies with offline/network dependencies
// replaced. No Electron, browser timers, database or real network is used.
function interceptors() {
  let success, failure;
  const offline = { setCache: mock.fn(async () => {}), getCache: mock.fn(async () => ({ data: { cached: true } })), listQueue: mock.fn(async () => []) };
  const client = { interceptors: { request: { use() {} }, response: { use(ok, error) { success = ok; failure = error; } } } };
  const filename = path.resolve(__dirname, '../src/api/axiosClient.js');
  const source = fs.readFileSync(filename, 'utf8')
    .replace(/^import .+ from .+;\r?\n/gm, '')
    .replace(/import\.meta\.env/g, 'testEnv')
    .replace(/^export \{ flushSyncQueue \};\r?\n/gm, '')
    .replace(/^export default axiosClient;\r?\n?/gm, '');
  vm.runInNewContext(source, {
    axios: { create: () => client }, testEnv: {}, URLSearchParams,
    replayOfflineQueue: mock.fn(), applyOptimisticMutation: mock.fn(), getOfflineMutationDecision: () => ({ allowed: false }),
    navigator: { onLine: true }, sessionStorage: { getItem: () => null }, localStorage: {},
    CustomEvent: class {},
    window: { electronAPI: { offline }, addEventListener() {}, setInterval() {}, setTimeout() {}, dispatchEvent() {}, location: { hash: '#/tables' } }
  }, { filename });
  return { success, failure, offline };
}

test('payment status opt-out prevents explicit offline cache writes', async () => {
  const { success, offline } = interceptors();
  const data = { success: true, data: { status: 'Pending' } };
  assert.deepEqual(await success({ config: { method: 'GET', url: '/payments/sepay/SYNTHETIC/status', skipOfflineCache: true }, data }), data);
  assert.equal(offline.setCache.mock.calls.length, 0);
});

test('payment status network failure cannot return a stale cached Paid response', async () => {
  const { failure, offline } = interceptors();
  const error = { config: { method: 'GET', url: '/payments/sepay/SYNTHETIC/status', skipOfflineCache: true } };
  await assert.rejects(failure(error), observed => observed === error);
  assert.equal(offline.getCache.mock.calls.length, 0);
});

test('ordinary GET cache/fallback behavior remains compatible', async () => {
  const { success, failure, offline } = interceptors();
  const config = { method: 'GET', url: '/products' };
  await success({ config, data: { data: [] } });
  assert.equal(offline.setCache.mock.calls.length, 1);
  assert.deepEqual(await failure({ config }), { cached: true });
  assert.equal(offline.getCache.mock.calls.length, 1);
});
