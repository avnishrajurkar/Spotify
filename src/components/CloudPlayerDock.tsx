import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  Heart,
  ListMusic,
  Maximize2,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RepeatMode, SpotifyTrack } from '../types/nimbus';
import { CLOUD_SPRING, CloudButton } from './cloud/CloudPrimitives';

interface CloudPlayerDockProps {
  track: SpotifyTrack | null;
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  volume: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  isLiked: boolean;
  hasActiveAd: boolean;
  isQueueActive: boolean;
  playbackSourceLabel: string;
  onTogglePlay: () => void;
  onSkipPrev: () => void;
  onSkipNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSeek: (ms: number) => void;
  onChangeVolume: (vol: number) => void;
  onToggleLike: (track: SpotifyTrack) => void;
  onOpenQueue: () => void;
  onOpenMusicCard: () => void;
  onSelectArtist: (artistName: string, artistId?: string) => void;
  onSkipAdNow: () => void;
}

function formatTime(ms: number): string {
  const secTotal = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(secTotal / 60);
  const s = secTotal % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const BeatLinesAcrossBar: React.FC<{ active: boolean; barCount?: number }> = ({
  active,
  barCount = 46,
}) => {
  const bars = useMemo(
    () =>
      Array.from({ length: barCount }, (_, i) => {
        const waveA = Math.sin(i * 0.55) * 0.5 + 0.5;
        const waveB = Math.cos(i * 0.92) * 0.5 + 0.5;
        const peak = 28 + Math.round((waveA * 0.6 + waveB * 0.4) * 66);
        const mid = 14 + Math.round((waveB * 0.7 + waveA * 0.3) * 38);
        return {
          id: i,
          peak: `${peak}%`,
          mid: `${mid}%`,
          duration: 0.72 + (i % 7) * 0.11,
          delay: (i % 11) * 0.05,
        };
      }),
    [barCount],
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-4 inset-y-1.5 flex items-center justify-between gap-[3px] overflow-hidden opacity-75"
    >
      {bars.map((bar) => (
        <motion.span
          key={bar.id}
          className="flex-1 max-w-[4px] rounded-full bg-gradient-to-t from-[#87CEEB]/35 via-[#2C92D5]/40 to-[#7CCCF2]/30"
          animate={
            active
              ? { height: ['12%', bar.peak, bar.mid, bar.peak, '14%'] }
              : { height: '10%' }
          }
          transition={
            active
              ? {
                  repeat: Infinity,
                  duration: bar.duration,
                  delay: bar.delay,
                  ease: 'easeInOut',
                }
              : { duration: 0.25 }
          }
        />
      ))}
    </div>
  );
};

export const CloudPlayerDock: React.FC<CloudPlayerDockProps> = ({
  track,
  isPlaying,
  progressMs,
  durationMs,
  volume,
  shuffle,
  repeatMode,
  isLiked,
  hasActiveAd,
  isQueueActive,
  playbackSourceLabel,
  onTogglePlay,
  onSkipPrev,
  onSkipNext,
  onToggleShuffle,
  onCycleRepeat,
  onSeek,
  onChangeVolume,
  onToggleLike,
  onOpenQueue,
  onOpenMusicCard,
  onSelectArtist,
  onSkipAdNow,
}) => {
  const [hovered, setHovered] = useState(false);
  const [touchPinned, setTouchPinned] = useState(false);

  const expanded = hovered || touchPinned || hasActiveAd;
  const safeDuration = Math.max(1000, durationMs || track?.durationMs || 180000);
  const progressPct = Math.min(100, Math.max(0, (progressMs / safeDuration) * 100));

  return (
    <AnimatePresence>
      {track && (
        <motion.div
          initial={{ y: 110, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 110, opacity: 0 }}
          transition={CLOUD_SPRING}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => {
            setHovered(false);
            setTouchPinned(false);
          }}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex justify-center"
        >
          <motion.div
            layout
            transition={CLOUD_SPRING}
            onClick={() => {
              if (!expanded) {
                setTouchPinned(true);
              } else {
                onOpenMusicCard();
              }
            }}
            className={`relative overflow-hidden cloud-surface-solid border-2 border-white cursor-pointer select-none ${
              expanded
                ? 'w-[min(1180px,95vw)] cloud-dock-shape px-5 py-3.5 sm:px-7 sm:py-4 shadow-[0_26px_60px_-14px_rgba(35,126,192,0.42)]'
                : 'w-auto rounded-[28px] p-2.5 shadow-[0_18px_40px_-12px_rgba(35,126,192,0.38)]'
            }`}
          >
            {/* Beat lines across the player dock */}
            <BeatLinesAcrossBar active={isPlaying} barCount={expanded ? 46 : 7} />

            {/* SHRUNK REGULAR VIEW: Cover Picture + Mini Beat Pulse */}
            {!expanded ? (
              <div
                className="relative z-10 flex items-center gap-2.5"
                title={`${track.name} — hover for controls`}
              >
                <motion.div
                  animate={isPlaying ? { scale: [1, 1.045, 1] } : { scale: 1 }}
                  transition={
                    isPlaying
                      ? { repeat: Infinity, duration: 2.6, ease: 'easeInOut' }
                      : CLOUD_SPRING
                  }
                  className="relative shrink-0"
                >
                  {isPlaying && (
                    <motion.span
                      aria-hidden="true"
                      animate={{ opacity: [0.35, 0.85, 0.35], scale: [0.95, 1.12, 0.95] }}
                      transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
                      className="pointer-events-none absolute -inset-1 rounded-2xl bg-[#64BAE8]/45 blur-md"
                    />
                  )}
                  {track.albumArt ? (
                    <img
                      src={track.albumArt}
                      alt={track.album}
                      referrerPolicy="no-referrer"
                      className="relative w-13 h-13 object-cover rounded-2xl border-2 border-white shadow-sm"
                    />
                  ) : (
                    <div className="relative w-13 h-13 rounded-2xl bg-gradient-to-br from-[#D4F0FF] to-[#87CEEB]/70 text-[#1E6FA3] flex items-center justify-center border-2 border-white shadow-sm">
                      <Music className="w-6 h-6" />
                    </div>
                  )}
                </motion.div>

                {/* Live compact beat lines beside the cover */}
                <div className="flex items-end gap-[3px] h-6 pr-1" aria-hidden="true">
                  {[0.2, 0.7, 0.45, 0.9, 0.35].map((seed, idx) => (
                    <motion.span
                      key={idx}
                      className="w-[3px] rounded-full bg-[#2C92D5]"
                      animate={
                        isPlaying
                          ? {
                              height: [
                                `${22 + seed * 20}%`,
                                `${68 + seed * 32}%`,
                                `${30 + seed * 25}%`,
                              ],
                            }
                          : { height: '24%' }
                      }
                      transition={
                        isPlaying
                          ? {
                              repeat: Infinity,
                              duration: 0.75 + idx * 0.12,
                              ease: 'easeInOut',
                            }
                          : { duration: 0.2 }
                      }
                    />
                  ))}
                </div>
              </div>
            ) : (
              /* HOVER-EXPANDED VIEW: COMPLETE CONTROLS + BEAT LINES ACROSS BAR */
              <div className="relative z-10">
                <AnimatePresence>
                  {hasActiveAd && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={CLOUD_SPRING}
                      onClick={(e) => e.stopPropagation()}
                      className="mb-2.5 px-4 py-2 rounded-full bg-[#E5F6FF]/95 border border-white flex items-center justify-between gap-3 cursor-default"
                    >
                      <div className="flex items-center gap-2 text-xs font-medium text-[#114A76]">
                        <ShieldCheck className="w-4 h-4 text-[#2484C4] shrink-0" />
                        <span>
                          Ad detected — Nimbus Ad-Shield is bridging with gentle chords
                        </span>
                      </div>
                      <CloudButton variant="primary" size="sm" onClick={onSkipAdNow}>
                        <SkipForward className="w-3.5 h-3.5" />
                        <span>Skip Ad Now</span>
                      </CloudButton>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex flex-col md:flex-row items-center gap-3 md:gap-5">
                  {/* Left: Cover + Title/Artist + Like */}
                  <div className="flex items-center gap-3 w-full md:w-[30%] min-w-0">
                    <div className="shrink-0 relative">
                      {track.albumArt ? (
                        <img
                          src={track.albumArt}
                          alt={track.album}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 object-cover rounded-2xl border-2 border-white shadow-sm"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#D4F0FF] to-[#87CEEB]/60 text-[#1E6FA3] flex items-center justify-center border-2 border-white shadow-sm">
                          <Music className="w-5 h-5" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 bg-white/75 backdrop-blur-xs rounded-2xl px-2.5 py-1 border border-white/80">
                      <div className="font-display text-sm font-semibold text-[#0F2942] truncate">
                        {track.name}
                      </div>
                      <div className="text-xs text-[#4E6F8E] truncate">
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
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        {playbackSourceLabel}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <CloudButton
                        shape="orb"
                        size="sm"
                        variant="soft"
                        aria-label={isLiked ? 'Remove from liked tracks' : 'Like track'}
                        onClick={() => onToggleLike(track)}
                      >
                        <motion.span
                          key={isLiked ? 'liked' : 'unliked'}
                          initial={{ scale: 0.7 }}
                          animate={{ scale: 1 }}
                          transition={CLOUD_SPRING}
                          className="inline-flex"
                        >
                          <Heart
                            className={`w-4 h-4 transition-colors ${
                              isLiked ? 'fill-[#2C92D5] text-[#2C92D5]' : 'text-[#4E6F8E]'
                            }`}
                          />
                        </motion.span>
                      </CloudButton>

                      <CloudButton
                        shape="orb"
                        size="sm"
                        variant="soft"
                        className="md:hidden"
                        aria-label="Open Music Card"
                        onClick={onOpenMusicCard}
                      >
                        <Maximize2 className="w-4 h-4" />
                      </CloudButton>

                      {touchPinned && (
                        <CloudButton
                          shape="orb"
                          size="sm"
                          variant="ghost"
                          className="md:hidden"
                          aria-label="Shrink player"
                          onClick={() => setTouchPinned(false)}
                        >
                          <ChevronDown className="w-4 h-4" />
                        </CloudButton>
                      )}
                    </div>
                  </div>

                  {/* Center: Full Transport Controls + Timeline Scrubber */}
                  <div
                    className="flex-1 w-full flex flex-col items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-2">
                      <CloudButton
                        shape="orb"
                        size="sm"
                        variant={shuffle ? 'primary' : 'soft'}
                        aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
                        title="Shuffle"
                        onClick={onToggleShuffle}
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                      </CloudButton>

                      <CloudButton
                        shape="orb"
                        size="sm"
                        variant="soft"
                        aria-label="Previous track"
                        onClick={onSkipPrev}
                      >
                        <SkipBack className="w-4 h-4" />
                      </CloudButton>

                      <CloudButton
                        shape="orb"
                        size="md"
                        variant="primary"
                        aria-label={isPlaying ? 'Pause' : 'Play'}
                        onClick={onTogglePlay}
                      >
                        {isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </CloudButton>

                      <CloudButton
                        shape="orb"
                        size="sm"
                        variant="soft"
                        aria-label="Next track"
                        onClick={onSkipNext}
                      >
                        <SkipForward className="w-4 h-4" />
                      </CloudButton>

                      <CloudButton
                        shape="orb"
                        size="sm"
                        variant={repeatMode !== 'off' ? 'primary' : 'soft'}
                        aria-label={`Repeat mode: ${repeatMode}`}
                        title={`Repeat: ${repeatMode}`}
                        onClick={onCycleRepeat}
                      >
                        {repeatMode === 'one' ? (
                          <Repeat1 className="w-3.5 h-3.5" />
                        ) : (
                          <Repeat className="w-3.5 h-3.5" />
                        )}
                      </CloudButton>
                    </div>

                    <div className="w-full flex items-center gap-2.5 max-w-xl bg-white/75 backdrop-blur-xs rounded-full px-3 py-1 border border-white/85">
                      <span className="text-[11px] font-mono-tabular text-[#547594] w-10 text-right shrink-0">
                        {formatTime(progressMs)}
                      </span>

                      <div className="relative flex-1 h-4 flex items-center">
                        <div className="w-full h-2 bg-[#DCF2FF] rounded-full overflow-hidden border border-white">
                          <div
                            className="h-full bg-gradient-to-r from-[#64BAE8] to-[#237EC0] rounded-full transition-all duration-150"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <input
                          type="range"
                          aria-label="Track progress"
                          min={0}
                          max={safeDuration}
                          value={Math.min(progressMs, safeDuration)}
                          onChange={(e) => onSeek(Number(e.target.value))}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                      </div>

                      <span className="text-[11px] font-mono-tabular text-[#547594] w-10 shrink-0">
                        {formatTime(safeDuration)}
                      </span>
                    </div>
                  </div>

                  {/* Right: Music Card Flip, Queue, Volume */}
                  <div
                    className="hidden md:flex items-center gap-2 w-[24%] justify-end shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <CloudButton
                      shape="orb"
                      size="sm"
                      variant="soft"
                      aria-label="Open Music Card & Flip Lyrics"
                      title="Open Music Card"
                      onClick={onOpenMusicCard}
                    >
                      <Maximize2 className="w-4 h-4" />
                    </CloudButton>

                    <CloudButton
                      shape="orb"
                      size="sm"
                      variant={isQueueActive ? 'primary' : 'soft'}
                      aria-label="Up Next Queue & Lyrics"
                      title="Up Next Queue"
                      onClick={onOpenQueue}
                    >
                      <ListMusic className="w-4 h-4" />
                    </CloudButton>

                    <CloudButton
                      shape="orb"
                      size="sm"
                      variant="soft"
                      aria-label={volume === 0 ? 'Unmute' : 'Mute'}
                      onClick={() => onChangeVolume(volume === 0 ? 0.75 : 0)}
                    >
                      {volume === 0 ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </CloudButton>

                    <div className="bg-white/80 rounded-full px-2.5 py-1.5 border border-white flex items-center">
                      <input
                        type="range"
                        aria-label="Playback volume"
                        min={0}
                        max={1}
                        step={0.02}
                        value={volume}
                        onChange={(e) => onChangeVolume(Number(e.target.value))}
                        className="w-20 accent-[#2C92D5] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
