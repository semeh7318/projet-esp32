const { contextBridge } = require('electron');

// No privileged APIs are needed today since the renderer only talks to the
// bundled Express API over http/websocket, same as it does in the browser.
// Exposed here (instead of enabling nodeIntegration) so future desktop-only
// features have a safe place to attach without loosening webPreferences.
contextBridge.exposeInMainWorld('desktopApp', {
  isElectron: true
});
