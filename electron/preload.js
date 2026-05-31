const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
	onRequestExitConfirm: (callback) => {
		const handler = () => callback();
		ipcRenderer.on('app:request-exit-confirm', handler);
		return () => ipcRenderer.removeListener('app:request-exit-confirm', handler);
	},
	confirmExit: () => ipcRenderer.send('app:confirm-exit'),
	cancelExit: () => ipcRenderer.send('app:cancel-exit'),
});