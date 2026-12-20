const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlayApi', {
  close: () => ipcRenderer.send('overlay-close'),
  lock: (rect) => ipcRenderer.send('overlay-lock', rect),   // Unlock button rect, or null to unlock
  grab: (mode) => ipcRenderer.send('overlay-grab', mode),
  grabMove: () => ipcRenderer.send('overlay-grab-move'),
  grabEnd: () => ipcRenderer.send('overlay-grab-end'),
  onClosed: (fn) => ipcRenderer.on('overlay-closed', () => fn())
});
