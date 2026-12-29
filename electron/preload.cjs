const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('twkDesktop', {
  platform: process.platform,
  isElectron: true,
});
