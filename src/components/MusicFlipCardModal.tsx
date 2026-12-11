import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Clock3,
  Copy,
  Heart,
  Mic2,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCw,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import type {
  LyricLine,
  LyricsResult,
  RepeatMode,
  SleepTimerMode,
  SpotifyTrack,
} from '../types/nimbus';
import { CLOUD_SPRING, CloudButton } from './cloud/CloudPrimitives';

interface MusicFlipCardModalProps {
  open: boolean;
  onClose: () => void;
  track: SpotifyTrack | null;
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackRate: number;
  sleepTimer: SleepTimerMode;
  sleepRemainingSec: number | null;
  isLiked: boolean;
  lyrics: LyricsResult | null;
  lyricsLoading: boolean;
  playbackSourceLabel: string;
  onTogglePlay: () => void;
  onSkipPrev: () => void;
  onSkipNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSeek: (ms: number) => void;
  onChangePlaybackRate: (rate: number) => void;
  onChangeSleepTimer: (mode: SleepTimerMode) => void;
  onToggleLike: (track: SpotifyTrack) => void;
  onSelectArtist: (artistName: string, artistId?: string) => void;
  onShareTrack: (track: SpotifyTrack) => void;
}

const SPEED_OPTIONS = [
  { rate: 0.85, label: '0.85x', title: 'Slowed reverb pace' },
  { rate: 0.92, label: '0.92x', title: 'Dreamy drift' },
  { rate: 1, label: '1x', title: 'Original tempo' },
  { rate: 1.15, label: '1.15x', title: 'Upbeat sky' },
  { rate: 1.25, label: '1.25x', title: 'Sped up' },
];
const SLEEP_OPTIONS: Array<{ id: SleepTimerMode; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: '15', label: '15m' },
  { id: '30', label: '30m' },
  { id: '45', label: '45m' },
  { id: 'end', label: 'End of song' },
];

function formatClock(ms: number): string {
  const secTotal = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(secTotal / 60);
  const s = secTotal % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseSyncedLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\]\s*(.*)/;
  for (const raw of lrc.split('\n')) {
    const m = regex.exec(raw.trim());
    if (!m) continue;
    const min = Number(m[1]);
    const sec = Number(m[2]);
    const msPart = m[3] ? Number(m[3].padEnd(3, '0')) : 0;
    const text = m[4].trim();
    if (text) {
      lines.push({ timeMs: min * 60000 + sec * 1000 + msPart, text });
    }
  }
  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

export const MusicFlipCardModal: React.FC<MusicFlipCardModalProps> = ({
  open,
  onClose,
  track,
  isPlaying,
  progressMs,
  durationMs,
  shuffle,
  repeatMode,
  playbackRate,
  sleepTimer,
  sleepRemainingSec,
  isLiked,
  lyrics,
  lyricsLoading,
  playbackSourceLabel,
  onTogglePlay,
  onSkipPrev,
  onSkipNext,
  onToggleShuffle,
  onCycleRepeat,
  onSeek,
  onChangePlaybackRate,
  onChangeSleepTimer,
  onToggleLike,
  onSelectArtist,
  onShareTrack,
}) => {
  const prefersReduced = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedLyrics, setCopiedLyrics] = useState(false);
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, glareX: 50, glareY: 50 });
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      setFlipped(false);
      setShowSleepMenu(false);
      setCopiedLyrics(false);
      setTilt({ rx: 0, ry: 0, glareX: 50, glareY: 50 });
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const syncedLines = useMemo(() => {
    if (!lyrics?.syncedLyrics) return [];
    return parseSyncedLrc(lyrics.syncedLyrics);
  }, [lyrics?.syncedLyrics]);

  const activeLineIndex = useMemo(() => {
    if (syncedLines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < syncedLines.length; i++) {
      if (progressMs >= syncedLines[i].timeMs - 150) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [syncedLines, progressMs]);

  useEffect(() => {
    if (flipped && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [flipped, activeLineIndex]);

  const copyableLyricsText = useMemo(() => {
    if (syncedLines.length > 0) {
      return syncedLines.map((l) => l.text).join('\n');
    }
    return lyrics?.plainLyrics?.trim() || '';
  }, [syncedLines, lyrics?.plainLyrics]);

  if (!track || typeof document === 'undefined') return null;

  const safeDuration = Math.max(1000, durationMs || track.durationMs || 180000);
  const progressPct = Math.min(100, Math.max(0, (progressMs / safeDuration) * 100));

  const handleCoverMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (flipped || prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    setTilt({
      rx: (0.5 - ny) * 14,
      ry: (nx - 0.5) * 14,
      glareX: nx * 100,
      glareY: ny * 100,
    });
  };

  const resetCoverTilt = () => {
    setTilt({ rx: 0, ry: 0, glareX: 50, glareY: 50 });
  };

  const modalContent = (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Music Card: ${track.name}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 sm:p-6 bg-[#5BB4E6]/40 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.94 }}
            transition={CLOUD_SPRING}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[460px] max-h-[92vh] overflow-y-auto cloud-surface-solid cloud-silhouette p-6 sm:p-8 text-[#0F2942]"
          >
            {/* Header row */}
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#2C92D5]">
                  {playbackSourceLabel}
                </div>
                <div className="text-xs text-[#4E6F8E] truncate">
                  {track.album}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <CloudButton
                  shape="orb"
                  size="sm"
                  variant={flipped ? 'primary' : 'soft'}
                  title={flipped ? 'Show Album Cover' : 'Flip for Lyrics'}
                  aria-label={flipped ? 'Show Album Cover' : 'Flip for Lyrics'}
                  onClick={() => setFlipped((f) => !f)}
                >
                  <Mic2 className="w-3.5 h-3.5" />
                </CloudButton>

                <CloudButton
                  shape="orb"
                  size="sm"
                  variant="soft"
                  aria-label="Close music card"
                  onClick={onClose}
                >
                  <X className="w-4 h-4" />
                </CloudButton>
              </div>
            </div>

            {/* TOP: 3D FLIP PICTURE <-> LYRICS CARD WITH AURORA HALO & POINTER TILT */}
            <div
              className="relative perspective-1200 w-full aspect-square max-h-[340px] mx-auto mb-5"
              onMouseMove={handleCoverMove}
              onMouseLeave={resetCoverTilt}
            >
              {/* Animated aurora halo behind cover */}
              <motion.div
                aria-hidden="true"
                animate={
                  isPlaying && !prefersReduced
                    ? {
                        scale: [0.96, 1.06, 0.96],
                        opacity: [0.45, 0.78, 0.45],
                      }
                    : { scale: 0.95, opacity: 0.25 }
                }
                transition={
                  isPlaying && !prefersReduced
                    ? { repeat: Infinity, duration: 2.8, ease: 'easeInOut' }
                    : { duration: 0.3 }
                }
                className="pointer-events-none absolute -inset-3 rounded-[44px] bg-gradient-to-tr from-[#7CCCF2]/60 via-[#B8E8FF]/55 to-[#3EA2E3]/50 blur-xl"
              />

              <motion.div
                animate={{
                  rotateY: flipped ? 180 : tilt.ry,
                  rotateX: flipped ? 0 : tilt.rx,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 240,
                  damping: 22,
                  mass: 0.9,
                }}
                className="relative w-full h-full preserve-3d cursor-pointer"
                onClick={() => {
                  resetCoverTilt();
                  setFlipped((f) => !f);
                }}
              >
                {/* FRONT FACE: MUSIC PICTURE */}
                <div className="absolute inset-0 backface-hidden rounded-[36px] overflow-hidden border-2 border-white shadow-[0_18px_40px_-14px_rgba(35,126,192,0.42)] bg-gradient-to-br from-[#DAF2FF] to-[#B6E5FF] group">
                  {track.albumArt ? (
                    <motion.img
                      src={track.albumArt}
                      alt={track.album}
                      referrerPolicy="no-referrer"
                      animate={
                        isPlaying && !prefersReduced
                          ? { scale: [1, 1.03, 1] }
                          : { scale: 1 }
                      }
                      transition={
                        isPlaying && !prefersReduced
                          ? { repeat: Infinity, duration: 5, ease: 'easeInOut' }
                          : { duration: 0.3 }
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#2484C4]">
                      <Music className="w-20 h-20" />
                    </div>
                  )}

                  {/* Specular sky glare following cursor */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    style={{
                      background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 60%)`,
                    }}
                  />

                  {/* Subtle floating flip cue */}
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-white/88 backdrop-blur-md border border-white text-[11px] font-semibold text-[#114A76] shadow-sm flex items-center gap-1.5 whitespace-nowrap">
                    <RotateCw className="w-3 h-3 text-[#2C92D5]" />
                    <span>Click cover to flip for lyrics</span>
                  </div>
                </div>

                {/* BACK FACE: SYNCED LYRICS */}
                <div
                  style={{ transform: 'rotateY(180deg)' }}
                  className="absolute inset-0 backface-hidden rounded-[36px] border-2 border-white bg-gradient-to-b from-[#F8FCFF] to-[#E5F6FF] shadow-[0_18px_40px_-14px_rgba(35,126,192,0.35)] p-5 flex flex-col"
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#D2EEFF]">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17669B]">
                      <Mic2 className="w-3.5 h-3.5" />
                      <span>
                        {syncedLines.length > 0 ? 'Synced Lyrics' : 'Lyrics'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {copyableLyricsText && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void navigator.clipboard
                              ?.writeText(copyableLyricsText)
                              .catch(() => {});
                            setCopiedLyrics(true);
                            window.setTimeout(() => setCopiedLyrics(false), 1800);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 hover:bg-white border border-[#CFEAFF] text-[11px] font-semibold text-[#17669B] cursor-pointer transition-colors"
                          title="Copy lyrics to clipboard"
                        >
                          {copiedLyrics ? (
                            <Check className="w-3 h-3 text-[#2C92D5]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedLyrics ? 'Copied' : 'Copy'}</span>
                        </button>
                      )}
                      <span className="text-[11px] font-medium text-[#527494] flex items-center gap-1">
                        <RotateCw className="w-3 h-3" />
                        Tap to flip
                      </span>
                    </div>
                  </div>

                  <div
                    className="flex-1 overflow-y-auto pr-1 space-y-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {lyricsLoading ? (
                      <div className="h-full flex items-center justify-center text-xs text-[#4E6F8E]">
                        Loading lyrics from the sky...
                      </div>
                    ) : syncedLines.length > 0 ? (
                      syncedLines.map((line, i) => {
                        const isActive = i === activeLineIndex;
                        return (
                          <button
                            key={`${line.timeMs}_${i}`}
                            ref={isActive ? activeLineRef : undefined}
                            type="button"
                            onClick={() => onSeek(line.timeMs)}
                            className={`w-full text-left px-3 py-1.5 rounded-2xl transition-colors cursor-pointer font-display ${
                              isActive
                                ? 'text-base sm:text-lg font-bold text-[#0F2942] bg-white shadow-xs'
                                : 'text-sm text-[#365B7D] hover:bg-white/60'
                            }`}
                          >
                            {line.text}
                          </button>
                        );
                      })
                    ) : lyrics?.plainLyrics ? (
                      <div className="whitespace-pre-line font-display text-sm leading-relaxed text-[#1B3E5E]">
                        {lyrics.plainLyrics}
                      </div>
                    ) : (
                      <div
                        onClick={() => setFlipped(false)}
                        className="h-full flex flex-col items-center justify-center text-center px-4 text-xs text-[#4E6F8E] cursor-pointer"
                      >
                        No lyrics found for this track yet. Tap anywhere to flip back to cover.
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Track Title, Artist Links, Like */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F2942] truncate">
                  {track.name}
                </h2>
                <div className="flex flex-wrap items-center gap-x-1.5 text-sm text-[#4E6F8E] mt-0.5">
                  {track.artists.map((artistName, i) => (
                    <React.Fragment key={`${artistName}_${i}`}>
                      {i > 0 && <span>,</span>}
                      <button
                        type="button"
                        onClick={() => {
                          onSelectArtist(artistName, track.artistIds?.[i]);
                          onClose();
                        }}
                        className="hover:text-[#17669B] hover:underline cursor-pointer truncate font-medium"
                      >
                        {artistName}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <CloudButton
                shape="orb"
                size="sm"
                variant="soft"
                aria-label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                onClick={() => onToggleLike(track)}
              >
                <motion.span
                  key={isLiked ? 'liked' : 'unliked'}
                  initial={{ scale: 0.72 }}
                  animate={{ scale: 1 }}
                  transition={CLOUD_SPRING}
                  className="inline-flex"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isLiked ? 'fill-[#2C92D5] text-[#2C92D5]' : 'text-[#4E6F8E]'
                    }`}
                  />
                </motion.span>
              </CloudButton>
            </div>

            {/* Progress Scrubber */}
            <div className="space-y-1.5 mb-4">
              <div className="relative h-4 flex items-center">
                <div className="w-full h-2 bg-[#DCF2FF] rounded-full overflow-hidden border border-white">
                  <div
                    className="h-full bg-gradient-to-r from-[#64BAE8] to-[#237EC0] rounded-full transition-all duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  aria-label="Seek track"
                  min={0}
                  max={safeDuration}
                  value={Math.min(progressMs, safeDuration)}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono-tabular text-[#527494]">
                <span>{formatClock(progressMs)}</span>
                <span>{formatClock(safeDuration)}</span>
              </div>
            </div>

            {/* Primary Transport Controls */}
            <div className="flex items-center justify-center gap-3 mb-5">
              <CloudButton
                shape="orb"
                size="sm"
                variant={shuffle ? 'primary' : 'ghost'}
                aria-label="Shuffle"
                onClick={onToggleShuffle}
              >
                <Shuffle className="w-4 h-4" />
              </CloudButton>

              <CloudButton
                shape="orb"
                size="md"
                variant="soft"
                aria-label="Previous"
                onClick={onSkipPrev}
              >
                <SkipBack className="w-4.5 h-4.5" />
              </CloudButton>

              <CloudButton
                shape="orb"
                size="lg"
                variant="primary"
                aria-label={isPlaying ? 'Pause' : 'Play'}
                onClick={onTogglePlay}
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </CloudButton>

              <CloudButton
                shape="orb"
                size="md"
                variant="soft"
                aria-label="Next"
                onClick={onSkipNext}
              >
                <SkipForward className="w-4.5 h-4.5" />
              </CloudButton>

              <CloudButton
                shape="orb"
                size="sm"
                variant={repeatMode !== 'off' ? 'primary' : 'ghost'}
                aria-label={`Repeat: ${repeatMode}`}
                onClick={onCycleRepeat}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="w-4 h-4" />
                ) : (
                  <Repeat className="w-4 h-4" />
                )}
              </CloudButton>
            </div>

            {/* Extra Spotify Controls: Vibe Tempo, Sleep Timer, Share */}
            <div className="relative pt-3 border-t border-[#E3F3FF] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-0.5 bg-[#EBF7FF] p-1 rounded-full">
                {SPEED_OPTIONS.map((opt) => (
                  <button
                    key={opt.rate}
                    type="button"
                    title={opt.title}
                    onClick={() => onChangePlaybackRate(opt.rate)}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      playbackRate === opt.rate
                        ? 'bg-[#2C92D5] text-white'
                        : 'text-[#365B7D] hover:text-[#0F2942]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <CloudButton
                  size="sm"
                  variant={sleepTimer !== 'off' ? 'primary' : 'soft'}
                  onClick={() => setShowSleepMenu((s) => !s)}
                >
                  <Clock3 className="w-3.5 h-3.5" />
                  <span>
                    {sleepTimer === 'off'
                      ? 'Sleep'
                      : sleepTimer === 'end'
                        ? 'End of song'
                        : sleepRemainingSec !== null
                          ? `${Math.ceil(sleepRemainingSec / 60)}m`
                          : `${sleepTimer}m`}
                  </span>
                </CloudButton>

                <CloudButton
                  shape="orb"
                  size="sm"
                  variant="soft"
                  aria-label="Share song"
                  title="Copy song link"
                  onClick={() => {
                    onShareTrack(track);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                  }}
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-[#2C92D5]" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5" />
                  )}
                </CloudButton>
              </div>

              {showSleepMenu && (
                <div className="w-full mt-2 p-2 rounded-2xl bg-[#F0F9FF] border border-white flex flex-wrap items-center justify-end gap-1.5">
                  {SLEEP_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onChangeSleepTimer(opt.id);
                        setShowSleepMenu(false);
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                        sleepTimer === opt.id
                          ? 'bg-[#2C92D5] text-white'
                          : 'bg-white text-[#17669B] hover:bg-[#DDF2FF]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
};
