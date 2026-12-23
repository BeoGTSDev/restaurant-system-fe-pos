// Electron code for trusted desktop work outside the browser page.
// Trusted desktop process: create the window and handle OS, secure storage, and local data work.
const { app, BrowserWindow, Menu, ipcMain, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const OfflineStore = require('./offlineStore');
const isDev = process.env.NODE_ENV === 'development';

// Ensure Electron uses a project-local userData folder to avoid OS cache permission issues during dev
if (isDev) {
    const userDataPath = path.join(__dirname, '..', '..', '.electron-user-data');
    try {
        if (!fs.existsSync(userDataPath)) fs.mkdirSync(userDataPath, { recursive: true });
        app.setPath('userData', userDataPath);
    } catch (e) {
        console.warn('Failed to set development userData path:', e?.message || e);
    }
}


// Desktop step: creates or starts create window in the trusted Electron process and returns the result through IPC.
function createWindow() {
    let exitPromptOpen = false;

    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        title: "Maison Lucas POS",
        icon: path.join(__dirname, '..', 'build', 'icon.png'),
        frame: false,
        autoHideMenuBar: true,
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            preload: path.join(__dirname, 'preload.js') 
        }
    });

    Menu.setApplicationMenu(null);
    win.removeMenu();

    win.once('ready-to-show', () => {
        win.maximize();
        win.show();
    });

    win.webContents.on('before-input-event', (event, input) => {
        const key = (input.key || '').toLowerCase();
        const isQuitCombo = input.type === 'keyDown' && input.control && key === 'q';

        if (isQuitCombo) {
            event.preventDefault();
            if (!exitPromptOpen) {
                exitPromptOpen = true;
                win.webContents.send('app:request-exit-confirm');
            }
        }
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event, url) => {
        const allowed = url.startsWith('file://') || (isDev && url.startsWith('http://localhost:5173'));
        if (!allowed) event.preventDefault();
    });

    // Desktop step: handles the handle confirm exit action in the trusted Electron process and returns the result through IPC.
    const handleConfirmExit = (evt) => {
        if (evt.sender === win.webContents) {
            app.quit();
        }
    };

    // Desktop step: handles the handle cancel exit action in the trusted Electron process and returns the result through IPC.
    const handleCancelExit = (evt) => {
        if (evt.sender === win.webContents) {
            exitPromptOpen = false;
        }
    };

    ipcMain.on('app:confirm-exit', handleConfirmExit);
    ipcMain.on('app:cancel-exit', handleCancelExit);

    win.on('closed', () => {
        ipcMain.removeListener('app:confirm-exit', handleConfirmExit);
        ipcMain.removeListener('app:cancel-exit', handleCancelExit);
    });

if (isDev) {
    win.loadURL('http://localhost:5173');
} else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
}
};

app.whenReady().then(() => {
    const offlineStore = new OfflineStore(app.getPath('userData'), {
        encrypt: value => safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(value).toString('base64') : null,
        decrypt: value => {
            try { return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(Buffer.from(value, 'base64')) : null; }
            catch { return null; }
        },
    });
    ipcMain.handle('offline:cache-get', (_event, key) => offlineStore.getCache(key));
    ipcMain.handle('offline:cache-set', (_event, key, data) => offlineStore.setCache(key, data));
    ipcMain.handle('offline:queue-add', (_event, request) => offlineStore.enqueue(request));
    ipcMain.handle('offline:queue-list', () => offlineStore.listQueue());
    ipcMain.handle('offline:queue-complete', (_event, id) => offlineStore.completeQueueItem(id));
    ipcMain.handle('offline:queue-fail', (_event, id, message) => offlineStore.failQueueItem(id, message));
    ipcMain.handle('offline:queue-block', (_event, id, message, outcome) => offlineStore.blockQueueItem(id, message, outcome));
    ipcMain.handle('offline:queue-retry', (_event, id) => offlineStore.retryQueueItem(id));
    ipcMain.handle('offline:account-save', (_event, loginKey, secret, response) => offlineStore.saveAccount(loginKey, secret, response));
    ipcMain.handle('offline:account-login', (_event, loginKey, secret) => offlineStore.authenticateOffline(loginKey, secret));
    createWindow();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
