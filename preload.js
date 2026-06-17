const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('todoAPI', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  saveConfig: (config) => ipcRenderer.invoke('save-config', config),
  toggleAlwaysOnTop: () => ipcRenderer.invoke('toggle-always-on-top'),
  getAlwaysOnTop: () => ipcRenderer.invoke('get-always-on-top'),
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  setOpacity: (value) => ipcRenderer.invoke('set-opacity', value),
  getOpacity: () => ipcRenderer.invoke('get-opacity'),
  archiveCompleted: (oldItems) => ipcRenderer.invoke('archive-completed', oldItems),
  getArchivePath: () => ipcRenderer.invoke('get-archive-path'),
  openArchive: () => ipcRenderer.invoke('open-archive'),
  loadTodos: () => ipcRenderer.invoke('load-todos'),
  saveTodos: (todos) => ipcRenderer.invoke('save-todos', todos),
  loadCompletedArchive: () => ipcRenderer.invoke('load-completed-archive'),
  saveCompletedArchive: (archive) => ipcRenderer.invoke('save-completed-archive', archive),
  getTheme: () => ipcRenderer.invoke('get-theme'),
  setTheme: (theme) => ipcRenderer.invoke('set-theme', theme),
  // 自动缩起/弹出
  windowMouseEnter: () => ipcRenderer.invoke('window-mouse-enter'),
  windowMouseLeave: () => ipcRenderer.invoke('window-mouse-leave'),
});
