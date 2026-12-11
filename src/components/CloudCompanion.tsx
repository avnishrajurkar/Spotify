import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Glasses, Headphones, Minimize2, Music2, Sparkles } from 'lucide-react';
import type { PlaybackSourceMode } from '../hooks/useFullTrackPlayer';
import type { SpotifyTrack } from '../types/nimbus';
import { CLOUD_SPRING } from './cloud/CloudPrimitives';

export type CloudMusicVibe =
  | 'idle'
  | 'ad-shield'
  | 'lofi-chill'
  | 'hiphop-beat'
  | 'electronic-dance'
  | 'rock-indie'
  | 'pop-upbeat';

interface CloudVibeProfile {
  vibe: CloudMusicVibe;
  typeLabel: string;
  reactionText: string;
  cycleSec: number;
  cupGlow: string;
  noteGlyph: string;
}

const HEADPHONE_THEMES = [
  { id: 'sky', label: 'Sky Blue', hex: '#2C92D5' },
  { id: 'mint', label: 'Mint Breeze', hex: '#2BB59B' },
  { id: 'sunset', label: 'Sunset Coral', hex: '#EB7864' },
  { id: 'lavender', label: 'Dreamy Lavender', hex: '#7A7BE6' },
] as const;

export function classifyMusicVibe(
  track: SpotifyTrack | null,
  sourceMode: PlaybackSourceMode,
  isPlaying: boolean,
  hasActiveAd: boolean,
  playbackRate: number,
): CloudVibeProfile {
  if (hasActiveAd) {
    return {
      vibe: 'ad-shield',
      typeLabel: 'Ad-Shield',
      reactionText: 'Ears covered tight during ad break',
      cycleSec: 1.5,
      cupGlow: '#64BAE8',
      noteGlyph: '✦',
    };
  }

  if (!track || !isPlaying) {
    return {
      vibe: 'idle',
      typeLabel: track ? 'Paused' : 'Ready',
      reactionText: track ? 'Taking a cloud nap until play' : 'Tap any track & watch me groove',
      cycleSec: 3.1,
      cupGlow: '#87CEEB',
      noteGlyph: '☁',
    };
  }

  const hay = `${track.name} ${track.album} ${track.artists.join(' ')} ${track.sourceTag || ''}`.toLowerCase();
  const rateScale = Math.max(0.55, Math.min(1.4, 1 / Math.max(0.5, playbackRate)));

  if (
    /edm|house|techno|dubstep|electro|synthwave|trance|club|disco|nightcore|sped up|hyperpop|rave|dance/.test(
      hay,
    )
  ) {
    return {
      vibe: 'electronic-dance',
      typeLabel: 'Electro / Dance',
      reactionText: 'Bouncing sky-high to the synth drop!',
      cycleSec: 0.45 * rateScale,
      cupGlow: '#2C92D5',
      noteGlyph: '♫',
    };
  }

  if (
    /hip[\s-]?hop|rap|trap|drill|phonk|freestyle|boom|r&b|rnb|groove|soul|beat/.test(
      hay,
    ) &&
    !/lofi|lo-fi/.test(hay)
  ) {
    return {
      vibe: 'hiphop-beat',
      typeLabel: 'Hip-Hop / Beat',
      reactionText: 'Shades on, DJ hand locked to the beat',
      cycleSec: 0.66 * rateScale,
      cupGlow: '#1E7EC2',
      noteGlyph: '♪',
    };
  }

  if (/rock|metal|punk|grunge|guitar|indie|alt|band|live|riff/.test(hay)) {
    return {
      vibe: 'rock-indie',
      typeLabel: 'Rock / Indie',
      reactionText: 'Full air-guitar shred & headbang!',
      cycleSec: 0.52 * rateScale,
      cupGlow: '#3B95D6',
      noteGlyph: '♬',
    };
  }

  if (
    sourceMode === 'cozy' ||
    /lofi|lo-fi|chill|ambient|piano|sleep|rain|acoustic|slowed|reverb|cirrus|stratus|cumulus|vapor|haze|dream|soft|calm|study|meditat|ballad|jazz/.test(
      hay,
    )
  ) {
    return {
      vibe: 'lofi-chill',
      typeLabel: 'Lo-Fi / Chill',
      reactionText: 'Floating smoothly in slow motion',
      cycleSec: 1.45 * rateScale,
      cupGlow: '#7CCCF2',
      noteGlyph: '♪',
    };
  }

  return {
    vibe: 'pop-upbeat',
    typeLabel: 'Pop / Upbeat',
    reactionText: 'Happy cloud hops & rhythm claps!',
    cycleSec: 0.6 * rateScale,
    cupGlow: '#3EA2E3',
    noteGlyph: '♫',
  };
}

interface CloudCompanionProps {
  track: SpotifyTrack | null;
  isPlaying: boolean;
  sourceMode: PlaybackSourceMode;
  hasActiveAd: boolean;
  playbackRate?: number;
}

const PET_LINES = [
  'Cloud high-five! Feeling extra fluffy!',
  'Headphones locked in, vibes boosted!',
  'Cumulus dance energy at 100%!',
  'Thanks for the head pats, friend~',
];

export const CloudCompanion: React.FC<CloudCompanionProps> = ({
  track,
  isPlaying,
  sourceMode,
  hasActiveAd,
  playbackRate = 1,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [minimized, setMinimized] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [petCount, setPetCount] = useState(0);
  const [petBurst, setPetBurst] = useState(false);
  const [spinBurst, setSpinBurst] = useState(false);
  const [shadesOn, setShadesOn] = useState(false);
  const [themeIndex, setThemeIndex] = useState(0);
  const [isBlinking, setIsBlinking] = useState(false);
  const [glanceDir, setGlanceDir] = useState<-1 | 0 | 1>(0);
  const wasDraggedRef = useRef(false);

  const profile = useMemo(
    () => classifyMusicVibe(track, sourceMode, isPlaying, hasActiveAd, playbackRate),
    [track, sourceMode, isPlaying, hasActiveAd, playbackRate],
  );

  const activeCupColor =
    themeIndex === 0 ? profile.cupGlow : HEADPHONE_THEMES[themeIndex].hex;
  const showShades = (shadesOn || profile.vibe === 'hiphop-beat') && !hasActiveAd;

  // Periodic blink and curious idle eye glance
  useEffect(() => {
    const blinkId = window.setInterval(() => {
      setIsBlinking(true);
      window.setTimeout(() => setIsBlinking(false), 160);
    }, 3400);

    const glanceId = window.setInterval(() => {
      const choices: Array<-1 | 0 | 1> = [-1, 0, 1, 0];
      setGlanceDir(choices[Math.floor(Math.random() * choices.length)]);
    }, 2600);

    return () => {
      window.clearInterval(blinkId);
      window.clearInterval(glanceId);
    };
  }, []);

  const triggerDanceSpin = () => {
    setSpinBurst(true);
    window.setTimeout(() => setSpinBurst(false), 850);
  };

  const handlePetCloud = () => {
    if (wasDraggedRef.current) {
      wasDraggedRef.current = false;
      return;
    }
    setPetCount((c) => c + 1);
    setPetBurst(true);
    window.setTimeout(() => setPetBurst(false), 900);
  };

  const bubbleMessage = spinBurst
    ? '360° Nimbus cloud twirl!'
    : petBurst
      ? PET_LINES[petCount % PET_LINES.length]
      : profile.reactionText;

  // Compute expressive ink-black arm, leg, & fluffy body keyframes per music vibe
  const motionPreset = useMemo(() => {
    const dur = profile.cycleSec;
    if (prefersReducedMotion) {
      return {
        body: { y: 0, rotate: 0, scaleY: 1 },
        leftArm: { rotate: 0 },
        rightArm: { rotate: 0 },
        leftLeg: { rotate: 0 },
        rightLeg: { rotate: 0 },
        dur,
      };
    }

    switch (profile.vibe) {
      case 'ad-shield':
        return {
          body: { y: [0, -2, 0], rotate: [0, -2.5, 2.5, 0], scaleY: [1, 0.97, 1] },
          leftArm: { rotate: [0, 44, 38, 44], x: 6, y: -13 },
          rightArm: { rotate: [0, -44, -38, -44], x: -6, y: -13 },
          leftLeg: { rotate: [0, 3, 0] },
          rightLeg: { rotate: [0, -3, 0] },
          dur,
        };
      case 'electronic-dance':
        return {
          body: {
            y: [0, -13, 0, -10, 0],
            rotate: [-5, 5, -5],
            scaleY: [1, 1.06, 0.93, 1],
          },
          leftArm: { rotate: [-54, 36, -54] },
          rightArm: { rotate: [54, -36, 54] },
          leftLeg: { rotate: [-22, 24, -22], y: [0, -6, 0] },
          rightLeg: { rotate: [22, -24, 22], y: [-6, 0, -6] },
          dur,
        };
      case 'hiphop-beat':
        return {
          body: {
            y: [0, 5, -2, 0],
            rotate: [0, -5.5, 2, 0],
            scaleY: [1, 0.94, 1.03, 1],
          },
          leftArm: { rotate: [44, 50, 44], x: 5, y: -11 },
          rightArm: { rotate: [-14, 32, -14] },
          leftLeg: { rotate: [0, 14, 0] },
          rightLeg: { rotate: [0, -10, 5, 0] },
          dur,
        };
      case 'rock-indie':
        return {
          body: {
            y: [0, -7, 2, 0],
            rotate: [-9, 10, -9],
            scaleY: [1, 0.95, 1.04, 1],
          },
          leftArm: { rotate: [-30, -12, -30] },
          rightArm: { rotate: [12, 50, -8, 50, 12] },
          leftLeg: { rotate: [-14, 10, -14] },
          rightLeg: { rotate: [14, -10, 14] },
          dur,
        };
      case 'lofi-chill':
        return {
          body: { y: [0, -6, 0], rotate: [-4, 4, -4], scaleY: [1, 1.02, 1] },
          leftArm: { rotate: [-14, 16, -14] },
          rightArm: { rotate: [14, -16, 14] },
          leftLeg: { rotate: [-7, 9, -7] },
          rightLeg: { rotate: [7, -9, 7] },
          dur,
        };
      case 'pop-upbeat':
        return {
          body: {
            y: [0, -9, 0],
            rotate: [-3.5, 3.5, -3.5],
            scaleY: [1, 0.93, 1.05, 1],
          },
          leftArm: { rotate: [-38, 24, -38] },
          rightArm: { rotate: [38, -24, 38] },
          leftLeg: { rotate: [-15, 18, -15] },
          rightLeg: { rotate: [15, -18, 15] },
          dur,
        };
      case 'idle':
      default:
        return {
          body: { y: [0, -4.5, 0], rotate: [-1.2, 1.2, -1.2], scaleY: [1, 1.012, 1] },
          leftArm: { rotate: [-6, 6, -6] },
          rightArm: { rotate: [6, -6, 6] },
          leftLeg: { rotate: [-3.5, 4.5, -3.5] },
          rightLeg: { rotate: [3.5, -4.5, 3.5] },
          dur,
        };
    }
  }, [prefersReducedMotion, profile]);

  if (minimized) {
    return (
      <motion.button
        type="button"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ scale: 1.08, y: -2 }}
        whileTap={{ scale: 0.92 }}
        transition={CLOUD_SPRING}
        onClick={() => setMinimized(false)}
        aria-label="Show Cloud companion"
        title="Show Cloud companion"
      className="fixed bottom-24 right-4 sm:right-6 z-45 cloud-surface-solid rounded-full px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-[#0F2942] cursor-pointer shadow-[0_14px_30px_-8px_rgba(35,126,192,0.4)]"
      >
        <Headphones className="w-4 h-4 text-[#2C92D5]" />
        <span>Cloud</span>
      </motion.button>
    );
  }

  return (
    <motion.div
      drag
      dragMomentum={false}
      dragElastic={0.12}
      onDragStart={() => {
        wasDraggedRef.current = true;
      }}
      onDragEnd={() => {
        window.setTimeout(() => {
          wasDraggedRef.current = false;
        }, 80);
      }}
      initial={{ opacity: 0, y: 24, scale: 0.88 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={CLOUD_SPRING}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="fixed bottom-24 right-4 sm:right-6 z-45 flex flex-col items-end select-none touch-none"
    >
      {/* Speech Bubble showing reaction + music type + mini beat visualizer */}
      <AnimatePresence>
        {(hovered || petBurst || spinBurst || isPlaying || hasActiveAd) && (
          <motion.div
            key={`${profile.vibe}_${petCount}_${spinBurst ? 's' : 'n'}`}
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.94 }}
            transition={{ duration: 0.18 }}
            className="mb-1.5 mr-1 max-w-[224px] cloud-surface-solid rounded-3xl px-3.5 py-2 text-right shadow-[0_12px_28px_-8px_rgba(35,126,192,0.32)]"
          >
            <div className="flex items-center justify-end gap-2">
              {isPlaying && !hasActiveAd && !prefersReducedMotion && (
                <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
                  {[0.1, 0.25, 0.05, 0.2].map((d, i) => (
                    <motion.span
                      key={i}
                      className="w-[2.5px] rounded-full"
                      style={{ backgroundColor: activeCupColor }}
                      animate={{ height: ['28%', '100%', '42%', '85%', '28%'] }}
                      transition={{
                        repeat: Infinity,
                        duration: Math.max(0.45, profile.cycleSec * 0.85),
                        delay: d,
                        ease: 'easeInOut',
                      }}
                    />
                  ))}
                </span>
              )}
              <span className="text-[11px] font-semibold text-[#0F2942] truncate">
                Cloud · {profile.typeLabel}
              </span>
            </div>
            <div className="text-[11px] text-[#4E6F8E] leading-snug mt-0.5">
              {bubbleMessage}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cute Cloud Companion Character + Hover Action Orbs */}
      <div className="relative group">
        {/* Interactive Mini Action Controls on Hover / Focus */}
        <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute -top-2 right-0 z-20 flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShadesOn((v) => !v);
            }}
            aria-label="Toggle Cloud sunglasses"
            title={shadesOn ? 'Take off shades' : 'Put on shades'}
            className={`w-6 h-6 rounded-full border flex items-center justify-center shadow-xs cursor-pointer transition-colors ${
              shadesOn
                ? 'bg-[#0F2942] border-[#0F2942] text-white'
                : 'bg-white/95 border-[#CBEBFF] text-[#365B7D] hover:text-[#0F2942]'
            }`}
          >
            <Glasses className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setThemeIndex((i) => (i + 1) % HEADPHONE_THEMES.length);
            }}
            aria-label="Cycle headphone color"
            title={`Headphones: ${HEADPHONE_THEMES[themeIndex].label}`}
            className="w-6 h-6 rounded-full bg-white/95 border border-[#CBEBFF] text-[#365B7D] hover:text-[#0F2942] flex items-center justify-center shadow-xs cursor-pointer"
          >
            <Music2 className="w-3 h-3" style={{ color: activeCupColor }} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerDanceSpin();
            }}
            aria-label="Make Cloud twirl"
            title="Cloud twirl!"
            className="w-6 h-6 rounded-full bg-white/95 border border-[#CBEBFF] text-[#365B7D] hover:text-[#0F2942] flex items-center justify-center shadow-xs cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMinimized(true);
            }}
            aria-label="Minimize Cloud companion"
            title="Minimize Cloud"
            className="w-6 h-6 rounded-full bg-white/95 border border-[#CBEBFF] text-[#365B7D] hover:text-[#0F2942] flex items-center justify-center shadow-xs cursor-pointer"
          >
            <Minimize2 className="w-3 h-3" />
          </button>
        </div>

        {/* Floating music notes popping off headphones when playing */}
        {isPlaying && !hasActiveAd && !prefersReducedMotion && (
          <>
            <motion.span
              aria-hidden="true"
              className="absolute -top-2 left-1 text-sm font-bold pointer-events-none"
              style={{ color: activeCupColor }}
              animate={{
                y: [4, -22],
                x: [-2, -12],
                opacity: [0, 1, 0],
                scale: [0.7, 1.2, 0.85],
              }}
              transition={{ repeat: Infinity, duration: 1.85, ease: 'easeOut' }}
            >
              {profile.noteGlyph}
            </motion.span>
            <motion.span
              aria-hidden="true"
              className="absolute -top-1 right-3 text-xs font-bold text-[#17669B] pointer-events-none"
              animate={{
                y: [6, -24],
                x: [2, 11],
                opacity: [0, 1, 0],
                scale: [0.7, 1.15, 0.8],
              }}
              transition={{ repeat: Infinity, duration: 2.15, delay: 0.7, ease: 'easeOut' }}
            >
              {profile.vibe === 'lofi-chill' ? 'z' : '♪'}
            </motion.span>
          </>
        )}

        {/* Heart / sparkle burst when petted or spun */}
        <AnimatePresence>
          {(petBurst || spinBurst) && (
            <motion.span
              initial={{ opacity: 0, y: 0, scale: 0.6 }}
              animate={{ opacity: 1, y: -26, scale: 1.25 }}
              exit={{ opacity: 0, y: -36 }}
              className="absolute -top-3 left-1/2 -translate-x-1/2 pointer-events-none"
              style={{ color: activeCupColor }}
            >
              <Sparkles className="w-4 h-4" />
            </motion.span>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          onClick={handlePetCloud}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.91 }}
          animate={
            spinBurst
              ? { y: [0, -24, 0], rotate: [0, 360] }
              : petBurst
                ? { y: [0, -18, 0], rotate: [0, -8, 8, 0] }
                : undefined
          }
          transition={spinBurst ? { duration: 0.72, ease: 'easeInOut' } : CLOUD_SPRING}
          aria-label={`Cloud music companion (${profile.typeLabel}). Click to pat or drag to move`}
          className="relative w-30 h-30 sm:w-34 sm:h-34 cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-[#17669B] rounded-full flex items-center justify-center"
        >
          <svg
            viewBox="0 0 160 160"
            className="w-full h-full drop-shadow-[0_14px_20px_rgba(32,118,184,0.28)] overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="cloudBodyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="68%" stopColor="#F5FBFF" />
                <stop offset="100%" stopColor="#CEE9FD" />
              </linearGradient>
              <linearGradient id="cloudEarGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#263143" />
                <stop offset="100%" stopColor="#121822" />
              </linearGradient>
              <radialGradient id="cloudAuraGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={activeCupColor} stopOpacity="0.28" />
                <stop offset="100%" stopColor={activeCupColor} stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Ad-Shield protective aura ring or beat glow behind Cloud */}
            {(hasActiveAd || isPlaying) && (
              <motion.circle
                cx="80"
                cy="74"
                r={hasActiveAd ? 58 : 54}
                fill={hasActiveAd ? 'none' : 'url(#cloudAuraGrad)'}
                stroke={hasActiveAd ? '#64BAE8' : 'none'}
                strokeWidth={hasActiveAd ? 2.5 : 0}
                strokeDasharray={hasActiveAd ? '6 5' : undefined}
                animate={
                  prefersReducedMotion
                    ? undefined
                    : hasActiveAd
                      ? { rotate: [0, 360], scale: [0.97, 1.03, 0.97] }
                      : { scale: [0.94, 1.08, 0.94], opacity: [0.55, 0.95, 0.55] }
                }
                style={{ transformOrigin: '80px 74px', transformBox: 'view-box' }}
                transition={{
                  repeat: Infinity,
                  duration: hasActiveAd ? 5 : Math.max(0.5, profile.cycleSec),
                  ease: 'easeInOut',
                }}
              />
            )}

            {/* Soft sky shadow beneath Cloud's feet */}
            <motion.ellipse
              cx="80"
              cy="147"
              rx="28"
              ry="5"
              fill="rgba(35, 126, 192, 0.22)"
              animate={{
                rx: isPlaying ? [28, 21, 28] : [28, 25, 28],
                opacity: isPlaying ? [0.24, 0.12, 0.24] : 0.2,
              }}
              transition={{ repeat: Infinity, duration: motionPreset.dur, ease: 'easeInOut' }}
            />

            {/* BLACK LEGS & CUTE SHOES */}
            <motion.g
              style={{ transformOrigin: '64px 104px', transformBox: 'view-box' }}
              animate={motionPreset.leftLeg}
              transition={{ repeat: Infinity, duration: motionPreset.dur, ease: 'easeInOut' }}
            >
              <path
                d="M 65 103 Q 59 122 62 135"
                fill="none"
                stroke="#141A24"
                strokeWidth="7.8"
                strokeLinecap="round"
              />
              <ellipse cx="57" cy="138" rx="9.5" ry="5.5" fill="#141A24" />
              <path
                d="M 50 140 Q 57 142.5 64 140"
                fill="none"
                stroke="#E5F5FF"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </motion.g>

            <motion.g
              style={{ transformOrigin: '96px 104px', transformBox: 'view-box' }}
              animate={motionPreset.rightLeg}
              transition={{ repeat: Infinity, duration: motionPreset.dur, ease: 'easeInOut' }}
            >
              <path
                d="M 95 103 Q 101 122 98 135"
                fill="none"
                stroke="#141A24"
                strokeWidth="7.8"
                strokeLinecap="round"
              />
              <ellipse cx="103" cy="138" rx="9.5" ry="5.5" fill="#141A24" />
              <path
                d="M 96 140 Q 103 142.5 110 140"
                fill="none"
                stroke="#E5F5FF"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </motion.g>

            {/* MAIN BOUNCING BODY + INK-BLACK ARMS + FACE + HEADPHONES */}
            <motion.g
              style={{ transformOrigin: '80px 80px', transformBox: 'view-box' }}
              animate={motionPreset.body}
              transition={{ repeat: Infinity, duration: motionPreset.dur, ease: 'easeInOut' }}
            >
              {/* BLACK LEFT ARM & HAND */}
              <motion.g
                style={{ transformOrigin: '38px 82px', transformBox: 'view-box' }}
                animate={motionPreset.leftArm}
                transition={{ repeat: Infinity, duration: motionPreset.dur, ease: 'easeInOut' }}
              >
                <path
                  d="M 38 82 Q 20 79 16 64"
                  fill="none"
                  stroke="#141A24"
                  strokeWidth="7.6"
                  strokeLinecap="round"
                />
                <circle cx="15" cy="62" r="7.4" fill="#141A24" />
                <circle cx="20.5" cy="59" r="3.4" fill="#141A24" />
                <circle cx="13.5" cy="59.5" r="1.4" fill="#3B4962" opacity="0.55" />
              </motion.g>

              {/* BLACK RIGHT ARM & HAND */}
              <motion.g
                style={{ transformOrigin: '122px 82px', transformBox: 'view-box' }}
                animate={motionPreset.rightArm}
                transition={{ repeat: Infinity, duration: motionPreset.dur, ease: 'easeInOut' }}
              >
                <path
                  d="M 122 82 Q 140 79 144 64"
                  fill="none"
                  stroke="#141A24"
                  strokeWidth="7.6"
                  strokeLinecap="round"
                />
                <circle cx="145" cy="62" r="7.4" fill="#141A24" />
                <circle cx="139.5" cy="59" r="3.4" fill="#141A24" />
                <circle cx="146.5" cy="59.5" r="1.4" fill="#3B4962" opacity="0.55" />
              </motion.g>

              {/* FLUFFY CLOUD BODY WITH SOFT GLOSS & SKY OUTLINE */}
              <g>
                <circle cx="52" cy="78" r="24" fill="url(#cloudBodyGrad)" />
                <circle cx="108" cy="78" r="24" fill="url(#cloudBodyGrad)" />
                <circle cx="64" cy="54" r="25" fill="url(#cloudBodyGrad)" />
                <circle cx="96" cy="54" r="24" fill="url(#cloudBodyGrad)" />
                <circle cx="80" cy="45" r="26" fill="url(#cloudBodyGrad)" />
                <rect x="44" y="64" width="72" height="44" rx="22" fill="url(#cloudBodyGrad)" />
                {/* Cute fluffy curl highlight at forehead */}
                <path
                  d="M 65 34 Q 78 27 93 34"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  opacity="0.9"
                />
                <path
                  d="M 32 84 C 24 72 34 55 48 55 C 50 38 66 25 80 25 C 95 25 110 38 112 55 C 127 55 136 72 128 84 C 128 100 116 108 98 108 L 62 108 C 44 108 32 100 32 84 Z"
                  fill="none"
                  stroke="#A8DCF7"
                  strokeWidth="2.1"
                />
              </g>

              {/* OVER-EAR HEADPHONES WITH BEAT PULSE */}
              <g>
                <path
                  d="M 36 66 C 36 21, 124 21, 124 66"
                  fill="none"
                  stroke="#141A24"
                  strokeWidth="6.8"
                  strokeLinecap="round"
                />
                <path
                  d="M 54 29 C 70 22, 90 22, 106 29"
                  fill="none"
                  stroke={activeCupColor}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                {/* Left Ear Cup */}
                <rect x="27" y="55" width="14" height="27" rx="7" fill="url(#cloudEarGrad)" />
                <motion.rect
                  x="25"
                  y="60"
                  width="5"
                  height="17"
                  rx="2.5"
                  fill={activeCupColor}
                  animate={
                    isPlaying && !hasActiveAd && !prefersReducedMotion
                      ? { opacity: [0.75, 1, 0.75], scaleY: [0.92, 1.12, 0.92] }
                      : { opacity: 0.9 }
                  }
                  style={{ transformOrigin: '27.5px 68.5px', transformBox: 'view-box' }}
                  transition={{ repeat: Infinity, duration: Math.max(0.45, profile.cycleSec * 0.9) }}
                />
                {/* Right Ear Cup */}
                <rect x="119" y="55" width="14" height="27" rx="7" fill="url(#cloudEarGrad)" />
                <motion.rect
                  x="130"
                  y="60"
                  width="5"
                  height="17"
                  rx="2.5"
                  fill={activeCupColor}
                  animate={
                    isPlaying && !hasActiveAd && !prefersReducedMotion
                      ? { opacity: [0.75, 1, 0.75], scaleY: [0.92, 1.12, 0.92] }
                      : { opacity: 0.9 }
                  }
                  style={{ transformOrigin: '132.5px 68.5px', transformBox: 'view-box' }}
                  transition={{ repeat: Infinity, duration: Math.max(0.45, profile.cycleSec * 0.9) }}
                />
              </g>

              {/* CUTE ROSY BLUSH */}
              <ellipse
                cx="55"
                cy="82"
                rx={petBurst ? 7.2 : 6}
                ry={petBurst ? 4 : 3.4}
                fill="#FF98B2"
                opacity={petBurst ? 0.85 : 0.65}
              />
              <ellipse
                cx="105"
                cy="82"
                rx={petBurst ? 7.2 : 6}
                ry={petBurst ? 4 : 3.4}
                fill="#FF98B2"
                opacity={petBurst ? 0.85 : 0.65}
              />

              {/* EXPRESSIVE REACTIVE EYES & SUNGLASSES */}
              {showShades ? (
                <g>
                  {/* Sleek rounded sunglasses for Hip-Hop or toggled Shades */}
                  <line x1="42" y1="68" x2="54" y2="69" stroke="#141A24" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="106" y1="69" x2="118" y2="68" stroke="#141A24" strokeWidth="2.5" strokeLinecap="round" />
                  <rect x="52" y="65" width="24" height="14" rx="5" fill="#141A24" />
                  <rect x="84" y="65" width="24" height="14" rx="5" fill="#141A24" />
                  <line x1="75" y1="69" x2="85" y2="69" stroke="#141A24" strokeWidth="3" />
                  <line x1="57" y1="69" x2="62" y2="74" stroke="#87CEEB" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
                  <line x1="89" y1="69" x2="94" y2="74" stroke="#87CEEB" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
                </g>
              ) : profile.vibe === 'ad-shield' ? (
                <>
                  {/* > < tightly covered ears expression */}
                  <path d="M 59 68 L 68 72 L 59 76" fill="none" stroke="#0F2942" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M 101 68 L 92 72 L 101 76" fill="none" stroke="#0F2942" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" />
                </>
              ) : petBurst || profile.vibe === 'pop-upbeat' ? (
                <>
                  {/* Happy ^ ^ eyes */}
                  <path d="M 59 74 Q 65 65 71 74" fill="none" stroke="#0F2942" strokeWidth="3" strokeLinecap="round" />
                  <path d="M 89 74 Q 95 65 101 74" fill="none" stroke="#0F2942" strokeWidth="3" strokeLinecap="round" />
                </>
              ) : isBlinking || profile.vibe === 'lofi-chill' ? (
                <>
                  {/* Calm closed crescent eyes */}
                  <path d="M 59 71 Q 65 76 71 71" fill="none" stroke="#0F2942" strokeWidth="2.8" strokeLinecap="round" />
                  <path d="M 89 71 Q 95 76 101 71" fill="none" stroke="#0F2942" strokeWidth="2.8" strokeLinecap="round" />
                </>
              ) : (
                <>
                  {/* Sparkly interactive eyes that glance smoothly when idle */}
                  <circle cx={65 + glanceDir * 1.4} cy="71" r="4.9" fill="#0F2942" />
                  <circle cx={95 + glanceDir * 1.4} cy="71" r="4.9" fill="#0F2942" />
                  <circle cx={66.8 + glanceDir * 1.4} cy="69" r="1.9" fill="#FFFFFF" />
                  <circle cx={96.8 + glanceDir * 1.4} cy="69" r="1.9" fill="#FFFFFF" />
                  {profile.vibe === 'electronic-dance' && (
                    <>
                      <circle cx="63.3" cy="72.7" r="1" fill="#BFEFFF" />
                      <circle cx="93.3" cy="72.7" r="1" fill="#BFEFFF" />
                    </>
                  )}
                </>
              )}

              {/* CUTE REACTIVE MOUTH */}
              {petBurst || profile.vibe === 'electronic-dance' || profile.vibe === 'rock-indie' ? (
                <path d="M 73.5 82 Q 80 92 86.5 82 Z" fill="#0F2942" />
              ) : profile.vibe === 'ad-shield' ? (
                <path d="M 75 86 Q 80 82 85 86" fill="none" stroke="#0F2942" strokeWidth="2.4" strokeLinecap="round" />
              ) : profile.vibe === 'hiphop-beat' ? (
                <path d="M 74 84 Q 81 87 86 81" fill="none" stroke="#0F2942" strokeWidth="2.5" strokeLinecap="round" />
              ) : (
                <path d="M 74 82 Q 80 88.5 86 82" fill="none" stroke="#0F2942" strokeWidth="2.5" strokeLinecap="round" />
              )}
            </motion.g>
          </svg>
        </motion.button>
      </div>
    </motion.div>
  );
};
