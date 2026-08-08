import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { searchTracks, type Track } from "@/lib/music.functions";
import { useYouTubePlayer } from "@/hooks/use-youtube-player";
import { useLocalPlayer } from "@/hooks/use-local-player";
import { useSpotifyPlayer } from "@/hooks/use-spotify-player";
import { searchSpotify, isSpotifyConnected } from "@/lib/spotify";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    electronAPI?: {
      pickLocalFiles: () => Promise<Track[]>;
      spotifyLogin: () => Promise<{ success: boolean; accessToken: string }>;
      spotifyGetToken: () => Promise<string | null>;
      spotifyLogout: () => Promise<boolean>;
    };
  }
}

export const Route = createFileRoute("/")({
  component: PlayerPage,
});

function fmt(s: number) {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
}

/* ---------- Pixel icons (inline SVG, shape-rendering: crispEdges) ---------- */

const pxProps = {
  shapeRendering: "crispEdges" as const,
  xmlns: "http://www.w3.org/2000/svg",
};

function PxPlay({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} {...pxProps}>
      <path fill="currentColor" d="M2 1h1v8H2zM3 2h1v6H3zM4 3h1v4H4zM5 4h1v2H5zM6 4h1v2H6z" />
    </svg>
  );
}
function PxPause({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} {...pxProps}>
      <path fill="currentColor" d="M2 1h2v8H2zM6 1h2v8H6z" />
    </svg>
  );
}
function PxPrev({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} {...pxProps}>
      <path fill="currentColor" d="M2 1h1v8H2zM4 4h1v2H4zM5 3h1v4H5zM6 2h1v6H6zM7 1h1v8H7z" />
    </svg>
  );
}
function PxNext({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} {...pxProps}>
      <path fill="currentColor" d="M2 1h1v8H2zM3 2h1v6H3zM4 3h1v4H4zM5 4h1v2H5zM7 1h1v8H7z" />
    </svg>
  );
}
function PxShuffle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 11 10" className={className} {...pxProps}>
      <path
        fill="currentColor"
        d="M0 2h2v1H0zM2 3h1v1H2zM3 4h1v1H3zM4 5h1v1H4zM5 6h1v1H5zM6 7h2v1H6zM8 8h1v1H8zM9 7h1v1H9zM8 6h1v1H8zM9 2h1v1H9zM8 3h1v1H8zM6 2h2v1H6zM5 3h1v1H5zM4 4h1v1H4zM3 5h1v1H3zM2 6h1v1H2zM0 7h2v1H0z"
      />
    </svg>
  );
}
function PxRepeat({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 11 10" className={className} {...pxProps}>
      <path
        fill="currentColor"
        d="M1 2h8v1H1zM0 3h1v3H0zM9 3h1v1H9zM8 4h2v1H8zM7 5h3v1H7zM1 6h1v1H1zM2 7h7v1H2zM7 5h1v-1H7z"
      />
    </svg>
  );
}
function PxSearch({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} {...pxProps}>
      <path
        fill="currentColor"
        d="M2 1h4v1H2zM1 2h1v4H1zM6 2h1v4H6zM2 6h4v1H2zM6 6h1v1H6zM7 7h1v1H7zM8 8h1v1H8z"
      />
    </svg>
  );
}
function PxVolume({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} {...pxProps}>
      <path
        fill="currentColor"
        d="M1 4h1v2H1zM2 3h1v4H2zM3 2h1v6H3zM4 1h1v8H4zM6 3h1v1H6zM7 4h1v2H7zM6 6h1v1H6zM8 2h1v1H8zM9 3h1v4H9zM8 7h1v1H8z"
      />
    </svg>
  );
}
function PxStar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 7 7" className={className} {...pxProps}>
      <path
        fill="currentColor"
        d="M3 0h1v2h1v1h2v1H5v1H4v2H3V5H2V4H0V3h2V2h1z"
      />
    </svg>
  );
}
function PxClose({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 8 8" className={className} {...pxProps}>
      <path
        fill="currentColor"
        d="M1 1h1v1H1zM2 2h1v1H2zM3 3h2v2H3zM5 2h1v1H5zM6 1h1v1H6zM1 6h1v1H1zM2 5h1v1H2zM5 5h1v1H5zM6 6h1v1H6z"
      />
    </svg>
  );
}
function PxList({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} {...pxProps}>
      <path
        fill="currentColor"
        d="M1 2h2v1H1zM4 2h5v1H4zM1 5h2v1H1zM4 5h5v1H4zM1 8h2v1H1zM4 8h5v1H4z"
      />
    </svg>
  );
}
// Chunky pixel-art heart — used as the scrubber handle
function PxHeartHandle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 11 10" className={className} {...pxProps}>
      {/* black outline */}
      <path
        fill="#1a1a1a"
        d="M1 1h3v1H1zM7 1h3v1H7zM0 2h1v3H0zM4 2h3v1H4zM10 2h1v3h-1zM1 5h1v1H1zM9 5h1v1H9zM2 6h1v1H2zM8 6h1v1H8zM3 7h1v1H3zM7 7h1v1H7zM4 8h3v1H4z"
      />
      {/* fill */}
      <path
        fill="#ff5f8f"
        d="M1 2h3v3H1zM7 2h3v3H7zM4 3h3v3H4zM2 5h7v1H2zM3 6h5v1H3zM4 7h3v1H4z"
      />
      {/* highlight sparkle */}
      <rect x="2" y="2" width="1" height="1" fill="#ffd0dc" />
      <rect x="8" y="2" width="1" height="1" fill="#ffd0dc" />
    </svg>
  );
}
// small pixel heart for UI accents
function PxHeartMini({ className, filled = true }: { className?: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 7 6" className={className} {...pxProps}>
      <path
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="0.6"
        d="M0 1h2v1h1v1h1V2h1V1h2v2H6v1H5v1H4v1H3V5H2V4H1V3H0z"
      />
    </svg>
  );
}

/* ---------- Page ---------- */

type Source = "spotify" | "youtube" | "local";

function PlayerPage() {
  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<"off" | "all" | "one">("off");
  const [source, setSource] = useState<Source>("youtube");
  const [spotifyConnected, setSpotifyConnected] = useState(false);

  useEffect(() => {
    isSpotifyConnected().then(setSpotifyConnected);
  }, []);

  const connectSpotify = async () => {
    if (!window.electronAPI?.spotifyLogin) {
      alert("Spotify login only works inside the desktop app.");
      return;
    }
    try {
      await window.electronAPI.spotifyLogin();
      setSpotifyConnected(true);
    } catch (e) {
      console.error(e);
      alert("Spotify login failed — check the console for details.");
    }
  };

  const current: Track | undefined = queue[index];

  // Three playback engines running side by side. Only one is ever actually
  // audible at a time — we pause the inactive ones whenever the track changes.
  const advanceRef = useRef<(dir: 1 | -1) => void>(() => {});
  const yt = useYouTubePlayer({ onEnded: () => advanceRef.current(1) });
  const local = useLocalPlayer({ onEnded: () => advanceRef.current(1) });
  const spotify = useSpotifyPlayer({ onEnded: () => advanceRef.current(1) });

  const activePlayer =
    current?.source === "local" ? local : current?.source === "spotify" ? spotify : yt;
  const engineFor = (t: Track) =>
    t.source === "local" ? local : t.source === "spotify" ? spotify : yt;

  const advance = (dir: 1 | -1) => {
    if (queue.length === 0) return;
    if (repeat === "one") {
      activePlayer.seek(0);
      activePlayer.play();
      return;
    }
    if (shuffle && queue.length > 1) {
      let n = index;
      while (n === index) n = Math.floor(Math.random() * queue.length);
      setIndex(n);
      return;
    }
    setIndex((i) => {
      const next = i + dir;
      if (next >= queue.length) return repeat === "all" ? 0 : queue.length - 1;
      if (next < 0) return repeat === "all" ? queue.length - 1 : 0;
      return next;
    });
  };
  advanceRef.current = advance;

  const lastLoadedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!current) return;
    if (lastLoadedRef.current === current.id) return;

    if (current.source === "local" && current.filePath) {
      lastLoadedRef.current = current.id;
      yt.pause();
      spotify.pause();
      local.load(current.filePath);
    } else if (current.source === "youtube") {
      if (!yt.ready) return; // wait for the hidden YouTube iframe API to finish loading
      lastLoadedRef.current = current.id;
      local.pause();
      spotify.pause();
      yt.load(current.id);
    } else if (current.source === "spotify") {
      if (!spotify.ready) return; // wait for the Spotify SDK device to connect
      lastLoadedRef.current = current.id;
      local.pause();
      yt.pause();
      spotify.load(current.id);
    }
  }, [current, yt.ready, spotify.ready, yt, local, spotify]);

  const search = useServerFn(searchTracks);
  const searchMut = useMutation({
    mutationFn: async (q: string) => {
      if (source === "spotify") return searchSpotify(q);
      return search({ data: { q } });
    },
  });

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length === 0) return;
    if (source === "local") return; // local tab uses the "add songs" button instead
    searchMut.mutate(query.trim());
  };

  const playTrack = (t: Track, replaceQueue = false) => {
    if (replaceQueue) {
      setQueue([t]);
      setIndex(0);
    } else {
      const existing = queue.findIndex((q) => q.id === t.id);
      if (existing >= 0) {
        setIndex(existing);
      } else {
        setQueue((q) => [...q, t]);
        setIndex(queue.length);
      }
    }
    setMenuOpen(false);
    // Spotify's load() already starts playback via a Web API call, so no
    // separate play() is needed (and calling it too early can race the load).
    if (t.source !== "spotify") {
      setTimeout(() => engineFor(t).play(), 150);
    }
  };

  const addToQueue = (t: Track) => {
    if (queue.some((q) => q.id === t.id)) return;
    setQueue((q) => [...q, t]);
  };

  const pickLocalFiles = async () => {
    if (!window.electronAPI) {
      alert("Local file picking only works inside the desktop app.");
      return;
    }
    const tracks = await window.electronAPI.pickLocalFiles();
    if (tracks.length === 0) return;
    setQueue((q) => [...q, ...tracks.filter((t) => !q.some((qq) => qq.id === t.id))]);
    if (!current) {
      setIndex(queue.length);
      setTimeout(() => engineFor(tracks[0]).play(), 150);
    }
  };

  const totalDuration = activePlayer.duration || current?.duration || 0;
  const progressPct =
    totalDuration > 0 ? Math.min(100, (activePlayer.currentTime / totalDuration) * 100) : 0;

  const toggleFav = (id: string) =>
    setFavorites((f) => ({ ...f, [id]: !f[id] }));

  const cycleRepeat = () =>
    setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"));

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-3 py-6">
      <BackdropStars />

      <div className="relative w-full max-w-[300px]">
        {/* Source tab switcher (above the widget) */}
        <div className="mb-2 flex items-stretch gap-1">
          {(["spotify", "youtube", "local"] as Source[]).map((s) => (
            <button
              key={s}
              onClick={() => setSource(s)}
              className={cn(
                "flex-1 border-2 border-ink px-2 py-1 font-display text-[8px] uppercase tracking-wider",
                source === s
                  ? "bg-[color:var(--pink-deep)] text-ink shadow-pixel-sm"
                  : "bg-cream text-ink/60",
              )}
            >
              {s}
            </button>
          ))}
        </div>

        {source === "local" && (
          <button
            onClick={pickLocalFiles}
            className="mb-2 w-full border-2 border-ink bg-[color:var(--blue)] px-2 py-1 font-display text-[8px] uppercase tracking-wider text-ink shadow-pixel-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            + add songs from this computer
          </button>
        )}

        {source === "spotify" && !spotifyConnected && (
          <button
            onClick={connectSpotify}
            className="mb-2 w-full border-2 border-ink bg-[color:var(--mint)] px-2 py-1 font-display text-[8px] uppercase tracking-wider text-ink shadow-pixel-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            connect spotify premium
          </button>
        )}

        {/* Compact widget */}
        <div className="border-2 border-ink bg-cream shadow-pixel">
          {/* Title bar */}
          <div className="flex items-center justify-between border-b-2 border-ink bg-[color:var(--titlebar)] px-2 py-1">
            <div className="flex items-center gap-1.5">
              <div className="grid h-4 w-4 place-items-center border-2 border-ink bg-pink text-ink">
                <PxHeartMini className="h-2 w-3" />
              </div>
              <span className="font-display text-[8px] uppercase tracking-wider text-ink">
                {source}.player
              </span>
            </div>
            <button
              aria-label="close"
              className="grid h-4 w-4 place-items-center border-2 border-ink bg-[#ff8a8a] hover:bg-[#ff5a5a]"
            >
              <PxClose className="h-2 w-2 text-ink" />
            </button>
          </div>

          {/* Body */}
          <div className="p-3">
            {menuOpen ? (
              <MenuPanel
                query={query}
                setQuery={setQuery}
                onSearch={onSearch}
                loading={searchMut.isPending}
                results={searchMut.data ?? []}
                error={searchMut.error as Error | null}
                onPlay={(t) => playTrack(t, true)}
                onAdd={addToQueue}
                queue={queue}
                index={index}
                onSelect={(i) => {
                  setIndex(i);
                  setMenuOpen(false);
                  const t = queue[i];
                  if (t && t.source !== "spotify") {
                    setTimeout(() => engineFor(t).play(), 150);
                  }
                }}
                onClose={() => setMenuOpen(false)}
              />
            ) : (
              <NowPlayingCard current={current} />
            )}

            {/* Progress */}
            <div className="mt-3">
              <ThinProgress
                value={progressPct}
                onChange={(pct) => {
                  if (totalDuration > 0) activePlayer.seek((pct / 100) * totalDuration);
                }}
              />
              <div className="mt-1 flex justify-between font-cute text-[10px] text-ink/70">
                <span>{fmt(activePlayer.currentTime)}</span>
                <span>{fmt(totalDuration)}</span>
              </div>
            </div>

            {/* Playback row: shuffle | prev | play | next | repeat */}
            <div className="mt-2 flex items-center justify-between gap-1">
              <ToggleBtn
                active={shuffle}
                onClick={() => setShuffle((s) => !s)}
                aria-label="Shuffle"
                title="Shuffle"
              >
                <PxShuffle className="h-3 w-3" />
              </ToggleBtn>

              <PixelBtn
                aria-label="Previous"
                onClick={() => advance(-1)}
              >
                <PxPrev className="h-3 w-3" />
              </PixelBtn>

              <button
                aria-label={activePlayer.isPlaying ? "Pause" : "Play"}
                onClick={() =>
                  activePlayer.isPlaying ? activePlayer.pause() : activePlayer.play()
                }
                className="grid h-10 w-10 place-items-center border-2 border-ink bg-[color:var(--pink-deep)] text-ink shadow-pixel-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                {activePlayer.isPlaying ? (
                  <PxPause className="h-5 w-5" />
                ) : (
                  <PxPlay className="h-5 w-5" />
                )}
              </button>

              <PixelBtn aria-label="Next" onClick={() => advance(1)}>
                <PxNext className="h-3 w-3" />
              </PixelBtn>

              <ToggleBtn
                active={repeat !== "off"}
                onClick={cycleRepeat}
                aria-label="Repeat"
                title={`Repeat: ${repeat}`}
              >
                <PxRepeat className="h-3 w-3" />
                {repeat === "one" && (
                  <span className="absolute -right-0.5 -top-0.5 font-display text-[7px] leading-none text-ink">
                    1
                  </span>
                )}
              </ToggleBtn>
            </div>

            {/* Utility row: menu + fav + volume */}
            <div className="mt-3 flex items-center gap-2 border-t-2 border-ink pt-2">
              <button
                onClick={() => setMenuOpen((m) => !m)}
                className="flex items-center gap-1 border-2 border-ink bg-cream px-2 py-1 font-display text-[8px] uppercase text-ink shadow-pixel-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                <PxList className="h-2.5 w-2.5" />
                {menuOpen ? "close" : "menu"}
              </button>
              <button
                onClick={() => current && toggleFav(current.id)}
                aria-label="Favorite"
                className={cn(
                  "grid h-7 w-7 place-items-center border-2 border-ink shadow-pixel-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
                  current && favorites[current.id]
                    ? "bg-[color:var(--heart)] text-white"
                    : "bg-cream text-ink",
                )}
              >
                <PxHeartMini
                  className={cn(
                    "h-3 w-3",
                    activePlayer.isPlaying &&
                      current &&
                      favorites[current.id] &&
                      "animate-heartbeat",
                  )}
                  filled={!!(current && favorites[current.id])}
                />
              </button>
              <div className="flex flex-1 items-center gap-1 border-2 border-ink bg-white px-1 py-0.5">
                <PxVolume className="h-3 w-3 text-ink" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={activePlayer.volume}
                  onChange={(e) => activePlayer.setVolume(Number(e.target.value))}
                  className="pixel-range flex-1"
                />
              </div>
            </div>
          </div>

          {/* Status bar */}
          <div className="flex items-center justify-between border-t-2 border-ink bg-[color:var(--titlebar)] px-2 py-1 font-cute text-[10px] text-ink">
            <span>{activePlayer.isPlaying ? "▶ playing" : "■ stopped"}</span>
            <span>q:{queue.length}</span>
            <span>♡ v1</span>
          </div>
        </div>

        <p className="mt-3 text-center font-cute text-xs text-ink/70">
          ✧ real names · real album art · pixel vibes ✧
        </p>
      </div>

      <div
        ref={yt.containerRef}
        style={{ position: "fixed", left: -9999, top: -9999, width: 0, height: 0 }}
        aria-hidden
      />
    </main>
  );
}

/* ---------- Now Playing (compact) ---------- */

function NowPlayingCard({ current }: { current?: Track }) {
  return (
    <div className="flex flex-col items-center">
      {/* Album art with double pixel frame */}
      <div className="relative border-2 border-ink bg-white p-1 shadow-pixel-sm">
        <div className="relative aspect-square w-[220px] border-2 border-ink bg-black">
          {current && current.thumbnail ? (
            <>
              <img
                src={current.thumbnail}
                alt={current.title}
                className="h-full w-full object-cover"
                style={{ imageRendering: "auto" }}
                referrerPolicy="no-referrer"
              />
              <span className="absolute left-1 top-1 text-white animate-twinkle">
                <PxStar className="h-2 w-2" />
              </span>
              <span
                className="absolute right-1 bottom-1 text-white animate-twinkle"
                style={{ animationDelay: "0.6s" }}
              >
                <PxStar className="h-2 w-2" />
              </span>
            </>
          ) : current ? (
            <div className="grid h-full w-full place-items-center bg-[color:var(--pink)] text-center font-cute text-sm text-ink/70">
              <div>
                <div className="text-2xl">♪</div>
                <div>no cover art</div>
              </div>
            </div>
          ) : (
            <div className="grid h-full w-full place-items-center bg-[color:var(--pink)] text-center font-cute text-sm text-ink/70">
              <div>
                <div className="text-2xl">♡</div>
                <div>no track</div>
                <div className="text-[10px] text-ink/50">tap [menu]</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Track info */}
      <div className="mt-3 w-full text-center">
        <h2 className="font-display truncate text-[10px] uppercase leading-tight text-ink">
          {current?.title ?? "—"}
        </h2>
        <p className="mt-1 truncate font-cute text-sm text-ink/70">
          {current?.artist ?? "unknown artist"}
        </p>
      </div>
    </div>
  );
}

/* ---------- Menu / search / queue ---------- */

function MenuPanel(props: {
  query: string;
  setQuery: (s: string) => void;
  onSearch: (e: React.FormEvent) => void;
  loading: boolean;
  results: Track[];
  error: Error | null;
  onPlay: (t: Track) => void;
  onAdd: (t: Track) => void;
  queue: Track[];
  index: number;
  onSelect: (i: number) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"search" | "queue">("search");
  return (
    <div className="flex h-[300px] flex-col">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex gap-1">
          <TabBtn active={tab === "search"} onClick={() => setTab("search")}>
            search
          </TabBtn>
          <TabBtn active={tab === "queue"} onClick={() => setTab("queue")}>
            queue [{props.queue.length}]
          </TabBtn>
        </div>
        <button
          onClick={props.onClose}
          aria-label="Close menu"
          className="grid h-5 w-5 place-items-center border-2 border-ink bg-[#ff8a8a] hover:bg-[#ff5a5a]"
        >
          <PxClose className="h-2.5 w-2.5 text-ink" />
        </button>
      </div>

      {tab === "search" ? (
        <>
          <form onSubmit={props.onSearch} className="mb-2 flex gap-1">
            <div className="relative flex-1 border-2 border-ink bg-white">
              <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-ink">
                <PxSearch className="h-3 w-3" />
              </span>
              <input
                value={props.query}
                onChange={(e) => props.setQuery(e.target.value)}
                placeholder="song, artist..."
                className="w-full bg-white py-1.5 pl-7 pr-2 font-cute text-sm text-ink placeholder:text-ink/40 outline-none"
              />
            </div>
            <button
              type="submit"
              className="border-2 border-ink bg-[color:var(--pink-deep)] px-2 font-display text-[9px] uppercase text-ink shadow-pixel-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              go
            </button>
          </form>

          <div className="flex-1 overflow-y-auto border-2 border-ink bg-[color:var(--cream)] p-1">
            {props.loading && (
              <p className="p-3 text-center font-cute text-sm text-ink">searching...</p>
            )}
            {props.error && (
              <p className="p-3 text-center font-cute text-sm text-destructive">
                error :(
              </p>
            )}
            {!props.loading && !props.error && props.results.length === 0 && (
              <p className="p-3 text-center font-cute text-sm text-ink/60">
                type something ✧
              </p>
            )}
            <ul className="space-y-1">
              {props.results.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-2 border-2 border-ink bg-white p-1.5"
                >
                  <img
                    src={t.thumbnail || undefined}
                    alt=""
                    className="h-9 w-9 border-2 border-ink bg-[color:var(--pink)] object-cover"
                    style={{ imageRendering: "auto" }}
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[9px] uppercase text-ink">
                      {t.title}
                    </p>
                    <p className="truncate font-cute text-xs text-ink/70">
                      {t.artist}
                    </p>
                  </div>
                  <button
                    onClick={() => props.onAdd(t)}
                    aria-label="Add to queue"
                    className="grid h-6 w-6 place-items-center border-2 border-ink bg-[color:var(--blue)] text-ink shadow-pixel-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    <PxList className="h-2.5 w-2.5" />
                  </button>
                  <button
                    onClick={() => props.onPlay(t)}
                    aria-label="Play now"
                    className="grid h-6 w-6 place-items-center border-2 border-ink bg-[color:var(--pink-deep)] text-ink shadow-pixel-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    <PxPlay className="h-2.5 w-2.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto border-2 border-ink bg-[color:var(--cream)] p-1">
          {props.queue.length === 0 && (
            <p className="p-3 text-center font-cute text-sm text-ink/60">
              queue is empty
            </p>
          )}
          <ul className="space-y-1">
            {props.queue.map((t, i) => (
              <li key={t.id + i}>
                <button
                  onClick={() => props.onSelect(i)}
                  className={cn(
                    "flex w-full items-center gap-2 border-2 border-ink p-1.5 text-left",
                    i === props.index ? "bg-[color:var(--pink)]" : "bg-white",
                  )}
                >
                  <img
                    src={t.thumbnail || undefined}
                    alt=""
                    className="h-9 w-9 border-2 border-ink bg-[color:var(--pink)] object-cover"
                    style={{ imageRendering: "auto" }}
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[9px] uppercase text-ink">
                      {t.title}
                    </p>
                    <p className="truncate font-cute text-xs text-ink/70">
                      {t.artist}
                    </p>
                  </div>
                  {i === props.index && (
                    <span className="text-[color:var(--heart)]">
                      <PxHeartMini className="h-3 w-3 animate-heartbeat" />
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "border-2 border-ink px-2 py-1 font-display text-[9px] uppercase",
        active
          ? "bg-[color:var(--pink-deep)] text-ink shadow-pixel-sm"
          : "bg-cream text-ink/70",
      )}
    >
      {children}
    </button>
  );
}

function PixelBtn({
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className="grid h-7 w-7 place-items-center border-2 border-ink bg-cream text-ink shadow-pixel-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
    >
      {children}
    </button>
  );
}

function ToggleBtn({
  active,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) {
  return (
    <button
      {...rest}
      className={cn(
        "relative grid h-7 w-7 place-items-center border-2 border-ink shadow-pixel-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        active
          ? "bg-[color:var(--mint)] text-ink"
          : "bg-cream text-ink/50",
      )}
    >
      {children}
    </button>
  );
}

/* Thin progress line + pixel-art heart handle */
function ThinProgress({
  value,
  onChange,
}: {
  value: number;
  onChange: (pct: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const seekAt = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    onChange(Math.max(0, Math.min(100, pct)));
  };
  return (
    <div
      ref={ref}
      onMouseDown={(e) => {
        dragging.current = true;
        seekAt(e.clientX);
      }}
      onMouseMove={(e) => dragging.current && seekAt(e.clientX)}
      onMouseUp={() => (dragging.current = false)}
      onMouseLeave={() => (dragging.current = false)}
      onTouchStart={(e) => seekAt(e.touches[0].clientX)}
      onTouchMove={(e) => seekAt(e.touches[0].clientX)}
      className="relative h-2 cursor-pointer border-2 border-ink bg-white"
    >
      <div
        className="absolute inset-y-0 left-0 bg-[color:var(--pink-deep)]"
        style={{ width: `${value}%` }}
      />
      <div
        className="pointer-events-none absolute top-1/2"
        style={{
          left: `calc(${value}% - 8px)`,
          transform: "translateY(-50%)",
        }}
      >
        <PxHeartHandle className="h-4 w-[18px]" />
      </div>
    </div>
  );
}

function BackdropStars() {
  const stars = useMemo(
    () =>
      Array.from({ length: 18 }, () => ({
        left: Math.random() * 100,
        top: Math.random() * 100,
        delay: Math.random() * 2,
      })),
    [],
  );
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {stars.map((s, i) => (
        <span
          key={i}
          className="absolute text-ink/70 animate-twinkle"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            animationDelay: `${s.delay}s`,
          }}
        >
          <PxStar className="h-2 w-2" />
        </span>
      ))}
    </div>
  );
}