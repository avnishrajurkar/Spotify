import React, { useState } from 'react';
import { Cloud, Heart, History, Link2, Music, Play, Plus, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import type {
  CustomPlaylist,
  ListeningHistoryEntry,
  SavedLinkPlaylist,
  SpotifyPlaylist,
  SpotifyTrack,
} from '../types/nimbus';
import {
  CLOUD_SPRING,
  CloudButton,
  CloudCard,
  CloudInput,
} from '../components/cloud/CloudPrimitives';
import { TrackListTable } from '../components/TrackListTable';

interface LibraryPageProps {
  spotifyConnected: boolean;
  userSpotifyPlaylists: SpotifyPlaylist[];
  savedLinks: SavedLinkPlaylist[];
  customPlaylists: CustomPlaylist[];
  likedTracks: SpotifyTrack[];
  history: ListeningHistoryEntry[];
  currentTrackId?: string | null;
  isPlaying: boolean;
  likedIds: Set<string>;
  onOpenPlaylist: (
    id: string,
    source: 'imported' | 'featured' | 'custom' | 'spotify',
  ) => void;
  onExploreHome: () => void;
  onCreateCustomPlaylist: (name: string) => void;
  onDeleteCustomPlaylist: (id: string) => void;
  onRemoveSavedLink: (id: string) => void;
  onClearHistory: () => void;
  onImportSpotifyLink: (url: string) => Promise<{ ok: boolean; message: string }>;
  onPlayTrack: (track: SpotifyTrack, queue: SpotifyTrack[]) => void;
  onTogglePlay: () => void;
  onToggleLike: (track: SpotifyTrack) => void;
  onAddToQueue: (track: SpotifyTrack) => void;
  onPlayNext: (track: SpotifyTrack) => void;
  onOpenLyricsForTrack: (track: SpotifyTrack) => void;
  onAddToPlaylist: (playlistId: string, track: SpotifyTrack) => void;
  onCreatePlaylistWithTrack: (name: string, track: SpotifyTrack) => void;
  onSelectArtist: (artistName: string, artistId?: string) => void;
}

type LibraryTab = 'playlists' | 'liked' | 'history';

export const LibraryPage: React.FC<LibraryPageProps> = ({
  spotifyConnected,
  userSpotifyPlaylists,
  savedLinks,
  customPlaylists,
  likedTracks,
  history,
  currentTrackId,
  isPlaying,
  likedIds,
  onOpenPlaylist,
  onExploreHome,
  onCreateCustomPlaylist,
  onDeleteCustomPlaylist,
  onRemoveSavedLink,
  onClearHistory,
  onImportSpotifyLink,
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
  const [tab, setTab] = useState<LibraryTab>('playlists');
  const [newName, setNewName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const tabs: Array<{ id: LibraryTab; label: string; icon: React.ReactNode }> = [
    { id: 'playlists', label: 'Playlists', icon: <Music className="w-3.5 h-3.5" /> },
    {
      id: 'liked',
      label: `Liked (${likedTracks.length})`,
      icon: <Heart className="w-3.5 h-3.5" />,
    },
    {
      id: 'history',
      label: `History (${history.length})`,
      icon: <History className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="space-y-6">
      <CloudCard shape="cloud" className="p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F2942]">
              Your Cloud Library
            </h1>
            <p className="text-xs sm:text-sm text-[#4E6F8E] mt-1">
              {spotifyConnected
                ? 'Synced with your Spotify playlists & liked songs, plus custom cloud mixes.'
                : 'Create custom mixes, import any public Spotify URL, and manage liked songs.'}
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-full bg-white/75 border border-white shadow-xs self-start">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    active ? 'text-white' : 'text-[#2A4C6E] hover:text-[#0F2942]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nimbus-library-tab-pill"
                      transition={CLOUD_SPRING}
                      className="absolute inset-0 rounded-full bg-gradient-to-b from-[#3EA2E3] to-[#237EC0] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {tab === 'playlists' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newName.trim()) return;
                onCreateCustomPlaylist(newName.trim());
                setNewName('');
              }}
              className="flex items-center gap-2"
            >
              <CloudInput
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onClear={() => setNewName('')}
                placeholder="Create a new playlist..."
                containerClassName="flex-1"
              />
              <CloudButton type="submit" variant="soft" disabled={!newName.trim()}>
                <Plus className="w-4 h-4" />
                <span>Create</span>
              </CloudButton>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!linkUrl.trim()) return;
                setImporting(true);
                const res = await onImportSpotifyLink(linkUrl.trim());
                setImporting(false);
                setFeedback(res.message);
                if (res.ok) setLinkUrl('');
              }}
              className="flex items-center gap-2"
            >
              <CloudInput
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onClear={() => setLinkUrl('')}
                placeholder="Import https://open.spotify.com/playlist/..."
                icon={<Link2 className="w-4 h-4" />}
                containerClassName="flex-1"
              />
              <CloudButton
                type="submit"
                variant="primary"
                disabled={importing || !linkUrl.trim()}
              >
                <span>{importing ? 'Loading...' : 'Import'}</span>
              </CloudButton>
            </form>
          </div>
        )}

        {feedback && <p className="text-xs text-[#17669B] mt-3">{feedback}</p>}
      </CloudCard>

      {tab === 'playlists' && (
        <div className="space-y-6">
          {userSpotifyPlaylists.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-semibold text-[#0F2942] mb-3 px-1">
                Your Spotify Playlists
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {userSpotifyPlaylists.map((pl, idx) => (
                  <CloudCard
                    key={`lib_sp_${pl.id}`}
                    interactive
                    staggerDelay={idx * 0.03}
                    onClick={() => onOpenPlaylist(pl.id, 'spotify')}
                    className="p-4 flex items-center gap-3.5"
                  >
                    {pl.imageUrl ? (
                      <img
                        src={pl.imageUrl}
                        alt={pl.name}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 object-cover rounded-2xl border border-white shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-[#E4F6FF] text-[#2484C4] flex items-center justify-center border border-white shrink-0">
                        <Music className="w-6 h-6" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-display text-sm font-semibold text-[#0F2942] truncate">
                        {pl.name}
                      </div>
                      <div className="text-xs text-[#527494] mt-0.5 truncate">
                        {pl.trackCount} songs · {pl.ownerName || 'Spotify'}
                      </div>
                    </div>
                  </CloudCard>
                ))}
              </div>
            </section>
          )}

          {savedLinks.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-semibold text-[#0F2942] mb-3 px-1">
                Imported Spotify Links
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {savedLinks.map((item, idx) => (
                  <CloudCard
                    key={item.id}
                    interactive
                    staggerDelay={idx * 0.03}
                    onClick={() => onOpenPlaylist(item.id, 'imported')}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 object-cover rounded-2xl border border-white shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-[#E4F6FF] text-[#2484C4] flex items-center justify-center border border-white shrink-0">
                          <Link2 className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-display text-sm font-semibold text-[#0F2942] truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-[#527494] mt-0.5">
                          {item.tracks?.length ?? 0} songs · Imported
                        </div>
                      </div>
                    </div>

                    <CloudButton
                      shape="orb"
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${item.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveSavedLink(item.id);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </CloudButton>
                  </CloudCard>
                ))}
              </div>
            </section>
          )}

          {customPlaylists.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-semibold text-[#0F2942] mb-3 px-1">
                Custom Cloud Playlists
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {customPlaylists.map((cpl, idx) => (
                  <CloudCard
                    key={cpl.id}
                    interactive
                    staggerDelay={idx * 0.03}
                    onClick={() => onOpenPlaylist(cpl.id, 'custom')}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#D8F3FF] to-[#BFEFFF] text-[#17669B] flex items-center justify-center border border-white shrink-0">
                        <Cloud className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-sm font-semibold text-[#0F2942] truncate">
                          {cpl.name}
                        </div>
                        <div className="text-xs text-[#527494] mt-0.5">
                          {cpl.tracks.length} songs · Custom
                        </div>
                      </div>
                    </div>

                    <CloudButton
                      shape="orb"
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete ${cpl.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustomPlaylist(cpl.id);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </CloudButton>
                  </CloudCard>
                ))}
              </div>
            </section>
          )}

          {userSpotifyPlaylists.length === 0 &&
            savedLinks.length === 0 &&
            customPlaylists.length === 0 && (
              <CloudCard className="p-8 text-center space-y-3">
                <p className="text-sm text-[#4E6F8E]">
                  Your personal library is ready — create a custom playlist above, import a Spotify link, or explore curated mixes on Home.
                </p>
                <div className="flex justify-center">
                  <CloudButton variant="soft" size="sm" onClick={onExploreHome}>
                    Explore Featured Mixes
                  </CloudButton>
                </div>
              </CloudCard>
            )}
        </div>
      )}

      {tab === 'liked' && (
        <div className="space-y-4">
          {likedTracks.length > 0 && (
            <div className="flex justify-end">
              <CloudButton
                variant="primary"
                onClick={() => onPlayTrack(likedTracks[0], likedTracks)}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play All Liked</span>
              </CloudButton>
            </div>
          )}
          <TrackListTable
            tracks={likedTracks}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            likedIds={likedIds}
            customPlaylists={customPlaylists}
            emptyText="Tap the heart icon on any song to save it here."
            onPlayTrack={onPlayTrack}
            onTogglePlay={onTogglePlay}
            onToggleLike={onToggleLike}
            onAddToQueue={onAddToQueue}
            onPlayNext={onPlayNext}
            onOpenLyricsForTrack={onOpenLyricsForTrack}
            onAddToPlaylist={onAddToPlaylist}
            onCreatePlaylistWithTrack={onCreatePlaylistWithTrack}
            onSelectArtist={onSelectArtist}
          />
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-4">
          {history.length > 0 && (
            <div className="flex justify-end">
              <CloudButton variant="soft" size="sm" onClick={onClearHistory}>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </CloudButton>
            </div>
          )}
          <TrackListTable
            tracks={history.map((h) => h.track)}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            likedIds={likedIds}
            customPlaylists={customPlaylists}
            emptyText="No listening history yet."
            onPlayTrack={onPlayTrack}
            onTogglePlay={onTogglePlay}
            onToggleLike={onToggleLike}
            onAddToQueue={onAddToQueue}
            onPlayNext={onPlayNext}
            onOpenLyricsForTrack={onOpenLyricsForTrack}
            onAddToPlaylist={onAddToPlaylist}
            onCreatePlaylistWithTrack={onCreatePlaylistWithTrack}
            onSelectArtist={onSelectArtist}
          />
        </div>
      )}
    </div>
  );
};
