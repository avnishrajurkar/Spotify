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
  Pin,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { cozyAudioEngine } from './audio/cozyAudioEngine';
import { AdBlockerPopover } from './components/AdBlockerPopover';
import { AtmosphereModal } from './components/AtmosphereModal';
import {
  CloudCompanion,
  type CompanionEmotion,
  type CompanionMoodEvent,
} from './components/CloudCompanion';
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
  extractShortSpotifyUrl,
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
  createSpotifyUserPlaylist,
  fetchExternalPlaylistById,
  fetchFeaturedPlaylists,
  fetchSpotifyArtistDetails,
  fetchSpotifyPlaylistById,
  fetchSpotifyUserFeed,
  fetchTrackLyrics,
  getAuthStatus,
  importPublicSpotifyLink,
  searchCatalog,
  searchCatalogTracks,
  toggleSpotifyTrackLike,
} from './services/nimbusMusicClient';
import {
  buildDiscoveryQueries,
  detectTrackVibe,
  getTasteSummaryLabel,
  rankRecommendedTracks,
  recordListeningSignal,
} from './utils/tasteAlgorithm';
import { resolveTimeAroma } from './utils/timeAroma';
import {
  appendListeningHistory,
  clearCustomBackgroundBlob,
  clearListeningHistory,
  loadAccountProfile,
  loadCustomBackgroundBlob,
  loadCustomPlaylists,
  loadLikedTracks,
  loadListeningHistory,
  loadPinnedPlaylistIds,
  loadPreferences,
  loadSavedLinkPlaylists,
  loadTasteProfile,
  saveAccountProfile,
  saveCustomBackgroundBlob,
  saveCustomPlaylists,
  saveLikedTracks,
  savePinnedPlaylistIds,
  savePreferences,
  saveSavedLinkPlaylists,
  saveTasteProfile,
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
  UserTasteProfile,
} from './types/nimbus';

type PlaylistSourceKind =
  | 'featured'
  | 'imported'
  | 'custom'
  | 'starter'
  | 'spotify'
  | 'external';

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
  const [externalPlaylistCache, setExternalPlaylistCache] = useState<
    Record<string, SpotifyPlaylist>
  >({});
  const [loadingPlaylistId, setLoadingPlaylistId] = useState<string | null>(null);
  const [aromaClockTick, setAromaClockTick] = useState(() => Date.now());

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
  const [pinnedIds, setPinnedIds] = useState<string[]>(() =>
    loadPinnedPlaylistIds(),
  );
  const [tasteProfile, setTasteProfile] = useState<UserTasteProfile>(() =>
    loadTasteProfile(),
  );
  const [discoveredPool, setDiscoveredPool] = useState<SpotifyTrack[]>([]);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const [companionMoodEvent, setCompanionMoodEvent] =
    useState<CompanionMoodEvent | null>(null);
  const moodSeqRef = useRef(0);
  const discoveryInFlightRef = useRef(false);
  const lastDiscoveryAtRef = useRef(0);

  const triggerCloudMood = useCallback(
    (emotion: Exclude<CompanionEmotion, 'auto'>, note?: string) => {
      moodSeqRef.current += 1;
      setCompanionMoodEvent({
        emotion,
        seq: moodSeqRef.current,
        note,
      });
    },
    [],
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
  const [searchPlaylistResults, setSearchPlaylistResults] = useState<SpotifyPlaylist[]>(
    SKY_STARTER_PLAYLISTS,
  );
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
  const naturalFinishTrackIdRef = useRef<string | null>(null);
  const latestPlaybackRef = useRef<{
    track: SpotifyTrack | null;
    progressMs: number;
    durationMs: number;
  }>({ track: null, progressMs: 0, durationMs: 180000 });

  const {
    isPlaying,
    progressMs,
    durationMs,
    volume,
    playbackRate,
    sourceMode,
    streamProvider,
    playTrack: startAudioForTrack,
    prefetchTracks,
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
    naturalFinishTrackIdRef.current = latestPlaybackRef.current.track?.id ?? null;
    skipNextRef.current();
  });

  latestPlaybackRef.current = {
    track: currentTrack,
    progressMs,
    durationMs,
  };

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

  // Initial shortcut registration moved below track handlers (see keyboard shortcut effect)

  // Update local clock once per minute so Auto time-of-day sky aroma shifts smoothly
  useEffect(() => {
    const timer = window.setInterval(() => setAromaClockTick(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeTimeAroma = useMemo(
    () =>
      resolveTimeAroma(
        preferences.ambient.timeAroma ?? 'auto',
        new Date(aromaClockTick),
      ),
    [preferences.ambient.timeAroma, aromaClockTick],
  );

  // Apply theme, time-of-day aroma, & blur CSS tokens
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme);
    document.documentElement.setAttribute('data-time-aroma', activeTimeAroma);
    const blurPx = Math.max(6, Math.min(28, 12 + preferences.ambient.backdropBlur * 4));
    document.documentElement.style.setProperty('--nimbus-blur', `${blurPx}px`);
  }, [preferences.theme, activeTimeAroma, preferences.ambient.backdropBlur]);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    saveTasteProfile(tasteProfile);
  }, [tasteProfile]);

  const tasteProfileRef = useRef(tasteProfile);
  tasteProfileRef.current = tasteProfile;
  const likedTracksRef = useRef(likedTracks);
  likedTracksRef.current = likedTracks;
  const historyRef = useRef(history);
  historyRef.current = history;
  const recommendedTracksRef = useRef<SpotifyTrack[]>([]);

  const refreshSmartRecommendations = useCallback(
    async (
      seedTrack?: SpotifyTrack | null,
      options?: { force?: boolean; manual?: boolean },
    ) => {
      if (discoveryInFlightRef.current) return;
      const now = Date.now();
      if (!options?.force && now - lastDiscoveryAtRef.current < 12000) return;

      discoveryInFlightRef.current = true;
      lastDiscoveryAtRef.current = now;
      setLoadingRecommendations(true);

      try {
        const queries = buildDiscoveryQueries(
          tasteProfileRef.current,
          likedTracksRef.current,
          historyRef.current,
          seedTrack,
        );
        const batches = await Promise.all(
          queries.map((q) => searchCatalogTracks(q, 'all').catch(() => [])),
        );
        const flat = batches.flat().filter((t) => t && !t.isLocalFallback);
        if (flat.length > 0) {
          setDiscoveredPool((prev) => {
            const byId = new Map<string, SpotifyTrack>();
            for (const item of flat) {
              if (!byId.has(item.id)) byId.set(item.id, item);
            }
            for (const existing of prev) {
              if (!byId.has(existing.id)) byId.set(existing.id, existing);
            }
            return Array.from(byId.values()).slice(0, 96);
          });
        }
        if (options?.manual) {
          triggerCloudMood('excited', 'Fresh sky mix discovered for your taste!');
          showToast('Refreshed personalized taste mix');
        }
      } catch {
        // Silent discovery fallback
      } finally {
        discoveryInFlightRef.current = false;
        setLoadingRecommendations(false);
      }
    },
    [triggerCloudMood, showToast],
  );

  // Initial smart discovery pass on boot
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshSmartRecommendations(null, { force: true });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [refreshSmartRecommendations]);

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
    getAuthStatus()
      .then((data) => {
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
      const feed = await fetchSpotifyUserFeed();
      if (!feed) return;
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
    fetchFeaturedPlaylists()
      .then((playlists) => {
        if (cancelled) return;
        if (Array.isArray(playlists) && playlists.length > 0) {
          setFeaturedPlaylists(playlists);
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
        const playlist = await fetchSpotifyPlaylistById(playlistId);
        if (playlist) {
          setSpotifyPlaylistCache((prev) => ({
            ...prev,
            [playlistId]: playlist,
          }));
          return playlist;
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

  // Hydrate external (Deezer / Audius) playlist tracks when opened from Search
  const hydrateExternalPlaylist = useCallback(
    async (playlistId: string): Promise<SpotifyPlaylist | null> => {
      if (externalPlaylistCache[playlistId]?.tracks?.length) {
        return externalPlaylistCache[playlistId];
      }
      setLoadingPlaylistId(playlistId);
      try {
        const playlist = await fetchExternalPlaylistById(playlistId);
        if (playlist) {
          setExternalPlaylistCache((prev) => ({
            ...prev,
            [playlistId]: playlist,
          }));
          return playlist;
        }
        return null;
      } catch {
        return null;
      } finally {
        setLoadingPlaylistId((curr) => (curr === playlistId ? null : curr));
      }
    },
    [externalPlaylistCache],
  );

  useEffect(() => {
    if (
      currentRoute.page === 'playlist' &&
      currentRoute.source === 'spotify'
    ) {
      void hydrateSpotifyPlaylist(currentRoute.playlistId);
    } else if (
      currentRoute.page === 'playlist' &&
      currentRoute.source === 'external'
    ) {
      void hydrateExternalPlaylist(currentRoute.playlistId);
    }
  }, [currentRoute, hydrateSpotifyPlaylist, hydrateExternalPlaylist]);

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

    fetchSpotifyArtistDetails(currentRoute.artistId)
      .then((data) => {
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
      })
      .catch(() => {
        if (!cancelled) {
          setArtistViewState((prev) => ({ ...prev, loading: false }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentRoute]);

  // Live song & playlist search (Spotify + Deezer + Audius + Creators)
  useEffect(() => {
    if (currentRoute.page !== 'search') return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(SKY_STARTER_TRACKS);
      setSearchPlaylistResults(featuredPlaylists.slice(0, 8));
      return;
    }

    const lowerQ = q.toLowerCase();
    const localPlaylistMatches: SpotifyPlaylist[] = [];
    const seenLocalIds = new Set<string>();
    const considerLocalPlaylist = (pl: SpotifyPlaylist) => {
      if (seenLocalIds.has(pl.id)) return;
      if (
        pl.name.toLowerCase().includes(lowerQ) ||
        (pl.ownerName && pl.ownerName.toLowerCase().includes(lowerQ)) ||
        (pl.description && pl.description.toLowerCase().includes(lowerQ))
      ) {
        seenLocalIds.add(pl.id);
        localPlaylistMatches.push(pl);
      }
    };

    for (const pl of spotifyFeed?.userPlaylists ?? []) considerLocalPlaylist(pl);
    for (const item of savedLinks) {
      considerLocalPlaylist({
        id: item.id,
        uri: `spotify:${item.spotifyType}:${item.spotifyId}`,
        name: item.title,
        imageUrl: item.imageUrl,
        trackCount: item.tracks?.length ?? 0,
        ownerName: 'Imported',
        tracks: item.tracks ?? [],
      });
    }
    for (const cpl of customPlaylists) {
      considerLocalPlaylist({
        id: cpl.id,
        uri: `nimbus:custom:${cpl.id}`,
        name: cpl.name,
        imageUrl: cpl.tracks.find((t) => t.albumArt)?.albumArt,
        trackCount: cpl.tracks.length,
        ownerName: 'Your Playlist',
        tracks: cpl.tracks,
      });
    }
    for (const pl of featuredPlaylists) considerLocalPlaylist(pl);

    let cancelled = false;
    setSearchLoading(true);
    const timer = window.setTimeout(() => {
      searchCatalog(q, searchScope)
        .then(({ tracks, playlists }) => {
          if (cancelled) return;
          setSearchResults(tracks.length > 0 ? tracks : []);
          const mergedPlaylists = [...localPlaylistMatches];
          const seenPl = new Set(mergedPlaylists.map((p) => p.id));
          for (const pl of playlists) {
            if (!seenPl.has(pl.id)) {
              seenPl.add(pl.id);
              mergedPlaylists.push(pl);
            }
          }
          setSearchPlaylistResults(mergedPlaylists);
        })
        .catch(() => {
          if (!cancelled) {
            setSearchResults([]);
            setSearchPlaylistResults(localPlaylistMatches);
          }
        })
        .finally(() => {
          if (!cancelled) setSearchLoading(false);
        });
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    currentRoute.page,
    searchQuery,
    searchScope,
    featuredPlaylists,
    spotifyFeed?.userPlaylists,
    savedLinks,
    customPlaylists,
  ]);

  // Fetch synced lyrics whenever currentTrack changes
  useEffect(() => {
    if (!currentTrack) {
      setLyrics(null);
      return;
    }

    let cancelled = false;
    setLyricsLoading(true);

    fetchTrackLyrics(
      currentTrack.name,
      currentTrack.artists[0] || '',
      (currentTrack.durationMs || 180000) / 1000,
    )
      .then((data) => {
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
      const prev = latestPlaybackRef.current;
      let shouldRefreshTaste = false;
      let refreshSeed: SpotifyTrack | null = null;

      if (prev.track && prev.track.id !== track.id) {
        const prevTrack = prev.track;
        if (naturalFinishTrackIdRef.current === prevTrack.id) {
          naturalFinishTrackIdRef.current = null;
          setTasteProfile((p) => recordListeningSignal(p, prevTrack, 'full_listen', 1));
          triggerCloudMood('love', `Finished "${prevTrack.name}" ♥ Queuing more like it`);
          shouldRefreshTaste = true;
          refreshSeed = prevTrack;
        } else {
          const dur = Math.max(prev.durationMs || prevTrack.durationMs || 180000, 10000);
          const ratio = prev.progressMs / dur;
          if (prev.progressMs > 2500 && ratio < 0.25 && prev.progressMs < 28000) {
            setTasteProfile((p) =>
              recordListeningSignal(p, prevTrack, 'early_skip', ratio),
            );
            triggerCloudMood(
              'skip-shock',
              'Skipped early! Shifting toward a different vibe!',
            );
            shouldRefreshTaste = true;
          } else if (ratio >= 0.72) {
            setTasteProfile((p) =>
              recordListeningSignal(p, prevTrack, 'full_listen', ratio),
            );
            triggerCloudMood('love', `Sounds like you loved "${prevTrack.name}" ♥`);
            shouldRefreshTaste = true;
            refreshSeed = prevTrack;
          }
        }
      }

      const existingStat = tasteProfileRef.current.trackStats[track.id];
      const isQuickRepeat = Boolean(
        existingStat &&
          existingStat.plays >= 1 &&
          Date.now() - existingStat.lastPlayedAt < 1000 * 60 * 90,
      );

      setTasteProfile((p) => recordListeningSignal(p, track, 'play_start'));

      if (isQuickRepeat) {
        triggerCloudMood(
          'excited',
          `Replaying "${track.name}"! Finding more songs like this!`,
        );
        shouldRefreshTaste = true;
        refreshSeed = track;
      }

      if (shouldRefreshTaste) {
        void refreshSmartRecommendations(refreshSeed);
      }

      if (newQueue && newQueue.length > 0) {
        setQueue(shuffle ? shuffleTracks(newQueue, track) : newQueue);
      }
      setCurrentTrack(track);
      setHasActiveAd(false);
      setHistory((prevHist) => appendListeningHistory(prevHist, track));
      await startAudioForTrack(track);
    },
    [shuffle, startAudioForTrack, triggerCloudMood, refreshSmartRecommendations],
  );

  const handlePlayPlaylist = useCallback(
    async (
      tracks: SpotifyTrack[],
      playlistId?: string,
      source?: PlaylistSourceKind,
    ) => {
      let resolved = tracks;
      if (resolved.length === 0 && playlistId) {
        if (source === 'spotify') {
          const fetched = await hydrateSpotifyPlaylist(playlistId);
          if (fetched?.tracks && fetched.tracks.length > 0) {
            resolved = fetched.tracks;
          }
        } else if (source === 'external') {
          const fetched = await hydrateExternalPlaylist(playlistId);
          if (fetched?.tracks && fetched.tracks.length > 0) {
            resolved = fetched.tracks;
          }
        }
      }
      const list = shuffle ? shuffleTracks(resolved) : resolved;
      if (list[0]) {
        await handlePlayTrack(list[0], list);
      }
    },
    [hydrateSpotifyPlaylist, hydrateExternalPlaylist, shuffle, handlePlayTrack],
  );

  // Preload next 2 queued songs cleanly so track transitions have zero delay
  useEffect(() => {
    if (!currentTrack || queue.length <= 1) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    if (idx === -1) return;
    const upcoming: SpotifyTrack[] = [];
    for (let offset = 1; offset <= Math.min(2, queue.length - 1); offset++) {
      upcoming.push(queue[(idx + offset) % queue.length]);
    }
    prefetchTracks(upcoming);
  }, [currentTrack, queue, prefetchTracks]);

  const handleOpenSearchedPlaylist = useCallback(
    (pl: SpotifyPlaylist) => {
      if (customPlaylists.some((c) => c.id === pl.id)) {
        navigateTo({ page: 'playlist', playlistId: pl.id, source: 'custom' });
        return;
      }
      if (savedLinks.some((l) => l.id === pl.id)) {
        navigateTo({ page: 'playlist', playlistId: pl.id, source: 'imported' });
        return;
      }
      if (featuredPlaylists.some((f) => f.id === pl.id)) {
        navigateTo({ page: 'playlist', playlistId: pl.id, source: 'featured' });
        return;
      }
      if (spotifyFeed?.userPlaylists?.some((s) => s.id === pl.id)) {
        navigateTo({ page: 'playlist', playlistId: pl.id, source: 'spotify' });
        return;
      }
      if (pl.uri.startsWith('spotify:playlist:')) {
        if (pl.tracks && pl.tracks.length > 0) {
          setSpotifyPlaylistCache((prev) => ({ ...prev, [pl.id]: pl }));
        }
        navigateTo({ page: 'playlist', playlistId: pl.id, source: 'spotify' });
        return;
      }
      setExternalPlaylistCache((prev) => ({ ...prev, [pl.id]: pl }));
      navigateTo({ page: 'playlist', playlistId: pl.id, source: 'external' });
    },
    [
      customPlaylists,
      savedLinks,
      featuredPlaylists,
      spotifyFeed?.userPlaylists,
      navigateTo,
    ],
  );

  const handlePlaySearchedPlaylist = useCallback(
    async (pl: SpotifyPlaylist) => {
      if (pl.tracks && pl.tracks.length > 0) {
        await handlePlayPlaylist(pl.tracks, pl.id);
        return;
      }
      const isSpotify = pl.uri.startsWith('spotify:playlist:');
      const fetched = isSpotify
        ? await hydrateSpotifyPlaylist(pl.id)
        : await hydrateExternalPlaylist(pl.id);
      if (fetched?.tracks && fetched.tracks.length > 0) {
        await handlePlayPlaylist(
          fetched.tracks,
          pl.id,
          isSpotify ? 'spotify' : 'external',
        );
      } else {
        showToast('No playable songs found inside this playlist');
      }
    },
    [handlePlayPlaylist, hydrateSpotifyPlaylist, hydrateExternalPlaylist, showToast],
  );

  const handleSkipNext = useCallback(() => {
    const list = queue.length > 0 ? queue : SKY_STARTER_TRACKS;
    if (repeatMode === 'one' && currentTrack) {
      if (naturalFinishTrackIdRef.current === currentTrack.id) {
        naturalFinishTrackIdRef.current = null;
        setTasteProfile((p) =>
          recordListeningSignal(p, currentTrack, 'full_listen', 1),
        );
      }
      setTasteProfile((p) => recordListeningSignal(p, currentTrack, 'repeat'));
      triggerCloudMood('love', `Spinning "${currentTrack.name}" again ♥`);
      void refreshSmartRecommendations(currentTrack);
      void handlePlayTrack(currentTrack, list);
      return;
    }

    const idx = currentTrack
      ? list.findIndex((t) => t.id === currentTrack.id)
      : -1;
    const prevPlayback = latestPlaybackRef.current;
    const prevDur = Math.max(
      prevPlayback.durationMs || prevPlayback.track?.durationMs || 180000,
      10000,
    );
    const ratio = prevPlayback.track ? prevPlayback.progressMs / prevDur : 0;
    const isEarlySkip = Boolean(
      prevPlayback.track &&
        naturalFinishTrackIdRef.current !== prevPlayback.track.id &&
        prevPlayback.progressMs > 2500 &&
        ratio < 0.25 &&
        prevPlayback.progressMs < 28000,
    );

    const starterIds = new Set(SKY_STARTER_TRACKS.map((t) => t.id));
    const isStarterQueue =
      list.length > 0 && list.every((t) => starterIds.has(t.id));

    // When Smart Radio is active and we either reached the end, skipped early, or are still on the default starter set, pick a fresh personalized track
    if (
      tasteProfileRef.current.smartRadioEnabled &&
      (idx >= list.length - 1 || isEarlySkip || isStarterQueue)
    ) {
      const recentSet = new Set(tasteProfileRef.current.recentTrackIds.slice(0, 8));
      const skippedVibe = isEarlySkip && currentTrack ? detectTrackVibe(currentTrack) : null;
      const skippedArtist =
        isEarlySkip && currentTrack
          ? (currentTrack.artists[0] || '').trim().toLowerCase()
          : null;

      const freshPick = recommendedTracksRef.current.find((cand) => {
        if (currentTrack && cand.id === currentTrack.id) return false;
        if (recentSet.has(cand.id)) return false;
        if (isEarlySkip && skippedVibe && detectTrackVibe(cand) === skippedVibe) {
          return false;
        }
        if (
          isEarlySkip &&
          skippedArtist &&
          (cand.artists[0] || '').trim().toLowerCase() === skippedArtist
        ) {
          return false;
        }
        return true;
      }) ??
        recommendedTracksRef.current.find(
          (cand) => !currentTrack || cand.id !== currentTrack.id,
        );

      if (freshPick) {
        const cleanQueue = list.filter((t) => t.id !== freshPick.id);
        const insertAt = Math.max(0, Math.min(cleanQueue.length, idx + 1));
        const nextQueue = [...cleanQueue];
        nextQueue.splice(insertAt, 0, freshPick);
        const trimmedQueue = nextQueue.slice(0, 40);
        if (recommendedTracksRef.current.length <= 4) {
          void refreshSmartRecommendations(isEarlySkip ? null : freshPick);
        }
        void handlePlayTrack(freshPick, trimmedQueue);
        return;
      }
    }

    if (idx === list.length - 1 && repeatMode === 'off') {
      return;
    }
    const nextTrack = list[(idx + 1) % list.length];
    void handlePlayTrack(nextTrack, list);
  }, [
    queue,
    repeatMode,
    currentTrack,
    handlePlayTrack,
    triggerCloudMood,
    refreshSmartRecommendations,
  ]);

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
      const nextLikedState = !likedTracks.some((t) => t.id === track.id);
      setLikedTracks((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        const next = exists
          ? prev.filter((t) => t.id !== track.id)
          : [track, ...prev];
        showToast(exists ? 'Removed from Liked Songs' : 'Saved to Liked Songs');
        return saveLikedTracks(next);
      });

      setTasteProfile((p) =>
        recordListeningSignal(p, track, nextLikedState ? 'like' : 'unlike'),
      );
      if (nextLikedState) {
        triggerCloudMood('love', `Saved "${track.name}" ♥ Finding similar tracks!`);
        void refreshSmartRecommendations(track);
      }

      if (profile.connected && /^[A-Za-z0-9]{10,40}$/.test(track.id)) {
        void toggleSpotifyTrackLike(track.id, nextLikedState);
      }
    },
    [
      likedTracks,
      profile.connected,
      showToast,
      triggerCloudMood,
      refreshSmartRecommendations,
    ],
  );

  const handleToggleSmartRadio = useCallback(() => {
    setTasteProfile((prev) => {
      const nextEnabled = !prev.smartRadioEnabled;
      showToast(
        nextEnabled
          ? 'Auto Radio enabled — adapting picks to your listening taste'
          : 'Auto Radio off — playing exact queue order',
      );
      if (nextEnabled) {
        triggerCloudMood('excited', 'Auto Radio on! Curating fresh vibes for you!');
        void refreshSmartRecommendations(currentTrack);
      }
      return {
        ...prev,
        smartRadioEnabled: nextEnabled,
        updatedAt: Date.now(),
      };
    });
  }, [showToast, triggerCloudMood, refreshSmartRecommendations, currentTrack]);

  const handleToggleAmbientLayer = useCallback(
    (layer: 'rain' | 'vinyl' | 'hearth' | 'clear') => {
      if (layer === 'clear') {
        setPreferences((prev) => ({
          ...prev,
          ambient: {
            ...prev.ambient,
            rainLevel: 0,
            vinylLevel: 0,
            hearthLevel: 0,
            particleType: 'none',
          },
        }));
        showToast('Cleared sky ambient layers');
        return;
      }
      setPreferences((prev) => {
        const key =
          layer === 'rain'
            ? 'rainLevel'
            : layer === 'vinyl'
              ? 'vinylLevel'
              : 'hearthLevel';
        const defaultVol = layer === 'rain' ? 0.42 : layer === 'vinyl' ? 0.34 : 0.38;
        const nextVal = prev.ambient[key] > 0.02 ? 0 : defaultVol;
        const nextParticle =
          layer === 'rain'
            ? nextVal > 0
              ? 'drizzle'
              : prev.ambient.particleType === 'drizzle'
                ? 'motes'
                : prev.ambient.particleType
            : prev.ambient.particleType;
        showToast(
          nextVal > 0
            ? `Enabled ${layer === 'rain' ? 'Soft Rain' : layer === 'vinyl' ? 'Vinyl Crackle' : 'Sunlit Hearth'}`
            : `Muted ${layer === 'rain' ? 'Soft Rain' : layer === 'vinyl' ? 'Vinyl Crackle' : 'Sunlit Hearth'}`,
        );
        return {
          ...prev,
          ambient: {
            ...prev.ambient,
            [key]: nextVal,
            particleType: nextParticle,
          },
        };
      });
    },
    [showToast],
  );

  // Global keyboard shortcuts: '/' search, Space play/pause, M mute, L like, F flip card, J/K prev/next
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isInput) return;
      if (e.metaKey || e.ctrlKey) return;

      if (e.key === '/') {
        e.preventDefault();
        topSearchInputRef.current?.focus();
        return;
      }

      if (!currentTrack) return;

      const lower = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        void togglePlay();
      } else if (lower === 'm') {
        e.preventDefault();
        const nextVol = volume === 0 ? 0.75 : 0;
        setVolume(nextVol);
        showToast(nextVol === 0 ? 'Muted audio' : 'Unmuted audio');
      } else if (lower === 'l') {
        e.preventDefault();
        handleToggleLike(currentTrack);
      } else if (lower === 'f') {
        e.preventDefault();
        setMusicCardOpen((o) => !o);
      } else if (lower === 'j' || (e.shiftKey && e.key === 'ArrowLeft')) {
        e.preventDefault();
        handleSkipPrev();
      } else if (lower === 'k' || (e.shiftKey && e.key === 'ArrowRight')) {
        e.preventDefault();
        handleSkipNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentTrack,
    togglePlay,
    volume,
    setVolume,
    showToast,
    handleToggleLike,
    handleSkipPrev,
    handleSkipNext,
  ]);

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
      const shortUrl = !parsed ? extractShortSpotifyUrl(rawUrl) : null;
      if (!parsed && !shortUrl) {
        return {
          ok: false,
          message:
            'Paste a valid open.spotify.com/playlist/..., /album/..., /track/..., or spotify.link URL.',
        };
      }

      try {
        const res = await importPublicSpotifyLink(
          parsed?.type ?? null,
          parsed?.id ?? null,
          shortUrl ?? parsed?.canonicalUrl,
        );

        if (!res.ok || !res.playlist) {
          return {
            ok: false,
            message:
              res.error ||
              'Could not retrieve songs for this link. Verify the playlist is public.',
          };
        }

        const imported = res.playlist;
        const resolvedId = parsed?.id ?? imported.id;
        const resolvedType =
          parsed?.type ??
          (imported.uri.includes(':album:')
            ? 'album'
            : imported.uri.includes(':track:')
              ? 'track'
              : 'playlist');
        const entryId = `link_${resolvedId}`;
        const newEntry: SavedLinkPlaylist = {
          id: entryId,
          title: imported.name,
          spotifyUrl:
            parsed?.canonicalUrl || `https://open.spotify.com/${resolvedType}/${resolvedId}`,
          spotifyType: resolvedType,
          spotifyId: resolvedId,
          addedAt: Date.now(),
          imageUrl: imported.imageUrl,
          tracks: imported.tracks ?? [],
        };

        setSavedLinks((prev) =>
          saveSavedLinkPlaylists([
            newEntry,
            ...prev.filter((item) => item.spotifyId !== resolvedId),
          ]),
        );

        showToast(`Imported "${imported.name}" (${imported.tracks?.length ?? 0} songs)`);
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
          const created = await createSpotifyUserPlaylist(name);
          if (created) {
            setSpotifyFeed((prev) =>
              prev
                ? {
                    ...prev,
                    userPlaylists: [created, ...prev.userPlaylists],
                  }
                : prev,
            );
            showToast(`Created Spotify playlist "${name}"`);
            navigateTo({
              page: 'playlist',
              playlistId: created.id,
              source: 'spotify',
            });
            return;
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

  const handleTogglePinPlaylist = useCallback(
    (id: string) => {
      setPinnedIds((prev) => {
        const exists = prev.includes(id);
        const next = exists ? prev.filter((x) => x !== id) : [id, ...prev];
        showToast(exists ? 'Unpinned from library' : 'Pinned to top of library');
        return savePinnedPlaylistIds(next);
      });
    },
    [showToast],
  );

  const handleRenameCustomPlaylist = useCallback(
    (id: string, nextName: string) => {
      const cleaned = nextName.trim();
      if (!cleaned) return;
      setCustomPlaylists((prev) =>
        saveCustomPlaylists(
          prev.map((pl) => (pl.id === id ? { ...pl, name: cleaned } : pl)),
        ),
      );
      showToast(`Renamed playlist to "${cleaned}"`);
    },
    [showToast],
  );

  const handleRemoveTrackFromCustomPlaylist = useCallback(
    (playlistId: string, track: SpotifyTrack) => {
      setCustomPlaylists((prev) =>
        saveCustomPlaylists(
          prev.map((pl) =>
            pl.id === playlistId
              ? { ...pl, tracks: pl.tracks.filter((t) => t.id !== track.id) }
              : pl,
          ),
        ),
      );
      showToast(`Removed "${track.name}" from playlist`);
    },
    [showToast],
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

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const recommendedTracks = useMemo(() => {
    const candidatePool: SpotifyTrack[] = [
      ...discoveredPool,
      ...featuredPlaylists.flatMap((pl) => pl.tracks ?? []),
      ...(spotifyFeed?.topTracks ?? []),
      ...(spotifyFeed?.recentTracks ?? []),
      ...likedTracks,
      ...history.map((h) => h.track),
      ...SKY_STARTER_TRACKS,
    ];
    return rankRecommendedTracks(
      candidatePool,
      tasteProfile,
      likedIds,
      currentTrack?.id,
      currentTrack,
      12,
    );
  }, [
    discoveredPool,
    featuredPlaylists,
    spotifyFeed?.topTracks,
    spotifyFeed?.recentTracks,
    likedTracks,
    history,
    tasteProfile,
    likedIds,
    currentTrack,
  ]);

  recommendedTracksRef.current = recommendedTracks;

  const tasteSummary = useMemo(
    () => getTasteSummaryLabel(tasteProfile),
    [tasteProfile],
  );

  const playbackSourceLabel = useMemo(() => {
    const providerLabel =
      streamProvider === 'youtube'
        ? 'YouTube'
        : streamProvider === 'jiosaavn'
          ? 'JioSaavn 320k'
          : streamProvider === 'audius'
            ? 'Audius'
            : streamProvider === 'itunes'
              ? 'Apple iTunes (30s preview)'
              : streamProvider === 'spotify-preview'
                ? 'Spotify (30s preview)'
                : streamProvider === 'audio'
                  ? 'Direct Audio'
                  : sourceMode === 'full'
                    ? 'YouTube / Audio'
                    : sourceMode === 'preview'
                      ? 'Audio Preview'
                      : 'Nimbus Lo-Fi Synth';

    const hasSpotifyMeta =
      currentTrack?.metadataSource === 'Spotify' ||
      currentTrack?.uri.startsWith('spotify:') ||
      currentTrack?.sourceTag?.includes('Spotify');
    if (hasSpotifyMeta) {
      return `Spotify list · Audio: ${providerLabel}`;
    }
    if (
      currentTrack?.metadataSource === 'Deezer' ||
      currentTrack?.sourceTag?.includes('Deezer')
    ) {
      return `Deezer list · Audio: ${providerLabel}`;
    }
    return `Audio: ${providerLabel}`;
  }, [currentTrack, sourceMode, streamProvider]);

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
        shareUrl: found.spotifyUrl,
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

    if (currentRoute.source === 'external') {
      const cached = externalPlaylistCache[currentRoute.playlistId];
      if (!cached) return null;
      return {
        id: cached.id,
        title: cached.name,
        subtitle: cached.description || 'Public Playlist (Metadata)',
        owner: cached.ownerName || 'Playlist',
        imageUrl: cached.imageUrl,
        tracks: cached.tracks ?? [],
        source: 'external' as const,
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
    externalPlaylistCache,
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
          activeAroma={activeTimeAroma}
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

                {[
                  ...(spotifyFeed?.userPlaylists ?? []).map((pl) => ({
                    key: `side_sp_${pl.id}`,
                    id: pl.id,
                    title: pl.name,
                    subtitle: `Spotify · ${pl.trackCount} songs`,
                    imageUrl: pl.imageUrl,
                    source: 'spotify' as const,
                    kind: 'spotify' as const,
                  })),
                  ...savedLinks.map((item) => ({
                    key: `side_imp_${item.id}`,
                    id: item.id,
                    title: item.title,
                    subtitle: `Imported · ${item.tracks?.length ?? 0} songs`,
                    imageUrl: item.imageUrl,
                    source: 'imported' as const,
                    kind: 'imported' as const,
                  })),
                  ...customPlaylists.map((cpl) => ({
                    key: `side_cust_${cpl.id}`,
                    id: cpl.id,
                    title: cpl.name,
                    subtitle: `Custom · ${cpl.tracks.length} songs`,
                    imageUrl: cpl.tracks.find((t) => t.albumArt)?.albumArt,
                    source: 'custom' as const,
                    kind: 'custom' as const,
                  })),
                ]
                  .sort((a, b) => {
                    const ap = pinnedSet.has(a.id) ? 1 : 0;
                    const bp = pinnedSet.has(b.id) ? 1 : 0;
                    return bp - ap;
                  })
                  .map((entry) => {
                    const selected =
                      currentRoute.page === 'playlist' &&
                      currentRoute.playlistId === entry.id;
                    const pinned = pinnedSet.has(entry.id);
                    return (
                      <motion.button
                        key={entry.key}
                        type="button"
                        whileHover={{ x: 3 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() =>
                          navigateTo({
                            page: 'playlist',
                            playlistId: entry.id,
                            source: entry.source,
                          })
                        }
                        className={`w-full flex items-center gap-3 p-2 rounded-2xl text-left cursor-pointer border transition-colors ${
                          selected
                            ? 'bg-[#E2F4FF] border-white shadow-sm'
                            : 'bg-white/65 hover:bg-white border-white/80'
                        }`}
                      >
                        {entry.imageUrl ? (
                          <img
                            src={entry.imageUrl}
                            alt={entry.title}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 object-cover rounded-xl border border-white shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-[#E4F6FF] text-[#2484C4] flex items-center justify-center shrink-0">
                            {entry.kind === 'custom' ? (
                              <Cloud className="w-4 h-4" />
                            ) : entry.kind === 'imported' ? (
                              <Link2 className="w-4 h-4" />
                            ) : (
                              <Music className="w-4 h-4" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#0F2942] truncate flex items-center gap-1">
                            {pinned && (
                              <Pin className="w-3 h-3 text-[#2C92D5] fill-current shrink-0" />
                            )}
                            <span className="truncate">{entry.title}</span>
                          </div>
                          <div className="text-[11px] text-[#527494] truncate">
                            {entry.subtitle}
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
              className="relative z-20 cloud-surface rounded-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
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
                  if (parseSpotifyLink(val) || extractShortSpotifyUrl(val)) {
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
                      !parseSpotifyLink(e.target.value) &&
                      !extractShortSpotifyUrl(e.target.value)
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
                    ambient={preferences.ambient}
                    activeAroma={activeTimeAroma}
                    onToggleAmbientLayer={handleToggleAmbientLayer}
                    recommendedTracks={recommendedTracks}
                    loadingRecommendations={loadingRecommendations}
                    tasteSummary={tasteSummary}
                    smartRadioEnabled={tasteProfile.smartRadioEnabled}
                    onToggleSmartRadio={handleToggleSmartRadio}
                    onRefreshRecommendations={() =>
                      void refreshSmartRecommendations(currentTrack, {
                        force: true,
                        manual: true,
                      })
                    }
                  />
                )}

                {currentRoute.page === 'search' && (
                  <SearchPage
                    query={searchQuery}
                    scope={searchScope}
                    loading={searchLoading}
                    results={searchResults}
                    playlistResults={searchPlaylistResults}
                    currentTrackId={currentTrack?.id}
                    isPlaying={isPlaying}
                    likedIds={likedIds}
                    customPlaylists={customPlaylists}
                    onChangeQuery={setSearchQuery}
                    onChangeScope={setSearchScope}
                    onSelectMood={(moodQuery) => setSearchQuery(moodQuery)}
                    onOpenPlaylist={handleOpenSearchedPlaylist}
                    onPlayPlaylist={(pl) => void handlePlaySearchedPlaylist(pl)}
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
                    savedAlbums={spotifyFeed?.savedAlbums ?? []}
                    topArtists={spotifyFeed?.topArtists ?? []}
                    savedLinks={savedLinks}
                    customPlaylists={customPlaylists}
                    pinnedIds={pinnedIds}
                    likedTracks={likedTracks}
                    history={history}
                    currentTrackId={currentTrack?.id}
                    isPlaying={isPlaying}
                    likedIds={likedIds}
                    onOpenPlaylist={(playlistId, source) =>
                      navigateTo({ page: 'playlist', playlistId, source })
                    }
                    onPlayPlaylist={(tracks, playlistId, source) =>
                      void handlePlayPlaylist(tracks, playlistId, source)
                    }
                    onOpenAlbum={(albumId) => {
                      void handleImportSpotifyLink(
                        `https://open.spotify.com/album/${albumId}`,
                      );
                    }}
                    onExploreHome={() => navigateTo({ page: 'home' })}
                    onTogglePinPlaylist={handleTogglePinPlaylist}
                    onCreateCustomPlaylist={(name) =>
                      void handleCreateCustomPlaylist(name)
                    }
                    onRenameCustomPlaylist={handleRenameCustomPlaylist}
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
                    onPlayAllTracks={(tracks, shouldShuffle) => {
                      setShuffle(shouldShuffle);
                      const list = shouldShuffle ? shuffleTracks(tracks) : tracks;
                      if (list[0]) void handlePlayTrack(list[0], list);
                    }}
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
                    isPinned={pinnedSet.has(activePlaylistData.id)}
                    shareUrl={
                      'shareUrl' in activePlaylistData
                        ? activePlaylistData.shareUrl
                        : undefined
                    }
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
                    onTogglePin={() => handleTogglePinPlaylist(activePlaylistData.id)}
                    onRenamePlaylist={
                      activePlaylistData.source === 'custom'
                        ? (nextName) =>
                            handleRenameCustomPlaylist(activePlaylistData.id, nextName)
                        : undefined
                    }
                    onRemoveTrackFromPlaylist={
                      activePlaylistData.source === 'custom'
                        ? (track) =>
                            handleRemoveTrackFromCustomPlaylist(
                              activePlaylistData.id,
                              track,
                            )
                        : undefined
                    }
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
                    smartRadioEnabled={tasteProfile.smartRadioEnabled}
                    onToggleSmartRadio={handleToggleSmartRadio}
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

        {/* Cute Music-Reactive Cloud Companion */}
        <CloudCompanion
          track={currentTrack}
          isPlaying={isPlaying}
          sourceMode={sourceMode}
          hasActiveAd={hasActiveAd}
          playbackRate={playbackRate}
          moodEvent={companionMoodEvent}
          activeAroma={activeTimeAroma}
        />
      </div>
    </MotionConfig>
  );
}
