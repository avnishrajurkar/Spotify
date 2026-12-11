import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  Heart,
  ListEnd,
  ListPlus,
  Mic2,
  Music,
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CustomPlaylist, SpotifyTrack } from '../types/nimbus';
import {
  CLOUD_SPRING,
  CloudCard,
  EqualizerWave,
} from './cloud/CloudPrimitives';

interface TrackListTableProps {
  tracks: SpotifyTrack[];
  currentTrackId?: string | null;
  isPlaying: boolean;
  likedIds: Set<string>;
  customPlaylists: CustomPlaylist[];
  emptyText: string;
  onPlayTrack: (track: SpotifyTrack, queue: SpotifyTrack[]) => void;
  onTogglePlay?: () => void;
  onToggleLike: (track: SpotifyTrack) => void;
  onAddToQueue: (track: SpotifyTrack) => void;
  onPlayNext?: (track: SpotifyTrack) => void;
  onOpenLyricsForTrack: (track: SpotifyTrack) => void;
  onAddToPlaylist: (playlistId: string, track: SpotifyTrack) => void;
  onCreatePlaylistWithTrack?: (name: string, track: SpotifyTrack) => void;
  onSelectArtist?: (artistName: string, artistId?: string) => void;
  onRemoveTrack?: (track: SpotifyTrack, index: number) => void;
  removeTrackLabel?: string;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const TrackListTable: React.FC<TrackListTableProps> = ({
  tracks,
  currentTrackId,
  isPlaying,
  likedIds,
  customPlaylists,
  emptyText,
  onPlayTrack,
  onTogglePlay,
  onToggleLike,
  onAddToQueue,
  onPlayNext,
  onOpenLyricsForTrack,
  onAddToPlaylist,
  onCreatePlaylistWithTrack,
  onSelectArtist,
  onRemoveTrack,
  removeTrackLabel = 'Remove from playlist',
}) => {
  const [menuState, setMenuState] = useState<{
    rowKey: string;
    track: SpotifyTrack;
    top: number;
    left: number;
  } | null>(null);
  const [newPlName, setNewPlName] = useState('');

  useEffect(() => {
    if (!menuState) return;
    const onClose = () => setMenuState(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuState(null);
    };
    window.addEventListener('click', onClose);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onClose, true);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('click', onClose);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onClose, true);
      window.removeEventListener('resize', onClose);
    };
  }, [menuState]);

  if (tracks.length === 0) {
    return (
      <CloudCard className="p-10 text-center text-sm text-[#4E6F8E]">
        {emptyText}
      </CloudCard>
    );
  }

  return (
    <CloudCard className="p-3 sm:p-6">
      <div className="grid grid-cols-[32px_1fr_auto] sm:grid-cols-[36px_1.6fr_0.9fr_160px] gap-3 px-3 pb-3 mb-2 border-b border-white/80 text-xs font-semibold text-[#527494]">
        <span className="text-center">#</span>
        <span>Title &amp; Creator</span>
        <span className="hidden sm:block">Source / Album</span>
        <span className="flex items-center justify-end gap-1">
          <Clock className="w-3.5 h-3.5" />
        </span>
      </div>

      <div className="space-y-1">
        {tracks.map((track, idx) => {
          const isCurrent = currentTrackId === track.id;
          const liked = likedIds.has(track.id);
          const rowKey = `${track.id}_${idx}`;
          const menuOpen = menuState?.rowKey === rowKey;

          return (
            <motion.div
              key={rowKey}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                ...CLOUD_SPRING,
                delay: Math.min(idx * 0.02, 0.24),
              }}
              whileHover={{ x: 3 }}
              whileTap={{ scale: 0.992 }}
              onClick={() => {
                if (isCurrent && onTogglePlay) {
                  onTogglePlay();
                } else {
                  onPlayTrack(track, tracks);
                }
              }}
              className={`relative group grid grid-cols-[32px_1fr_auto] sm:grid-cols-[36px_1.6fr_0.9fr_160px] items-center gap-3 px-3 py-2.5 rounded-2xl cursor-pointer transition-colors ${
                isCurrent
                  ? 'bg-[#E2F4FF] border border-white shadow-sm'
                  : 'hover:bg-white/80 border border-transparent hover:border-white/90'
              }`}
            >
              <div className="flex items-center justify-center text-xs font-mono-tabular text-[#527494]">
                {isCurrent && isPlaying ? (
                  <>
                    <EqualizerWave active className="group-hover:hidden" />
                    <Pause className="w-3.5 h-3.5 text-[#2C92D5] fill-current hidden group-hover:block" />
                  </>
                ) : (
                  <>
                    <span className="group-hover:hidden">{idx + 1}</span>
                    <Play className="w-3.5 h-3.5 text-[#2C92D5] fill-current hidden group-hover:block" />
                  </>
                )}
              </div>

              <div className="flex items-center gap-3 min-w-0">
                {track.albumArt ? (
                  <img
                    src={track.albumArt}
                    alt={track.album}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 object-cover rounded-xl border border-white shrink-0 shadow-xs"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-[#E1F4FF] text-[#2484C4] flex items-center justify-center border border-white shrink-0">
                    <Music className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <div
                    className={`text-sm font-semibold truncate ${
                      isCurrent ? 'text-[#17669B]' : 'text-[#0F2942]'
                    }`}
                  >
                    {track.name}
                  </div>
                  <div className="text-xs text-[#4E6F8E] truncate">
                    {onSelectArtist ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectArtist(track.artists[0] || '', track.artistIds?.[0]);
                        }}
                        className="hover:underline hover:text-[#17669B] cursor-pointer"
                      >
                        {track.artists.join(', ')}
                      </button>
                    ) : (
                      track.artists.join(', ')
                    )}
                    {track.sourceTag && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#2C92D5] font-medium">
                          {track.sourceTag}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="hidden sm:block text-xs text-[#527494] truncate">
                {track.album}
              </div>

              <div className="flex items-center justify-end gap-1">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.12 }}
                  whileTap={{ scale: 0.9 }}
                  title="View lyrics"
                  aria-label="View lyrics"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenLyricsForTrack(track);
                  }}
                  className="flex p-1.5 rounded-full hover:bg-[#D9F1FF] text-[#527494] sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <Mic2 className="w-3.5 h-3.5" />
                </motion.button>

                {onPlayNext && (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.9 }}
                    title="Play next"
                    aria-label="Play next"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayNext(track);
                    }}
                    className="hidden sm:flex p-1.5 rounded-full hover:bg-[#D9F1FF] text-[#527494] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <ListEnd className="w-3.5 h-3.5" />
                  </motion.button>
                )}

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.12 }}
                  whileTap={{ scale: 0.9 }}
                  title="Add to queue"
                  aria-label="Add to queue"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddToQueue(track);
                  }}
                  className="flex p-1.5 rounded-full hover:bg-[#D9F1FF] text-[#527494] sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.12 }}
                  whileTap={{ scale: 0.9 }}
                  title="Add to playlist"
                  aria-label="Add to playlist"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (menuOpen) {
                      setMenuState(null);
                      return;
                    }
                    const rect = e.currentTarget.getBoundingClientRect();
                    const menuWidth = 224;
                    const left = Math.max(
                      12,
                      Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth),
                    );
                    const prefersUpward = rect.bottom + 240 > window.innerHeight;
                    const top = prefersUpward
                      ? Math.max(12, rect.top - 210)
                      : rect.bottom + 8;
                    setMenuState({ rowKey, track, top, left });
                  }}
                  className="hidden sm:flex p-1.5 rounded-full hover:bg-[#D9F1FF] text-[#527494] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.18 }}
                  whileTap={{ scale: 0.8 }}
                  aria-label="Toggle favorite"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLike(track);
                  }}
                  className="p-1.5 rounded-full hover:bg-[#D9F1FF] cursor-pointer transition-colors"
                >
                  <motion.div
                    key={liked ? 'liked' : 'unliked'}
                    initial={liked ? { scale: 0.65 } : false}
                    animate={{ scale: 1 }}
                    transition={CLOUD_SPRING}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        liked
                          ? 'fill-[#2C92D5] text-[#2C92D5]'
                          : 'text-[#6686A4] opacity-75 group-hover:opacity-100'
                      }`}
                    />
                  </motion.div>
                </motion.button>

                {onRemoveTrack && (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.9 }}
                    title={removeTrackLabel}
                    aria-label={removeTrackLabel}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveTrack(track, idx);
                    }}
                    className="hidden sm:flex p-1.5 rounded-full hover:bg-[#FFE8EC] text-[#7A95B0] hover:text-[#B53D56] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </motion.button>
                )}

                <span className="text-xs font-mono-tabular text-[#527494] w-10 text-right">
                  {formatDuration(track.durationMs)}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {menuState && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -4 }}
                transition={CLOUD_SPRING}
                style={{ top: menuState.top, left: menuState.left }}
                onClick={(e) => e.stopPropagation()}
                className="fixed z-[120] w-56 cloud-surface-solid rounded-2xl p-2.5 shadow-xl border border-white space-y-1.5"
              >
                <div className="text-[11px] font-semibold text-[#527494] px-2 py-0.5">
                  Save to playlist
                </div>
                {customPlaylists.map((cpl) => (
                  <button
                    key={cpl.id}
                    type="button"
                    onClick={() => {
                      onAddToPlaylist(cpl.id, menuState.track);
                      setMenuState(null);
                    }}
                    className="w-full text-left text-xs px-2.5 py-1.5 rounded-xl hover:bg-[#E4F5FF] text-[#0F2942] truncate cursor-pointer"
                  >
                    {cpl.name}
                  </button>
                ))}
                {onCreatePlaylistWithTrack && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newPlName.trim()) return;
                      onCreatePlaylistWithTrack(newPlName.trim(), menuState.track);
                      setNewPlName('');
                      setMenuState(null);
                    }}
                    className="pt-1 border-t border-[#E4F2FC] flex items-center gap-1.5"
                  >
                    <input
                      value={newPlName}
                      onChange={(e) => setNewPlName(e.target.value)}
                      placeholder="New playlist..."
                      className="flex-1 min-w-0 text-xs px-2.5 py-1.5 rounded-xl bg-[#F2FAFF] text-[#0F2942] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-[#2C92D5] text-white cursor-pointer"
                    >
                      Add
                    </button>
                  </form>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </CloudCard>
  );
};
