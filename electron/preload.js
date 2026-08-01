const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
	onRequestExitConfirm: (callback) => {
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
		saveAccount: (loginKey, secret, response) => ipcRenderer.invoke('offline:account-save', loginKey, secret, response),
		authenticate: (loginKey, secret) => ipcRenderer.invoke('offline:account-login', loginKey, secret),
	},
});
