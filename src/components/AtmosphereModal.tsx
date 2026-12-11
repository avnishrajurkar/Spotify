import React, { useRef } from 'react';
import { Cloud, Disc, Droplets, Flame, SunMoon, Trash2, Upload } from 'lucide-react';
import type { AmbientConfig, ThemeId } from '../types/nimbus';
import {
  TIME_AROMA_PROFILES,
  resolveTimeAroma,
  type TimeAromaMode,
} from '../utils/timeAroma';
import { CloudButton, CloudModal } from './cloud/CloudPrimitives';

const AROMA_OPTIONS: Array<{ id: TimeAromaMode; label: string }> = [
  { id: 'auto', label: 'Auto (Clock)' },
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

interface AtmosphereModalProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  ambient: AmbientConfig;
  onChangeAmbient: (next: AmbientConfig) => void;
  hasCustomBg: boolean;
  customBgName?: string;
  onUploadCustomBg: (file: File) => void;
  onClearCustomBg: () => void;
}

export const AtmosphereModal: React.FC<AtmosphereModalProps> = ({
  open,
  onClose,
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

  const update = (patch: Partial<AmbientConfig>) => {
    onChangeAmbient({ ...ambient, ...patch });
  };

  const activeAroma = resolveTimeAroma(ambient.timeAroma ?? 'auto');
  const activeProfile = TIME_AROMA_PROFILES[activeAroma];

  return (
    <CloudModal
      open={open}
      onClose={onClose}
      title="Sky & Sound Studio"
      subtitle="Tune time-of-day sky aroma, cloud fog density, Web Audio ambience, and backdrops"
    >
      <div className="space-y-6">
        {/* Time-of-Day Sky Aroma */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#0F2942] flex items-center gap-2">
              <SunMoon className="w-4 h-4 text-[#3898D4]" />
              <span>Time-of-Day Sky Aroma</span>
            </h3>
            <span className="text-[11px] font-medium text-[#2C92D5]">
              {activeProfile.label}
            </span>
          </div>

          <div
            className="p-4 bg-[#F2FAFF]/90 border border-white space-y-2.5"
            style={{ borderRadius: '28px 24px 30px 26px / 22px 28px 24px 30px' }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {AROMA_OPTIONS.map((opt) => {
                const selected = (ambient.timeAroma ?? 'auto') === opt.id;
                return (
                  <CloudButton
                    key={opt.id}
                    size="sm"
                    variant={selected ? 'primary' : 'soft'}
                    onClick={() => update({ timeAroma: opt.id })}
                  >
                    {opt.label}
                  </CloudButton>
                );
              })}
            </div>
            <p className="text-xs text-[#4E6F8E]">
              {activeProfile.subtitle}. In Auto mode, morning, afternoon, sunset, and night skies shift naturally by your local clock.
            </p>
          </div>
        </section>

        {/* Sky Theme & Fog Controls */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0F2942] flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#3898D4]" />
              <span>Atmosphere &amp; Fog Veil</span>
            </h3>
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

          <div
            className="p-4 bg-[#F2FAFF]/90 border border-white space-y-4"
            style={{ borderRadius: '30px 26px 32px 24px / 24px 30px 26px 32px' }}
          >
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="scrim-opacity-slider"
                className="text-xs font-medium text-[#2C4D6E]"
              >
                Fog Density (Scrim Opacity)
              </label>
              <div className="flex items-center gap-3 w-52">
                <input
                  id="scrim-opacity-slider"
                  type="range"
                  min={0.04}
                  max={0.68}
                  step={0.02}
                  value={ambient.scrimOpacity}
                  onChange={(e) =>
                    update({ scrimOpacity: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#3898D4] cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#4E6F8E] w-10 text-right">
                  {Math.round(ambient.scrimOpacity * 100)}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="backdrop-blur-slider"
                className="text-xs font-medium text-[#2C4D6E]"
              >
                Cloud Softness (Backdrop Blur)
              </label>
              <div className="flex items-center gap-3 w-52">
                <input
                  id="backdrop-blur-slider"
                  type="range"
                  min={0}
                  max={6}
                  step={0.5}
                  value={ambient.backdropBlur}
                  onChange={(e) =>
                    update({ backdropBlur: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#3898D4] cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#4E6F8E] w-10 text-right">
                  {ambient.backdropBlur}x
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-[#2C4D6E]">
                Sky Particles
              </span>
              <div className="flex items-center gap-1.5">
                {(['none', 'drizzle', 'motes'] as const).map((pt) => (
                  <CloudButton
                    key={pt}
                    size="sm"
                    variant={ambient.particleType === pt ? 'primary' : 'soft'}
                    onClick={() => update({ particleType: pt })}
                    className="capitalize"
                  >
                    {pt}
                  </CloudButton>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Pure Web Audio Ambience Mixer */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-[#0F2942]">
            Web Audio Ambience Layer
          </h3>
          <div
            className="p-4 bg-[#F2FAFF]/90 border border-white space-y-3.5"
            style={{ borderRadius: '28px 32px 24px 30px / 26px 24px 32px 26px' }}
          >
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="rain-slider"
                className="text-xs font-medium text-[#2C4D6E] flex items-center gap-2"
              >
                <Droplets className="w-4 h-4 text-[#3898D4]" />
                <span>Soft Cloud Rain (~1100Hz)</span>
              </label>
              <div className="flex items-center gap-3 w-52">
                <input
                  id="rain-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambient.rainLevel}
                  onChange={(e) => update({ rainLevel: Number(e.target.value) })}
                  className="flex-1 accent-[#3898D4] cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#4E6F8E] w-10 text-right">
                  {Math.round(ambient.rainLevel * 100)}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="vinyl-slider"
                className="text-xs font-medium text-[#2C4D6E] flex items-center gap-2"
              >
                <Disc className="w-4 h-4 text-[#3898D4]" />
                <span>Warm Vinyl Crackle (~1600Hz)</span>
              </label>
              <div className="flex items-center gap-3 w-52">
                <input
                  id="vinyl-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambient.vinylLevel}
                  onChange={(e) =>
                    update({ vinylLevel: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#3898D4] cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#4E6F8E] w-10 text-right">
                  {Math.round(ambient.vinylLevel * 100)}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="hearth-slider"
                className="text-xs font-medium text-[#2C4D6E] flex items-center gap-2"
              >
                <Flame className="w-4 h-4 text-[#3898D4]" />
                <span>Sunlit Hearth Rumble (~280Hz)</span>
              </label>
              <div className="flex items-center gap-3 w-52">
                <input
                  id="hearth-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambient.hearthLevel}
                  onChange={(e) =>
                    update({ hearthLevel: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#3898D4] cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-[#4E6F8E] w-10 text-right">
                  {Math.round(ambient.hearthLevel * 100)}%
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Custom Background in IndexedDB */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-[#0F2942]">
            Custom Sky Backdrop (IndexedDB)
          </h3>
          <div
            className="p-4 bg-[#F2FAFF]/90 border border-white flex flex-wrap items-center justify-between gap-3"
            style={{ borderRadius: '26px 30px 22px 28px / 22px 28px 26px 30px' }}
          >
            <div className="text-xs text-[#4E6F8E]">
              {hasCustomBg
                ? `Active custom backdrop: ${customBgName || 'Uploaded sky'}`
                : 'Upload an image or looping video to blend behind the volumetric clouds.'}
            </div>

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
                <CloudButton
                  size="sm"
                  variant="ghost"
                  onClick={onClearCustomBg}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </CloudButton>
              )}
            </div>
          </div>
        </section>
      </div>
    </CloudModal>
  );
};
