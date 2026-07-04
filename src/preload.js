const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('banshouAPI', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  saveConfig: (config) => ipcRenderer.invoke('save-config', config),
  getServerStatus: () => ipcRenderer.invoke('get-server-status'),
  restartServer: (config) => ipcRenderer.invoke('restart-server', config),
  selectFile: () => ipcRenderer.invoke('select-file'),
  selectImage: () => ipcRenderer.invoke('select-image'),
  extractExeIcon: (exePath) => ipcRenderer.invoke('extract-exe-icon', exePath),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  showWindow: () => ipcRenderer.invoke('show-window'),
  setAutoStart: (enable) => ipcRenderer.invoke('set-auto-start', enable)
});
