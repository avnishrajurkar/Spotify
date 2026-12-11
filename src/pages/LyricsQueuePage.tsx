import React, { useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import {
  ListMusic,
  Mic2,
  Music,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type {
  LyricLine,
  LyricsResult,
  RepeatMode,
  SpotifyTrack,
} from '../types/nimbus';
import {
  CLOUD_SPRING,
  CloudButton,
  CloudCard,
  EqualizerWave,
} from '../components/cloud/CloudPrimitives';

interface LyricsQueuePageProps {
  currentTrack: SpotifyTrack | null;
  isPlaying: boolean;
  progressMs: number;
  lyrics: LyricsResult | null;
  lyricsLoading: boolean;
  queue: SpotifyTrack[];
  shuffle: boolean;
  repeatMode: RepeatMode;
  smartRadioEnabled?: boolean;
  onToggleSmartRadio?: () => void;
  onTogglePlay: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSeek: (ms: number) => void;
  onPlayTrackFromQueue: (track: SpotifyTrack) => void;
  onRemoveFromQueue: (index: number) => void;
  onClearQueue: () => void;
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

export const LyricsQueuePage: React.FC<LyricsQueuePageProps> = ({
  currentTrack,
  isPlaying,
  progressMs,
  lyrics,
  lyricsLoading,
  queue,
  shuffle,
  repeatMode,
  smartRadioEnabled = true,
  onToggleSmartRadio,
  onTogglePlay,
  onToggleShuffle,
  onCycleRepeat,
  onSeek,
  onPlayTrackFromQueue,
  onRemoveFromQueue,
  onClearQueue,
}) => {
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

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
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeLineIndex]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_0.95fr] gap-6 items-start">
      {/* Left: Now Playing + Synced Lyrics Stage */}
      <CloudCard className="p-6 sm:p-8">
        {currentTrack ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-white/80">
              <div className="flex items-center gap-4 min-w-0">
                <motion.div
                  animate={isPlaying ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                  transition={
                    isPlaying
                      ? { repeat: Infinity, duration: 3.4, ease: 'easeInOut' }
                      : CLOUD_SPRING
                  }
                  className="shrink-0"
                >
                  {currentTrack.albumArt ? (
                    <img
                      src={currentTrack.albumArt}
                      alt={currentTrack.album}
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 object-cover rounded-2xl border border-white shadow-md"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-[#E1F4FF] text-[#2484C4] flex items-center justify-center border border-white">
                      <Music className="w-8 h-8" />
                    </div>
                  )}
                </motion.div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2C92D5] mb-1">
                    <Mic2 className="w-3.5 h-3.5" />
                    <span>
                      {syncedLines.length > 0 ? 'Synced Lyrics' : 'Song Lyrics'}
                    </span>
                  </div>
                  <h1 className="font-display text-2xl font-bold text-[#0F2942] truncate">
                    {currentTrack.name}
                  </h1>
                  <p className="text-sm text-[#4E6F8E] truncate">
                    {currentTrack.artists.join(', ')} · {currentTrack.album}
                  </p>
                </div>
              </div>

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
            </div>

            {lyricsLoading ? (
              <div className="py-16 text-center text-sm text-[#4E6F8E]">
                Fetching lyrics for {currentTrack.name}...
              </div>
            ) : syncedLines.length > 0 ? (
              <div className="max-h-[420px] overflow-y-auto pr-2 space-y-2.5">
                {syncedLines.map((line, i) => {
                  const isActive = i === activeLineIndex;
                  const isPast = i < activeLineIndex;
                  return (
                    <motion.button
                      key={`${line.timeMs}_${i}`}
                      ref={isActive ? activeLineRef : undefined}
                      type="button"
                      animate={{
                        scale: isActive ? 1.015 : 1,
                        x: isActive ? 4 : 0,
                      }}
                      whileHover={{ x: 6 }}
                      transition={CLOUD_SPRING}
                      onClick={() => onSeek(line.timeMs)}
                      className={`w-full text-left px-4 py-2 rounded-2xl transition-colors cursor-pointer font-display ${
                        isActive
                          ? 'text-xl sm:text-2xl font-bold text-[#0F2942] bg-white/95 shadow-sm'
                          : isPast
                            ? 'text-base sm:text-lg font-medium text-[#527494]/70 hover:text-[#0F2942] hover:bg-white/50'
                            : 'text-base sm:text-lg font-medium text-[#2A4C6E] hover:text-[#0F2942] hover:bg-white/50'
                      }`}
                    >
                      {line.text}
                    </motion.button>
                  );
                })}
              </div>
            ) : lyrics?.plainLyrics ? (
              <div className="max-h-[420px] overflow-y-auto pr-2 whitespace-pre-line font-display text-base sm:text-lg leading-relaxed text-[#1B3E5E]">
                {lyrics.plainLyrics}
              </div>
            ) : (
              <div className="py-16 text-center text-sm text-[#4E6F8E]">
                No lyrics found for this version — enjoy the music in the clouds.
              </div>
            )}
          </>
        ) : (
          <div className="py-20 text-center text-sm text-[#4E6F8E]">
            Play any song to view live synced lyrics here.
          </div>
        )}
      </CloudCard>

      {/* Right: Up Next Queue */}
      <CloudCard staggerDelay={0.05} className="p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <ListMusic className="w-4 h-4 text-[#2C92D5]" />
            <h2 className="font-display text-lg font-semibold text-[#0F2942]">
              Up Next Queue ({queue.length})
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {onToggleSmartRadio && (
              <CloudButton
                shape="orb"
                size="sm"
                variant={smartRadioEnabled ? 'primary' : 'soft'}
                title={`Auto Smart Radio: ${smartRadioEnabled ? 'On' : 'Off'}`}
                onClick={onToggleSmartRadio}
              >
                <Radio className="w-3.5 h-3.5" />
              </CloudButton>
            )}
            <CloudButton
              shape="orb"
              size="sm"
              variant={shuffle ? 'primary' : 'soft'}
              title="Toggle Shuffle"
              onClick={onToggleShuffle}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </CloudButton>
            <CloudButton
              shape="orb"
              size="sm"
              variant={repeatMode !== 'off' ? 'primary' : 'soft'}
              title={`Repeat: ${repeatMode}`}
              onClick={onCycleRepeat}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-3.5 h-3.5" />
              ) : (
                <Repeat className="w-3.5 h-3.5" />
              )}
            </CloudButton>
            {queue.length > 0 && (
              <CloudButton
                shape="orb"
                size="sm"
                variant="ghost"
                title="Clear Queue"
                onClick={onClearQueue}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </CloudButton>
            )}
          </div>
        </div>

        {queue.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#527494]">
            Queue is empty. Click songs or Queue All on any playlist.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
            {queue.map((t, idx) => {
              const isCurrent = currentTrack?.id === t.id;
              return (
                <motion.div
                  key={`q_${t.id}_${idx}`}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ ...CLOUD_SPRING, delay: Math.min(idx * 0.02, 0.2) }}
                  whileHover={{ x: 3 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => onPlayTrackFromQueue(t)}
                  className={`flex items-center justify-between gap-2.5 p-2.5 rounded-2xl cursor-pointer transition-colors ${
                    isCurrent
                      ? 'bg-[#E2F4FF] border border-white shadow-sm'
                      : 'bg-white/60 hover:bg-white/95 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isCurrent && isPlaying && (
                      <EqualizerWave active className="shrink-0 ml-0.5" />
                    )}
                    {t.albumArt ? (
                      <img
                        src={t.albumArt}
                        alt={t.album}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 object-cover rounded-xl border border-white shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-[#E1F4FF] text-[#2484C4] flex items-center justify-center shrink-0">
                        <Music className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0F2942] truncate">
                        {t.name}
                      </div>
                      <div className="text-[11px] text-[#527494] truncate">
                        {t.artists.join(', ')}
                      </div>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.15 }}
                    whileTap={{ scale: 0.85 }}
                    aria-label={`Remove ${t.name} from queue`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFromQueue(idx);
                    }}
                    className="p-1.5 rounded-full hover:bg-[#D8F1FF] text-[#527494] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </motion.button>
                </motion.div>
              );
            })}
          </div>
        )}
      </CloudCard>
    </div>
  );
};
