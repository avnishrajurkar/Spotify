import React from 'react';
import { motion } from 'motion/react';
import type { CustomPlaylist, SearchScope, SpotifyTrack } from '../types/nimbus';
import { CLOUD_SPRING, CloudCard } from '../components/cloud/CloudPrimitives';
import { TrackListTable } from '../components/TrackListTable';

interface SearchPageProps {
  query: string;
  scope: SearchScope;
  loading: boolean;
  results: SpotifyTrack[];
  currentTrackId?: string | null;
  isPlaying: boolean;
  likedIds: Set<string>;
  customPlaylists: CustomPlaylist[];
  onChangeQuery: (q: string) => void;
  onChangeScope: (s: SearchScope) => void;
  onSelectMood: (moodQuery: string) => void;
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
  currentTrackId,
  isPlaying,
  likedIds,
  customPlaylists,
  onChangeQuery,
  onChangeScope,
  onSelectMood,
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
              Search &amp; Creator Versions
            </h1>
            <p className="text-xs sm:text-sm text-[#4E6F8E] mt-1">
              Type in the top sky bar above (or press /) for official songs, fan edits, covers, slowed + reverb versions, and remixes.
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

      {/* Results */}
      <section>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="font-display text-lg font-semibold text-[#0F2942]">
            {query.trim() ? `Results for "${query}"` : 'Trending Sky Picks'}
          </h2>
          <span className="text-xs text-[#4E6F8E]">
            {loading ? 'Searching creators & releases...' : `${results.length} songs`}
          </span>
        </div>

        {loading ? (
          <CloudCard className="p-10 text-center text-sm text-[#4E6F8E]">
            Searching official releases and creator edits...
          </CloudCard>
        ) : (
          <TrackListTable
            tracks={results}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            likedIds={likedIds}
            customPlaylists={customPlaylists}
            emptyText="Try typing a song title, creator name, cover, or remix in the search bar above."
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
