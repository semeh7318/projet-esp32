// Runs as plain Node (not Electron), so `require('electron')` resolves to the
// electron.exe binary path rather than the runtime API. Needed because VS
// Code's own integrated terminal sets ELECTRON_RUN_AS_NODE=1 in its
// environment; that variable is inherited by anything spawned from it
// (including `npm run electron:dev`), and Electron checks for the variable's
// mere presence, so merely re-setting it to an empty string is not enough —
// it has to be deleted from the child's env before Electron is spawned.
const { spawn } = require('child_process');
const path = require('path');

const electronPath = require('electron');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, [path.join(__dirname, 'main.js')], {
  stdio: 'inherit',
  env
});

child.on('exit', (code) => process.exit(code === null ? 1 : code));
