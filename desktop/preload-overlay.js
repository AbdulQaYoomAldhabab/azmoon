const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('azmoon', {
  ready: () => ipcRenderer.send('overlay-ready'),
  setIgnore: (v) => ipcRenderer.send('set-ignore', v),
  actDone: () => ipcRenderer.send('act-done'),
  onPlay: (cb) => ipcRenderer.on('play', (_e, m) => cb(m)),
  onStop: (cb) => ipcRenderer.on('stop', () => cb()),
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
});
