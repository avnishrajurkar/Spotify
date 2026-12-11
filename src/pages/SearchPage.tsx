import React from 'react';
import { motion } from 'motion/react';
import { Cloud, Play } from 'lucide-react';
import type {
  CustomPlaylist,
  SearchScope,
  SpotifyPlaylist,
  SpotifyTrack,
} from '../types/nimbus';
import { CLOUD_SPRING, CloudCard } from '../components/cloud/CloudPrimitives';
import { TrackListTable } from '../components/TrackListTable';

interface SearchPageProps {
  query: string;
  scope: SearchScope;
  loading: boolean;
  results: SpotifyTrack[];
  playlistResults: SpotifyPlaylist[];
  currentTrackId?: string | null;
  isPlaying: boolean;
  likedIds: Set<string>;
  customPlaylists: CustomPlaylist[];
  onChangeQuery: (q: string) => void;
  onChangeScope: (s: SearchScope) => void;
  onSelectMood: (moodQuery: string) => void;
  onOpenPlaylist: (playlist: SpotifyPlaylist) => void;
  onPlayPlaylist: (playlist: SpotifyPlaylist) => void;
  onPlayTrack: (track: SpotifyTrack, queue: SpotifyTrack[]) => void;
  onTogglePlay: () => void;
  onToggleLike: (track: SpotifyTrack) => void;
  onAddToQueue: (track: SpotifyTrack) => void;
  onPlayNext: (track: SpotifyTrack) => void;
  onOpenLyricsForTrack: (track: SpotifyTrack) => void;
  onAddToPlaylist: (playlistId: string, track: SpotifyTrack) => void;
  onCreatePlaylistWithTrack: (name: string, track: SpotifyTrack) => void;
  onSelectArtist: (artistName: string, artistId?: string) => void;
}

const SEARCH_SCOPES: Array<{ id: SearchScope; label: string }> = [
  { id: 'all', label: 'All Versions' },
  { id: 'creators', label: 'Covers, Edits & Remixes' },
  { id: 'official', label: 'Official Releases' },
];

const VERSION_MODIFIERS = [
  'slowed reverb',
  'remix',
  'cover',
  'acoustic',
  'piano cover',
  'nightcore',
  'instrumental',
];

const DISCOVERY_MOODS = [
  { title: 'Lo-Fi Clouds', query: 'lofi chill beats', gradient: 'from-[#DDF2FF] to-[#B8E6FF]' },
  { title: 'Slowed + Reverb', query: 'slowed reverb chill edit', gradient: 'from-[#E4F7FF] to-[#C6ECFF]' },
  { title: 'Indie Covers', query: 'acoustic indie song cover', gradient: 'from-[#EDF9FF] to-[#CBEBFF]' },
  { title: 'Fan Remixes', query: 'electronic chill remix edit', gradient: 'from-[#E0F4FF] to-[#BDE8FF]' },
  { title: 'Piano Recreations', query: 'piano cover soundtrack', gradient: 'from-[#EAF8FF] to-[#D1F0FF]' },
  { title: 'Daylight Pop', query: 'top pop hits', gradient: 'from-[#E3F5FF] to-[#C3EAFF]' },
];

export const SearchPage: React.FC<SearchPageProps> = ({
  query,
  scope,
  loading,
  results,
  playlistResults,
  currentTrackId,
  isPlaying,
  likedIds,
  customPlaylists,
  onChangeQuery,
  onChangeScope,
  onSelectMood,
  onOpenPlaylist,
  onPlayPlaylist,
  onPlayTrack,
  onTogglePlay,
  onToggleLike,
  onAddToQueue,
  onPlayNext,
  onOpenLyricsForTrack,
  onAddToPlaylist,
  onCreatePlaylistWithTrack,
  onSelectArtist,
}) => {
  const applyVersionModifier = (modifier: string) => {
    const base = query.trim() || 'blinding lights';
    if (base.toLowerCase().includes(modifier.toLowerCase())) return;
    onChangeScope('creators');
    onChangeQuery(`${base} ${modifier}`);
  };

  return (
    <div className="space-y-6">
      <CloudCard shape="cloud" className="p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F2942]">
              Search Playlists &amp; Songs
            </h1>
            <p className="text-xs sm:text-sm text-[#4E6F8E] mt-1">
              Type in the top sky bar above (or press /) to find playlists, official songs, fan edits, covers, and remixes.
            </p>
            <p className="text-[11px] text-[#527494] mt-1.5">
              Source transparency: Track lists can come from Spotify, Deezer, or Audius metadata; full-length audio streams come from YouTube, JioSaavn, Audius, or Apple iTunes (not DRM-locked Spotify servers).
            </p>
          </div>

          {/* Interactive Scope Segmented Control */}
          <div className="inline-flex items-center p-1 rounded-full bg-white/80 border border-white shadow-xs self-start">
            {SEARCH_SCOPES.map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeScope(tab.id)}
                  className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'text-white' : 'text-[#2A4C6E] hover:text-[#0F2942]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nimbus-search-scope-pill"
                      transition={CLOUD_SPRING}
                      className="absolute inset-0 rounded-full bg-gradient-to-b from-[#3EA2E3] to-[#237EC0] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* One-tap version modifiers */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#527494] mr-1">
            Quick versions:
          </span>
          {VERSION_MODIFIERS.map((mod) => (
            <motion.button
              key={mod}
              type="button"
              whileHover={{ scale: 1.05, y: -1 }}
              whileTap={{ scale: 0.94 }}
              transition={CLOUD_SPRING}
              onClick={() => applyVersionModifier(mod)}
              className="px-3 py-1 rounded-full bg-white/88 hover:bg-white border border-white text-xs font-medium text-[#17669B] shadow-2xs cursor-pointer capitalize"
            >
              + {mod}
            </motion.button>
          ))}
        </div>
      </CloudCard>

      {/* Mood Discovery Tiles */}
      <section>
        <h2 className="font-display text-lg font-semibold text-[#0F2942] mb-3 px-1">
          Browse by Sky Mood
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {DISCOVERY_MOODS.map((mood, idx) => (
            <motion.button
              key={mood.title}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...CLOUD_SPRING, delay: idx * 0.03 }}
              whileHover={{ y: -3, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelectMood(mood.query)}
              className={`cloud-silhouette p-4 bg-gradient-to-br ${mood.gradient} border border-white text-left shadow-sm cursor-pointer`}
            >
              <div className="font-display text-sm font-semibold text-[#0F2942]">
                {mood.title}
              </div>
              <div className="text-[11px] text-[#4E6F8E] mt-1">
                Explore songs
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Matching Playlists Section */}
      {!loading && playlistResults.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <h2 className="font-display text-lg font-semibold text-[#0F2942]">
              {query.trim() ? `Playlists matching "${query}"` : 'Featured Sky Playlists'}
            </h2>
            <span className="text-xs text-[#4E6F8E]">
              {playlistResults.length} playlists
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
            {playlistResults.map((pl, idx) => (
              <CloudCard
                key={`search_pl_${pl.id}`}
                interactive
                staggerDelay={Math.min(idx * 0.035, 0.2)}
                onClick={() => onOpenPlaylist(pl)}
                className="p-4 flex flex-col gap-3 group"
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-3xl border border-white bg-[#E3F4FF]">
                  {pl.imageUrl ? (
                    <img
                      src={pl.imageUrl}
                      alt={pl.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#2484C4]">
                      <Cloud className="w-10 h-10" />
                    </div>
                  )}
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.9 }}
                    aria-label={`Play ${pl.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayPlaylist(pl);
                    }}
                    className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-gradient-to-b from-[#3EA2E3] to-[#237EC0] text-white flex items-center justify-center shadow-lg opacity-95 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </motion.button>
                </div>

                <div className="min-w-0">
                  <div className="font-display text-sm font-semibold text-[#0F2942] truncate">
                    {pl.name}
                  </div>
                  <div className="text-xs text-[#527494] truncate mt-0.5">
                    {pl.trackCount > 0 ? `${pl.trackCount} songs · ` : ''}
                    {pl.ownerName || 'Playlist'}
                  </div>
                </div>
              </CloudCard>
            ))}
          </div>
        </section>
      )}

      {/* Song Results */}
      <section>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="font-display text-lg font-semibold text-[#0F2942]">
            {query.trim() ? `Songs for "${query}"` : 'Trending Sky Picks'}
          </h2>
          <span className="text-xs text-[#4E6F8E]">
            {loading ? 'Searching playlists, creators & releases...' : `${results.length} songs`}
          </span>
        </div>

        {loading ? (
          <CloudCard className="p-10 text-center text-sm text-[#4E6F8E]">
            Searching playlists, official releases, and creator edits...
          </CloudCard>
        ) : (
          <TrackListTable
            tracks={results}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            likedIds={likedIds}
            customPlaylists={customPlaylists}
            emptyText="Try typing a playlist, song title, creator name, cover, or remix in the search bar above."
            onPlayTrack={onPlayTrack}
            onTogglePlay={onTogglePlay}
            onToggleLike={onToggleLike}
            onAddToQueue={onAddToQueue}
            onPlayNext={onPlayNext}
            onOpenLyricsForTrack={onOpenLyricsForTrack}
            onAddToPlaylist={onAddToPlaylist}
            onCreatePlaylistWithTrack={onCreatePlaylistWithTrack}
            onSelectArtist={onSelectArtist}
          />
        )}
      </section>
    </div>
  );
};
