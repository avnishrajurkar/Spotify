import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Cloud,
  Edit3,
  ListPlus,
  Pin,
  Play,
  Search,
  Share2,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { CustomPlaylist, SpotifyTrack } from '../types/nimbus';
import {
  CLOUD_SPRING,
  CloudButton,
  CloudCard,
  CloudInput,
} from '../components/cloud/CloudPrimitives';
import { TrackListTable } from '../components/TrackListTable';

interface PlaylistDetailPageProps {
  id: string;
  title: string;
  subtitle: string;
  owner: string;
  imageUrl?: string;
  tracks: SpotifyTrack[];
  loading?: boolean;
  source: 'featured' | 'imported' | 'custom' | 'starter' | 'spotify' | 'external';
  isPinned?: boolean;
  shareUrl?: string;
  currentTrackId?: string | null;
  isPlaying: boolean;
  likedIds: Set<string>;
  customPlaylists: CustomPlaylist[];
  onPlayAll: (tracks: SpotifyTrack[], shuffled: boolean) => void;
  onAddAllToQueue: (tracks: SpotifyTrack[]) => void;
  onTogglePin?: () => void;
  onRenamePlaylist?: (newName: string) => void;
  onRemoveTrackFromPlaylist?: (track: SpotifyTrack) => void;
  onRemovePlaylist?: () => void;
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

function formatTotalDuration(tracks: SpotifyTrack[]): string {
  const totalMin = Math.round(
    tracks.reduce((sum, t) => sum + (t.durationMs || 180000), 0) / 60000,
  );
  if (totalMin < 60) return `${totalMin} min`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${hrs} hr ${mins} min`;
}

export const PlaylistDetailPage: React.FC<PlaylistDetailPageProps> = ({
  id,
  title,
  subtitle,
  owner,
  imageUrl,
  tracks,
  loading = false,
  source,
  isPinned = false,
  shareUrl,
  currentTrackId,
  isPlaying,
  likedIds,
  customPlaylists,
  onPlayAll,
  onAddAllToQueue,
  onTogglePin,
  onRenamePlaylist,
  onRemoveTrackFromPlaylist,
  onRemovePlaylist,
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
  const [filterText, setFilterText] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    setEditingTitle(false);
    setDraftTitle(title);
  }, [id, title]);

  const filteredTracks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.artists.some((a) => a.toLowerCase().includes(q)) ||
        t.album.toLowerCase().includes(q),
    );
  }, [tracks, filterText]);

  const collageArt = useMemo(() => {
    if (imageUrl) return [];
    const uniqueArts: string[] = [];
    for (const t of tracks) {
      if (t.albumArt && !uniqueArts.includes(t.albumArt)) {
        uniqueArts.push(t.albumArt);
        if (uniqueArts.length === 4) break;
      }
    }
    return uniqueArts;
  }, [imageUrl, tracks]);

  const handleCopyShare = () => {
    const fallbackUrl =
      shareUrl ||
      (source === 'spotify'
        ? `https://open.spotify.com/playlist/${id}`
        : `${title} · ${tracks.length} songs on Nimbus`);
    void navigator.clipboard?.writeText(fallbackUrl).catch(() => {});
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 1800);
  };

  const commitRename = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftTitle.trim();
    if (cleaned && onRenamePlaylist) {
      onRenamePlaylist(cleaned);
    }
    setEditingTitle(false);
  };

  return (
    <div className="space-y-6">
      <CloudCard shape="cloud" className="p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={CLOUD_SPRING}
            whileHover={{ scale: 1.03, y: -2 }}
            className="shrink-0"
          >
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-40 h-40 sm:w-44 sm:h-44 object-cover rounded-3xl border border-white shadow-lg"
              />
            ) : collageArt.length >= 4 ? (
              <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-3xl overflow-hidden grid grid-cols-2 grid-rows-2 border border-white shadow-lg bg-[#D4F0FF]">
                {collageArt.map((art, i) => (
                  <img
                    key={`${art}_${i}`}
                    src={art}
                    alt={title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ))}
              </div>
            ) : collageArt.length > 0 ? (
              <img
                src={collageArt[0]}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-40 h-40 sm:w-44 sm:h-44 object-cover rounded-3xl border border-white shadow-lg"
              />
            ) : (
              <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-3xl bg-gradient-to-br from-[#D4F0FF] to-[#87CEEB]/70 text-[#17669B] flex items-center justify-center border border-white shadow-lg">
                <Cloud className="w-16 h-16" />
              </div>
            )}
          </motion.div>

          <div className="flex-1 min-w-0 text-center sm:text-left">
            <div className="text-xs font-semibold text-[#2C92D5] mb-1">
              {subtitle}
            </div>

            {editingTitle && source === 'custom' && onRenamePlaylist ? (
              <form
                onSubmit={commitRename}
                className="flex items-center justify-center sm:justify-start gap-2 my-1"
              >
                <CloudInput
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Playlist name..."
                  containerClassName="max-w-xs"
                />
                <CloudButton type="submit" size="sm" variant="primary">
                  <Check className="w-3.5 h-3.5" />
                  <span>Save</span>
                </CloudButton>
                <CloudButton
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDraftTitle(title);
                    setEditingTitle(false);
                  }}
                >
                  <X className="w-3.5 h-3.5" />
                </CloudButton>
              </form>
            ) : (
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F2942] leading-tight">
                  {title}
                </h1>
                {source === 'custom' && onRenamePlaylist && (
                  <CloudButton
                    shape="orb"
                    size="sm"
                    variant="ghost"
                    aria-label="Rename playlist"
                    title="Rename playlist"
                    onClick={() => {
                      setDraftTitle(title);
                      setEditingTitle(true);
                    }}
                  >
                    <Edit3 className="w-4 h-4 text-[#4E6F8E]" />
                  </CloudButton>
                )}
              </div>
            )}

            <div className="text-xs sm:text-sm text-[#4E6F8E] mt-2">
              <span>{owner}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-tabular">{tracks.length}</span> songs
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>{formatTotalDuration(tracks)}</span>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mt-5">
              <CloudButton
                size="md"
                variant="primary"
                disabled={tracks.length === 0}
                onClick={() => onPlayAll(tracks, false)}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play All</span>
              </CloudButton>

              <CloudButton
                size="md"
                variant="soft"
                disabled={tracks.length === 0}
                onClick={() => onPlayAll(tracks, true)}
              >
                <Shuffle className="w-4 h-4 text-[#2484C4]" />
                <span>Shuffle Play</span>
              </CloudButton>

              <CloudButton
                size="md"
                variant="soft"
                disabled={tracks.length === 0}
                onClick={() => onAddAllToQueue(tracks)}
              >
                <ListPlus className="w-4 h-4 text-[#2484C4]" />
                <span>Queue All</span>
              </CloudButton>

              {onTogglePin && (
                <CloudButton
                  size="md"
                  variant={isPinned ? 'primary' : 'soft'}
                  onClick={onTogglePin}
                >
                  <Pin
                    className={`w-4 h-4 ${isPinned ? 'fill-current' : 'text-[#2484C4]'}`}
                  />
                  <span>{isPinned ? 'Pinned' : 'Pin'}</span>
                </CloudButton>
              )}

              <CloudButton size="md" variant="soft" onClick={handleCopyShare}>
                {copiedShare ? (
                  <Check className="w-4 h-4 text-[#2484C4]" />
                ) : (
                  <Share2 className="w-4 h-4 text-[#2484C4]" />
                )}
                <span>{copiedShare ? 'Copied' : 'Share'}</span>
              </CloudButton>

              {(source === 'imported' || source === 'custom') && onRemovePlaylist && (
                <CloudButton size="md" variant="ghost" onClick={onRemovePlaylist}>
                  <Trash2 className="w-4 h-4" />
                  <span>Remove</span>
                </CloudButton>
              )}
            </div>
          </div>
        </div>

        {tracks.length > 5 && (
          <div className="mt-6 max-w-sm">
            <CloudInput
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              onClear={() => setFilterText('')}
              placeholder="Filter songs in this playlist..."
              icon={<Search className="w-4 h-4" />}
            />
          </div>
        )}
      </CloudCard>

      <TrackListTable
        tracks={filteredTracks}
        currentTrackId={currentTrackId}
        isPlaying={isPlaying}
        likedIds={likedIds}
        customPlaylists={customPlaylists}
        emptyText={
          loading
            ? 'Loading tracks from Spotify...'
            : filterText
              ? 'No songs in this playlist match your filter.'
              : 'This playlist has no public tracks available.'
        }
        onPlayTrack={onPlayTrack}
        onTogglePlay={onTogglePlay}
        onToggleLike={onToggleLike}
        onAddToQueue={onAddToQueue}
        onPlayNext={onPlayNext}
        onOpenLyricsForTrack={onOpenLyricsForTrack}
        onAddToPlaylist={onAddToPlaylist}
        onCreatePlaylistWithTrack={onCreatePlaylistWithTrack}
        onSelectArtist={onSelectArtist}
        onRemoveTrack={
          source === 'custom' && onRemoveTrackFromPlaylist
            ? (track) => onRemoveTrackFromPlaylist(track)
            : undefined
        }
        removeTrackLabel="Remove from custom playlist"
      />
    </div>
  );
};
