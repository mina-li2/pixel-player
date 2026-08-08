// src/hooks/use-spotify-player.ts
//
// Wraps Spotify's real Web Playback SDK. Requires Spotify Premium (which
// you have) — this streams actual full tracks through Spotify's own
// servers, not a workaround.

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: any;
  }
}

async function getToken(): Promise<string | null> {
  if (!window.electronAPI?.spotifyGetToken) return null;
  return window.electronAPI.spotifyGetToken();
}

function loadSdkScript() {
  if (document.getElementById("spotify-player-sdk")) return;
  const script = document.createElement("script");
  script.id = "spotify-player-sdk";
  script.src = "https://sdk.scdn.co/spotify-player.js";
  script.async = true;
  document.body.appendChild(script);
}

export function useSpotifyPlayer(opts: { onEnded?: () => void }) {
  const playerRef = useRef<any>(null);
  const deviceIdRef = useRef<string | null>(null);
  const pendingTrackRef = useRef<string | null>(null);
  const wasPlayingRef = useRef(false);
  const onEndedRef = useRef(opts.onEnded);
  onEndedRef.current = opts.onEnded;

  const [ready, setReady] = useState(false); // true once an SDK device is connected
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(80);

  useEffect(() => {
    loadSdkScript();

    window.onSpotifyWebPlaybackSDKReady = async () => {
      const player = new window.Spotify.Player({
        name: "Pixel Player",
        getOAuthToken: async (cb: (token: string) => void) => {
          const token = await getToken();
          if (token) cb(token);
        },
        volume: volume / 100,
      });

      player.addListener("ready", ({ device_id }: { device_id: string }) => {
        deviceIdRef.current = device_id;
        setReady(true);
        if (pendingTrackRef.current) {
          const id = pendingTrackRef.current;
          pendingTrackRef.current = null;
          playUri(id);
        }
      });

      player.addListener("not_ready", () => setReady(false));

      player.addListener("player_state_changed", (state: any) => {
        if (!state) return;
        setIsPlaying(!state.paused);
        setCurrentTime(state.position / 1000);
        setDuration(state.duration / 1000);

        // Detect natural end-of-track: was playing, now paused at (near) 0
        // position of a track that just finished.
        if (wasPlayingRef.current && state.paused && state.position === 0) {
          onEndedRef.current?.();
        }
        wasPlayingRef.current = !state.paused;
      });

      player.connect();
      playerRef.current = player;
    };

    return () => {
      playerRef.current?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function playUri(trackId: string) {
    const token = await getToken();
    const deviceId = deviceIdRef.current;
    if (!token || !deviceId) {
      pendingTrackRef.current = trackId;
      return;
    }
    await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ uris: [`spotify:track:${trackId}`] }),
    });
  }

  const load = (trackId: string) => {
    playUri(trackId);
  };
  const play = () => playerRef.current?.resume();
  const pause = () => playerRef.current?.pause();
  const seek = (s: number) => playerRef.current?.seek(s * 1000);
  const setVolume = (v: number) => {
    setVolumeState(v);
    playerRef.current?.setVolume(v / 100);
  };

  return { ready, isPlaying, currentTime, duration, volume, load, play, pause, seek, setVolume };
}
