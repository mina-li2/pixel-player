import { useEffect, useRef, useState } from "react";

// Mirrors the shape of useYouTubePlayer so the page component can treat
// both engines interchangeably (same field names: isPlaying, currentTime,
// duration, volume, play, pause, seek, setVolume, load, ready).
export function useLocalPlayer(opts: { onEnded?: () => void }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [ready, setReady] = useState(true); // native <audio> is ready immediately
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(80);
  const onEndedRef = useRef(opts.onEnded);
  onEndedRef.current = opts.onEnded;

  useEffect(() => {
    const el = new Audio();
    el.volume = volume / 100;
    audioRef.current = el;

    const onTime = () => setCurrentTime(el.currentTime);
    const onDur = () => setDuration(el.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnd = () => {
      setIsPlaying(false);
      onEndedRef.current?.();
    };

    el.addEventListener("timeupdate", onTime);
    el.addEventListener("loadedmetadata", onDur);
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onEnd);

    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", onDur);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onEnd);
      el.pause();
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = (filePath: string) => {
    const el = audioRef.current;
    if (!el) return;
    // Electron lets <audio> load local files directly via file:// URLs.
    el.src = `file://${filePath.replace(/\\/g, "/")}`;
    el.load();
  };
  const play = () => audioRef.current?.play().catch(() => {});
  const pause = () => audioRef.current?.pause();
  const seek = (s: number) => {
    if (audioRef.current) audioRef.current.currentTime = s;
  };
  const setVolume = (v: number) => {
    setVolumeState(v);
    if (audioRef.current) audioRef.current.volume = v / 100;
  };

  return {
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
