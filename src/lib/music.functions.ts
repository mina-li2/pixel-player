import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type Track = {
  id: string; // YouTube video id, "local:<filePath>", or Spotify track id
  title: string;
  artist: string;
  duration: number;
  thumbnail: string; // album art (iTunes if found, else YouTube)
  album?: string;
  source: "youtube" | "local" | "spotify";
  filePath?: string; // only set for source: "local"
};

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.leptons.xyz",
  "https://api.piped.private.coffee",
];

async function tryPiped(path: string): Promise<any> {
  let lastErr: unknown;
  for (const base of PIPED_INSTANCES) {
    try {
      const res = await fetch(`${base}${path}`, {
        headers: { "user-agent": "Mozilla/5.0 PixelPlayer" },
      });
      if (!res.ok) continue;
      return await res.json();
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(`All Piped instances failed: ${String(lastErr)}`);
}

function extractId(url: string): string | null {
  const m = url.match(/[?&]v=([A-Za-z0-9_-]{6,})/);
  return m ? m[1] : null;
}

// Strip noise from YouTube titles to get closer to "artist - song"
function cleanTitle(raw: string): { title: string; artist?: string } {
  let t = raw
    .replace(/\((official.*?|lyrics?.*?|audio.*?|video.*?|mv|m\/v|hd|hq|4k|visualizer.*?|performance.*?)\)/gi, "")
    .replace(/\[(official.*?|lyrics?.*?|audio.*?|video.*?|mv|m\/v|hd|hq|4k|visualizer.*?|performance.*?)\]/gi, "")
    .replace(/(official\s+(music\s+)?video|official\s+audio|lyrics?\s+video|music\s+video|lyric\s+video|visualizer)/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/[-|·]\s*$/g, "")
    .trim();
  const parts = t.split(/\s[-–—]\s/);
  if (parts.length >= 2) {
    const artist = parts[0].trim();
    const title = parts.slice(1).join(" - ").trim();
    return { artist, title };
  }
  return { title: t };
}

async function fetchITunesArt(query: string): Promise<{ art?: string; artist?: string; title?: string; album?: string }> {
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?media=music&entity=song&limit=1&term=${encodeURIComponent(query)}`,
    );
    if (!res.ok) return {};
    const j: any = await res.json();
    const r = j?.results?.[0];
    if (!r) return {};
    const art: string | undefined = r.artworkUrl100
      ? String(r.artworkUrl100).replace("100x100", "600x600")
      : undefined;
    return {
      art,
      artist: r.artistName,
      title: r.trackName,
      album: r.collectionName,
    };
  } catch {
    return {};
  }
}

async function enrichTrack(t: Track): Promise<Track> {
  const cleaned = cleanTitle(t.title);
  const artistHint = cleaned.artist ?? t.artist.replace(/\s*-\s*Topic$/i, "");
  const titleHint = cleaned.title;
  const q = `${artistHint} ${titleHint}`.trim();
  const it = await fetchITunesArt(q);
  return {
    ...t,
    title: it.title ?? titleHint ?? t.title,
    artist: it.artist ?? artistHint ?? t.artist,
    album: it.album,
    thumbnail: it.art ?? t.thumbnail,
  };
}

export const searchTracks = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) =>
    z.object({ q: z.string().min(1).max(200) }).parse(data),
  )
  .handler(async ({ data }): Promise<Track[]> => {
    const q = encodeURIComponent(data.q);
    let items: any[] = [];
    try {
      const json = await tryPiped(`/search?q=${q}&filter=music_songs`);
      items = Array.isArray(json.items) ? json.items : [];
    } catch {}
    if (items.length === 0) {
      const json2 = await tryPiped(`/search?q=${q}&filter=videos`);
      items = Array.isArray(json2.items) ? json2.items : [];
    }

    const raw: Track[] = [];
    for (const it of items) {
      if (it.type && it.type !== "stream") continue;
      const id = extractId(it.url ?? "");
      if (!id) continue;
      raw.push({
        id,
        source: "youtube",
        title: String(it.title ?? "Untitled"),
        artist: String(it.uploaderName ?? "Unknown").replace(/\s*-\s*Topic$/i, ""),
        duration: Number(it.duration ?? 0),
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      });
      if (raw.length >= 12) break;
    }

    // Enrich with iTunes album art in parallel
    const enriched = await Promise.all(raw.map(enrichTrack));
    return enriched;
  });
