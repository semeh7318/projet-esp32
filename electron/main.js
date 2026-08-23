const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { fork } = require('child_process');

const isDev = !app.isPackaged;
const DEV_CLIENT_URL = process.env.ELECTRON_START_URL || 'http://localhost:5173';

let mainWindow = null;
let serverProcess = null;

function pingHealth(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 400);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(2000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForHealth(url, timeoutMs = 30000, intervalMs = 500) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await pingHealth(url)) return true;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}

// In production the Express/Mongo backend that used to run via `npm start`
// is forked as a child process inside the packaged app and reused as-is.
function startProductionBackend() {
  const resourcesRoot = process.resourcesPath;
  const serverEntry = path.join(resourcesRoot, 'server', 'index.js');
  const envPath = path.join(resourcesRoot, '.env');
  const envExamplePath = path.join(resourcesRoot, '.env.example');

  if (!fs.existsSync(envPath)) {
    dialog.showErrorBox(
      'Configuration required',
      `No .env file was found next to the application.\n\n` +
        `Copy:\n${envExamplePath}\n\nto:\n${envPath}\n\n` +
        `and fill in your MongoDB URI, JWT secret and other settings, then restart the app.`
    );
    app.quit();
    return Promise.reject(new Error('Missing .env'));
  }

  require('dotenv').config({ path: envPath });

  const port = process.env.PORT || 5000;
  process.env.PORT = String(port);
  // Force same-origin CLIENT_URL: the packaged window always loads the
  // backend's own port, regardless of what CLIENT_URL is set to in .env
  // (which is normally the Vite dev server address and would break the
  // Socket.IO CORS check here).
  process.env.CLIENT_URL = `http://localhost:${port}`;

  serverProcess = fork(serverEntry, [], {
    cwd: resourcesRoot,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    stdio: 'inherit'
  });

  serverProcess.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      dialog.showErrorBox(
        'Backend stopped',
        `The application server exited unexpectedly (code ${code}). The app will close.`
      );
      app.quit();
    }
  });

  return waitForHealth(`http://localhost:${port}/api/health`).then((ok) => {
    if (!ok) throw new Error('Backend did not become ready in time');
  });
}

function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.loadURL(url);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    if (isDev) {
      createWindow(DEV_CLIENT_URL);
    } else {
      await startProductionBackend();
      const port = process.env.PORT || 5000;
      createWindow(`http://localhost:${port}`);
    }
  } catch (e) {
    dialog.showErrorBox('Startup error', e.message || String(e));
    app.quit();
    return;
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      const port = process.env.PORT || 5000;
      createWindow(isDev ? DEV_CLIENT_URL : `http://localhost:${port}`);
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (serverProcess && !serverProcess.killed) serverProcess.kill();
});
