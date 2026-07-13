import { useEffect, useRef, useState } from "react";

type YTPlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (s: number, allow: boolean) => void;
  loadVideoById: (id: string) => void;
  getDuration: () => number;
  getCurrentTime: () => number;
  setVolume: (v: number) => void;
  destroy: () => void;
};

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<void> | null = null;
function loadYTApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    document.head.appendChild(s);
  });
  return apiPromise;
}

export function useYouTubePlayer(opts: { onEnded?: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(80);
  const onEndedRef = useRef(opts.onEnded);
  onEndedRef.current = opts.onEnded;

  useEffect(() => {
    let cancelled = false;
    loadYTApi().then(() => {
      if (cancelled || !containerRef.current) return;
      const el = document.createElement("div");
      containerRef.current.appendChild(el);
      const player = new window.YT.Player(el, {
        height: "0",
        width: "0",
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1 },
        events: {
          onReady: () => {
            setReady(true);
            player.setVolume(volume);
          },
          onStateChange: (e: any) => {
            const YT = window.YT;
            if (!YT) return;
            if (e.data === YT.PlayerState.PLAYING) setIsPlaying(true);
            else if (e.data === YT.PlayerState.PAUSED) setIsPlaying(false);
            else if (e.data === YT.PlayerState.ENDED) {
              setIsPlaying(false);
              onEndedRef.current?.();
            }
          },
        },
      });
      playerRef.current = player;
    });
    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy();
      } catch {}
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll time
  useEffect(() => {
    const iv = setInterval(() => {
      const p = playerRef.current;
      if (!p || !ready) return;
      try {
        const d = p.getDuration();
        const t = p.getCurrentTime();
        if (typeof d === "number") setDuration(d);
        if (typeof t === "number") setCurrentTime(t);
      } catch {}
    }, 500);
    return () => clearInterval(iv);
  }, [ready]);

  const load = (id: string) => {
    playerRef.current?.loadVideoById(id);
  };
  const play = () => playerRef.current?.playVideo();
  const pause = () => playerRef.current?.pauseVideo();
  const seek = (s: number) => playerRef.current?.seekTo(s, true);
  const setVolume = (v: number) => {
    setVolumeState(v);
    playerRef.current?.setVolume(v);
  };

  return {
    containerRef,
    ready,
    isPlaying,
    currentTime,
    duration,
    volume,
    load,
    play,
    pause,
    seek,
    setVolume,
  };
}
