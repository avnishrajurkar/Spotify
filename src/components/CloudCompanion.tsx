import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Headphones, Minimize2, Sparkles } from 'lucide-react';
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
      reactionText: 'Covering ears for the ad break',
      cycleSec: 1.6,
      cupGlow: '#64BAE8',
      noteGlyph: '✦',
    };
  }

  if (!track || !isPlaying) {
    return {
      vibe: 'idle',
      typeLabel: track ? 'Paused' : 'Ready',
      reactionText: track ? 'Chilling until you press play' : 'Pick a song to watch me dance',
      cycleSec: 3.0,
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
      reactionText: 'Bouncing to the synth drops!',
      cycleSec: 0.46 * rateScale,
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
      reactionText: 'DJ hand on the cup, head nodding',
      cycleSec: 0.68 * rateScale,
      cupGlow: '#1E7EC2',
      noteGlyph: '♪',
    };
  }

  if (/rock|metal|punk|grunge|guitar|indie|alt|band|live|riff/.test(hay)) {
    return {
      vibe: 'rock-indie',
      typeLabel: 'Rock / Indie',
      reactionText: 'Air-guitar solo & headbanging!',
      cycleSec: 0.54 * rateScale,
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
      reactionText: 'Floating & swaying in slow motion',
      cycleSec: 1.45 * rateScale,
      cupGlow: '#7CCCF2',
      noteGlyph: '♪',
    };
  }

  return {
    vibe: 'pop-upbeat',
    typeLabel: 'Pop / Upbeat',
    reactionText: 'Happy clapping & toe tapping!',
    cycleSec: 0.62 * rateScale,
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
  'Cloud high-five! Keep the vibes going!',
  'Headphones locked in, ears cozy!',
  'Fluffy and ready for the next track!',
  'Dancing on cumulus clouds with you~',
];

export const CloudCompanion: React.FC<CloudCompanionProps> = ({
  track,
  isPlaying,
  sourceMode,
  hasActiveAd,
  playbackRate = 1,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [petCount, setPetCount] = useState(0);
  const [petBurst, setPetBurst] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);

  const profile = useMemo(
    () => classifyMusicVibe(track, sourceMode, isPlaying, hasActiveAd, playbackRate),
    [track, sourceMode, isPlaying, hasActiveAd, playbackRate],
  );

  // Periodic natural eye blink
  useEffect(() => {
    const id = window.setInterval(() => {
      setIsBlinking(true);
      window.setTimeout(() => setIsBlinking(false), 160);
    }, 3600);
    return () => window.clearInterval(id);
  }, []);

  const handlePetCloud = () => {
    setPetCount((c) => c + 1);
    setPetBurst(true);
    window.setTimeout(() => setPetBurst(false), 750);
  };

  const bubbleMessage = petBurst
    ? PET_LINES[petCount % PET_LINES.length]
    : profile.reactionText;

  // Compute limb & body keyframes per music type
  const motionPreset = useMemo(() => {
    const dur = profile.cycleSec;
    switch (profile.vibe) {
      case 'ad-shield':
        return {
          body: { y: [0, -2, 0], rotate: [0, -2, 2, 0], scaleY: [1, 0.98, 1] },
          leftArm: { rotate: [0, 38, 34, 38], x: 6, y: -12 },
          rightArm: { rotate: [0, -38, -34, -38], x: -6, y: -12 },
          leftLeg: { rotate: [0, 3, 0] },
          rightLeg: { rotate: [0, -3, 0] },
          dur,
        };
      case 'electronic-dance':
        return {
          body: { y: [0, -11, 0, -9, 0], rotate: [-4, 4, -4], scaleY: [1, 1.05, 0.94, 1] },
          leftArm: { rotate: [-48, 34, -48] },
          rightArm: { rotate: [48, -34, 48] },
          leftLeg: { rotate: [-20, 22, -20], y: [0, -5, 0] },
          rightLeg: { rotate: [20, -22, 20], y: [-5, 0, -5] },
          dur,
        };
      case 'hiphop-beat':
        return {
          body: { y: [0, 4, -2, 0], rotate: [0, -5, 2, 0], scaleY: [1, 0.95, 1.02, 1] },
          // Left hand holds headphone ear-cup like a DJ; right hand drops with the beat
          leftArm: { rotate: [42, 48, 42], x: 5, y: -10 },
          rightArm: { rotate: [-12, 28, -12] },
          leftLeg: { rotate: [0, 12, 0] },
          rightLeg: { rotate: [0, -8, 4, 0] },
          dur,
        };
      case 'rock-indie':
        return {
          body: { y: [0, -6, 2, 0], rotate: [-8, 9, -8], scaleY: [1, 0.96, 1.03, 1] },
          // Air-guitar strumming arm motion
          leftArm: { rotate: [-28, -12, -28] },
          rightArm: { rotate: [10, 46, -6, 46, 10] },
          leftLeg: { rotate: [-12, 8, -12] },
          rightLeg: { rotate: [12, -8, 12] },
          dur,
        };
      case 'lofi-chill':
        return {
          body: { y: [0, -5, 0], rotate: [-3.5, 3.5, -3.5], scaleY: [1, 1.015, 1] },
          leftArm: { rotate: [-12, 14, -12] },
          rightArm: { rotate: [12, -14, 12] },
          leftLeg: { rotate: [-6, 8, -6] },
          rightLeg: { rotate: [6, -8, 6] },
          dur,
        };
      case 'pop-upbeat':
        return {
          body: { y: [0, -8, 0], rotate: [-3, 3, -3], scaleY: [1, 0.94, 1.04, 1] },
          leftArm: { rotate: [-36, 22, -36] },
          rightArm: { rotate: [36, -22, 36] },
          leftLeg: { rotate: [-14, 16, -14] },
          rightLeg: { rotate: [14, -16, 14] },
          dur,
        };
      case 'idle':
      default:
        return {
          body: { y: [0, -4, 0], rotate: [-1, 1, -1], scaleY: [1, 1.01, 1] },
          leftArm: { rotate: [-5, 5, -5] },
          rightArm: { rotate: [5, -5, 5] },
          leftLeg: { rotate: [-3, 4, -3] },
          rightLeg: { rotate: [3, -4, 3] },
          dur,
        };
    }
  }, [profile]);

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
        className="fixed bottom-24 right-4 sm:right-6 z-30 cloud-surface-solid rounded-full px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-[#0F2942] cursor-pointer shadow-[0_14px_30px_-8px_rgba(35,126,192,0.4)]"
      >
        <Headphones className="w-4 h-4 text-[#2C92D5]" />
        <span>Cloud</span>
      </motion.button>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.88 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={CLOUD_SPRING}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="fixed bottom-24 right-4 sm:right-6 z-30 flex flex-col items-end pointer-events-none select-none"
    >
      {/* Speech Bubble showing reaction + music type */}
      <AnimatePresence>
        {(hovered || petBurst || isPlaying || hasActiveAd) && (
          <motion.div
            key={`${profile.vibe}_${petCount}`}
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.94 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto mb-1.5 mr-1 max-w-[210px] cloud-surface-solid rounded-3xl px-3.5 py-2 text-right shadow-[0_12px_28px_-8px_rgba(35,126,192,0.32)]"
          >
            <div className="text-[11px] font-semibold text-[#0F2942] truncate">
              Cloud · {profile.typeLabel}
            </div>
            <div className="text-[11px] text-[#4E6F8E] leading-snug mt-0.5">
              {bubbleMessage}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cute Cloud Companion Character */}
      <div className="relative pointer-events-auto group">
        <button
          type="button"
          onClick={() => setMinimized(true)}
          aria-label="Minimize Cloud companion"
          title="Minimize Cloud"
          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity absolute -top-1 -right-1 z-20 w-6 h-6 rounded-full bg-white/95 border border-[#CBEBFF] text-[#365B7D] hover:text-[#0F2942] flex items-center justify-center shadow-xs cursor-pointer"
        >
          <Minimize2 className="w-3 h-3" />
        </button>

        {/* Floating music notes popping off headphones when playing */}
        {isPlaying && !hasActiveAd && (
          <>
            <motion.span
              aria-hidden="true"
              className="absolute -top-2 left-1 text-sm font-bold text-[#2C92D5] pointer-events-none"
              animate={{ y: [4, -18], x: [-2, -10], opacity: [0, 1, 0], scale: [0.7, 1.15, 0.85] }}
              transition={{ repeat: Infinity, duration: 1.9, ease: 'easeOut' }}
            >
              {profile.noteGlyph}
            </motion.span>
            <motion.span
              aria-hidden="true"
              className="absolute -top-1 right-2 text-xs font-bold text-[#17669B] pointer-events-none"
              animate={{ y: [6, -20], x: [2, 10], opacity: [0, 1, 0], scale: [0.7, 1.1, 0.8] }}
              transition={{ repeat: Infinity, duration: 2.2, delay: 0.75, ease: 'easeOut' }}
            >
              ♪
            </motion.span>
          </>
        )}

        {/* Heart sparkle burst when clicked/petted */}
        <AnimatePresence>
          {petBurst && (
            <motion.span
              initial={{ opacity: 0, y: 0, scale: 0.6 }}
              animate={{ opacity: 1, y: -22, scale: 1.15 }}
              exit={{ opacity: 0, y: -32 }}
              className="absolute -top-3 left-1/2 -translate-x-1/2 text-[#2C92D5] pointer-events-none"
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
          animate={petBurst ? { y: [0, -18, 0], rotate: [0, -8, 8, 0] } : undefined}
          transition={CLOUD_SPRING}
          aria-label={`Cloud music companion (${profile.typeLabel}). Click to interact`}
          className="relative w-28 h-28 sm:w-32 sm:h-32 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#17669B] rounded-full flex items-center justify-center"
        >
          <svg
            viewBox="0 0 160 160"
            className="w-full h-full drop-shadow-[0_12px_18px_rgba(32,118,184,0.28)] overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="cloudBodyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="72%" stopColor="#F5FBFF" />
                <stop offset="100%" stopColor="#D5EEFF" />
              </linearGradient>
              <linearGradient id="cloudEarGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#263143" />
                <stop offset="100%" stopColor="#121822" />
              </linearGradient>
            </defs>

            {/* Soft sky shadow beneath Cloud's feet */}
            <motion.ellipse
              cx="80"
              cy="146"
              rx="28"
              ry="5"
              fill="rgba(35, 126, 192, 0.22)"
              animate={{
                rx: isPlaying ? [28, 22, 28] : [28, 26, 28],
                opacity: isPlaying ? [0.24, 0.14, 0.24] : 0.2,
              }}
              transition={{ repeat: Infinity, duration: motionPreset.dur, ease: 'easeInOut' }}
            />

            {/* BLACK LEGS & CUTE FEET */}
            <motion.g
              style={{ transformOrigin: '64px 105px', transformBox: 'view-box' }}
              animate={motionPreset.leftLeg}
              transition={{ repeat: Infinity, duration: motionPreset.dur, ease: 'easeInOut' }}
            >
              <path
                d="M 65 104 Q 60 123 63 136"
                fill="none"
                stroke="#151B26"
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <ellipse cx="58" cy="138" rx="9" ry="5.5" fill="#151B26" />
            </motion.g>

            <motion.g
              style={{ transformOrigin: '96px 105px', transformBox: 'view-box' }}
              animate={motionPreset.rightLeg}
              transition={{ repeat: Infinity, duration: motionPreset.dur, ease: 'easeInOut' }}
            >
              <path
                d="M 95 104 Q 100 123 97 136"
                fill="none"
                stroke="#151B26"
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <ellipse cx="102" cy="138" rx="9" ry="5.5" fill="#151B26" />
            </motion.g>

            {/* MAIN BOUNCING BODY + ARMS + FACE + HEADPHONES */}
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
                  d="M 38 82 Q 20 80 17 65"
                  fill="none"
                  stroke="#151B26"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
                {/* Cute black mitten hand */}
                <circle cx="16" cy="63" r="7.2" fill="#151B26" />
                <circle cx="21" cy="60" r="3.4" fill="#151B26" />
              </motion.g>

              {/* BLACK RIGHT ARM & HAND */}
              <motion.g
                style={{ transformOrigin: '122px 82px', transformBox: 'view-box' }}
                animate={motionPreset.rightArm}
                transition={{ repeat: Infinity, duration: motionPreset.dur, ease: 'easeInOut' }}
              >
                <path
                  d="M 122 82 Q 140 80 143 65"
                  fill="none"
                  stroke="#151B26"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
                {/* Cute black mitten hand */}
                <circle cx="144" cy="63" r="7.2" fill="#151B26" />
                <circle cx="139" cy="60" r="3.4" fill="#151B26" />
              </motion.g>

              {/* FLUFFY CLOUD BODY */}
              <g>
                <circle cx="52" cy="78" r="24" fill="url(#cloudBodyGrad)" />
                <circle cx="108" cy="78" r="24" fill="url(#cloudBodyGrad)" />
                <circle cx="64" cy="54" r="25" fill="url(#cloudBodyGrad)" />
                <circle cx="96" cy="54" r="24" fill="url(#cloudBodyGrad)" />
                <circle cx="80" cy="46" r="26" fill="url(#cloudBodyGrad)" />
                <rect x="44" y="64" width="72" height="44" rx="22" fill="url(#cloudBodyGrad)" />
                {/* Subtle soft sky-blue outline for crisp legibility against bright white sky */}
                <path
                  d="M 32 84 C 24 72 34 55 48 55 C 50 38 66 25 80 25 C 95 25 110 38 112 55 C 127 55 136 72 128 84 C 128 100 116 108 98 108 L 62 108 C 44 108 32 100 32 84 Z"
                  fill="none"
                  stroke="#B6E3FA"
                  strokeWidth="2"
                />
              </g>

              {/* OVER-EAR HEADPHONES */}
              <g>
                {/* Headband arc */}
                <path
                  d="M 36 66 C 36 22, 124 22, 124 66"
                  fill="none"
                  stroke="#151B26"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 54 30 C 70 23, 90 23, 106 30"
                  fill="none"
                  stroke={profile.cupGlow}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                {/* Left Ear Cup */}
                <rect x="27" y="55" width="14" height="27" rx="7" fill="url(#cloudEarGrad)" />
                <rect x="25" y="60" width="5" height="17" rx="2.5" fill={profile.cupGlow} />
                {/* Right Ear Cup */}
                <rect x="119" y="55" width="14" height="27" rx="7" fill="url(#cloudEarGrad)" />
                <rect x="130" y="60" width="5" height="17" rx="2.5" fill={profile.cupGlow} />
              </g>

              {/* CUTE BLUSH CHEEKS */}
              <ellipse cx="56" cy="82" rx="6" ry="3.4" fill="#FF9EB5" opacity="0.65" />
              <ellipse cx="104" cy="82" rx="6" ry="3.4" fill="#FF9EB5" opacity="0.65" />

              {/* EXPRESSIVE REACTIVE EYES */}
              {isBlinking || profile.vibe === 'ad-shield' ? (
                <>
                  <path
                    d="M 60 72 Q 65 76 70 72"
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 90 72 Q 95 76 100 72"
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                </>
              ) : profile.vibe === 'pop-upbeat' ? (
                <>
                  {/* Happy ^ ^ eyes */}
                  <path
                    d="M 60 73 Q 65 65 70 73"
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 90 73 Q 95 65 100 73"
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </>
              ) : profile.vibe === 'lofi-chill' ? (
                <>
                  {/* Dreamy relaxed eyes */}
                  <path
                    d="M 60 70 Q 65 75 70 70"
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 90 70 Q 95 75 100 70"
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                </>
              ) : profile.vibe === 'hiphop-beat' ? (
                <>
                  {/* Cool half-lidded vibe eyes */}
                  <circle cx="65" cy="72" r="4.3" fill="#0F2942" />
                  <circle cx="95" cy="72" r="4.3" fill="#0F2942" />
                  <line x1="59" y1="68" x2="71" y2="70" stroke="#0F2942" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="89" y1="70" x2="101" y2="68" stroke="#0F2942" strokeWidth="2.5" strokeLinecap="round" />
                  <circle cx="66.5" cy="70.8" r="1.3" fill="#FFFFFF" />
                  <circle cx="96.5" cy="70.8" r="1.3" fill="#FFFFFF" />
                </>
              ) : (
                <>
                  {/* Sparkly round cute eyes (idle / dance / rock) */}
                  <circle cx="65" cy="71" r="4.8" fill="#0F2942" />
                  <circle cx="95" cy="71" r="4.8" fill="#0F2942" />
                  <circle cx="66.8" cy="69" r="1.8" fill="#FFFFFF" />
                  <circle cx="96.8" cy="69" r="1.8" fill="#FFFFFF" />
                  {profile.vibe === 'electronic-dance' && (
                    <>
                      <circle cx="63.5" cy="72.5" r="0.9" fill="#BFEFFF" />
                      <circle cx="93.5" cy="72.5" r="0.9" fill="#BFEFFF" />
                    </>
                  )}
                </>
              )}

              {/* CUTE REACTIVE MOUTH */}
              {profile.vibe === 'electronic-dance' || profile.vibe === 'rock-indie' ? (
                <path
                  d="M 74 82 Q 80 91 86 82 Z"
                  fill="#0F2942"
                />
              ) : profile.vibe === 'ad-shield' ? (
                <line
                  x1="76"
                  y1="84"
                  x2="84"
                  y2="84"
                  stroke="#0F2942"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M 74 82 Q 80 88 86 82"
                  fill="none"
                  stroke="#0F2942"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}
            </motion.g>
          </svg>
        </motion.button>
      </div>
    </motion.div>
  );
};
