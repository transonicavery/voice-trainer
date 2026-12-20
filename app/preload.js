const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlayApi', {
  close: () => ipcRenderer.send('overlay-close'),
  quit: () => ipcRenderer.send('app-quit'),
  lock: (rect) => ipcRenderer.send('overlay-lock', rect),   // Unlock button rect, or null to unlock
  grab: (mode) => ipcRenderer.send('overlay-grab', mode),
  grabMove: () => ipcRenderer.send('overlay-grab-move'),
  grabEnd: () => ipcRenderer.send('overlay-grab-end'),
  onClosed: (fn) => ipcRenderer.on('overlay-closed', () => fn())
});

contextBridge.exposeInMainWorld('updateApi', {
  get: () => ipcRenderer.invoke('update-get'),
  check: () => ipcRenderer.send('update-check'),
  install: () => ipcRenderer.send('update-install'),
  onStatus: (fn) => ipcRenderer.on('update-status', (e, s) => fn(s))
});
