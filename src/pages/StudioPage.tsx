import React, { useRef } from 'react';
import {
  Cloud,
  Disc,
  Droplets,
  Flame,
  Shield,
  ShieldCheck,
  SkipForward,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import type {
  AdBlockEvent,
  AdBlockerMode,
  AmbientConfig,
  ThemeId,
} from '../types/nimbus';
import { CloudButton, CloudCard } from '../components/cloud/CloudPrimitives';

interface StudioPageProps {
  mode: AdBlockerMode;
  onChangeMode: (m: AdBlockerMode) => void;
  muteWhileManualWaiting: boolean;
  onToggleMuteManual: (v: boolean) => void;
  adsBlockedTotal: number;
  recentEvents: AdBlockEvent[];
  hasActiveAd: boolean;
  onSkipAdNow: () => void;
  onSimulateAd: () => void;
  theme: ThemeId;
  onChangeTheme: (t: ThemeId) => void;
  ambient: AmbientConfig;
  onChangeAmbient: (a: AmbientConfig) => void;
  hasCustomBg: boolean;
  customBgName?: string;
  onUploadCustomBg: (file: File) => void;
  onClearCustomBg: () => void;
}

export const StudioPage: React.FC<StudioPageProps> = ({
  mode,
  onChangeMode,
  muteWhileManualWaiting,
  onToggleMuteManual,
  adsBlockedTotal,
  recentEvents,
  hasActiveAd,
  onSkipAdNow,
  onSimulateAd,
  theme,
  onChangeTheme,
  ambient,
  onChangeAmbient,
  hasCustomBg,
  customBgName,
  onUploadCustomBg,
  onClearCustomBg,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updateAmbient = (patch: Partial<AmbientConfig>) => {
    onChangeAmbient({ ...ambient, ...patch });
  };

  return (
    <div className="space-y-6">
      <CloudCard className="p-6 sm:p-7">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F2942]">
          Ad-Shield &amp; Atmosphere Studio
        </h1>
        <p className="text-xs sm:text-sm text-[#4E6F8E] mt-1">
          Configure client-side ad shielding, Web Audio rain/vinyl/hearth layers, and sky fog density.
        </p>
      </CloudCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Ad-Shield Panel */}
        <CloudCard className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#E4F6FF] text-[#2484C4] flex items-center justify-center border border-white">
                {hasActiveAd ? (
                  <Shield className="w-5 h-5" />
                ) : (
                  <ShieldCheck className="w-5 h-5" />
                )}
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0F2942]">
                  Ad-Shield Control
                </h2>
                <p className="text-xs text-[#4E6F8E]">
                  Client-side mute, chord bridge &amp; skip
                </p>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] text-[#527494]">Blocked total</div>
              <div className="font-display text-2xl font-bold font-mono-tabular text-[#0F2942]">
                {adsBlockedTotal}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveAd && (
              <CloudButton variant="primary" size="sm" onClick={onSkipAdNow}>
                <SkipForward className="w-4 h-4" />
                <span>Skip Ad Now</span>
              </CloudButton>
            )}
            <CloudButton variant="shield" size="sm" onClick={onSimulateAd}>
              <Zap className="w-3.5 h-3.5" />
              <span>Test Ad Skip</span>
            </CloudButton>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onChangeMode('auto')}
              className={`text-left p-4 rounded-2xl border cursor-pointer transition-all ${
                mode === 'auto'
                  ? 'bg-[#E4F5FF] border-[#78C7F0]'
                  : 'bg-white/75 border-white hover:bg-white'
              }`}
            >
              <div className="font-display text-sm font-semibold text-[#0F2942]">
                Auto Blocker
              </div>
              <p className="text-xs text-[#4E6F8E] mt-1">
                Mutes &amp; skips within 1s, continues music
              </p>
            </button>

            <button
              type="button"
              onClick={() => onChangeMode('manual')}
              className={`text-left p-4 rounded-2xl border cursor-pointer transition-all ${
                mode === 'manual'
                  ? 'bg-[#E4F5FF] border-[#78C7F0]'
                  : 'bg-white/75 border-white hover:bg-white'
              }`}
            >
              <div className="font-display text-sm font-semibold text-[#0F2942]">
                Manual Blocker
              </div>
              <p className="text-xs text-[#4E6F8E] mt-1">
                Flags ad, shows instant Skip Ad button
              </p>
            </button>
          </div>

          {mode === 'manual' && (
            <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-white/80 border border-white cursor-pointer">
              <input
                type="checkbox"
                checked={muteWhileManualWaiting}
                onChange={(e) => onToggleMuteManual(e.target.checked)}
                className="w-4 h-4 accent-[#2C92D5]"
              />
              <span className="text-xs font-medium text-[#1F3F5E]">
                Mute ad audio while waiting for Skip Ad
              </span>
            </label>
          )}

          <div>
            <h3 className="text-xs font-semibold text-[#365B7D] mb-2">
              Recent activity log
            </h3>
            {recentEvents.length === 0 ? (
              <div className="p-4 rounded-2xl bg-white/65 border border-white text-xs text-[#547594] text-center">
                No ads intercepted yet.
              </div>
            ) : (
              <ul className="space-y-1.5">
                {recentEvents.slice(0, 5).map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-2xl bg-white/80 border border-white text-xs"
                  >
                    <span className="truncate text-[#0F2942]">
                      {ev.label} · <span className="text-[#4E6F8E]">{ev.action}</span>
                    </span>
                    <span className="font-mono-tabular text-[#547594] shrink-0">
                      {ev.timestamp}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CloudCard>

        {/* Fog + Web Audio Ambience Panel */}
        <CloudCard className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#0F2942] flex items-center gap-2">
              <Cloud className="w-5 h-5 text-[#2C92D5]" />
              <span>Sky &amp; Web Audio Mixer</span>
            </h2>
            <div className="flex items-center gap-1.5">
              {(['cloud', 'mist', 'daylight'] as ThemeId[]).map((t) => (
                <CloudButton
                  key={t}
                  size="sm"
                  variant={theme === t ? 'primary' : 'soft'}
                  onClick={() => onChangeTheme(t)}
                  className="capitalize"
                >
                  {t}
                </CloudButton>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white/75 border border-white space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#2C4D6E]">
                Fog Density (Scrim)
              </span>
              <div className="flex items-center gap-3 w-48">
                <input
                  type="range"
                  min={0.04}
                  max={0.68}
                  step={0.02}
                  value={ambient.scrimOpacity}
                  onChange={(e) =>
                    updateAmbient({ scrimOpacity: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#2C92D5] cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#4E6F8E] w-9 text-right">
                  {Math.round(ambient.scrimOpacity * 100)}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#2C4D6E]">
                Backdrop Softness
              </span>
              <div className="flex items-center gap-3 w-48">
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={0.5}
                  value={ambient.backdropBlur}
                  onChange={(e) =>
                    updateAmbient({ backdropBlur: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#2C92D5] cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#4E6F8E] w-9 text-right">
                  {ambient.backdropBlur}x
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#2C4D6E]">
                Sky Particles
              </span>
              <div className="flex items-center gap-1.5">
                {(['none', 'drizzle', 'motes'] as const).map((pt) => (
                  <CloudButton
                    key={pt}
                    size="sm"
                    variant={ambient.particleType === pt ? 'primary' : 'soft'}
                    onClick={() => updateAmbient({ particleType: pt })}
                    className="capitalize"
                  >
                    {pt}
                  </CloudButton>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white/75 border border-white space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#2C4D6E] flex items-center gap-2">
                <Droplets className="w-4 h-4 text-[#2C92D5]" />
                <span>Rain (~1100Hz)</span>
              </span>
              <div className="flex items-center gap-3 w-48">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambient.rainLevel}
                  onChange={(e) =>
                    updateAmbient({ rainLevel: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#2C92D5] cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#4E6F8E] w-9 text-right">
                  {Math.round(ambient.rainLevel * 100)}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#2C4D6E] flex items-center gap-2">
                <Disc className="w-4 h-4 text-[#2C92D5]" />
                <span>Vinyl (~1600Hz)</span>
              </span>
              <div className="flex items-center gap-3 w-48">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambient.vinylLevel}
                  onChange={(e) =>
                    updateAmbient({ vinylLevel: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#2C92D5] cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#4E6F8E] w-9 text-right">
                  {Math.round(ambient.vinylLevel * 100)}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#2C4D6E] flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#2C92D5]" />
                <span>Hearth (~280Hz)</span>
              </span>
              <div className="flex items-center gap-3 w-48">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambient.hearthLevel}
                  onChange={(e) =>
                    updateAmbient({ hearthLevel: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#2C92D5] cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#4E6F8E] w-9 text-right">
                  {Math.round(ambient.hearthLevel * 100)}%
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white/75 border border-white flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#4E6F8E]">
              {hasCustomBg
                ? `Backdrop: ${customBgName || 'Custom sky'}`
                : 'Upload custom sky image or video (IndexedDB)'}
            </span>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadCustomBg(file);
                  e.target.value = '';
                }}
              />
              <CloudButton
                size="sm"
                variant="soft"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Sky</span>
              </CloudButton>
              {hasCustomBg && (
                <CloudButton size="sm" variant="ghost" onClick={onClearCustomBg}>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </CloudButton>
              )}
            </div>
          </div>
        </CloudCard>
      </div>
    </div>
  );
};
