// electron/main.cjs

const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const { spawn } = require("child_process");
const http = require("http");
const spotifyAuth = require("./spotify-auth.cjs");

// Force Electron to bypass strict directory permissions for its cache
app.setPath("userData", path.join(app.getPath("temp"), "cute-music-hub-cache"));

const PORT = 8080; // vite preview's default port
let serverProcess;
let mainWindow;

function waitForServer(url, callback) {
  const tryConnect = () => {
    const req = http.get(url, () => callback());
    req.on("error", () => setTimeout(tryConnect, 400));
    req.end();
  };
  tryConnect();
}

function startLocalServer() {
  const isWin = process.platform === "win32";
  serverProcess = spawn(isWin ? "bun.exe" : "bun", ["run", "preview", "--port", PORT], {
    cwd: path.join(__dirname, ".."),
    shell: true,
  });
  serverProcess.stdout.on("data", (d) => console.log(`[server] ${d}`));
  serverProcess.stderr.on("data", (d) => console.error(`[server] ${d}`));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 720,
    resizable: true,
    icon: path.join(__dirname, "icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });

  const url = `http://localhost:${PORT}`;
  waitForServer(url, () => mainWindow.loadURL(url));
}

// ---------- Local file picking + metadata reading ----------

function guessFromFilename(filePath) {
  const base = path.basename(filePath, path.extname(filePath));
  const parts = base.split(/\s[-–—]\s/);
  if (parts.length >= 2) {
    return { artist: parts[0].trim(), title: parts.slice(1).join(" - ").trim() };
  }
  return { artist: "unknown artist", title: base };
}

ipcMain.handle("pick-local-files", async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: "Choose songs",
    properties: ["openFile", "multiSelections"],
    filters: [{ name: "Audio", extensions: ["mp3", "m4a", "flac", "wav", "ogg", "aac"] }],
  });

  if (result.canceled || result.filePaths.length === 0) return [];

  const mm = await import("music-metadata");
  const tracks = [];
  for (const filePath of result.filePaths) {
    const fallback = guessFromFilename(filePath);
    try {
      const meta = await mm.parseFile(filePath, { duration: true });
      const pic = meta.common.picture?.[0];
      const thumbnail = pic
        ? `data:${pic.format};base64,${Buffer.from(pic.data).toString("base64")}`
        : "";
      tracks.push({
        id: `local:${filePath}`,
        source: "local",
        filePath,
        title: meta.common.title || fallback.title,
        artist: meta.common.artist || fallback.artist,
        album: meta.common.album,
        duration: meta.format.duration || 0,
        thumbnail,
      });
    } catch {
      tracks.push({
        id: `local:${filePath}`,
        source: "local",
        filePath,
        title: fallback.title,
        artist: fallback.artist,
        duration: 0,
        thumbnail: "",
      });
    }
  }
  return tracks;
});

// ---------- Spotify auth ----------

ipcMain.handle("spotify-login", async () => {
  const tokens = await spotifyAuth.login();
  return { success: true, accessToken: tokens.access_token };
});

ipcMain.handle("spotify-get-token", async () => {
  return spotifyAuth.getValidAccessToken();
});

ipcMain.handle("spotify-logout", async () => {
  spotifyAuth.logout();
  return true;
});

app.whenReady().then(() => {
  startLocalServer();
  createWindow();
});

app.on("window-all-closed", () => {
  if (serverProcess) serverProcess.kill();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (serverProcess) serverProcess.kill();
});
