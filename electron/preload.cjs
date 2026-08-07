// electron/preload.cjs


const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  pickLocalFiles: () => ipcRenderer.invoke("pick-local-files"),
  spotifyLogin: () => ipcRenderer.invoke("spotify-login"),
  spotifyGetToken: () => ipcRenderer.invoke("spotify-get-token"),
  spotifyLogout: () => ipcRenderer.invoke("spotify-logout"),
});
