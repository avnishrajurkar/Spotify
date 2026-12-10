import type {
  AccountProfile,
  LyricsResult,
  SearchScope,
  SpotifyArtist,
  SpotifyPlaylist,
  SpotifyTrack,
  SpotifyUserFeed,
} from '../types/nimbus';
import { SKY_STARTER_PLAYLISTS, parseSpotifyLink } from '../data/skyCatalog';

const SPOTIFY_AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_SCOPES = [
  'user-read-private',
  'user-read-email',
  'user-top-read',
  'user-read-recently-played',
  'user-library-read',
  'user-library-modify',
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-public',
  'playlist-modify-private',
].join(' ');

const PKCE_STATE_KEY = 'nimbus_pkce_state';
const PKCE_VERIFIER_KEY = 'nimbus_pkce_verifier';
const PKCE_SESSION_KEY = 'nimbus_pkce_session_v1';

const PIPED_SEARCH_BASE = 'https://api.piped.private.coffee';
const JIOSAAVN_SEARCH_BASE = 'https://jiosaavn-api-privatecvc2.vercel.app';
const FEATURED_SPOTIFY_IDS = [
  '37i9dQZF1DXcBWIGoYBM5M', // Today's Top Hits
  '37i9dQZF1DWWQRwui0ExPn', // Lofi Beats
  '37i9dQZF1DX4WYpdgoIcn6', // Chill Hits
  '37i9dQZF1DX4sWSpwq3LiO', // Peaceful Piano
];

interface PkceSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  clientId: string;
}

interface RawSpotifyTrack {
  id?: string;
  uri?: string;
  name?: string;
  duration_ms?: number;
  preview_url?: string | null;
  artists?: Array<{ id?: string; name?: string }>;
  album?: {
    id?: string;
    name?: string;
    images?: Array<{ url?: string }>;
  };
}

let detectedBackendMode: 'express' | 'static' | null = null;

async function fetchBackendJson<T>(
  path: string,
  init?: RequestInit,
): Promise<{ available: boolean; ok: boolean; status: number; data: T | null }> {
  if (detectedBackendMode === 'static') {
    return { available: false, ok: false, status: 404, data: null };
  }

  try {
    const resp = await fetch(path, init);
    const ct = resp.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      detectedBackendMode = 'static';
      return { available: false, ok: false, status: resp.status, data: null };
    }
    detectedBackendMode = 'express';
    const data = (await resp.json().catch(() => null)) as T | null;
    return { available: true, ok: resp.ok, status: resp.status, data };
  } catch {
    detectedBackendMode = 'static';
    return { available: false, ok: false, status: 0, data: null };
  }
}

export function isStaticHostingMode(): boolean {
  return detectedBackendMode === 'static';
}

export function getPublicSpotifyClientId(): string {
  return (import.meta.env.VITE_SPOTIFY_CLIENT_ID || '').trim();
}

export function getStaticRedirectUri(): string {
  if (typeof window === 'undefined') return '/auth-callback.html';
  return new URL('auth-callback.html', document.baseURI).href;
}

function randomBase64Url(lengthBytes = 32): string {
  const bytes = new Uint8Array(lengthBytes);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256Base64Url(plain: string): Promise<string> {
  const data = new TextEncoder().encode(plain);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function loadPkceSession(): PkceSession | null {
  try {
    const raw = window.sessionStorage.getItem(PKCE_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PkceSession;
  } catch {
    return null;
  }
}

function savePkceSession(session: PkceSession | null): void {
  try {
    if (!session) {
      window.sessionStorage.removeItem(PKCE_SESSION_KEY);
    } else {
      window.sessionStorage.setItem(PKCE_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function startStaticPkceAuthUrl(clientId: string): Promise<string> {
  const state = randomBase64Url(24);
  const verifier = randomBase64Url(48);
  const challenge = await sha256Base64Url(verifier);

  try {
    window.sessionStorage.setItem(PKCE_STATE_KEY, state);
    window.sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
  } catch {
    // Ignore storage errors
  }

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getStaticRedirectUri(),
    scope: SPOTIFY_SCOPES,
    state,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    show_dialog: 'true',
  });

  return `${SPOTIFY_AUTHORIZE_URL}?${params.toString()}`;
}

export async function exchangeStaticPkceCode(
  code: string,
  incomingState: string,
  clientId: string,
): Promise<{ ok: boolean; error?: string }> {
  let expectedState = '';
  let verifier = '';
  try {
    expectedState = window.sessionStorage.getItem(PKCE_STATE_KEY) || '';
    verifier = window.sessionStorage.getItem(PKCE_VERIFIER_KEY) || '';
    window.sessionStorage.removeItem(PKCE_STATE_KEY);
    window.sessionStorage.removeItem(PKCE_VERIFIER_KEY);
  } catch {
    // Ignore storage errors
  }

  if (!expectedState || !verifier || incomingState !== expectedState) {
    return { ok: false, error: 'PKCE state verification failed. Please try signing in again.' };
  }

  try {
    const resp = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getStaticRedirectUri(),
        client_id: clientId,
        code_verifier: verifier,
      }),
    });

    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!resp.ok || !data.access_token) {
      return {
        ok: false,
        error: data.error_description || data.error || 'Spotify PKCE token exchange failed.',
      };
    }

    savePkceSession({
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + Math.max(60, (data.expires_in ?? 3600) - 60) * 1000,
      clientId,
    });

    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error during Spotify PKCE token exchange.' };
  }
}

async function getValidPkceToken(): Promise<string | null> {
  const session = loadPkceSession();
  if (!session) return null;
  if (session.expiresAt > Date.now()) {
    return session.accessToken;
  }
  if (!session.refreshToken) {
    return session.accessToken;
  }

  try {
    const resp = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: session.refreshToken,
        client_id: session.clientId,
      }),
    });
    if (!resp.ok) return session.accessToken;
    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (data.access_token) {
      savePkceSession({
        accessToken: data.access_token,
        refreshToken: data.refresh_token || session.refreshToken,
        expiresAt: Date.now() + Math.max(60, (data.expires_in ?? 3600) - 60) * 1000,
        clientId: session.clientId,
      });
      return data.access_token;
    }
  } catch {
    // Keep existing token
  }
  return session.accessToken;
}

async function spotifyWebApiGet<T>(
  token: string,
  endpoint: string,
): Promise<{ status: number; data: T | null; errorText?: string }> {
  try {
    const url = endpoint.startsWith('https://api.spotify.com/')
      ? endpoint
      : `https://api.spotify.com/v1${endpoint}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) {
      const errorText = await resp.text().catch(() => '');
      return { status: resp.status, data: null, errorText };
    }
    return { status: resp.status, data: (await resp.json()) as T };
  } catch {
    return { status: 0, data: null };
  }
}

function normalizeSpotifyTrack(
  t: RawSpotifyTrack | null | undefined,
  fallbackAlbumName?: string,
  fallbackAlbumArt?: string,
): SpotifyTrack | null {
  if (!t || !t.id || !t.name) return null;
  return {
    id: t.id,
    uri: t.uri || `spotify:track:${t.id}`,
    name: t.name,
    artists: t.artists?.map((a) => a.name || '').filter(Boolean) || ['Unknown Artist'],
    artistIds: t.artists?.map((a) => a.id || '').filter(Boolean),
    album: t.album?.name || fallbackAlbumName || 'Single',
    albumId: t.album?.id,
    albumArt: t.album?.images?.[0]?.url || fallbackAlbumArt,
    durationMs: t.duration_ms ?? 180000,
    previewUrl: t.preview_url ?? null,
    sourceTag: 'Spotify',
  };
}

export interface AuthStatusResult {
  connected: boolean;
  configured: boolean;
  mode: 'express' | 'pkce';
  authError: string | null;
  profile: AccountProfile | null;
}

export async function getAuthStatus(): Promise<AuthStatusResult> {
  const backend = await fetchBackendJson<{
    connected?: boolean;
    configured?: boolean;
    authError?: string | null;
    profile?: AccountProfile | null;
  }>('/api/auth/status', { credentials: 'include' });

  if (backend.available && backend.data) {
    return {
      connected: Boolean(backend.data.connected),
      configured: Boolean(backend.data.configured),
      mode: 'express',
      authError: backend.data.authError ?? null,
      profile: backend.data.profile ?? null,
    };
  }

  // Static / GitHub Pages PKCE mode
  const clientId = getPublicSpotifyClientId();
  const token = await getValidPkceToken();
  if (!token) {
    return {
      connected: false,
      configured: Boolean(clientId),
      mode: 'pkce',
      authError: null,
      profile: null,
    };
  }

  const meRes = await spotifyWebApiGet<{
    id?: string;
    display_name?: string;
    email?: string;
    product?: string;
    images?: Array<{ url?: string }>;
  }>(token, '/me');

  if (!meRes.data) {
    const authError =
      meRes.status === 403
        ? 'Spotify returned 403 Forbidden: in Spotify Developer Dashboard > Settings > User Management, add your Spotify email address to the allowlist.'
        : 'Spotify session expired or unauthorized. Please click Spotify Login again.';
    if (meRes.status === 401) savePkceSession(null);
    return {
      connected: false,
      configured: Boolean(clientId),
      mode: 'pkce',
      authError,
      profile: null,
    };
  }

  return {
    connected: true,
    configured: Boolean(clientId),
    mode: 'pkce',
    authError: null,
    profile: {
      id: meRes.data.id,
      displayName: meRes.data.display_name || 'Spotify Listener',
      email: meRes.data.email,
      product: meRes.data.product || 'open',
      avatarUrl: meRes.data.images?.[0]?.url,
      connected: true,
    },
  };
}

export async function beginAuthPopupUrl(): Promise<{
  mode: 'express' | 'pkce';
  url?: string;
  error?: string;
}> {
  if (detectedBackendMode !== 'static') {
    const backend = await fetchBackendJson<{ url?: string; error?: string }>(
      '/api/auth/url',
      { credentials: 'include' },
    );
    if (backend.available) {
      return {
        mode: 'express',
        url: backend.data?.url,
        error: backend.data?.error,
      };
    }
  }

  const clientId = getPublicSpotifyClientId();
  if (!clientId) {
    return {
      mode: 'pkce',
      error: 'VITE_SPOTIFY_CLIENT_ID is not configured for static hosting.',
    };
  }
  const url = await startStaticPkceAuthUrl(clientId);
  return { mode: 'pkce', url };
}

export async function logoutAuth(): Promise<void> {
  if (detectedBackendMode !== 'static') {
    const backend = await fetchBackendJson('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
    if (backend.available) return;
  }
  savePkceSession(null);
}

export async function fetchSpotifyUserFeed(): Promise<SpotifyUserFeed | null> {
  const backend = await fetchBackendJson<SpotifyUserFeed>('/api/spotify/feed', {
    credentials: 'include',
  });
  if (backend.available) {
    return backend.ok ? backend.data : null;
  }

  const token = await getValidPkceToken();
  if (!token) return null;

  const [playlistsRaw, savedTracksRaw, recentRaw, topTracksRaw, topArtistsRaw, categoriesRaw] =
    await Promise.all([
      spotifyWebApiGet<{
        items?: Array<{
          id?: string;
          uri?: string;
          name?: string;
          description?: string;
          images?: Array<{ url?: string }>;
          tracks?: { total?: number };
          owner?: { display_name?: string };
        }>;
      }>(token, '/me/playlists?limit=24'),
      spotifyWebApiGet<{ items?: Array<{ track?: RawSpotifyTrack }> }>(
        token,
        '/me/tracks?limit=25',
      ),
      spotifyWebApiGet<{ items?: Array<{ track?: RawSpotifyTrack }> }>(
        token,
        '/me/player/recently-played?limit=20',
      ),
      spotifyWebApiGet<{ items?: RawSpotifyTrack[] }>(
        token,
        '/me/top/tracks?limit=20&time_range=short_term',
      ),
      spotifyWebApiGet<{
        items?: Array<{
          id?: string;
          name?: string;
          genres?: string[];
          followers?: { total?: number };
          images?: Array<{ url?: string }>;
        }>;
      }>(token, '/me/top/artists?limit=12&time_range=medium_term'),
      spotifyWebApiGet<{
        categories?: {
          items?: Array<{
            id?: string;
            name?: string;
            icons?: Array<{ url?: string }>;
          }>;
        };
      }>(token, '/browse/categories?limit=12'),
    ]);

  return {
    userPlaylists: (playlistsRaw.data?.items ?? [])
      .filter((p) => Boolean(p.id && p.name))
      .map((p) => ({
        id: p.id!,
        uri: p.uri || `spotify:playlist:${p.id}`,
        name: p.name!,
        description: p.description || '',
        imageUrl: p.images?.[0]?.url,
        trackCount: p.tracks?.total ?? 0,
        ownerName: p.owner?.display_name || 'You',
        tracks: [],
      })),
    likedTracks: (savedTracksRaw.data?.items ?? [])
      .map((i) => normalizeSpotifyTrack(i.track))
      .filter((t): t is SpotifyTrack => Boolean(t)),
    recentTracks: (recentRaw.data?.items ?? [])
      .map((i) => normalizeSpotifyTrack(i.track))
      .filter((t): t is SpotifyTrack => Boolean(t)),
    topTracks: (topTracksRaw.data?.items ?? [])
      .map((t) => normalizeSpotifyTrack(t))
      .filter((t): t is SpotifyTrack => Boolean(t)),
    topArtists: (topArtistsRaw.data?.items ?? [])
      .filter((a) => Boolean(a.id && a.name))
      .map((a) => ({
        id: a.id!,
        name: a.name!,
        imageUrl: a.images?.[0]?.url,
        genres: a.genres?.slice(0, 3) ?? [],
        followers: a.followers?.total,
      })),
    categories: (categoriesRaw.data?.categories?.items ?? [])
      .filter((c) => Boolean(c.id && c.name))
      .map((c) => ({
        id: c.id!,
        name: c.name!,
        imageUrl: c.icons?.[0]?.url,
      })),
  };
}

export async function fetchSpotifyPlaylistById(
  id: string,
): Promise<SpotifyPlaylist | null> {
  const backend = await fetchBackendJson<{ playlist?: SpotifyPlaylist }>(
    `/api/spotify/playlist/${encodeURIComponent(id)}`,
    { credentials: 'include' },
  );
  if (backend.available) {
    return backend.ok ? backend.data?.playlist ?? null : null;
  }

  const token = await getValidPkceToken();
  if (token) {
    const res = await spotifyWebApiGet<{
      id?: string;
      uri?: string;
      name?: string;
      description?: string;
      images?: Array<{ url?: string }>;
      owner?: { display_name?: string };
      tracks?: {
        total?: number;
        next?: string | null;
        items?: Array<{ track?: RawSpotifyTrack | null; item?: RawSpotifyTrack | null }>;
      };
    }>(token, `/playlists/${encodeURIComponent(id)}`);

    if (res.data?.id) {
      const tracks: SpotifyTrack[] = [];
      const collect = (
        items?: Array<{ track?: RawSpotifyTrack | null; item?: RawSpotifyTrack | null }>,
      ) => {
        for (const entry of items ?? []) {
          const t = normalizeSpotifyTrack(entry.track ?? entry.item);
          if (t) tracks.push(t);
        }
      };

      collect(res.data.tracks?.items);
      let nextUrl = res.data.tracks?.next ?? null;
      let pages = 0;
      while (nextUrl && pages < 4) {
        pages++;
        const page = await spotifyWebApiGet<{
          next?: string | null;
          items?: Array<{ track?: RawSpotifyTrack | null; item?: RawSpotifyTrack | null }>;
        }>(token, nextUrl);
        if (!page.data) break;
        collect(page.data.items);
        nextUrl = page.data.next ?? null;
      }

      return {
        id: res.data.id,
        uri: res.data.uri || `spotify:playlist:${res.data.id}`,
        name: res.data.name || 'Spotify Playlist',
        description: res.data.description || '',
        imageUrl: res.data.images?.[0]?.url,
        trackCount: res.data.tracks?.total ?? tracks.length,
        ownerName: res.data.owner?.display_name || 'Spotify',
        tracks,
      };
    }
  }

  return fetchStaticSpotifyEmbedViaMicrolink('playlist', id);
}

export async function fetchSpotifyArtistDetails(id: string): Promise<{
  artist: SpotifyArtist | null;
  topTracks: SpotifyTrack[];
  albums: SpotifyPlaylist[];
}> {
  const backend = await fetchBackendJson<{
    artist?: SpotifyArtist;
    topTracks?: SpotifyTrack[];
    albums?: SpotifyPlaylist[];
  }>(`/api/spotify/artist/${encodeURIComponent(id)}`, {
    credentials: 'include',
  });
  if (backend.available) {
    return {
      artist: backend.data?.artist ?? null,
      topTracks: backend.data?.topTracks ?? [],
      albums: backend.data?.albums ?? [],
    };
  }

  const token = await getValidPkceToken();
  if (!token) return { artist: null, topTracks: [], albums: [] };

  const [artistRes, topRes, albumsRes] = await Promise.all([
    spotifyWebApiGet<{
      id?: string;
      name?: string;
      genres?: string[];
      followers?: { total?: number };
      images?: Array<{ url?: string }>;
    }>(token, `/artists/${encodeURIComponent(id)}`),
    spotifyWebApiGet<{ tracks?: RawSpotifyTrack[] }>(
      token,
      `/artists/${encodeURIComponent(id)}/top-tracks`,
    ),
    spotifyWebApiGet<{
      items?: Array<{
        id?: string;
        uri?: string;
        name?: string;
        images?: Array<{ url?: string }>;
        total_tracks?: number;
        release_date?: string;
      }>;
    }>(token, `/artists/${encodeURIComponent(id)}/albums?include_groups=album,single&limit=12`),
  ]);

  return {
    artist: artistRes.data?.id
      ? {
          id: artistRes.data.id,
          name: artistRes.data.name || 'Artist',
          genres: artistRes.data.genres?.slice(0, 4) ?? [],
          followers: artistRes.data.followers?.total ?? 0,
          imageUrl: artistRes.data.images?.[0]?.url,
        }
      : null,
    topTracks: (topRes.data?.tracks ?? [])
      .map((t) => normalizeSpotifyTrack(t))
      .filter((t): t is SpotifyTrack => Boolean(t)),
    albums: (albumsRes.data?.items ?? [])
      .filter((a) => Boolean(a.id))
      .map((a) => ({
        id: a.id!,
        uri: a.uri || `spotify:album:${a.id}`,
        name: a.name || 'Album',
        imageUrl: a.images?.[0]?.url,
        trackCount: a.total_tracks ?? 0,
        ownerName: a.release_date?.slice(0, 4) || 'Album',
        tracks: [],
      })),
  };
}

export async function toggleSpotifyTrackLike(
  trackId: string,
  liked: boolean,
): Promise<void> {
  if (detectedBackendMode !== 'static') {
    const backend = await fetchBackendJson('/api/spotify/library/toggle', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trackId, liked }),
    });
    if (backend.available) return;
  }

  const token = await getValidPkceToken();
  if (!token) return;
  await fetch(
    `https://api.spotify.com/v1/me/tracks?ids=${encodeURIComponent(trackId)}`,
    {
      method: liked ? 'PUT' : 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    },
  ).catch(() => {});
}

export async function createSpotifyUserPlaylist(
  name: string,
): Promise<SpotifyPlaylist | null> {
  if (detectedBackendMode !== 'static') {
    const backend = await fetchBackendJson<{ playlist?: SpotifyPlaylist }>(
      '/api/spotify/playlists/create',
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      },
    );
    if (backend.available) {
      return backend.ok ? backend.data?.playlist ?? null : null;
    }
  }

  const token = await getValidPkceToken();
  if (!token) return null;

  const meRes = await spotifyWebApiGet<{ id?: string }>(token, '/me');
  if (!meRes.data?.id) return null;

  const resp = await fetch(
    `https://api.spotify.com/v1/users/${encodeURIComponent(meRes.data.id)}/playlists`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name, public: false }),
    },
  ).catch(() => null);

  if (!resp || !resp.ok) return null;
  const created = (await resp.json()) as {
    id: string;
    uri: string;
    name: string;
  };
  return {
    id: created.id,
    uri: created.uri,
    name: created.name,
    trackCount: 0,
    ownerName: 'You',
    tracks: [],
  };
}

// --- CORS-SAFE STATIC FULL-LENGTH MUSIC, SPOTIFY EMBED & LYRICS ---

function normalizeTokenText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isReasonableTrackMatch(
  candidateTitle: string,
  candidateArtist: string,
  targetTitle: string,
  targetArtist: string,
): boolean {
  const cTitle = normalizeTokenText(candidateTitle);
  const tTitle = normalizeTokenText(targetTitle);
  if (!cTitle || !tTitle) return false;

  const titleMatched =
    cTitle === tTitle ||
    cTitle.includes(tTitle) ||
    tTitle.includes(cTitle) ||
    (() => {
      const tWords = tTitle.split(' ').filter((w) => w.length >= 2);
      if (tWords.length === 0) return false;
      const matched = tWords.filter((w) => cTitle.includes(w));
      return matched.length / tWords.length >= 0.75;
    })();

  if (!titleMatched) return false;

  const cleanTargetArtist = normalizeTokenText(targetArtist);
  const genericArtists = new Set(['', 'artist', 'spotify', 'unknown artist', 'nimbus']);
  if (genericArtists.has(cleanTargetArtist)) return true;

  const artistWords = cleanTargetArtist.split(' ').filter((w) => w.length >= 2);
  if (artistWords.length === 0) return true;
  const cAll = `${normalizeTokenText(candidateArtist)} ${cTitle}`;
  return artistWords.some((w) => cAll.includes(w));
}

function extractVideoIdFromPipedUrl(url?: string): string | null {
  if (!url) return null;
  const m = /[?&]v=([A-Za-z0-9_-]{11})/.exec(url) || /\/([A-Za-z0-9_-]{11})$/.exec(url);
  return m?.[1] ?? null;
}

async function searchPipedTracks(
  q: string,
  filter: 'music_songs' | 'videos',
  limit = 16,
  sourceTag = filter === 'videos' ? 'Creator / Edit' : 'Full Stream',
): Promise<SpotifyTrack[]> {
  try {
    const params = new URLSearchParams({
      q: q.slice(0, 140),
      filter,
    });
    const resp = await fetch(`${PIPED_SEARCH_BASE}/search?${params.toString()}`);
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      items?: Array<{
        url?: string;
        title?: string;
        uploaderName?: string;
        duration?: number;
        thumbnail?: string;
      }>;
    };

    const results: SpotifyTrack[] = [];
    const seen = new Set<string>();
    for (const item of data.items ?? []) {
      const vid = extractVideoIdFromPipedUrl(item.url);
      if (!vid || seen.has(vid) || !item.title) continue;
      if (typeof item.duration === 'number' && item.duration > 25 * 60) continue;
      seen.add(vid);
      results.push({
        id: `yt_${vid}`,
        uri: `nimbus:yt:${vid}`,
        name: item.title,
        artists: [item.uploaderName || 'Artist'],
        album: filter === 'videos' ? 'Creator Upload & Edit' : 'Full Track',
        albumArt: item.thumbnail || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        durationMs: (item.duration && item.duration > 0 ? item.duration : 180) * 1000,
        youtubeVideoId: vid,
        previewUrl: null,
        sourceTag,
      });
      if (results.length >= limit) break;
    }
    return results;
  } catch {
    return [];
  }
}

async function searchJioSaavnTracks(
  q: string,
  limit = 14,
): Promise<SpotifyTrack[]> {
  try {
    const params = new URLSearchParams({
      query: q.slice(0, 120),
      limit: String(limit),
    });
    const resp = await fetch(`${JIOSAAVN_SEARCH_BASE}/search/songs?${params.toString()}`);
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      data?: {
        results?: Array<{
          id?: string;
          name?: string;
          duration?: string | number;
          primaryArtists?: string;
          album?: { name?: string };
          image?: Array<{ link?: string }>;
          downloadUrl?: Array<{ quality?: string; link?: string }>;
        }>;
      };
    };

    return (data.data?.results ?? [])
      .filter((item) => Boolean(item.id && item.name && item.downloadUrl?.length))
      .map((item) => {
        const downloads = item.downloadUrl ?? [];
        const bestStream =
          downloads.find((d) => d.quality === '320kbps')?.link ||
          downloads[downloads.length - 1]?.link ||
          null;
        const images = item.image ?? [];
        const bestImg = images[images.length - 1]?.link || images[0]?.link;
        const durSec = Number(item.duration || 180);
        const artistList = item.primaryArtists
          ? item.primaryArtists.split(',').map((a) => a.trim()).filter(Boolean)
          : ['Artist'];

        return {
          id: `saavn_${item.id}`,
          uri: `nimbus:saavn:${item.id}`,
          name: (item.name || 'Untitled').replace(/&quot;/g, '"').replace(/&amp;/g, '&'),
          artists: artistList,
          album: item.album?.name || 'Single',
          albumArt: bestImg,
          durationMs: (Number.isFinite(durSec) && durSec > 0 ? durSec : 180) * 1000,
          streamUrl: bestStream,
          previewUrl: null,
          sourceTag: 'Full Audio',
        };
      });
  } catch {
    return [];
  }
}

async function searchAudiusTracks(
  q: string,
  limit = 14,
): Promise<SpotifyTrack[]> {
  try {
    const params = new URLSearchParams({
      query: q.slice(0, 120),
      app_name: 'Nimbus',
    });
    const resp = await fetch(
      `https://discoveryprovider.audius.co/v1/tracks/search?${params.toString()}`,
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      data?: Array<{
        id?: string;
        title?: string;
        duration?: number;
        genre?: string;
        user?: { name?: string };
        artwork?: { '480x480'?: string; '150x150'?: string };
      }>;
    };

    return (data.data ?? [])
      .filter((t) => Boolean(t.id && t.title))
      .slice(0, limit)
      .map((t) => ({
        id: `audius_${t.id}`,
        uri: `nimbus:audius:${t.id}`,
        name: t.title || 'Untitled',
        artists: [t.user?.name || 'Creator Upload'],
        album: t.genre || 'Creator Remix & Edit',
        albumArt: t.artwork?.['480x480'] || t.artwork?.['150x150'],
        durationMs: (t.duration ?? 180) * 1000,
        streamUrl: `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(t.id!)}/stream?app_name=Nimbus`,
        previewUrl: null,
        sourceTag: 'Creator / Full Stream',
      }));
  } catch {
    return [];
  }
}

async function searchItunesTracks(
  q: string,
  limit = 8,
): Promise<SpotifyTrack[]> {
  try {
    const params = new URLSearchParams({
      term: q.slice(0, 120),
      entity: 'song',
      limit: String(limit),
    });
    const resp = await fetch(
      `https://itunes.apple.com/search?${params.toString()}`,
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      results?: Array<{
        trackId?: number;
        trackName?: string;
        artistName?: string;
        collectionName?: string;
        artworkUrl100?: string;
        trackTimeMillis?: number;
        previewUrl?: string;
      }>;
    };

    return (data.results ?? [])
      .filter((item) => Boolean(item.trackId && item.trackName))
      .map((item) => ({
        id: `itunes_${item.trackId}`,
        uri: `nimbus:track:${item.trackId}`,
        name: item.trackName || 'Untitled',
        artists: item.artistName ? [item.artistName] : ['Unknown Artist'],
        album: item.collectionName || 'Single',
        albumArt: item.artworkUrl100?.replace('100x100bb', '400x400bb'),
        durationMs: item.trackTimeMillis ?? 180000,
        previewUrl: item.previewUrl ?? null,
        sourceTag: 'Official',
      }));
  } catch {
    return [];
  }
}

export async function searchCatalogTracks(
  q: string,
  scope: SearchScope,
): Promise<SpotifyTrack[]> {
  const backend = await fetchBackendJson<{ tracks?: SpotifyTrack[] }>(
    `/api/music/search?q=${encodeURIComponent(q)}&scope=${scope}`,
  );
  if (backend.available) {
    return backend.ok ? backend.data?.tracks ?? [] : [];
  }

  if (scope === 'official') {
    const token = await getValidPkceToken();
    const [jio, pipedSongs, spTracks] = await Promise.all([
      searchJioSaavnTracks(q, 14),
      searchPipedTracks(q, 'music_songs', 14, 'Official / Full'),
      token
        ? spotifyWebApiGet<{ tracks?: { items?: RawSpotifyTrack[] } }>(
            token,
            `/search?q=${encodeURIComponent(q)}&type=track&limit=10`,
          ).then((r) =>
            (r.data?.tracks?.items ?? [])
              .map((t) => normalizeSpotifyTrack(t))
              .filter((t): t is SpotifyTrack => Boolean(t)),
          )
        : Promise.resolve([]),
    ]);
    return [...spTracks, ...jio, ...pipedSongs].slice(0, 28);
  }

  if (scope === 'creators') {
    const hasModifier = /remix|cover|edit|slowed|reverb|acoustic|mashup|nightcore|instrumental|version|recreated|lofi|piano|violin/i.test(
      q,
    );
    const creatorQ = hasModifier ? q : `${q} cover remix edit`;
    const [pipedDirect, pipedEdits, audius] = await Promise.all([
      searchPipedTracks(q, 'videos', 12, 'Creator / Edit'),
      hasModifier ? Promise.resolve([]) : searchPipedTracks(creatorQ, 'videos', 12, 'Creator / Edit'),
      searchAudiusTracks(q, 10),
    ]);
    const seen = new Set<string>();
    const out: SpotifyTrack[] = [];
    for (const t of [...pipedEdits, ...pipedDirect, ...audius]) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      out.push(t);
    }
    return out.slice(0, 28);
  }

  const [jioTracks, pipedSongs, pipedVideos, audiusTracks] = await Promise.all([
    searchJioSaavnTracks(q, 10),
    searchPipedTracks(q, 'music_songs', 10, 'Full Stream'),
    searchPipedTracks(q, 'videos', 8, 'Creator / Edit'),
    searchAudiusTracks(q, 8),
  ]);

  const combined: SpotifyTrack[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(
    jioTracks.length,
    pipedSongs.length,
    pipedVideos.length,
    audiusTracks.length,
  );
  for (let i = 0; i < maxLen; i++) {
    for (const candidate of [jioTracks[i], pipedSongs[i], pipedVideos[i], audiusTracks[i]]) {
      if (candidate && !seen.has(candidate.id)) {
        seen.add(candidate.id);
        combined.push(candidate);
      }
    }
  }
  return combined.slice(0, 30);
}

export async function resolveFullTrackStream(
  title: string,
  artist: string,
): Promise<{
  videoIds: string[];
  streamUrl?: string | null;
  previewUrl?: string | null;
}> {
  const params = new URLSearchParams({ title, artist });
  const backend = await fetchBackendJson<{
    videoIds?: string[];
    streamUrl?: string | null;
    previewUrl?: string | null;
  }>(`/api/music/full-stream?${params.toString()}`);

  if (backend.available && backend.ok && backend.data) {
    return {
      videoIds: Array.isArray(backend.data.videoIds)
        ? backend.data.videoIds
        : [],
      streamUrl: backend.data.streamUrl ?? null,
      previewUrl: backend.data.previewUrl ?? null,
    };
  }

  // Static GitHub Pages: resolve full-length streams via Piped (YouTube) & verified JioSaavn 320kbps MP4
  const cleanQuery = `${title} ${artist}`.trim();
  const [pipedSongs, pipedVideos, jioMatches, itunesMatches] = await Promise.all([
    searchPipedTracks(`${cleanQuery} audio`, 'music_songs', 4),
    searchPipedTracks(`${cleanQuery} audio`, 'videos', 3),
    searchJioSaavnTracks(cleanQuery, 3),
    searchItunesTracks(cleanQuery, 2),
  ]);

  const videoIds: string[] = [];
  for (const item of [...pipedSongs, ...pipedVideos]) {
    if (item.youtubeVideoId && !videoIds.includes(item.youtubeVideoId)) {
      videoIds.push(item.youtubeVideoId);
      if (videoIds.length >= 4) break;
    }
  }

  const verifiedJio = jioMatches.find((m) =>
    isReasonableTrackMatch(m.name, m.artists.join(' '), title, artist),
  );

  return {
    videoIds,
    streamUrl: verifiedJio?.streamUrl ?? null,
    previewUrl: itunesMatches[0]?.previewUrl ?? null,
  };
}

interface MicrolinkEmbedEntity {
  type?: string;
  id?: string;
  uri?: string;
  name?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  coverArt?: { sources?: Array<{ url?: string }> };
  visualIdentity?: { image?: Array<{ url?: string }> };
  trackList?: Array<{
    uri?: string;
    uid?: string;
    title?: string;
    subtitle?: string;
    duration?: number;
    audioPreview?: { url?: string } | null;
  }>;
}

async function fetchStaticSpotifyEmbedViaMicrolink(
  type: 'playlist' | 'album',
  id: string,
): Promise<SpotifyPlaylist | null> {
  try {
    const embedUrl = `https://open.spotify.com/embed/${type}/${encodeURIComponent(id)}`;
    const apiUrl = `https://api.microlink.io/?url=${encodeURIComponent(embedUrl)}&data.nextData.selector=%23__NEXT_DATA__`;
    const resp = await fetch(apiUrl);
    if (!resp.ok) return null;

    const payload = (await resp.json()) as {
      data?: {
        title?: string;
        image?: { url?: string };
        nextData?:
          | string
          | {
              props?: {
                pageProps?: {
                  state?: {
                    data?: {
                      entity?: MicrolinkEmbedEntity;
                    };
                  };
                };
              };
            };
      };
    };

    const nextObj =
      typeof payload.data?.nextData === 'string'
        ? (JSON.parse(payload.data.nextData) as {
            props?: { pageProps?: { state?: { data?: { entity?: MicrolinkEmbedEntity } } } };
          })
        : payload.data?.nextData;

    const entity = nextObj?.props?.pageProps?.state?.data?.entity;
    if (!entity || !Array.isArray(entity.trackList) || entity.trackList.length === 0) {
      return null;
    }

    const coverUrl =
      entity.visualIdentity?.image?.[0]?.url ||
      entity.coverArt?.sources?.[0]?.url ||
      payload.data?.image?.url;
    const playlistName = entity.name || entity.title || payload.data?.title || `Spotify ${type}`;

    const tracks: SpotifyTrack[] = entity.trackList.map((item, idx) => {
      const uriParts = item.uri?.split(':') ?? [];
      const trackId = uriParts[uriParts.length - 1] || `${id}_${idx}`;
      const artists = item.subtitle
        ? item.subtitle.split(',').map((s) => s.trim()).filter(Boolean)
        : ['Artist'];

      return {
        id: trackId,
        uri: item.uri || `spotify:track:${trackId}`,
        name: item.title || `Track ${idx + 1}`,
        artists,
        album: playlistName,
        albumArt: coverUrl,
        durationMs: item.duration ?? 180000,
        previewUrl: item.audioPreview?.url ?? null,
        sourceTag: 'Spotify',
      };
    });

    return {
      id,
      uri: entity.uri || `spotify:${type}:${id}`,
      name: playlistName,
      description:
        entity.subtitle ||
        entity.description ||
        `Imported from Spotify (${tracks.length} songs)`,
      imageUrl: coverUrl,
      trackCount: tracks.length,
      ownerName: entity.subtitle || 'Spotify',
      tracks,
    };
  } catch {
    return null;
  }
}

export async function fetchFeaturedPlaylists(): Promise<SpotifyPlaylist[]> {
  const backend = await fetchBackendJson<{ playlists?: SpotifyPlaylist[] }>(
    '/api/music/featured',
  );
  if (backend.available && backend.ok && backend.data?.playlists?.length) {
    return backend.data.playlists;
  }

  // Static mode: retrieve real featured Spotify playlists directly via public embed reader
  const fetched = await Promise.all(
    FEATURED_SPOTIFY_IDS.map((pid) => fetchStaticSpotifyEmbedViaMicrolink('playlist', pid)),
  );
  const validSpotify = fetched.filter((p): p is SpotifyPlaylist =>
    Boolean(p && p.tracks && p.tracks.length > 0),
  );
  if (validSpotify.length > 0) {
    return validSpotify;
  }

  const [lofiTracks, popTracks] = await Promise.all([
    searchPipedTracks('lofi chill beats study', 'music_songs', 10, 'Full Stream'),
    searchJioSaavnTracks('top chill pop hits', 10),
  ]);

  const dynamicFeatured: SpotifyPlaylist[] = [];
  if (lofiTracks.length > 0) {
    dynamicFeatured.push({
      id: 'sky-lofi-clouds',
      uri: 'nimbus:playlist:sky-lofi-clouds',
      name: 'Lofi Cloud Drift',
      description: 'Full-length beats & ambient chill sessions.',
      imageUrl: lofiTracks[0].albumArt,
      trackCount: lofiTracks.length,
      ownerName: 'Nimbus Sky',
      tracks: lofiTracks,
    });
  }
  if (popTracks.length > 0) {
    dynamicFeatured.push({
      id: 'sky-daylight-hits',
      uri: 'nimbus:playlist:sky-daylight-hits',
      name: 'Daylight Sky Rotation',
      description: 'Bright afternoon hits & acoustic favorites.',
      imageUrl: popTracks[0].albumArt,
      trackCount: popTracks.length,
      ownerName: 'Nimbus Sky',
      tracks: popTracks,
    });
  }

  return [...dynamicFeatured, ...SKY_STARTER_PLAYLISTS];
}

export async function importPublicSpotifyLink(
  type: 'playlist' | 'track' | 'album' | null,
  id: string | null,
  rawUrl?: string,
): Promise<{ ok: boolean; playlist?: SpotifyPlaylist; error?: string }> {
  const qs = new URLSearchParams();
  if (type) qs.set('type', type);
  if (id) qs.set('id', id);
  if (rawUrl) qs.set('url', rawUrl);

  const backend = await fetchBackendJson<{
    playlist?: SpotifyPlaylist;
    error?: string;
  }>(`/api/music/spotify-import?${qs.toString()}`, { credentials: 'include' });

  if (backend.available) {
    return backend.ok && backend.data?.playlist
      ? { ok: true, playlist: backend.data.playlist }
      : {
          ok: false,
          error:
            backend.data?.error ||
            'Could not retrieve songs for this Spotify link.',
        };
  }

  // Resolve spotify.link / spoti.fi short links in static mode via Microlink redirect follow
  let resolvedType = type;
  let resolvedId = id;
  if ((!resolvedType || !resolvedId) && rawUrl) {
    try {
      const ml = await fetch(
        `https://api.microlink.io/?url=${encodeURIComponent(rawUrl)}`,
      ).then((r) => r.json() as Promise<{ data?: { url?: string } }>);
      if (ml.data?.url) {
        const parsed = parseSpotifyLink(ml.data.url);
        if (parsed) {
          resolvedType = parsed.type;
          resolvedId = parsed.id;
        }
      }
    } catch {
      // Handled below
    }
  }

  if (!resolvedType || !resolvedId) {
    return {
      ok: false,
      error:
        'Paste a valid open.spotify.com/playlist/..., /album/..., or /track/... URL.',
    };
  }

  // 1. If optionally signed in via PKCE, try authenticated Spotify Web API first (private + >100 tracks)
  const token = await getValidPkceToken();
  if (token) {
    if (resolvedType === 'playlist') {
      const pl = await fetchSpotifyPlaylistById(resolvedId);
      if (pl && (pl.tracks?.length ?? 0) > 0) return { ok: true, playlist: pl };
    } else if (resolvedType === 'album') {
      const albRes = await spotifyWebApiGet<{
        id?: string;
        uri?: string;
        name?: string;
        images?: Array<{ url?: string }>;
        artists?: Array<{ name?: string }>;
        tracks?: { total?: number; next?: string | null; items?: RawSpotifyTrack[] };
      }>(token, `/albums/${encodeURIComponent(resolvedId)}`);
      if (albRes.data?.id) {
        const albumArt = albRes.data.images?.[0]?.url;
        const albumName = albRes.data.name || 'Spotify Album';
        const tracks = (albRes.data.tracks?.items ?? [])
          .map((t) => normalizeSpotifyTrack(t, albumName, albumArt))
          .filter((t): t is SpotifyTrack => Boolean(t));

        let nextUrl = albRes.data.tracks?.next ?? null;
        let pages = 0;
        while (nextUrl && pages < 3) {
          pages++;
          const page = await spotifyWebApiGet<{
            next?: string | null;
            items?: RawSpotifyTrack[];
          }>(token, nextUrl);
          if (!page.data) break;
          for (const item of page.data.items ?? []) {
            const t = normalizeSpotifyTrack(item, albumName, albumArt);
            if (t) tracks.push(t);
          }
          nextUrl = page.data.next ?? null;
        }

        if (tracks.length > 0) {
          return {
            ok: true,
            playlist: {
              id: albRes.data.id,
              uri: albRes.data.uri || `spotify:album:${albRes.data.id}`,
              name: albumName,
              imageUrl: albumArt,
              trackCount: albRes.data.tracks?.total ?? tracks.length,
              ownerName: albRes.data.artists?.[0]?.name || 'Spotify',
              tracks,
            },
          };
        }
      }
    } else if (resolvedType === 'track') {
      const trRes = await spotifyWebApiGet<RawSpotifyTrack>(
        token,
        `/tracks/${encodeURIComponent(resolvedId)}`,
      );
      const track = normalizeSpotifyTrack(trRes.data);
      if (track) {
        return {
          ok: true,
          playlist: {
            id: resolvedId,
            uri: track.uri,
            name: track.name,
            imageUrl: track.albumArt,
            trackCount: 1,
            ownerName: track.artists[0] || 'Spotify',
            tracks: [track],
          },
        };
      }
    }
  }

  // 2. No login required: read the exact Spotify embed trackList via CORS-safe embed extractor
  if (resolvedType === 'playlist' || resolvedType === 'album') {
    const embedPl = await fetchStaticSpotifyEmbedViaMicrolink(resolvedType, resolvedId);
    if (embedPl && (embedPl.tracks?.length ?? 0) > 0) {
      return { ok: true, playlist: embedPl };
    }
    return {
      ok: false,
      error:
        'Could not retrieve songs for this Spotify link. Make sure the playlist is Public (private or personalized mixes require Login).',
    };
  }

  // Single Spotify track link without login -> oEmbed metadata + exact full-song resolution
  try {
    const oembedResp = await fetch(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${resolvedId}`)}`,
    );
    if (!oembedResp.ok) {
      return { ok: false, error: 'Could not retrieve this Spotify track link.' };
    }
    const meta = (await oembedResp.json()) as {
      title?: string;
      thumbnail_url?: string;
    };
    const title = meta.title || 'Spotify Track';
    const [jio, piped] = await Promise.all([
      searchJioSaavnTracks(title, 2),
      searchPipedTracks(title, 'music_songs', 2),
    ]);
    const matchedTrack: SpotifyTrack = {
      id: resolvedId,
      uri: `spotify:track:${resolvedId}`,
      name: title,
      artists: jio[0]?.artists || piped[0]?.artists || ['Spotify'],
      album: title,
      albumArt: meta.thumbnail_url || jio[0]?.albumArt || piped[0]?.albumArt,
      durationMs: jio[0]?.durationMs || piped[0]?.durationMs || 180000,
      streamUrl: jio[0]?.streamUrl ?? null,
      youtubeVideoId: piped[0]?.youtubeVideoId,
      sourceTag: 'Spotify',
    };
    return {
      ok: true,
      playlist: {
        id: resolvedId,
        uri: `spotify:track:${resolvedId}`,
        name: title,
        imageUrl: matchedTrack.albumArt,
        trackCount: 1,
        ownerName: matchedTrack.artists[0] || 'Spotify',
        tracks: [matchedTrack],
      },
    };
  } catch {
    return { ok: false, error: 'Could not import this Spotify link.' };
  }
}

export async function fetchTrackLyrics(
  title: string,
  artist: string,
  durationSec: number,
): Promise<LyricsResult | null> {
  const params = new URLSearchParams({
    title,
    artist,
    durationSec: String(Math.round(durationSec)),
  });
  const backend = await fetchBackendJson<LyricsResult>(
    `/api/music/lyrics?${params.toString()}`,
  );
  if (backend.available && backend.ok && backend.data) {
    return backend.data;
  }

  // Direct CORS-enabled LRCLIB fallback for GitHub Pages
  try {
    const cleanTitle = title
      .replace(/\s*\(.*?\)\s*/g, ' ')
      .replace(/\s*\[.*?\]\s*/g, ' ')
      .replace(
        /\s*[-~|]\s*(slowed|reverb|cover|remix|edit|nightcore|audio|lyric|official).*$/i,
        '',
      )
      .replace(/\s+/g, ' ')
      .trim();

    const getParams = new URLSearchParams({
      track_name: cleanTitle || title,
      artist_name: artist,
    });
    if (durationSec > 0) {
      getParams.set('duration', String(Math.round(durationSec)));
    }
    const directResp = await fetch(
      `https://lrclib.net/api/get?${getParams.toString()}`,
    );
    if (directResp.ok) {
      const data = (await directResp.json()) as LyricsResult;
      if (data.syncedLyrics || data.plainLyrics) {
        return {
          trackName: data.trackName || title,
          artistName: data.artistName || artist,
          syncedLyrics: data.syncedLyrics ?? null,
          plainLyrics: data.plainLyrics ?? null,
        };
      }
    }

    const searchResp = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanTitle || title} ${artist}`.trim())}`,
    );
    if (searchResp.ok) {
      const list = (await searchResp.json()) as LyricsResult[];
      const first = list.find((item) => item.syncedLyrics || item.plainLyrics);
      if (first) {
        return {
          trackName: first.trackName || title,
          artistName: first.artistName || artist,
          syncedLyrics: first.syncedLyrics ?? null,
          plainLyrics: first.plainLyrics ?? null,
        };
      }
    }
  } catch {
    // Ignore lyrics errors
  }

  return {
    trackName: title,
    artistName: artist,
    syncedLyrics: null,
    plainLyrics: null,
  };
}
