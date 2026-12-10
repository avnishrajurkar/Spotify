import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Cloud,
  Heart,
  Home,
  Library,
  Link2,
  Mic2,
  Music,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { cozyAudioEngine } from './audio/cozyAudioEngine';
import { AdBlockerPopover } from './components/AdBlockerPopover';
import { AtmosphereModal } from './components/AtmosphereModal';
import { CloudPlayerDock } from './components/CloudPlayerDock';
import { CloudSkyBackground } from './components/CloudSkyBackground';
import { MusicFlipCardModal } from './components/MusicFlipCardModal';
import { SearchCloudModal } from './components/SearchCloudModal';
import { SpotifyConnectButton } from './components/SpotifyConnectButton';
import {
  CLOUD_SPRING,
  CloudButton,
  CloudCard,
  CloudInput,
  CloudToast,
} from './components/cloud/CloudPrimitives';
import {
  SKY_STARTER_PLAYLISTS,
  SKY_STARTER_TRACKS,
  parseSpotifyLink,
} from './data/skyCatalog';
import { useFullTrackPlayer } from './hooks/useFullTrackPlayer';
import { ArtistDetailPage } from './pages/ArtistDetailPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { LyricsQueuePage } from './pages/LyricsQueuePage';
import { PlaylistDetailPage } from './pages/PlaylistDetailPage';
import { SearchPage } from './pages/SearchPage';
import { StudioPage } from './pages/StudioPage';
import {
  appendListeningHistory,
  clearCustomBackgroundBlob,
  clearListeningHistory,
  loadAccountProfile,
  loadCustomBackgroundBlob,
  loadCustomPlaylists,
  loadLikedTracks,
  loadListeningHistory,
  loadPreferences,
  loadSavedLinkPlaylists,
  saveAccountProfile,
  saveCustomBackgroundBlob,
  saveCustomPlaylists,
  saveLikedTracks,
  savePreferences,
  saveSavedLinkPlaylists,
} from './storage/nimbusPersistence';
import type {
  AccountProfile,
  AdBlockEvent,
  AdBlockerMode,
  AmbientConfig,
  CustomPlaylist,
  ListeningHistoryEntry,
  LyricsResult,
  NimbusPreferences,
  RepeatMode,
  SavedLinkPlaylist,
  SearchScope,
  SleepTimerMode,
  SpotifyArtist,
  SpotifyPlaylist,
  SpotifyTrack,
  SpotifyUserFeed,
  ThemeId,
} from './types/nimbus';

type PlaylistSourceKind = 'featured' | 'imported' | 'custom' | 'starter' | 'spotify';

type AppRoute =
  | { page: 'home' }
  | { page: 'search'; query: string }
  | { page: 'library' }
  | { page: 'lyrics' }
  | { page: 'studio' }
  | {
      page: 'playlist';
      playlistId: string;
      source: PlaylistSourceKind;
    }
  | {
      page: 'artist';
      artistId: string;
      artistName: string;
    };

function formatTimestampHHMMSS(date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function shuffleTracks(list: SpotifyTrack[], anchorFirst?: SpotifyTrack): SpotifyTrack[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  if (anchorFirst) {
    const filtered = copy.filter((t) => t.id !== anchorFirst.id);
    return [anchorFirst, ...filtered];
  }
  return copy;
}

export default function App() {
  const [preferences, setPreferences] = useState<NimbusPreferences>(() =>
    loadPreferences(),
  );
  const [profile, setProfile] = useState<AccountProfile>(() =>
    loadAccountProfile(),
  );
  const [spotifyConfigured, setSpotifyConfigured] = useState(false);
  const [spotifyFeed, setSpotifyFeed] = useState<SpotifyUserFeed | null>(null);
  const [spotifyPlaylistCache, setSpotifyPlaylistCache] = useState<
    Record<string, SpotifyPlaylist>
  >({});
  const [loadingPlaylistId, setLoadingPlaylistId] = useState<string | null>(null);

  const [artistViewState, setArtistViewState] = useState<{
    artist: SpotifyArtist | null;
    topTracks: SpotifyTrack[];
    albums: SpotifyPlaylist[];
    loading: boolean;
  }>({ artist: null, topTracks: [], albums: [], loading: false });

  const [history, setHistory] = useState<ListeningHistoryEntry[]>(() =>
    loadListeningHistory(),
  );
  const [savedLinks, setSavedLinks] = useState<SavedLinkPlaylist[]>(() =>
    loadSavedLinkPlaylists(),
  );
  const [likedTracks, setLikedTracks] = useState<SpotifyTrack[]>(() =>
    loadLikedTracks(),
  );
  const [customPlaylists, setCustomPlaylists] = useState<CustomPlaylist[]>(() =>
    loadCustomPlaylists(),
  );

  // Featured public Spotify playlists
  const [featuredPlaylists, setFeaturedPlaylists] = useState<SpotifyPlaylist[]>(
    SKY_STARTER_PLAYLISTS,
  );
  const [loadingFeatured, setLoadingFeatured] = useState(true);

  // Multi-page navigation stack
  const [navStack, setNavStack] = useState<AppRoute[]>([{ page: 'home' }]);
  const [navIndex, setNavIndex] = useState(0);
  const currentRoute = navStack[navIndex] ?? { page: 'home' };

  const navigateTo = useCallback(
    (route: AppRoute) => {
      setNavStack((prev) => {
        const sliced = prev.slice(0, navIndex + 1);
        return [...sliced, route];
      });
      setNavIndex((i) => i + 1);
    },
    [navIndex],
  );

  const canGoBack = navIndex > 0;
  const canGoForward = navIndex < navStack.length - 1;

  // Modals & Toast
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [musicCardOpen, setMusicCardOpen] = useState(false);
  const [adShieldOpen, setAdShieldOpen] = useState(false);
  const [atmosphereOpen, setAtmosphereOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  // Search state
  const topSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('all');
  const [searchResults, setSearchResults] = useState<SpotifyTrack[]>(SKY_STARTER_TRACKS);
  const [searchLoading, setSearchLoading] = useState(false);

  // Custom IndexedDB background state
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const [customBgType, setCustomBgType] = useState<'image' | 'video' | null>(null);
  const [customBgName, setCustomBgName] = useState<string | undefined>(undefined);

  // Queue, Shuffle, Repeat, Sleep Timer, Lyrics state
  const [queue, setQueue] = useState<SpotifyTrack[]>(SKY_STARTER_TRACKS);
  const [currentTrack, setCurrentTrack] = useState<SpotifyTrack | null>(null);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [sleepTimer, setSleepTimer] = useState<SleepTimerMode>('off');
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const sleepTimerRef = useRef<SleepTimerMode>('off');
  sleepTimerRef.current = sleepTimer;

  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  // Ad-Shield state
  const [hasActiveAd, setHasActiveAd] = useState(false);
  const [recentAdEvents, setRecentAdEvents] = useState<AdBlockEvent[]>([]);
  const autoSkipTimerRef = useRef<number | null>(null);

  const skipNextRef = useRef<() => void>(() => {});
  const pauseForSleepRef = useRef<() => void>(() => {});

  const {
    isPlaying,
    progressMs,
    durationMs,
    volume,
    playbackRate,
    sourceMode,
    playTrack: startAudioForTrack,
    togglePlay,
    seek,
    setVolume,
    setPlaybackRate,
    setMutedForAd,
  } = useFullTrackPlayer(() => {
    if (sleepTimerRef.current === 'end') {
      pauseForSleepRef.current();
      return;
    }
    skipNextRef.current();
  });

  pauseForSleepRef.current = () => {
    setSleepTimer('off');
    setSleepRemainingSec(null);
    if (isPlaying) {
      void togglePlay();
    }
    showToast('Sleep timer paused playback');
  };

  // Sleep timer countdown effect
  useEffect(() => {
    if (sleepTimer === 'off' || sleepTimer === 'end') {
      setSleepRemainingSec(null);
      return;
    }
    const totalSec = Number(sleepTimer) * 60;
    setSleepRemainingSec(totalSec);

    const interval = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(interval);
          pauseForSleepRef.current();
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [sleepTimer]);

  // Keyboard shortcuts: '/' focuses search, Space toggles play/pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isInput) return;

      if (e.key === '/') {
        e.preventDefault();
        topSearchInputRef.current?.focus();
      } else if (e.code === 'Space' && currentTrack) {
        e.preventDefault();
        void togglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTrack, togglePlay]);

  // Apply theme & blur CSS tokens
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme);
    const blurPx = Math.max(6, Math.min(28, 12 + preferences.ambient.backdropBlur * 4));
    document.documentElement.style.setProperty('--nimbus-blur', `${blurPx}px`);
  }, [preferences.theme, preferences.ambient.backdropBlur]);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    cozyAudioEngine.setAmbienceLevels(
      preferences.ambient.rainLevel,
      preferences.ambient.vinylLevel,
      preferences.ambient.hearthLevel,
    );
  }, [
    preferences.ambient.rainLevel,
    preferences.ambient.vinylLevel,
    preferences.ambient.hearthLevel,
  ]);

  // Load IndexedDB custom background
  useEffect(() => {
    let activeUrl: string | null = null;
    loadCustomBackgroundBlob().then((record) => {
      if (!record) return;
      activeUrl = URL.createObjectURL(record.blob);
      setCustomBgUrl(activeUrl);
      setCustomBgType(record.mimeType.startsWith('video/') ? 'video' : 'image');
      setCustomBgName(record.name);
    });
    return () => {
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, []);

  // Load Spotify OAuth session status on boot
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/status', { credentials: 'include' })
      .then((r) => r.json())
      .then((data: { connected?: boolean; configured?: boolean; profile?: AccountProfile | null }) => {
        if (cancelled) return;
        setSpotifyConfigured(Boolean(data.configured));
        if (data.connected && data.profile) {
          const nextProfile = { ...data.profile, connected: true };
          setProfile(nextProfile);
          saveAccountProfile(nextProfile);
        } else {
          const fallbackProfile: AccountProfile = {
            displayName: 'Sky Listener',
            connected: false,
          };
          setProfile(fallbackProfile);
          saveAccountProfile(fallbackProfile);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Load personalized Spotify feed whenever connected
  const loadSpotifyUserFeed = useCallback(async () => {
    try {
      const resp = await fetch('/api/spotify/feed', { credentials: 'include' });
      if (!resp.ok) return;
      const feed = (await resp.json()) as SpotifyUserFeed;
      setSpotifyFeed(feed);
      if (Array.isArray(feed.likedTracks) && feed.likedTracks.length > 0) {
        setLikedTracks((prev) => {
          const merged = [...feed.likedTracks];
          const seen = new Set(merged.map((t) => t.id));
          for (const localT of prev) {
            if (!seen.has(localT.id)) merged.push(localT);
          }
          return saveLikedTracks(merged);
        });
      }
    } catch {
      // Ignore feed error
    }
  }, []);

  useEffect(() => {
    if (profile.connected) {
      void loadSpotifyUserFeed();
    } else {
      setSpotifyFeed(null);
    }
  }, [profile.connected, loadSpotifyUserFeed]);

  // Load featured public Spotify playlists
  useEffect(() => {
    let cancelled = false;
    setLoadingFeatured(true);
    fetch('/api/music/featured')
      .then((r) => r.json())
      .then((data: { playlists?: SpotifyPlaylist[] }) => {
        if (cancelled) return;
        if (Array.isArray(data.playlists) && data.playlists.length > 0) {
          setFeaturedPlaylists(data.playlists);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingFeatured(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Hydrate full Spotify playlist tracks when opening a Spotify user playlist/album
  const hydrateSpotifyPlaylist = useCallback(
    async (playlistId: string): Promise<SpotifyPlaylist | null> => {
      if (spotifyPlaylistCache[playlistId]?.tracks?.length) {
        return spotifyPlaylistCache[playlistId];
      }
      setLoadingPlaylistId(playlistId);
      try {
        const resp = await fetch(
          `/api/spotify/playlist/${encodeURIComponent(playlistId)}`,
          { credentials: 'include' },
        );
        if (!resp.ok) return null;
        const data = (await resp.json()) as { playlist?: SpotifyPlaylist };
        if (data.playlist) {
          setSpotifyPlaylistCache((prev) => ({
            ...prev,
            [playlistId]: data.playlist!,
          }));
          return data.playlist;
        }
        return null;
      } catch {
        return null;
      } finally {
        setLoadingPlaylistId((curr) => (curr === playlistId ? null : curr));
      }
    },
    [spotifyPlaylistCache],
  );

  useEffect(() => {
    if (
      currentRoute.page === 'playlist' &&
      currentRoute.source === 'spotify'
    ) {
      void hydrateSpotifyPlaylist(currentRoute.playlistId);
    }
  }, [currentRoute, hydrateSpotifyPlaylist]);

  // Hydrate artist page when navigating to artist view
  useEffect(() => {
    if (currentRoute.page !== 'artist') return;
    let cancelled = false;
    setArtistViewState({
      artist: { id: currentRoute.artistId, name: currentRoute.artistName },
      topTracks: [],
      albums: [],
      loading: true,
    });

    fetch(`/api/spotify/artist/${encodeURIComponent(currentRoute.artistId)}`, {
      credentials: 'include',
    })
      .then((r) => r.json())
      .then(
        (data: {
          artist?: SpotifyArtist;
          topTracks?: SpotifyTrack[];
          albums?: SpotifyPlaylist[];
        }) => {
          if (cancelled) return;
          setArtistViewState({
            artist: data.artist ?? {
              id: currentRoute.artistId,
              name: currentRoute.artistName,
            },
            topTracks: data.topTracks ?? [],
            albums: data.albums ?? [],
            loading: false,
          });
        },
      )
      .catch(() => {
        if (!cancelled) {
          setArtistViewState((prev) => ({ ...prev, loading: false }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentRoute]);

  // Live song search (Official + Creator Covers/Edits/Remixes)
  useEffect(() => {
    if (currentRoute.page !== 'search') return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(SKY_STARTER_TRACKS);
      return;
    }

    let cancelled = false;
    setSearchLoading(true);
    const timer = window.setTimeout(() => {
      fetch(
        `/api/music/search?q=${encodeURIComponent(q)}&scope=${searchScope}`,
      )
        .then((r) => r.json())
        .then((data: { tracks?: SpotifyTrack[] }) => {
          if (cancelled) return;
          setSearchResults(data.tracks && data.tracks.length > 0 ? data.tracks : []);
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearchLoading(false);
        });
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [currentRoute.page, searchQuery, searchScope]);

  // Fetch synced lyrics whenever currentTrack changes
  useEffect(() => {
    if (!currentTrack) {
      setLyrics(null);
      return;
    }

    let cancelled = false;
    setLyricsLoading(true);
    const params = new URLSearchParams({
      title: currentTrack.name,
      artist: currentTrack.artists[0] || '',
      durationSec: String(Math.round((currentTrack.durationMs || 180000) / 1000)),
    });

    fetch(`/api/music/lyrics?${params.toString()}`)
      .then((r) => r.json())
      .then((data: LyricsResult) => {
        if (!cancelled) setLyrics(data);
      })
      .catch(() => {
        if (!cancelled) setLyrics(null);
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentTrack]);

  const pushAdEvent = useCallback((label: string, action: string) => {
    const entry: AdBlockEvent = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      label,
      action,
      timestamp: formatTimestampHHMMSS(),
    };
    setRecentAdEvents((prev) => [entry, ...prev].slice(0, 12));
  }, []);

  const handlePlayTrack = useCallback(
    async (track: SpotifyTrack, newQueue?: SpotifyTrack[]) => {
      if (newQueue && newQueue.length > 0) {
        setQueue(shuffle ? shuffleTracks(newQueue, track) : newQueue);
      }
      setCurrentTrack(track);
      setHasActiveAd(false);
      setHistory((prev) => appendListeningHistory(prev, track));
      await startAudioForTrack(track);
    },
    [shuffle, startAudioForTrack],
  );

  const handlePlayPlaylist = useCallback(
    async (
      tracks: SpotifyTrack[],
      playlistId?: string,
      source?: PlaylistSourceKind,
    ) => {
      let resolved = tracks;
      if (resolved.length === 0 && playlistId && source === 'spotify') {
        const fetched = await hydrateSpotifyPlaylist(playlistId);
        if (fetched?.tracks && fetched.tracks.length > 0) {
          resolved = fetched.tracks;
        }
      }
      const list = shuffle ? shuffleTracks(resolved) : resolved;
      if (list[0]) {
        await handlePlayTrack(list[0], list);
      }
    },
    [hydrateSpotifyPlaylist, shuffle, handlePlayTrack],
  );

  const handleSkipNext = useCallback(() => {
    const list = queue.length > 0 ? queue : SKY_STARTER_TRACKS;
    if (repeatMode === 'one' && currentTrack) {
      void handlePlayTrack(currentTrack, list);
      return;
    }
    const idx = currentTrack
      ? list.findIndex((t) => t.id === currentTrack.id)
      : -1;
    if (idx === list.length - 1 && repeatMode === 'off') {
      return;
    }
    const nextTrack = list[(idx + 1) % list.length];
    void handlePlayTrack(nextTrack, list);
  }, [queue, repeatMode, currentTrack, handlePlayTrack]);

  const handleSkipPrev = useCallback(() => {
    const list = queue.length > 0 ? queue : SKY_STARTER_TRACKS;
    const idx = currentTrack
      ? list.findIndex((t) => t.id === currentTrack.id)
      : 0;
    const prevTrack = list[(idx - 1 + list.length) % list.length];
    void handlePlayTrack(prevTrack, list);
  }, [queue, currentTrack, handlePlayTrack]);

  skipNextRef.current = handleSkipNext;

  const handleToggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const next = !prev;
      if (next && queue.length > 1) {
        setQueue((q) => shuffleTracks(q, currentTrack ?? undefined));
      }
      showToast(next ? 'Shuffle enabled' : 'Shuffle off');
      return next;
    });
  }, [queue.length, currentTrack, showToast]);

  const handleCycleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      const next = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      showToast(`Repeat: ${next}`);
      return next;
    });
  }, [showToast]);

  const handleAdDetected = useCallback(
    (adLabel: string) => {
      setHasActiveAd(true);
      const muteAudio = () => {
        setMutedForAd(true);
        cozyAudioEngine.startCozyLoop(0.32);
      };

      if (preferences.adBlockerMode === 'auto') {
        muteAudio();
        pushAdEvent(adLabel, 'Muted & skipping');
        if (autoSkipTimerRef.current !== null) {
          window.clearTimeout(autoSkipTimerRef.current);
        }
        autoSkipTimerRef.current = window.setTimeout(() => {
          setMutedForAd(false);
          setHasActiveAd(false);
          setPreferences((prev) => ({
            ...prev,
            adsBlockedTotal: prev.adsBlockedTotal + 1,
          }));
          pushAdEvent(adLabel, 'Auto-skipped');
          skipNextRef.current();
          autoSkipTimerRef.current = null;
        }, 780);
      } else {
        if (preferences.muteWhileManualWaiting) {
          muteAudio();
          pushAdEvent(adLabel, 'Muted · waiting for Skip');
        } else {
          pushAdEvent(adLabel, 'Flagged · ready to Skip');
        }
      }
    },
    [
      preferences.adBlockerMode,
      preferences.muteWhileManualWaiting,
      setMutedForAd,
      pushAdEvent,
    ],
  );

  const handleSkipAdNow = useCallback(() => {
    if (autoSkipTimerRef.current !== null) {
      window.clearTimeout(autoSkipTimerRef.current);
      autoSkipTimerRef.current = null;
    }
    setMutedForAd(false);
    setHasActiveAd(false);
    setPreferences((prev) => ({
      ...prev,
      adsBlockedTotal: prev.adsBlockedTotal + 1,
    }));
    pushAdEvent('Audio Ad Break', 'Skipped immediately');
    handleSkipNext();
  }, [setMutedForAd, pushAdEvent, handleSkipNext]);

  const handleSimulateAd = useCallback(() => {
    if (!currentTrack) {
      void handlePlayTrack(SKY_STARTER_TRACKS[0], SKY_STARTER_TRACKS);
    }
    handleAdDetected('Sponsored Audio Break (Simulated)');
  }, [currentTrack, handlePlayTrack, handleAdDetected]);

  const handleToggleLike = useCallback(
    (track: SpotifyTrack) => {
      let nextLikedState = true;
      setLikedTracks((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        nextLikedState = !exists;
        const next = exists
          ? prev.filter((t) => t.id !== track.id)
          : [track, ...prev];
        showToast(exists ? 'Removed from Liked Songs' : 'Saved to Liked Songs');
        return saveLikedTracks(next);
      });

      if (profile.connected && /^[A-Za-z0-9]{10,40}$/.test(track.id)) {
        void fetch('/api/spotify/library/toggle', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trackId: track.id, liked: nextLikedState }),
        });
      }
    },
    [profile.connected, showToast],
  );

  const handleAddToQueue = useCallback(
    (track: SpotifyTrack) => {
      setQueue((prev) => [...prev, track]);
      showToast(`Added "${track.name}" to Up Next`);
    },
    [showToast],
  );

  const handlePlayNextInQueue = useCallback(
    (track: SpotifyTrack) => {
      setQueue((prev) => {
        if (!currentTrack) return [track, ...prev];
        const idx = prev.findIndex((t) => t.id === currentTrack.id);
        if (idx === -1) return [track, ...prev];
        const next = [...prev];
        next.splice(idx + 1, 0, track);
        return next;
      });
      showToast(`"${track.name}" will play next`);
    },
    [currentTrack, showToast],
  );

  const handleAddAllToQueue = useCallback(
    (tracks: SpotifyTrack[]) => {
      setQueue((prev) => [...prev, ...tracks]);
      showToast(`Added ${tracks.length} songs to Up Next`);
    },
    [showToast],
  );

  const handleAddToPlaylist = useCallback(
    (playlistId: string, track: SpotifyTrack) => {
      setCustomPlaylists((prev) =>
        saveCustomPlaylists(
          prev.map((pl) =>
            pl.id === playlistId && !pl.tracks.some((t) => t.id === track.id)
              ? { ...pl, tracks: [...pl.tracks, track] }
              : pl,
          ),
        ),
      );
      showToast(`Added "${track.name}" to playlist`);
    },
    [showToast],
  );

  const handleCreatePlaylistWithTrack = useCallback(
    (name: string, track: SpotifyTrack) => {
      const newPl: CustomPlaylist = {
        id: `custom_${Date.now()}`,
        name,
        createdAt: Date.now(),
        tracks: [track],
      };
      setCustomPlaylists((prev) => saveCustomPlaylists([newPl, ...prev]));
      showToast(`Created "${name}" with 1 song`);
    },
    [showToast],
  );

  const handleImportSpotifyLink = useCallback(
    async (rawUrl: string): Promise<{ ok: boolean; message: string }> => {
      const parsed = parseSpotifyLink(rawUrl);
      if (!parsed) {
        return {
          ok: false,
          message:
            'Paste a valid open.spotify.com/playlist/..., /album/..., or /track/... URL.',
        };
      }

      try {
        const resp = await fetch(
          `/api/music/spotify-import?type=${parsed.type}&id=${parsed.id}`,
        );
        const data = (await resp.json()) as {
          playlist?: SpotifyPlaylist;
          error?: string;
        };

        if (!resp.ok || !data.playlist) {
          return {
            ok: false,
            message:
              data.error ||
              'Could not retrieve songs for this link. Verify the playlist is public.',
          };
        }

        const imported = data.playlist;
        const entryId = `link_${parsed.id}`;
        const newEntry: SavedLinkPlaylist = {
          id: entryId,
          title: imported.name,
          spotifyUrl: parsed.canonicalUrl,
          spotifyType: parsed.type,
          spotifyId: parsed.id,
          addedAt: Date.now(),
          imageUrl: imported.imageUrl,
          tracks: imported.tracks ?? [],
        };

        setSavedLinks((prev) =>
          saveSavedLinkPlaylists([
            newEntry,
            ...prev.filter((item) => item.spotifyId !== parsed.id),
          ]),
        );

        showToast(`Imported "${imported.name}"`);
        navigateTo({
          page: 'playlist',
          playlistId: entryId,
          source: 'imported',
        });

        return {
          ok: true,
          message: `Imported "${imported.name}" (${imported.tracks?.length ?? 0} songs).`,
        };
      } catch {
        return {
          ok: false,
          message: 'Network error while retrieving Spotify playlist songs.',
        };
      }
    },
    [navigateTo, showToast],
  );

  const handleCreateCustomPlaylist = useCallback(
    async (name: string) => {
      if (profile.connected) {
        try {
          const resp = await fetch('/api/spotify/playlists/create', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name }),
          });
          if (resp.ok) {
            const data = (await resp.json()) as { playlist?: SpotifyPlaylist };
            if (data.playlist) {
              setSpotifyFeed((prev) =>
                prev
                  ? {
                      ...prev,
                      userPlaylists: [data.playlist!, ...prev.userPlaylists],
                    }
                  : prev,
              );
              showToast(`Created Spotify playlist "${name}"`);
              navigateTo({
                page: 'playlist',
                playlistId: data.playlist.id,
                source: 'spotify',
              });
              return;
            }
          }
        } catch {
          // Fall back to local custom playlist
        }
      }

      const newPl: CustomPlaylist = {
        id: `custom_${Date.now()}`,
        name,
        createdAt: Date.now(),
        tracks: currentTrack ? [currentTrack] : [],
      };
      setCustomPlaylists((prev) => saveCustomPlaylists([newPl, ...prev]));
      showToast(`Created playlist "${name}"`);
      navigateTo({ page: 'playlist', playlistId: newPl.id, source: 'custom' });
    },
    [profile.connected, currentTrack, navigateTo, showToast],
  );

  const handleOpenArtist = useCallback(
    (artistName: string, artistId?: string) => {
      if (profile.connected && artistId && /^[A-Za-z0-9]{10,40}$/.test(artistId)) {
        navigateTo({
          page: 'artist',
          artistId,
          artistName,
        });
        return;
      }
      setSearchQuery(artistName);
      navigateTo({ page: 'search', query: artistName });
    },
    [profile.connected, navigateTo],
  );

  const handleShareTrack = useCallback(
    (track: SpotifyTrack) => {
      const shareText = `${track.name} — ${track.artists.join(', ')}${
        track.uri.startsWith('spotify:track:')
          ? ` (https://open.spotify.com/track/${track.id})`
          : ''
      }`;
      void navigator.clipboard?.writeText(shareText).catch(() => {});
      showToast('Copied song link & details');
    },
    [showToast],
  );

  const handleUploadCustomBg = async (file: File) => {
    const saved = await saveCustomBackgroundBlob(file);
    if (!saved) return;
    if (customBgUrl) URL.revokeObjectURL(customBgUrl);
    const nextUrl = URL.createObjectURL(saved.blob);
    setCustomBgUrl(nextUrl);
    setCustomBgType(saved.mimeType.startsWith('video/') ? 'video' : 'image');
    setCustomBgName(saved.name);
    showToast('Updated sky backdrop');
  };

  const handleClearCustomBg = async () => {
    await clearCustomBackgroundBlob();
    if (customBgUrl) URL.revokeObjectURL(customBgUrl);
    setCustomBgUrl(null);
    setCustomBgType(null);
    setCustomBgName(undefined);
    showToast('Restored default sky clouds');
  };

  const likedIds = useMemo(
    () => new Set(likedTracks.map((t) => t.id)),
    [likedTracks],
  );

  const playbackSourceLabel = useMemo(() => {
    if (currentTrack?.sourceTag) return currentTrack.sourceTag;
    if (sourceMode === 'full') return 'Full Track Stream';
    if (sourceMode === 'preview') return 'Audio Preview';
    return 'Nimbus Lo-Fi Synth';
  }, [currentTrack?.sourceTag, sourceMode]);

  // Unified non-overlapping playlists between Quick Picks & Shelf
  const allCombinedPlaylists = useMemo(() => {
    const seen = new Set<string>();
    const combined: Array<SpotifyPlaylist & { sourceKind: PlaylistSourceKind }> =
      [];

    if (spotifyFeed?.userPlaylists) {
      for (const sp of spotifyFeed.userPlaylists) {
        if (seen.has(sp.id)) continue;
        seen.add(sp.id);
        combined.push({ ...sp, sourceKind: 'spotify' });
      }
    }

    for (const l of savedLinks) {
      if (seen.has(l.id)) continue;
      seen.add(l.id);
      combined.push({
        id: l.id,
        uri: `spotify:${l.spotifyType}:${l.spotifyId}`,
        name: l.title,
        imageUrl: l.imageUrl,
        trackCount: l.tracks?.length ?? 0,
        ownerName: 'Imported',
        tracks: l.tracks ?? [],
        sourceKind: 'imported',
      });
    }

    for (const p of featuredPlaylists) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      combined.push({ ...p, sourceKind: 'featured' });
    }

    for (const s of SKY_STARTER_PLAYLISTS) {
      if (seen.has(s.id)) continue;
      seen.add(s.id);
      combined.push({ ...s, sourceKind: 'starter' });
    }

    return combined;
  }, [spotifyFeed?.userPlaylists, savedLinks, featuredPlaylists]);

  const quickPlayPlaylists = useMemo(
    () =>
      allCombinedPlaylists.slice(0, 4) as Array<
        SpotifyPlaylist & { sourceKind: 'imported' | 'featured' | 'starter' | 'spotify' }
      >,
    [allCombinedPlaylists],
  );

  const shelfPlaylists = useMemo(
    () =>
      allCombinedPlaylists.slice(4, 12) as Array<
        SpotifyPlaylist & { sourceKind: 'imported' | 'featured' | 'starter' | 'spotify' }
      >,
    [allCombinedPlaylists],
  );

  const activePlaylistData = useMemo(() => {
    if (currentRoute.page !== 'playlist') return null;

    if (currentRoute.source === 'spotify') {
      const cached = spotifyPlaylistCache[currentRoute.playlistId];
      const base = spotifyFeed?.userPlaylists.find(
        (p) => p.id === currentRoute.playlistId,
      );
      const merged = cached || base;
      if (!merged) return null;
      return {
        id: merged.id,
        title: merged.name,
        subtitle: merged.description || 'Spotify Playlist',
        owner: merged.ownerName || profile.displayName,
        imageUrl: merged.imageUrl,
        tracks: merged.tracks ?? [],
        source: 'spotify' as const,
      };
    }

    if (currentRoute.source === 'imported') {
      const found = savedLinks.find((l) => l.id === currentRoute.playlistId);
      if (!found) return null;
      return {
        id: found.id,
        title: found.title,
        subtitle: `Imported Spotify ${found.spotifyType}`,
        owner: 'Spotify',
        imageUrl: found.imageUrl,
        tracks: found.tracks ?? [],
        source: 'imported' as const,
      };
    }

    if (currentRoute.source === 'custom') {
      const found = customPlaylists.find((c) => c.id === currentRoute.playlistId);
      if (!found) return null;
      return {
        id: found.id,
        title: found.name,
        subtitle: 'Custom Cloud Playlist',
        owner: profile.displayName,
        tracks: found.tracks,
        source: 'custom' as const,
      };
    }

    const featured = featuredPlaylists.find(
      (p) => p.id === currentRoute.playlistId,
    );
    if (featured) {
      return {
        id: featured.id,
        title: featured.name,
        subtitle: featured.description || 'Featured Spotify Playlist',
        owner: featured.ownerName || 'Spotify',
        imageUrl: featured.imageUrl,
        tracks: featured.tracks ?? [],
        source: 'featured' as const,
      };
    }

    const starter = SKY_STARTER_PLAYLISTS.find(
      (p) => p.id === currentRoute.playlistId,
    );
    if (starter) {
      return {
        id: starter.id,
        title: starter.name,
        subtitle: starter.description || 'Sky Sanctuary Mix',
        owner: 'Nimbus',
        imageUrl: starter.imageUrl,
        tracks: starter.tracks ?? SKY_STARTER_TRACKS,
        source: 'starter' as const,
      };
    }

    return null;
  }, [
    currentRoute,
    spotifyPlaylistCache,
    spotifyFeed?.userPlaylists,
    savedLinks,
    customPlaylists,
    featuredPlaylists,
    profile.displayName,
  ]);

  const handleOpenLyricsForTrack = useCallback(
    async (track: SpotifyTrack) => {
      if (currentTrack?.id !== track.id) {
        await handlePlayTrack(track, queue);
      }
      setMusicCardOpen(true);
    },
    [currentTrack?.id, handlePlayTrack, queue],
  );

  const navItems: Array<{
    key: 'home' | 'search' | 'library' | 'lyrics' | 'studio';
    label: string;
    icon: React.ReactNode;
    route: AppRoute;
  }> = [
    {
      key: 'home',
      label: 'Home',
      icon: <Home className="w-4 h-4" />,
      route: { page: 'home' },
    },
    {
      key: 'search',
      label: 'Search',
      icon: <Search className="w-4 h-4" />,
      route: { page: 'search', query: searchQuery },
    },
    {
      key: 'library',
      label: 'Library',
      icon: <Library className="w-4 h-4" />,
      route: { page: 'library' },
    },
    {
      key: 'lyrics',
      label: 'Queue & Lyrics',
      icon: <Mic2 className="w-4 h-4" />,
      route: { page: 'lyrics' },
    },
    {
      key: 'studio',
      label: 'Sky Studio',
      icon: <ShieldCheck className="w-4 h-4" />,
      route: { page: 'studio' },
    },
  ];

  const routeKey =
    currentRoute.page === 'playlist'
      ? `playlist_${currentRoute.source}_${currentRoute.playlistId}`
      : currentRoute.page === 'artist'
        ? `artist_${currentRoute.artistId}`
        : currentRoute.page;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen flex flex-col">
        {/* Animated Three.js 3D Cloud & Music Sky */}
        <CloudSkyBackground
          ambient={preferences.ambient}
          isPlaying={isPlaying}
          customBgUrl={customBgUrl}
          customBgType={customBgType}
        />

        <CloudToast message={toastMessage} />

        {/* Multi-Page Spotify Cloud Shell */}
        <div
          className={`relative z-10 flex-1 max-w-[1480px] w-full mx-auto px-3 sm:px-6 pt-4 flex flex-col lg:flex-row items-start gap-5 ${
            currentTrack ? 'pb-32 sm:pb-28' : 'pb-12'
          }`}
        >
          {/* STICKY LEFT SIDEBAR */}
          <aside className="w-full lg:w-[276px] lg:sticky lg:top-4 shrink-0 flex flex-col gap-4">
            <CloudCard shape="cloud" className="p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4 px-1">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => navigateTo({ page: 'home' })}
                  className="flex items-center gap-2.5 cursor-pointer"
                >
                  <motion.div
                    animate={{ y: [0, -2.5, 0] }}
                    transition={{
                      repeat: Infinity,
                      duration: 4,
                      ease: 'easeInOut',
                    }}
                    className="w-9 h-9 rounded-full bg-gradient-to-b from-[#3EA2E3] to-[#237EC0] text-white flex items-center justify-center border border-white shadow-sm"
                  >
                    <Cloud className="w-4.5 h-4.5 fill-white/25" />
                  </motion.div>
                  <span className="font-display text-xl font-bold text-[#0F2942]">
                    Nimbus
                  </span>
                </motion.button>
              </div>

              <nav className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-1 gap-1.5">
                {navItems.map((item) => {
                  const active = currentRoute.page === item.key;
                  return (
                    <motion.button
                      key={item.key}
                      type="button"
                      whileHover={{ x: 2 }}
                      whileTap={{ scale: 0.97 }}
                      transition={CLOUD_SPRING}
                      onClick={() => navigateTo(item.route)}
                      className={`relative flex items-center gap-2.5 px-4 py-2.5 rounded-full text-sm font-medium cursor-pointer transition-colors whitespace-nowrap ${
                        item.key === 'studio' ? 'col-span-2 sm:col-span-1' : ''
                      } ${
                        active
                          ? 'text-white'
                          : 'text-[#0F2942] hover:bg-white/75 bg-white/45'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="nimbus-nav-pill"
                          transition={CLOUD_SPRING}
                          className="absolute inset-0 rounded-full bg-gradient-to-b from-[#3EA2E3] to-[#237EC0] border border-white/80 shadow-[0_8px_18px_-6px_rgba(35,126,192,0.5)]"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-2.5">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                    </motion.button>
                  );
                })}
              </nav>
            </CloudCard>

            {/* Compact Library Shortcuts */}
            <CloudCard staggerDelay={0.04} className="hidden lg:flex flex-col p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3 px-1">
                <span className="font-display text-sm font-semibold text-[#0F2942]">
                  Your Playlists
                </span>
                <CloudButton
                  shape="orb"
                  size="sm"
                  variant="soft"
                  title="Create or Import Playlist"
                  aria-label="Create or Import Playlist"
                  onClick={() => navigateTo({ page: 'library' })}
                >
                  <Plus className="w-4 h-4" />
                </CloudButton>
              </div>

              <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                <motion.button
                  type="button"
                  whileHover={{ x: 3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => navigateTo({ page: 'library' })}
                  className="w-full flex items-center gap-3 p-2 rounded-2xl bg-white/65 hover:bg-white border border-white/80 text-left cursor-pointer transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#64BAE8] to-[#2C92D5] text-white flex items-center justify-center shrink-0">
                    <Heart className="w-4 h-4 fill-current" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#0F2942] truncate">
                      Liked Songs
                    </div>
                    <div className="text-[11px] text-[#527494]">
                      {likedTracks.length} songs
                    </div>
                  </div>
                </motion.button>

                {spotifyFeed?.userPlaylists.map((pl) => {
                  const selected =
                    currentRoute.page === 'playlist' &&
                    currentRoute.source === 'spotify' &&
                    currentRoute.playlistId === pl.id;
                  return (
                    <motion.button
                      key={`side_sp_${pl.id}`}
                      type="button"
                      whileHover={{ x: 3 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() =>
                        navigateTo({
                          page: 'playlist',
                          playlistId: pl.id,
                          source: 'spotify',
                        })
                      }
                      className={`w-full flex items-center gap-3 p-2 rounded-2xl text-left cursor-pointer border transition-colors ${
                        selected
                          ? 'bg-[#E2F4FF] border-white shadow-sm'
                          : 'bg-white/65 hover:bg-white border-white/80'
                      }`}
                    >
                      {pl.imageUrl ? (
                        <img
                          src={pl.imageUrl}
                          alt={pl.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 object-cover rounded-xl border border-white shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-xl bg-[#E4F6FF] text-[#2484C4] flex items-center justify-center shrink-0">
                          <Music className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0F2942] truncate">
                          {pl.name}
                        </div>
                        <div className="text-[11px] text-[#527494] truncate">
                          Spotify · {pl.trackCount} songs
                        </div>
                      </div>
                    </motion.button>
                  );
                })}

                {savedLinks.map((item) => {
                  const selected =
                    currentRoute.page === 'playlist' &&
                    currentRoute.playlistId === item.id;
                  return (
                    <motion.button
                      key={`side_imp_${item.id}`}
                      type="button"
                      whileHover={{ x: 3 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() =>
                        navigateTo({
                          page: 'playlist',
                          playlistId: item.id,
                          source: 'imported',
                        })
                      }
                      className={`w-full flex items-center gap-3 p-2 rounded-2xl text-left cursor-pointer border transition-colors ${
                        selected
                          ? 'bg-[#E2F4FF] border-white shadow-sm'
                          : 'bg-white/65 hover:bg-white border-white/80'
                      }`}
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 object-cover rounded-xl border border-white shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-xl bg-[#E4F6FF] text-[#2484C4] flex items-center justify-center shrink-0">
                          <Link2 className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0F2942] truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[#527494] truncate">
                          Imported · {item.tracks?.length ?? 0} songs
                        </div>
                      </div>
                    </motion.button>
                  );
                })}

                {customPlaylists.map((cpl) => {
                  const selected =
                    currentRoute.page === 'playlist' &&
                    currentRoute.playlistId === cpl.id;
                  return (
                    <motion.button
                      key={`side_cust_${cpl.id}`}
                      type="button"
                      whileHover={{ x: 3 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() =>
                        navigateTo({
                          page: 'playlist',
                          playlistId: cpl.id,
                          source: 'custom',
                        })
                      }
                      className={`w-full flex items-center gap-3 p-2 rounded-2xl text-left cursor-pointer border transition-colors ${
                        selected
                          ? 'bg-[#E2F4FF] border-white shadow-sm'
                          : 'bg-white/65 hover:bg-white border-white/80'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#E4F6FF] text-[#2484C4] flex items-center justify-center shrink-0">
                        <Cloud className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0F2942] truncate">
                          {cpl.name}
                        </div>
                        <div className="text-[11px] text-[#527494] truncate">
                          Custom · {cpl.tracks.length} songs
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </CloudCard>
          </aside>

          {/* MAIN VIEWPORT */}
          <main className="flex-1 min-w-0 w-full flex flex-col gap-5">
            {/* Top Navigation Bar */}
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={CLOUD_SPRING}
              className="cloud-surface rounded-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 shrink-0">
                <CloudButton
                  shape="orb"
                  size="sm"
                  variant="soft"
                  aria-label="Go back"
                  disabled={!canGoBack}
                  onClick={() => canGoBack && setNavIndex((i) => i - 1)}
                >
                  <ChevronLeft className="w-4 h-4" />
                </CloudButton>
                <CloudButton
                  shape="orb"
                  size="sm"
                  variant="soft"
                  aria-label="Go forward"
                  disabled={!canGoForward}
                  onClick={() => canGoForward && setNavIndex((i) => i + 1)}
                >
                  <ChevronRight className="w-4 h-4" />
                </CloudButton>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const val = searchQuery.trim();
                  if (!val) {
                    setSearchModalOpen(true);
                    return;
                  }
                  if (parseSpotifyLink(val)) {
                    const res = await handleImportSpotifyLink(val);
                    if (res.ok) setSearchQuery('');
                    else showToast(res.message);
                    return;
                  }
                  navigateTo({ page: 'search', query: val });
                }}
                className="flex-1 min-w-[200px] max-w-md"
              >
                <CloudInput
                  inputRef={topSearchInputRef}
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (
                      currentRoute.page !== 'search' &&
                      e.target.value.trim().length > 1 &&
                      !parseSpotifyLink(e.target.value)
                    ) {
                      navigateTo({ page: 'search', query: e.target.value });
                    }
                  }}
                  onClear={() => setSearchQuery('')}
                  placeholder="Search songs, edits, covers or paste Spotify link (press /)"
                  icon={<Search className="w-4 h-4" />}
                />
              </form>

              <div className="flex items-center gap-2 shrink-0">
                <SpotifyConnectButton
                  profile={profile}
                  configured={spotifyConfigured}
                  onStatusChanged={(connected, nextProfile, configured) => {
                    setSpotifyConfigured(configured);
                    const updated: AccountProfile =
                      connected && nextProfile
                        ? { ...nextProfile, connected: true }
                        : { displayName: 'Sky Listener', connected: false };
                    setProfile(updated);
                    saveAccountProfile(updated);
                  }}
                  onShowToast={showToast}
                />

                <CloudButton
                  variant="shield"
                  size="sm"
                  onClick={() => setAdShieldOpen(true)}
                >
                  {hasActiveAd ? (
                    <Shield className="w-4 h-4 text-[#2484C4]" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[#2484C4]" />
                  )}
                  <span className="hidden md:inline">
                    Ad-Shield · {preferences.adBlockerMode === 'auto' ? 'Auto' : 'Manual'}
                  </span>
                </CloudButton>

                <CloudButton
                  shape="orb"
                  size="sm"
                  variant="soft"
                  aria-label="Fog and Ambient Sound"
                  title="Fog & Ambient Sound"
                  onClick={() => setAtmosphereOpen(true)}
                >
                  <Sliders className="w-4 h-4 text-[#2484C4]" />
                </CloudButton>
              </div>
            </motion.div>

            {/* ANIMATED PAGE TRANSITIONS */}
            <AnimatePresence mode="wait">
              <motion.div
                key={routeKey}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                {currentRoute.page === 'home' && (
                  <HomePage
                    displayName={profile.displayName}
                    spotifyConnected={profile.connected}
                    quickPlayPlaylists={quickPlayPlaylists}
                    shelfPlaylists={shelfPlaylists}
                    shelfTitle={
                      profile.connected && (spotifyFeed?.userPlaylists?.length ?? 0) > 0
                        ? 'More Playlists & Mixes'
                        : 'Featured Spotify Playlists'
                    }
                    topArtists={spotifyFeed?.topArtists ?? []}
                    categories={spotifyFeed?.categories ?? []}
                    loadingFeatured={loadingFeatured}
                    starterTracks={SKY_STARTER_TRACKS}
                    recentHistory={history}
                    spotifyRecentTracks={
                      spotifyFeed?.recentTracks?.length
                        ? spotifyFeed.recentTracks
                        : spotifyFeed?.topTracks ?? []
                    }
                    currentTrackId={currentTrack?.id}
                    isPlaying={isPlaying}
                    likedIds={likedIds}
                    customPlaylists={customPlaylists}
                    onOpenPlaylist={(playlistId, source) =>
                      navigateTo({ page: 'playlist', playlistId, source })
                    }
                    onPlayPlaylist={(tracks, playlistId, source) =>
                      void handlePlayPlaylist(tracks, playlistId, source)
                    }
                    onOpenArtist={handleOpenArtist}
                    onBrowseCategory={(categoryName) => {
                      setSearchQuery(categoryName);
                      navigateTo({ page: 'search', query: categoryName });
                    }}
                    onPlayTrack={(track, q) => void handlePlayTrack(track, q)}
                    onTogglePlay={() => void togglePlay()}
                    onToggleLike={handleToggleLike}
                    onAddToQueue={handleAddToQueue}
                    onPlayNext={handlePlayNextInQueue}
                    onOpenLyricsForTrack={(t) => void handleOpenLyricsForTrack(t)}
                    onAddToPlaylist={handleAddToPlaylist}
                    onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                    onOpenLibrary={() => navigateTo({ page: 'library' })}
                  />
                )}

                {currentRoute.page === 'search' && (
                  <SearchPage
                    query={searchQuery}
                    scope={searchScope}
                    loading={searchLoading}
                    results={searchResults}
                    currentTrackId={currentTrack?.id}
                    isPlaying={isPlaying}
                    likedIds={likedIds}
                    customPlaylists={customPlaylists}
                    onChangeQuery={setSearchQuery}
                    onChangeScope={setSearchScope}
                    onSelectMood={(moodQuery) => setSearchQuery(moodQuery)}
                    onPlayTrack={(track, q) => void handlePlayTrack(track, q)}
                    onTogglePlay={() => void togglePlay()}
                    onToggleLike={handleToggleLike}
                    onAddToQueue={handleAddToQueue}
                    onPlayNext={handlePlayNextInQueue}
                    onOpenLyricsForTrack={(t) => void handleOpenLyricsForTrack(t)}
                    onAddToPlaylist={handleAddToPlaylist}
                    onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                    onSelectArtist={handleOpenArtist}
                  />
                )}

                {currentRoute.page === 'library' && (
                  <LibraryPage
                    spotifyConnected={profile.connected}
                    userSpotifyPlaylists={spotifyFeed?.userPlaylists ?? []}
                    savedLinks={savedLinks}
                    customPlaylists={customPlaylists}
                    likedTracks={likedTracks}
                    history={history}
                    currentTrackId={currentTrack?.id}
                    isPlaying={isPlaying}
                    likedIds={likedIds}
                    onOpenPlaylist={(playlistId, source) =>
                      navigateTo({ page: 'playlist', playlistId, source })
                    }
                    onExploreHome={() => navigateTo({ page: 'home' })}
                    onCreateCustomPlaylist={(name) =>
                      void handleCreateCustomPlaylist(name)
                    }
                    onDeleteCustomPlaylist={(id) =>
                      setCustomPlaylists((prev) =>
                        saveCustomPlaylists(prev.filter((c) => c.id !== id)),
                      )
                    }
                    onRemoveSavedLink={(id) =>
                      setSavedLinks((prev) =>
                        saveSavedLinkPlaylists(prev.filter((l) => l.id !== id)),
                      )
                    }
                    onClearHistory={() => {
                      clearListeningHistory();
                      setHistory([]);
                      showToast('Cleared listening history');
                    }}
                    onImportSpotifyLink={handleImportSpotifyLink}
                    onPlayTrack={(track, q) => void handlePlayTrack(track, q)}
                    onTogglePlay={() => void togglePlay()}
                    onToggleLike={handleToggleLike}
                    onAddToQueue={handleAddToQueue}
                    onPlayNext={handlePlayNextInQueue}
                    onOpenLyricsForTrack={(t) => void handleOpenLyricsForTrack(t)}
                    onAddToPlaylist={handleAddToPlaylist}
                    onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                    onSelectArtist={handleOpenArtist}
                  />
                )}

                {currentRoute.page === 'playlist' && activePlaylistData && (
                  <PlaylistDetailPage
                    id={activePlaylistData.id}
                    title={activePlaylistData.title}
                    subtitle={activePlaylistData.subtitle}
                    owner={activePlaylistData.owner}
                    imageUrl={activePlaylistData.imageUrl}
                    tracks={activePlaylistData.tracks}
                    loading={loadingPlaylistId === activePlaylistData.id}
                    source={activePlaylistData.source}
                    currentTrackId={currentTrack?.id}
                    isPlaying={isPlaying}
                    likedIds={likedIds}
                    customPlaylists={customPlaylists}
                    onPlayAll={(tracks, shouldShuffle) => {
                      setShuffle(shouldShuffle);
                      const list = shouldShuffle ? shuffleTracks(tracks) : tracks;
                      if (list[0]) void handlePlayTrack(list[0], list);
                    }}
                    onAddAllToQueue={handleAddAllToQueue}
                    onRemovePlaylist={() => {
                      if (activePlaylistData.source === 'imported') {
                        setSavedLinks((prev) =>
                          saveSavedLinkPlaylists(
                            prev.filter((x) => x.id !== activePlaylistData.id),
                          ),
                        );
                      } else if (activePlaylistData.source === 'custom') {
                        setCustomPlaylists((prev) =>
                          saveCustomPlaylists(
                            prev.filter((x) => x.id !== activePlaylistData.id),
                          ),
                        );
                      }
                      showToast('Removed playlist');
                      navigateTo({ page: 'library' });
                    }}
                    onPlayTrack={(track, q) => void handlePlayTrack(track, q)}
                    onTogglePlay={() => void togglePlay()}
                    onToggleLike={handleToggleLike}
                    onAddToQueue={handleAddToQueue}
                    onPlayNext={handlePlayNextInQueue}
                    onOpenLyricsForTrack={(t) => void handleOpenLyricsForTrack(t)}
                    onAddToPlaylist={handleAddToPlaylist}
                    onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                    onSelectArtist={handleOpenArtist}
                  />
                )}

                {currentRoute.page === 'artist' && (
                  <ArtistDetailPage
                    artist={artistViewState.artist}
                    topTracks={artistViewState.topTracks}
                    albums={artistViewState.albums}
                    loading={artistViewState.loading}
                    currentTrackId={currentTrack?.id}
                    isPlaying={isPlaying}
                    likedIds={likedIds}
                    customPlaylists={customPlaylists}
                    onPlayAll={(tracks, shouldShuffle) => {
                      setShuffle(shouldShuffle);
                      const list = shouldShuffle ? shuffleTracks(tracks) : tracks;
                      if (list[0]) void handlePlayTrack(list[0], list);
                    }}
                    onOpenAlbum={(albumId) => {
                      void handleImportSpotifyLink(
                        `https://open.spotify.com/album/${albumId}`,
                      );
                    }}
                    onPlayTrack={(track, q) => void handlePlayTrack(track, q)}
                    onTogglePlay={() => void togglePlay()}
                    onToggleLike={handleToggleLike}
                    onAddToQueue={handleAddToQueue}
                    onPlayNext={handlePlayNextInQueue}
                    onOpenLyricsForTrack={(t) => void handleOpenLyricsForTrack(t)}
                    onAddToPlaylist={handleAddToPlaylist}
                    onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
                    onSelectArtist={handleOpenArtist}
                  />
                )}

                {currentRoute.page === 'lyrics' && (
                  <LyricsQueuePage
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    progressMs={progressMs}
                    lyrics={lyrics}
                    lyricsLoading={lyricsLoading}
                    queue={queue}
                    shuffle={shuffle}
                    repeatMode={repeatMode}
                    onTogglePlay={() => void togglePlay()}
                    onToggleShuffle={handleToggleShuffle}
                    onCycleRepeat={handleCycleRepeat}
                    onSeek={seek}
                    onPlayTrackFromQueue={(t) => void handlePlayTrack(t, queue)}
                    onRemoveFromQueue={(index) =>
                      setQueue((prev) => prev.filter((_, idx) => idx !== index))
                    }
                    onClearQueue={() => {
                      setQueue(currentTrack ? [currentTrack] : []);
                      showToast('Cleared Up Next queue');
                    }}
                  />
                )}

                {currentRoute.page === 'studio' && (
                  <StudioPage
                    mode={preferences.adBlockerMode}
                    onChangeMode={(m: AdBlockerMode) =>
                      setPreferences((prev) => ({ ...prev, adBlockerMode: m }))
                    }
                    muteWhileManualWaiting={preferences.muteWhileManualWaiting}
                    onToggleMuteManual={(v: boolean) =>
                      setPreferences((prev) => ({ ...prev, muteWhileManualWaiting: v }))
                    }
                    adsBlockedTotal={preferences.adsBlockedTotal}
                    recentEvents={recentAdEvents}
                    hasActiveAd={hasActiveAd}
                    onSkipAdNow={handleSkipAdNow}
                    onSimulateAd={handleSimulateAd}
                    theme={preferences.theme}
                    onChangeTheme={(theme: ThemeId) =>
                      setPreferences((prev) => ({ ...prev, theme }))
                    }
                    ambient={preferences.ambient}
                    onChangeAmbient={(ambient: AmbientConfig) =>
                      setPreferences((prev) => ({ ...prev, ambient }))
                    }
                    hasCustomBg={Boolean(customBgUrl)}
                    customBgName={customBgName}
                    onUploadCustomBg={(file) => void handleUploadCustomBg(file)}
                    onClearCustomBg={() => void handleClearCustomBg()}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            <footer className="mt-auto pt-4 flex justify-center">
              <div className="cloud-surface rounded-full px-6 py-2.5 text-center text-xs text-[#2A4C6E] max-w-2xl">
                Nimbus is a cloud-sanctuary Spotify web client with Ad-Shield and
                real-time OAuth feed sync.
              </div>
            </footer>
          </main>
        </div>

        {/* Modals & Popovers */}
        <SearchCloudModal
          open={searchModalOpen}
          onClose={() => setSearchModalOpen(false)}
          catalogTracks={SKY_STARTER_TRACKS}
          onPlayTrack={(track, q) => void handlePlayTrack(track, q)}
          onImportSpotifyLink={handleImportSpotifyLink}
        />

        <MusicFlipCardModal
          open={musicCardOpen}
          onClose={() => setMusicCardOpen(false)}
          track={currentTrack}
          isPlaying={isPlaying}
          progressMs={progressMs}
          durationMs={durationMs}
          shuffle={shuffle}
          repeatMode={repeatMode}
          playbackRate={playbackRate}
          sleepTimer={sleepTimer}
          sleepRemainingSec={sleepRemainingSec}
          isLiked={currentTrack ? likedIds.has(currentTrack.id) : false}
          lyrics={lyrics}
          lyricsLoading={lyricsLoading}
          playbackSourceLabel={playbackSourceLabel}
          onTogglePlay={() => void togglePlay()}
          onSkipPrev={handleSkipPrev}
          onSkipNext={handleSkipNext}
          onToggleShuffle={handleToggleShuffle}
          onCycleRepeat={handleCycleRepeat}
          onSeek={seek}
          onChangePlaybackRate={setPlaybackRate}
          onChangeSleepTimer={setSleepTimer}
          onToggleLike={handleToggleLike}
          onSelectArtist={handleOpenArtist}
          onShareTrack={handleShareTrack}
        />

        <AdBlockerPopover
          open={adShieldOpen}
          onClose={() => setAdShieldOpen(false)}
          mode={preferences.adBlockerMode}
          onChangeMode={(m: AdBlockerMode) =>
            setPreferences((prev) => ({ ...prev, adBlockerMode: m }))
          }
          muteWhileManualWaiting={preferences.muteWhileManualWaiting}
          onToggleMuteManual={(v: boolean) =>
            setPreferences((prev) => ({ ...prev, muteWhileManualWaiting: v }))
          }
          adsBlockedTotal={preferences.adsBlockedTotal}
          recentEvents={recentAdEvents}
          hasActiveAd={hasActiveAd}
          onSkipAdNow={handleSkipAdNow}
          onSimulateAd={handleSimulateAd}
        />

        <AtmosphereModal
          open={atmosphereOpen}
          onClose={() => setAtmosphereOpen(false)}
          theme={preferences.theme}
          onChangeTheme={(theme: ThemeId) =>
            setPreferences((prev) => ({ ...prev, theme }))
          }
          ambient={preferences.ambient}
          onChangeAmbient={(ambient: AmbientConfig) =>
            setPreferences((prev) => ({ ...prev, ambient }))
          }
          hasCustomBg={Boolean(customBgUrl)}
          customBgName={customBgName}
          onUploadCustomBg={(file) => void handleUploadCustomBg(file)}
          onClearCustomBg={() => void handleClearCustomBg()}
        />

        {/* Hover Pop-Up Cloud Player Dock */}
        <CloudPlayerDock
          track={currentTrack}
          isPlaying={isPlaying}
          progressMs={progressMs}
          durationMs={durationMs}
          volume={volume}
          shuffle={shuffle}
          repeatMode={repeatMode}
          isLiked={currentTrack ? likedIds.has(currentTrack.id) : false}
          hasActiveAd={hasActiveAd}
          isQueueActive={currentRoute.page === 'lyrics'}
          playbackSourceLabel={playbackSourceLabel}
          onTogglePlay={() => void togglePlay()}
          onSkipPrev={handleSkipPrev}
          onSkipNext={handleSkipNext}
          onToggleShuffle={handleToggleShuffle}
          onCycleRepeat={handleCycleRepeat}
          onSeek={seek}
          onChangeVolume={setVolume}
          onToggleLike={handleToggleLike}
          onOpenQueue={() => navigateTo({ page: 'lyrics' })}
          onOpenMusicCard={() => setMusicCardOpen(true)}
          onSelectArtist={handleOpenArtist}
          onSkipAdNow={handleSkipAdNow}
        />
      </div>
    </MotionConfig>
  );
}
