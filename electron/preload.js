// Electron code for trusted desktop work outside the browser page.
// Safe bridge: React calls window.electronAPI, then IPC sends the request to main.js.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
	onRequestExitConfirm: (callback) => {
		// Desktop step: handles the handler action in the trusted Electron process and returns the result through IPC.
		const handler = () => callback();
		ipcRenderer.on('app:request-exit-confirm', handler);
		return () => ipcRenderer.removeListener('app:request-exit-confirm', handler);
	},
	confirmExit: () => ipcRenderer.send('app:confirm-exit'),
	cancelExit: () => ipcRenderer.send('app:cancel-exit'),
	offline: {
		getCache: (key) => ipcRenderer.invoke('offline:cache-get', key),
		setCache: (key, data) => ipcRenderer.invoke('offline:cache-set', key, data),
		enqueue: (request) => ipcRenderer.invoke('offline:queue-add', request),
		listQueue: () => ipcRenderer.invoke('offline:queue-list'),
		completeQueueItem: (id) => ipcRenderer.invoke('offline:queue-complete', id),
		failQueueItem: (id, message) => ipcRenderer.invoke('offline:queue-fail', id, message),
		blockQueueItem: (id, message, outcome) => ipcRenderer.invoke('offline:queue-block', id, message, outcome),
		retryQueueItem: (id) => ipcRenderer.invoke('offline:queue-retry', id),
		saveAccount: (loginKey, secret, response) => ipcRenderer.invoke('offline:account-save', loginKey, secret, response),
		authenticate: (loginKey, secret) => ipcRenderer.invoke('offline:account-login', loginKey, secret),
	},
});
