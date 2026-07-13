// electron/main.js
// Drop this file into a new `electron/` folder at the root of your project.

const { app, BrowserWindow } = require("electron");
const path = require("path");
const { spawn } = require("child_process");
const http = require("http");

// Force Electron to bypass strict directory permissions for its cache
app.setPath('userData', path.join(app.getPath('temp'), 'cute-music-hub-cache'));

const PORT = 8080; // vite preview's default port
let serverProcess;
let mainWindow;

function waitForServer(url, callback) {
  const tryConnect = () => {
    const req = http.get(url, (res) => {
      // If we get any response status, the server is awake!
      callback();
    });
    
    req.on("error", () => {
      // If it fails, wait 400ms and try again
      setTimeout(tryConnect, 400);
    });
    
    req.end();
  };
  tryConnect();
}


function startLocalServer() {
  // Runs the already-built app locally, no internet needed.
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
    icon: path.join(__dirname, "icon.png"), // used on Linux; mac/win use electron-builder's icon config
    autoHideMenuBar: true, // hides the File/Edit/View menu bar for a cleaner "widget" look
    webPreferences: {
      contextIsolation: true,
    },
  });

  const url = `http://localhost:${PORT}`;
  waitForServer(url, () => mainWindow.loadURL(url));
}

app.whenReady().then(() => {
  //startLocalServer();
  createWindow();
});

app.on("window-all-closed", () => {
  if (serverProcess) serverProcess.kill();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (serverProcess) serverProcess.kill();
});