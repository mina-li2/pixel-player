// electron/spotify-config.example.cjs
//
// 1. Copy this file to electron/spotify-config.cjs (that exact filename)
// 2. Paste your real Client ID in below
// 3. spotify-config.cjs is already in .gitignore, so it never gets committed
//    or shown to anyone you share this repo with.

module.exports = {
  clientId: "PASTE_YOUR_SPOTIFY_CLIENT_ID_HERE",
  redirectUri: "http://127.0.0.1:17654/callback",
  redirectPort: 17654,
};
