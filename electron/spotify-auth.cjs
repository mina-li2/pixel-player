// electron/spotify-auth.cjs
//
// Handles the whole Spotify login flow for the desktop app:
// - Opens your system browser to Spotify's login page (PKCE, no secret needed)
// - Runs a tiny local server that catches the redirect after you approve
// - Exchanges the code for an access token + refresh token
// - Saves tokens to disk so you don't have to log in every single launch
// - Refreshes the access token automatically when it's close to expiring

const crypto = require("crypto");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { shell, app } = require("electron");

let config;
try {
  config = require("./spotify-config.cjs");
} catch {
  config = null; // handled gracefully in login() below
}

const SCOPES = [
  "streaming",
  "user-read-email",
  "user-read-private",
  "user-read-playback-state",
  "user-modify-playback-state",
  "playlist-read-private",
  "playlist-read-collaborative",
  "user-library-read",
].join(" ");

function tokenFilePath() {
  return path.join(app.getPath("userData"), "spotify-tokens.json");
}

function base64url(buffer) {
  return buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

function generatePkcePair() {
  const verifier = base64url(crypto.randomBytes(32));
  const challenge = base64url(crypto.createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

function saveTokens(tokens) {
  const withExpiry = { ...tokens, obtainedAt: Date.now() };
  fs.writeFileSync(tokenFilePath(), JSON.stringify(withExpiry, null, 2));
  return withExpiry;
}

function loadTokens() {
  try {
    return JSON.parse(fs.readFileSync(tokenFilePath(), "utf-8"));
  } catch {
    return null;
  }
}

async function exchangeCodeForTokens(code, verifier) {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: config.redirectUri,
    client_id: config.clientId,
    code_verifier: verifier,
  });
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function refreshAccessToken(refreshToken) {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: config.clientId,
  });
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status} ${await res.text()}`);
  return res.json();
}

// Opens the browser, waits for the user to approve, resolves with fresh tokens.
function login() {
  return new Promise((resolve, reject) => {
    if (!config || config.clientId === "PASTE_YOUR_SPOTIFY_CLIENT_ID_HERE") {
      reject(new Error("Missing electron/spotify-config.cjs — copy the .example file and add your Client ID first."));
      return;
    }

    const { verifier, challenge } = generatePkcePair();
    const state = base64url(crypto.randomBytes(16));

    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, `http://127.0.0.1:${config.redirectPort}`);
      if (url.pathname !== "/callback") return;

      const returnedState = url.searchParams.get("state");
      const code = url.searchParams.get("code");
      const errorParam = url.searchParams.get("error");

      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(
        errorParam
          ? "<h2>Login failed, you can close this tab.</h2>"
          : "<h2>Logged in! You can close this tab and go back to the app ♡</h2>",
      );
      server.close();

      if (errorParam) return reject(new Error(errorParam));
      if (returnedState !== state) return reject(new Error("State mismatch — possible tampering."));

      try {
        const tokens = await exchangeCodeForTokens(code, verifier);
        resolve(saveTokens(tokens));
      } catch (e) {
        reject(e);
      }
    });

    server.listen(config.redirectPort, "127.0.0.1", () => {
      const authUrl = new URL("https://accounts.spotify.com/authorize");
      authUrl.searchParams.set("client_id", config.clientId);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("redirect_uri", config.redirectUri);
      authUrl.searchParams.set("scope", SCOPES);
      authUrl.searchParams.set("code_challenge_method", "S256");
      authUrl.searchParams.set("code_challenge", challenge);
      authUrl.searchParams.set("state", state);
      shell.openExternal(authUrl.toString());
    });
  });
}

// Returns a valid access token, refreshing it first if it's expired/near-expiry.
async function getValidAccessToken() {
  const tokens = loadTokens();
  if (!tokens) return null;

  const ageSeconds = (Date.now() - tokens.obtainedAt) / 1000;
  const isStale = ageSeconds > tokens.expires_in - 60; // refresh 1 min early

  if (!isStale) return tokens.access_token;
  if (!tokens.refresh_token) return null;

  const fresh = await refreshAccessToken(tokens.refresh_token);
  // Spotify doesn't always return a new refresh_token — keep the old one if so.
  const merged = saveTokens({ ...tokens, ...fresh });
  return merged.access_token;
}

function logout() {
  try {
    fs.unlinkSync(tokenFilePath());
  } catch {
    /* already logged out */
  }
}

module.exports = { login, getValidAccessToken, logout };
