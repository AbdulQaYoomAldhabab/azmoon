const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('azmoon', {
  getState: () => ipcRenderer.invoke('get-state'),
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
  set: (key, value) => ipcRenderer.send('set', key, value),
  play: (act) => ipcRenderer.send('play', act),
  playNow: () => ipcRenderer.send('play-now'),
  playAll: () => ipcRenderer.send('play-all'),
  setPhrases: (lang, line, list) => ipcRenderer.send('phrases-set', lang, line, list),
  resetPhrases: (lang, line) => ipcRenderer.send('phrases-reset', lang, line),
  openVoiceSettings: () => ipcRenderer.send('open-voice-settings'),
  quit: () => ipcRenderer.send('quit'),
});
