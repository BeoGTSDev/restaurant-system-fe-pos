const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const isDev = process.env.NODE_ENV === 'development';

// Ensure Electron uses a project-local userData folder to avoid OS cache permission issues during dev
const userDataPath = path.join(__dirname, '..', '..', '.electron-user-data');
try {
    if (!fs.existsSync(userDataPath)) fs.mkdirSync(userDataPath, { recursive: true });
    app.setPath('userData', userDataPath);
} catch (e) {
    // non-fatal; log to console if available
    console.warn('Failed to set custom userData path for Electron:', e?.message || e);
}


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

    const handleConfirmExit = (evt) => {
        if (evt.sender === win.webContents) {
            app.quit();
        }
    };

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

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
