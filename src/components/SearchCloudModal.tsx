import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Link2, Music, Play, Plus, Search } from 'lucide-react';
import type { SearchScope, SpotifyTrack } from '../types/nimbus';
import {
  CLOUD_SPRING,
  CloudButton,
  CloudInput,
  CloudModal,
} from './cloud/CloudPrimitives';

interface SearchCloudModalProps {
  open: boolean;
  onClose: () => void;
  catalogTracks: SpotifyTrack[];
  onPlayTrack: (track: SpotifyTrack, queue?: SpotifyTrack[]) => void;
  onImportSpotifyLink: (url: string) => Promise<{ ok: boolean; message: string }>;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

export const SearchCloudModal: React.FC<SearchCloudModalProps> = ({
  open,
  onClose,
  catalogTracks,
  onPlayTrack,
  onImportSpotifyLink,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [linkInput, setLinkInput] = useState('');
  const [activeMode, setActiveMode] = useState<'search' | 'import'>('search');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [tracks, setTracks] = useState<SpotifyTrack[]>(catalogTracks);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setImportStatus(null);
  }, [open]);

  useEffect(() => {
    if (!open || activeMode !== 'search') return;
    const trimmed = query.trim();

    if (!trimmed) {
      setTracks(catalogTracks);
      setErrorMsg(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(
          `/api/music/search?q=${encodeURIComponent(trimmed)}&scope=${scope}`,
        );
        if (!res.ok) throw new Error('Could not search songs right now');
        const data = (await res.json()) as { tracks?: SpotifyTrack[] };
        const fetched = data.tracks ?? [];
        if (fetched.length > 0) {
          setTracks(fetched);
        } else {
          const lower = trimmed.toLowerCase();
          setTracks(
            catalogTracks.filter(
              (t) =>
                t.name.toLowerCase().includes(lower) ||
                t.artists.some((a) => a.toLowerCase().includes(lower)),
            ),
          );
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Search error');
      } finally {
        setLoading(false);
      }
    }, 260);

    return () => window.clearTimeout(timer);
  }, [open, query, scope, catalogTracks, activeMode]);

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkInput.trim()) return;
    setLoading(true);
    setImportStatus(null);
    const result = await onImportSpotifyLink(linkInput.trim());
    setLoading(false);
    setImportStatus(result.message);
    if (result.ok) {
      setLinkInput('');
      onClose();
    }
  };

  return (
    <CloudModal
      open={open}
      onClose={onClose}
      bobbing
      title="Search & Import"
      subtitle="Search official songs, indie covers, remixes & edits — or paste a Spotify link"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <CloudButton
            size="sm"
            variant={activeMode === 'search' ? 'primary' : 'soft'}
            onClick={() => setActiveMode('search')}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search Songs</span>
          </CloudButton>
          <CloudButton
            size="sm"
            variant={activeMode === 'import' ? 'primary' : 'soft'}
            onClick={() => setActiveMode('import')}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Import Spotify Playlist</span>
          </CloudButton>
        </div>

        {activeMode === 'search' && (
          <div className="flex items-center gap-1 bg-[#EBF7FF] p-1 rounded-full">
            {([
              { id: 'all', label: 'All' },
              { id: 'creators', label: 'Edits & Covers' },
              { id: 'official', label: 'Official' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScope(item.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                  scope === item.id
                    ? 'bg-[#2C92D5] text-white'
                    : 'text-[#365B7D] hover:text-[#0F2942]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {activeMode === 'search' ? (
        <>
          <CloudInput
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            placeholder="Search song, creator edit, remix, cover..."
            icon={<Search className="w-4 h-4" />}
            containerClassName="mb-5"
          />

          {errorMsg && (
            <p className="text-xs text-[#9D2E2E] bg-[#FFF0F0] px-4 py-2.5 mb-4 cloud-blob-inner">
              {errorMsg}
            </p>
          )}

          {loading ? (
            <div className="py-10 text-center text-sm text-[#4E6F8E]">
              Searching through the clouds...
            </div>
          ) : tracks.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#4E6F8E]">
              No matching songs found. Try switching to Edits &amp; Covers or another title.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[44vh] overflow-y-auto pr-1">
              {tracks.map((track, idx) => (
                <motion.button
                  key={track.id}
                  type="button"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...CLOUD_SPRING, delay: Math.min(idx * 0.02, 0.2) }}
                  whileHover={{ x: 4, scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    onPlayTrack(track, tracks);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 p-3 bg-white/85 hover:bg-white border-2 border-white text-left cursor-pointer shadow-sm"
                  style={{ borderRadius: '28px 24px 30px 22px / 24px 28px 22px 30px' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {track.albumArt ? (
                      <img
                        src={track.albumArt}
                        alt={track.album}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 object-cover cloud-blob-inner shrink-0 border border-white"
                      />
                    ) : (
                      <div className="w-11 h-11 bg-[#E1F4FF] text-[#2484C4] flex items-center justify-center cloud-blob-inner shrink-0">
                        <Music className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0F2942] truncate">
                        {track.name}
                      </div>
                      <div className="text-xs text-[#4E6F8E] truncate">
                        {track.artists.join(', ')}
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
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-mono-tabular text-[#547594]">
                      {formatDuration(track.durationMs)}
                    </span>
                    <span className="w-8 h-8 flex items-center justify-center bg-[#E4F6FF] text-[#2484C4] cloud-blob-orb">
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </span>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </>
      ) : (
        <form onSubmit={handleImportSubmit} className="space-y-4">
          <CloudInput
            autoFocus
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            onClear={() => setLinkInput('')}
            placeholder="https://open.spotify.com/playlist/... or album/... or track/..."
            icon={<Link2 className="w-4 h-4" />}
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-[#4E6F8E]">
              Retrieves all public songs and opens the playlist immediately.
            </p>
            <CloudButton
              type="submit"
              variant="primary"
              size="sm"
              disabled={loading || !linkInput.trim()}
            >
              <Plus className="w-4 h-4" />
              <span>{loading ? 'Importing...' : 'Load Playlist'}</span>
            </CloudButton>
          </div>
          {importStatus && (
            <div className="text-xs text-[#155C8E] bg-[#E8F7FF] px-4 py-3 border border-white cloud-blob-inner">
              {importStatus}
            </div>
          )}
        </form>
      )}
    </CloudModal>
  );
};
