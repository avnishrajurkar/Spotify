import React from 'react';
import { motion } from 'motion/react';
import { Cloud, Play, UserCheck } from 'lucide-react';
import type {
  CustomPlaylist,
  ListeningHistoryEntry,
  SpotifyArtist,
  SpotifyCategory,
  SpotifyPlaylist,
  SpotifyTrack,
} from '../types/nimbus';
import {
  CLOUD_SPRING,
  CloudButton,
  CloudCard,
} from '../components/cloud/CloudPrimitives';
import { TrackListTable } from '../components/TrackListTable';

interface HomePageProps {
  displayName: string;
  spotifyConnected: boolean;
  quickPlayPlaylists: Array<
    SpotifyPlaylist & { sourceKind: 'imported' | 'featured' | 'starter' | 'spotify' }
  >;
  shelfPlaylists: Array<
    SpotifyPlaylist & { sourceKind: 'imported' | 'featured' | 'starter' | 'spotify' }
  >;
  shelfTitle: string;
  topArtists: SpotifyArtist[];
  categories: SpotifyCategory[];
  loadingFeatured: boolean;
  starterTracks: SpotifyTrack[];
  recentHistory: ListeningHistoryEntry[];
  spotifyRecentTracks: SpotifyTrack[];
  currentTrackId?: string | null;
  isPlaying: boolean;
  likedIds: Set<string>;
  customPlaylists: CustomPlaylist[];
  onOpenPlaylist: (
    id: string,
    source: 'imported' | 'featured' | 'starter' | 'spotify',
  ) => void;
  onPlayPlaylist: (
    tracks: SpotifyTrack[],
    playlistId?: string,
    source?: 'imported' | 'featured' | 'starter' | 'spotify',
  ) => void;
  onOpenArtist: (artistName: string, artistId?: string) => void;
  onBrowseCategory: (categoryName: string) => void;
  onPlayTrack: (track: SpotifyTrack, queue: SpotifyTrack[]) => void;
  onTogglePlay: () => void;
  onToggleLike: (track: SpotifyTrack) => void;
  onAddToQueue: (track: SpotifyTrack) => void;
  onPlayNext: (track: SpotifyTrack) => void;
  onOpenLyricsForTrack: (track: SpotifyTrack) => void;
  onAddToPlaylist: (playlistId: string, track: SpotifyTrack) => void;
  onCreatePlaylistWithTrack: (name: string, track: SpotifyTrack) => void;
  onOpenLibrary: () => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export const HomePage: React.FC<HomePageProps> = ({
  displayName,
  spotifyConnected,
  quickPlayPlaylists,
  shelfPlaylists,
  shelfTitle,
  topArtists,
  categories,
  loadingFeatured,
  starterTracks,
  recentHistory,
  spotifyRecentTracks,
  currentTrackId,
  isPlaying,
  likedIds,
  customPlaylists,
  onOpenPlaylist,
  onPlayPlaylist,
  onOpenArtist,
  onBrowseCategory,
  onPlayTrack,
  onTogglePlay,
  onToggleLike,
  onAddToQueue,
  onPlayNext,
  onOpenLyricsForTrack,
  onAddToPlaylist,
  onCreatePlaylistWithTrack,
  onOpenLibrary,
}) => {
  const jumpBackTracks =
    recentHistory.length > 0
      ? recentHistory
          .map((h) => h.track)
          .filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i)
          .slice(0, 8)
      : spotifyRecentTracks.length > 0
        ? spotifyRecentTracks.slice(0, 8)
        : starterTracks;

  return (
    <div className="space-y-7">
      {/* Cloud-Shaped Greeting Hero & Quick Picks */}
      <CloudCard shape="cloud" className="p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F2942]">
              {getTimeGreeting()}, {displayName}
            </h1>
            <p className="text-xs sm:text-sm text-[#4E6F8E] mt-1">
              {spotifyConnected
                ? 'Synced with your Spotify feed · hover the bottom cover bubble for full beat controls.'
                : 'Sign in with Spotify above for your personal feed, or import any playlist in Library.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <CloudButton variant="soft" size="sm" onClick={onOpenLibrary}>
              Your Library
            </CloudButton>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {quickPlayPlaylists.map((pl, idx) => (
            <motion.div
              key={`quick_${pl.sourceKind}_${pl.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...CLOUD_SPRING, delay: idx * 0.035 }}
              whileHover={{ y: -2.5, scale: 1.014 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => onOpenPlaylist(pl.id, pl.sourceKind)}
              className="group flex items-center justify-between gap-3 p-2 pr-3.5 rounded-full bg-white/88 hover:bg-white border border-white cursor-pointer shadow-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                {pl.imageUrl ? (
                  <img
                    src={pl.imageUrl}
                    alt={pl.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 object-cover rounded-full border border-white shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#D8F3FF] to-[#BFEFFF] text-[#17669B] flex items-center justify-center border border-white shrink-0">
                    <Cloud className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-display text-sm font-semibold text-[#0F2942] truncate">
                    {pl.name}
                  </div>
                  <div className="text-xs text-[#527494] truncate">
                    {pl.trackCount} songs · {pl.ownerName || 'Spotify'}
                  </div>
                </div>
              </div>

              <motion.button
                type="button"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                aria-label={`Play ${pl.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayPlaylist(
                    pl.tracks && pl.tracks.length > 0 ? pl.tracks : starterTracks,
                    pl.id,
                    pl.sourceKind,
                  );
                }}
                className="w-9 h-9 rounded-full bg-gradient-to-b from-[#3EA2E3] to-[#237EC0] text-white flex items-center justify-center shadow-md opacity-90 group-hover:opacity-100 transition-opacity cursor-pointer shrink-0"
              >
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </motion.button>
            </motion.div>
          ))}
        </div>
      </CloudCard>

      {/* Top Artists (when signed in to Spotify) */}
      {topArtists.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3.5 px-1">
            <h2 className="font-display text-xl font-semibold text-[#0F2942]">
              Your Top Artists
            </h2>
            <span className="text-xs text-[#2A4C6E]">
              Click an artist to explore discography
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {topArtists.slice(0, 6).map((artist, idx) => (
              <CloudCard
                key={artist.id}
                interactive
                shape="cloud"
                staggerDelay={idx * 0.03}
                onClick={() => onOpenArtist(artist.name, artist.id)}
                className="p-4 flex flex-col items-center text-center gap-2.5"
              >
                {artist.imageUrl ? (
                  <img
                    src={artist.imageUrl}
                    alt={artist.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 object-cover rounded-full border-2 border-white shadow-sm"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-[#E3F4FF] text-[#2484C4] flex items-center justify-center border-2 border-white">
                    <UserCheck className="w-8 h-8" />
                  </div>
                )}
                <div className="min-w-0 w-full">
                  <div className="font-display text-sm font-semibold text-[#0F2942] truncate">
                    {artist.name}
                  </div>
                  <div className="text-[11px] text-[#527494] truncate capitalize">
                    {artist.genres?.[0] || 'Artist'}
                  </div>
                </div>
              </CloudCard>
            ))}
          </div>
        </section>
      )}

      {/* Non-duplicated Playlists Shelf */}
      {shelfPlaylists.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3.5 px-1">
            <h2 className="font-display text-xl font-semibold text-[#0F2942]">
              {shelfTitle}
            </h2>
            <span className="text-xs text-[#2A4C6E]">
              {loadingFeatured ? 'Refreshing sky playlists...' : 'Click to inspect songs'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-5">
            {shelfPlaylists.map((pl, idx) => (
              <CloudCard
                key={`shelf_${pl.sourceKind}_${pl.id}`}
                interactive
                staggerDelay={idx * 0.04}
                onClick={() => onOpenPlaylist(pl.id, pl.sourceKind)}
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
                      onPlayPlaylist(
                        pl.tracks && pl.tracks.length > 0 ? pl.tracks : starterTracks,
                        pl.id,
                        pl.sourceKind,
                      );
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
                    {pl.trackCount} songs · {pl.ownerName || 'Spotify'}
                  </div>
                </div>
              </CloudCard>
            ))}
          </div>
        </section>
      )}

      {/* Spotify Browse Categories (when signed in) */}
      {categories.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-semibold text-[#0F2942] mb-3.5 px-1">
            Browse Genres &amp; Moods
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3.5">
            {categories.slice(0, 6).map((cat, idx) => (
              <motion.button
                key={cat.id}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...CLOUD_SPRING, delay: idx * 0.03 }}
                whileHover={{ y: -3, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onBrowseCategory(cat.name)}
                className="cloud-surface cloud-silhouette p-4 flex items-center gap-3 text-left cursor-pointer"
              >
                {cat.imageUrl && (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-2xl object-cover border border-white shrink-0"
                  />
                )}
                <span className="font-display text-xs sm:text-sm font-semibold text-[#0F2942] truncate">
                  {cat.name}
                </span>
              </motion.button>
            ))}
          </div>
        </section>
      )}

      {/* Recently Played or Starter Sky Tracks */}
      <section>
        <div className="flex items-center justify-between mb-3.5 px-1">
          <h2 className="font-display text-xl font-semibold text-[#0F2942]">
            {recentHistory.length > 0 || spotifyRecentTracks.length > 0
              ? 'Jump Back In'
              : 'Ambient Sky Tracks'}
          </h2>
          <span className="text-xs text-[#2A4C6E]">
            Click any song to stream full length
          </span>
        </div>

        <TrackListTable
          tracks={jumpBackTracks}
          currentTrackId={currentTrackId}
          isPlaying={isPlaying}
          likedIds={likedIds}
          customPlaylists={customPlaylists}
          emptyText="No tracks available."
          onPlayTrack={onPlayTrack}
          onTogglePlay={onTogglePlay}
          onToggleLike={onToggleLike}
          onAddToQueue={onAddToQueue}
          onPlayNext={onPlayNext}
          onOpenLyricsForTrack={onOpenLyricsForTrack}
          onAddToPlaylist={onAddToPlaylist}
          onCreatePlaylistWithTrack={onCreatePlaylistWithTrack}
          onSelectArtist={onOpenArtist}
        />
      </section>
    </div>
  );
};
