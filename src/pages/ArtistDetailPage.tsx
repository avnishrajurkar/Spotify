import React from 'react';
import { motion } from 'motion/react';
import { Disc3, Play, Shuffle, UserCheck } from 'lucide-react';
import type {
  CustomPlaylist,
  SpotifyArtist,
  SpotifyPlaylist,
  SpotifyTrack,
} from '../types/nimbus';
import { CLOUD_SPRING, CloudButton, CloudCard } from '../components/cloud/CloudPrimitives';
import { TrackListTable } from '../components/TrackListTable';

interface ArtistDetailPageProps {
  artist: SpotifyArtist | null;
  topTracks: SpotifyTrack[];
  albums: SpotifyPlaylist[];
  loading: boolean;
  currentTrackId?: string | null;
  isPlaying: boolean;
  likedIds: Set<string>;
  customPlaylists: CustomPlaylist[];
  onPlayAll: (tracks: SpotifyTrack[], shuffled: boolean) => void;
  onOpenAlbum: (albumId: string) => void;
  onPlayTrack: (track: SpotifyTrack, queue: SpotifyTrack[]) => void;
  onTogglePlay: () => void;
  onToggleLike: (track: SpotifyTrack) => void;
  onAddToQueue: (track: SpotifyTrack) => void;
  onPlayNext?: (track: SpotifyTrack) => void;
  onOpenLyricsForTrack: (track: SpotifyTrack) => void;
  onAddToPlaylist: (playlistId: string, track: SpotifyTrack) => void;
  onCreatePlaylistWithTrack: (name: string, track: SpotifyTrack) => void;
  onSelectArtist?: (artistName: string, artistId?: string) => void;
}

export const ArtistDetailPage: React.FC<ArtistDetailPageProps> = ({
  artist,
  topTracks,
  albums,
  loading,
  currentTrackId,
  isPlaying,
  likedIds,
  customPlaylists,
  onPlayAll,
  onOpenAlbum,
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
  if (loading) {
    return (
      <CloudCard shape="cloud" className="p-12 text-center text-sm text-[#4E6F8E]">
        Loading artist profile and discography...
      </CloudCard>
    );
  }

  return (
    <div className="space-y-6">
      <CloudCard shape="cloud" className="p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={CLOUD_SPRING}
            className="shrink-0"
          >
            {artist?.imageUrl ? (
              <img
                src={artist.imageUrl}
                alt={artist.name}
                referrerPolicy="no-referrer"
                className="w-36 h-36 sm:w-44 sm:h-44 object-cover rounded-full border-2 border-white shadow-lg"
              />
            ) : (
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-gradient-to-br from-[#D4F0FF] to-[#87CEEB]/70 text-[#17669B] flex items-center justify-center border-2 border-white shadow-lg">
                <UserCheck className="w-14 h-14" />
              </div>
            )}
          </motion.div>

          <div className="flex-1 min-w-0 text-center sm:text-left">
            <div className="text-xs font-semibold text-[#2C92D5] mb-1">
              Artist Sanctuary
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F2942] leading-tight">
              {artist?.name || 'Artist'}
            </h1>
            <div className="text-xs sm:text-sm text-[#4E6F8E] mt-2">
              {artist?.followers
                ? `${artist.followers.toLocaleString()} followers`
                : `${topTracks.length} tracks`}
              {artist?.genres && artist.genres.length > 0 && (
                <>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="capitalize">{artist.genres.join(', ')}</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mt-5">
              <CloudButton
                size="md"
                variant="primary"
                disabled={topTracks.length === 0}
                onClick={() => onPlayAll(topTracks, false)}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play Popular</span>
              </CloudButton>

              <CloudButton
                size="md"
                variant="soft"
                disabled={topTracks.length === 0}
                onClick={() => onPlayAll(topTracks, true)}
              >
                <Shuffle className="w-4 h-4 text-[#2484C4]" />
                <span>Shuffle</span>
              </CloudButton>
            </div>
          </div>
        </div>
      </CloudCard>

      <section>
        <h2 className="font-display text-xl font-semibold text-[#0F2942] mb-3 px-1">
          Popular Tracks
        </h2>
        <TrackListTable
          tracks={topTracks}
          currentTrackId={currentTrackId}
          isPlaying={isPlaying}
          likedIds={likedIds}
          customPlaylists={customPlaylists}
          emptyText="No top tracks found for this artist."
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
      </section>

      {albums.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-semibold text-[#0F2942] mb-3 px-1">
            Albums &amp; Singles
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-5">
            {albums.map((alb, idx) => (
              <CloudCard
                key={alb.id}
                interactive
                staggerDelay={idx * 0.03}
                onClick={() => onOpenAlbum(alb.id)}
                className="p-4 flex flex-col gap-3"
              >
                <div className="aspect-square w-full overflow-hidden rounded-2xl border border-white bg-[#E3F4FF]">
                  {alb.imageUrl ? (
                    <img
                      src={alb.imageUrl}
                      alt={alb.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#2484C4]">
                      <Disc3 className="w-10 h-10" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-semibold text-[#0F2942] truncate">
                    {alb.name}
                  </div>
                  <div className="text-xs text-[#527494] mt-0.5">
                    {alb.ownerName} · {alb.trackCount} tracks
                  </div>
                </div>
              </CloudCard>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
