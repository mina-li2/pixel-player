// src/lib/spotify.ts
// Talks to Spotify's real Web API using the access token from Electron's
// main process (see electron/spotify-auth.cjs). No mock data.

import type { Track } from "@/lib/music.functions";

async function getToken(): Promise<string | null> {
  if (!window.electronAPI?.spotifyGetToken) return null;
  return window.electronAPI.spotifyGetToken();
}

export async function isSpotifyConnected(): Promise<boolean> {
  const token = await getToken();
  return !!token;
}

export async function searchSpotify(query: string): Promise<Track[]> {
  const token = await getToken();
  if (!token) throw new Error("Not logged into Spotify yet.");

  const url = new URL("https://api.spotify.com/v1/search");
  url.searchParams.set("q", query);
  url.searchParams.set("type", "track");
  url.searchParams.set("limit", "20");

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Spotify search failed: ${res.status}`);

  const data = await res.json();
  const items = data?.tracks?.items ?? [];

  return items.map((t: any): Track => ({
    id: t.id,
    source: "spotify",
    title: t.name,
    artist: (t.artists ?? []).map((a: any) => a.name).join(", "),
    album: t.album?.name,
    duration: Math.round((t.duration_ms ?? 0) / 1000),
    thumbnail: t.album?.images?.[0]?.url ?? "",
  }));
}
