import { useCallback, useEffect, useRef, useState } from 'react';
import { cozyAudioEngine } from '../audio/cozyAudioEngine';
import type { SpotifyTrack } from '../types/nimbus';

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  setPlaybackRate?: (suggestedRate: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

interface YTWindow extends Window {
  YT?: {
    Player: new (
      elementId: string,
      options: {
        width: number;
        height: number;
        playerVars?: Record<string, unknown>;
        events?: {
          onReady?: () => void;
          onStateChange?: (e: { data: number }) => void;
          onError?: () => void;
        };
      },
    ) => YTPlayerInstance;
  };
  onYouTubeIframeAPIReady?: () => void;
}

export type PlaybackSourceMode = 'full' | 'preview' | 'cozy';

export function useFullTrackPlayer(onTrackEnded: () => void) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressMs, setProgressMs] = useState(0);
  const [durationMs, setDurationMs] = useState(180000);
  const [volume, setVolumeState] = useState(0.75);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [sourceMode, setSourceMode] = useState<PlaybackSourceMode>('cozy');

  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const pendingVideoQueueRef = useRef<string[]>([]);
  const fallbackPreviewRef = useRef<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeModeRef = useRef<PlaybackSourceMode>('cozy');
  const isPlayingRef = useRef(false);
  const volumeRef = useRef(0.75);
  const playbackRateRef = useRef(1);
  const playAttemptIdRef = useRef(0);

  const onEndedRef = useRef(onTrackEnded);
  onEndedRef.current = onTrackEnded;

  const stopPreviewAudio = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.src = '';
      previewAudioRef.current = null;
    }
  }, []);

  const activateCozyFallback = useCallback(
    (fallbackDurationMs = 180000) => {
      stopPreviewAudio();
      activeModeRef.current = 'cozy';
      setSourceMode('cozy');
      setDurationMs(fallbackDurationMs);
      cozyAudioEngine.startCozyLoop(Math.max(0.12, volumeRef.current * 0.45));
      isPlayingRef.current = true;
      setIsPlaying(true);
    },
    [stopPreviewAudio],
  );

  const activatePreviewFallback = useCallback(
    async (previewUrl: string | null | undefined, fallbackDurationMs: number) => {
      if (!previewUrl) {
        activateCozyFallback(fallbackDurationMs);
        return;
      }
      try {
        cozyAudioEngine.stopCozyLoop();
        stopPreviewAudio();
        const audio = new Audio(previewUrl);
        audio.volume = volumeRef.current;
        audio.playbackRate = playbackRateRef.current;
        audio.onloadedmetadata = () => {
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            setDurationMs(audio.duration * 1000);
          }
        };
        audio.onended = () => {
          onEndedRef.current();
        };
        previewAudioRef.current = audio;
        await audio.play();
        activeModeRef.current = 'preview';
        setSourceMode('preview');
        isPlayingRef.current = true;
        setIsPlaying(true);
      } catch {
        activateCozyFallback(fallbackDurationMs);
      }
    },
    [activateCozyFallback, stopPreviewAudio],
  );

  const ensureYouTubePlayer = useCallback((): Promise<YTPlayerInstance | null> => {
    if (ytPlayerRef.current && ytReadyRef.current) {
      return Promise.resolve(ytPlayerRef.current);
    }

    return new Promise((resolve) => {
      const win = window as YTWindow;

      const createPlayer = () => {
        if (!win.YT?.Player) {
          resolve(null);
          return;
        }
        if (ytPlayerRef.current) {
          resolve(ytPlayerRef.current);
          return;
        }

        const hostId = 'nimbus-yt-audio-host';
        if (!document.getElementById(hostId)) {
          const div = document.createElement('div');
          div.id = hostId;
          div.style.position = 'fixed';
          div.style.width = '1px';
          div.style.height = '1px';
          div.style.opacity = '0.001';
          div.style.pointerEvents = 'none';
          div.style.bottom = '0';
          div.style.left = '0';
          document.body.appendChild(div);
        }

        const player = new win.YT.Player(hostId, {
          width: 1,
          height: 1,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            playsinline: 1,
          },
          events: {
            onReady: () => {
              ytReadyRef.current = true;
              player.setVolume(Math.round(volumeRef.current * 100));
              player.setPlaybackRate?.(playbackRateRef.current);
              resolve(player);
            },
            onStateChange: (ev) => {
              if (activeModeRef.current !== 'full') return;
              // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
              if (ev.data === 1) {
                isPlayingRef.current = true;
                setIsPlaying(true);
                const dur = player.getDuration();
                if (Number.isFinite(dur) && dur > 0) {
                  setDurationMs(dur * 1000);
                }
              } else if (ev.data === 2) {
                isPlayingRef.current = false;
                setIsPlaying(false);
              } else if (ev.data === 0) {
                onEndedRef.current();
              }
            },
            onError: () => {
              if (activeModeRef.current !== 'full') return;
              const nextVid = pendingVideoQueueRef.current.shift();
              if (nextVid) {
                player.loadVideoById(nextVid);
              } else {
                void activatePreviewFallback(fallbackPreviewRef.current, 180000);
              }
            },
          },
        });
        ytPlayerRef.current = player;
      };

      if (win.YT?.Player) {
        createPlayer();
      } else {
        const prevReady = win.onYouTubeIframeAPIReady;
        win.onYouTubeIframeAPIReady = () => {
          prevReady?.();
          createPlayer();
        };
        if (!document.getElementById('nimbus-yt-iframe-api')) {
          const script = document.createElement('script');
          script.id = 'nimbus-yt-iframe-api';
          script.src = 'https://www.youtube.com/iframe_api';
          script.async = true;
          script.onerror = () => resolve(null);
          document.body.appendChild(script);
        }
        window.setTimeout(() => {
          if (!ytReadyRef.current) resolve(null);
        }, 5000);
      }
    });
  }, [activatePreviewFallback]);

  // Poll progress cleanly for all playback modes
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!isPlayingRef.current) return;
      const mode = activeModeRef.current;

      if (mode === 'full' && ytPlayerRef.current && ytReadyRef.current) {
        const cur = ytPlayerRef.current.getCurrentTime();
        const dur = ytPlayerRef.current.getDuration();
        if (Number.isFinite(cur) && cur >= 0) {
          setProgressMs(cur * 1000);
        }
        if (Number.isFinite(dur) && dur > 0) {
          setDurationMs(dur * 1000);
        }
      } else if (mode === 'preview' && previewAudioRef.current) {
        setProgressMs(previewAudioRef.current.currentTime * 1000);
      } else if (mode === 'cozy') {
        setProgressMs((prev) => {
          const next = prev + 350 * playbackRateRef.current;
          if (next >= durationMs) {
            onEndedRef.current();
            return 0;
          }
          return next;
        });
      }
    }, 350);

    return () => window.clearInterval(timer);
  }, [durationMs]);

  const playTrack = useCallback(
    async (track: SpotifyTrack) => {
      const attemptId = ++playAttemptIdRef.current;
      setProgressMs(0);
      setDurationMs(track.durationMs || 180000);
      stopPreviewAudio();
      cozyAudioEngine.stopCozyLoop();

      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.stopVideo();
        } catch {
          // Ignore stop errors
        }
      }

      if (track.isLocalFallback) {
        activateCozyFallback(track.durationMs || 180000);
        return;
      }

      let videoIds: string[] = track.youtubeVideoId
        ? [track.youtubeVideoId]
        : [];
      let resolvedPreview: string | null = track.previewUrl ?? null;

      if (videoIds.length === 0) {
        try {
          const params = new URLSearchParams({
            title: track.name,
            artist: track.artists[0] || '',
          });
          const resp = await fetch(`/api/music/full-stream?${params.toString()}`);
          if (resp.ok) {
            const data = (await resp.json()) as {
              videoIds?: string[];
              previewUrl?: string | null;
            };
            videoIds = Array.isArray(data.videoIds) ? data.videoIds : [];
            if (!resolvedPreview && data.previewUrl) {
              resolvedPreview = data.previewUrl;
            }
          }
        } catch {
          // Fall through to preview or cozy loop
        }
      }

      if (attemptId !== playAttemptIdRef.current) return;

      fallbackPreviewRef.current = resolvedPreview;

      if (videoIds.length > 0) {
        const player = await ensureYouTubePlayer();
        if (attemptId !== playAttemptIdRef.current) return;

        if (player) {
          activeModeRef.current = 'full';
          setSourceMode('full');
          pendingVideoQueueRef.current = videoIds.slice(1);
          player.setVolume(Math.round(volumeRef.current * 100));
          player.setPlaybackRate?.(playbackRateRef.current);
          player.unMute();
          player.loadVideoById(videoIds[0]);
          isPlayingRef.current = true;
          setIsPlaying(true);
          return;
        }
      }

      await activatePreviewFallback(resolvedPreview, track.durationMs || 180000);
    },
    [stopPreviewAudio, activateCozyFallback, ensureYouTubePlayer, activatePreviewFallback],
  );

  const togglePlay = useCallback(async () => {
    const mode = activeModeRef.current;
    if (mode === 'full' && ytPlayerRef.current && ytReadyRef.current) {
      if (isPlayingRef.current) {
        ytPlayerRef.current.pauseVideo();
        isPlayingRef.current = false;
        setIsPlaying(false);
      } else {
        ytPlayerRef.current.playVideo();
        isPlayingRef.current = true;
        setIsPlaying(true);
      }
      return;
    }

    if (mode === 'preview' && previewAudioRef.current) {
      if (isPlayingRef.current) {
        previewAudioRef.current.pause();
        isPlayingRef.current = false;
        setIsPlaying(false);
      } else {
        await previewAudioRef.current.play().catch(() => {});
        isPlayingRef.current = true;
        setIsPlaying(true);
      }
      return;
    }

    if (isPlayingRef.current) {
      cozyAudioEngine.stopCozyLoop();
      isPlayingRef.current = false;
      setIsPlaying(false);
    } else {
      cozyAudioEngine.startCozyLoop(Math.max(0.12, volumeRef.current * 0.45));
      isPlayingRef.current = true;
      setIsPlaying(true);
    }
  }, []);

  const seek = useCallback((ms: number) => {
    setProgressMs(ms);
    const mode = activeModeRef.current;
    if (mode === 'full' && ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.seekTo(ms / 1000, true);
    } else if (mode === 'preview' && previewAudioRef.current) {
      previewAudioRef.current.currentTime = ms / 1000;
    }
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    volumeRef.current = clamped;
    setVolumeState(clamped);

    if (ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.setVolume(Math.round(clamped * 100));
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.volume = clamped;
    }
    if (activeModeRef.current === 'cozy' && isPlayingRef.current) {
      cozyAudioEngine.setCozyLoopVolume(Math.max(0.05, clamped * 0.45));
    }
  }, []);

  const setMutedForAd = useCallback((muted: boolean) => {
    if (ytPlayerRef.current && ytReadyRef.current) {
      if (muted) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.muted = muted;
    }
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    const clamped = Math.max(0.5, Math.min(2, rate));
    playbackRateRef.current = clamped;
    setPlaybackRateState(clamped);

    if (ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.setPlaybackRate?.(clamped);
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.playbackRate = clamped;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPreviewAudio();
      cozyAudioEngine.stopCozyLoop();
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore destroy errors
        }
      }
    };
  }, [stopPreviewAudio]);

  return {
    isPlaying,
    progressMs,
    durationMs,
    volume,
    playbackRate,
    sourceMode,
    playTrack,
    togglePlay,
    seek,
    setVolume,
    setPlaybackRate,
    setMutedForAd,
  };
}
