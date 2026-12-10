import type { SpotifyPlaylist, SpotifyTrack } from '../types/nimbus';

export const SKY_STARTER_TRACKS: SpotifyTrack[] = [
  {
    id: 'nimbus-cirrus-drift',
    uri: 'nimbus:track:cirrus-drift',
    name: 'Cirrus Drift (Fmaj7 Cloudscape)',
    artists: ['Nimbus Synth Ensemble'],
    album: 'Upper Troposphere',
    durationMs: 184000,
    isLocalFallback: true,
  },
  {
    id: 'nimbus-stratus-haze',
    uri: 'nimbus:track:stratus-haze',
    name: 'Morning Stratus Haze',
    artists: ['Skyline Keys'],
    album: 'Daylight Reverie',
    durationMs: 202000,
    isLocalFallback: true,
  },
  {
    id: 'nimbus-cumulus-pillow',
    uri: 'nimbus:track:cumulus-pillow',
    name: 'Cumulus Pillowtop',
    artists: ['Linen & Vapor'],
    album: 'Soft Horizon',
    durationMs: 176000,
    isLocalFallback: true,
  },
  {
    id: 'nimbus-altocumulus-glow',
    uri: 'nimbus:track:altocumulus-glow',
    name: 'Altocumulus Sunbeam',
    artists: ['Mellow Aero'],
    album: 'Pastel Stratosphere',
    durationMs: 215000,
    isLocalFallback: true,
  },
  {
    id: 'nimbus-vapor-echo',
    uri: 'nimbus:track:vapor-echo',
    name: 'Vapor Trail Echoes',
    artists: ['Cirrostratus'],
    album: 'Silent Drift',
    durationMs: 192000,
    isLocalFallback: true,
  },
  {
    id: 'nimbus-baby-blue-noon',
    uri: 'nimbus:track:baby-blue-noon',
    name: 'Baby Blue Noon',
    artists: ['Sky Listener Collective'],
    album: 'Sunlit Canopy',
    durationMs: 168000,
    isLocalFallback: true,
  },
];

export const SKY_STARTER_PLAYLISTS: SpotifyPlaylist[] = [
  {
    id: 'nimbus-playlist-daylight',
    uri: 'nimbus:playlist:daylight',
    name: 'Daylight Cloud Sanctuary',
    description: 'Warm lo-fi seventh chords synthesized in real time for sunlit focus.',
    trackCount: 4,
    ownerName: 'Nimbus',
    tracks: SKY_STARTER_TRACKS.slice(0, 4),
  },
  {
    id: 'nimbus-playlist-fog',
    uri: 'nimbus:playlist:fog',
    name: 'Soft Horizon Drift',
    description: 'Slow-moving atmospheric progressions paired with rain and hearth ambience.',
    trackCount: 4,
    ownerName: 'Nimbus',
    tracks: SKY_STARTER_TRACKS.slice(2, 6),
  },
];

export interface ParsedSpotifyLink {
  type: 'track' | 'playlist' | 'album';
  id: string;
  canonicalUrl: string;
}

export function parseSpotifyLink(rawInput: string): ParsedSpotifyLink | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Handle spotify:track:ID / spotify:playlist:ID / spotify:album:ID
  const uriMatch = /^spotify:(track|playlist|album):([A-Za-z0-9]{10,40})$/.exec(trimmed);
  if (uriMatch) {
    const [, type, id] = uriMatch;
    return {
      type: type as 'track' | 'playlist' | 'album',
      id,
      canonicalUrl: `https://open.spotify.com/${type}/${id}`,
    };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname !== 'open.spotify.com') {
      return null;
    }
    const segments = parsed.pathname.split('/').filter(Boolean);
    // Support optional locale prefix like /intl-en/track/ID
    const cleanSegments =
      segments[0] && segments[0].startsWith('intl-') ? segments.slice(1) : segments;
    const [type, id] = cleanSegments;
    if (
      (type === 'track' || type === 'playlist' || type === 'album') &&
      id &&
      /^[A-Za-z0-9]{10,40}$/.test(id)
    ) {
      return {
        type,
        id,
        canonicalUrl: `https://open.spotify.com/${type}/${id}`,
      };
    }
  } catch {
    return null;
  }

  return null;
}
