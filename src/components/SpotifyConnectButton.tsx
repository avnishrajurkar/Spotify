import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Cookie,
  ExternalLink,
  KeyRound,
  LogIn,
  LogOut,
} from 'lucide-react';
import {
  loginWithSpotifyTokenOrCookie,
  logoutAuth,
} from '../services/nimbusMusicClient';
import type { AccountProfile } from '../types/nimbus';
import { CLOUD_SPRING, CloudButton, CloudModal } from './cloud/CloudPrimitives';

interface SpotifyConnectButtonProps {
  profile: AccountProfile;
  configured: boolean;
  onStatusChanged: (
    connected: boolean,
    profile: AccountProfile | null,
    configured: boolean,
  ) => void;
  onShowToast: (message: string) => void;
}

export const SpotifyConnectButton: React.FC<SpotifyConnectButtonProps> = ({
  profile,
  onStatusChanged,
  onShowToast,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [credentialInput, setCredentialInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = credentialInput.trim();
    if (!cleaned || busy) return;

    setBusy(true);
    setAuthError(null);
    try {
      const result = await loginWithSpotifyTokenOrCookie(cleaned);
      if (result.ok && result.profile) {
        onStatusChanged(true, result.profile, true);
        setCredentialInput('');
        setModalOpen(false);
        onShowToast(`Signed in as ${result.profile.displayName || 'Spotify Listener'}`);
      } else {
        setAuthError(result.error || 'Could not verify Spotify token or cookie.');
      }
    } catch {
      setAuthError('Unexpected network error while checking your Spotify session.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await logoutAuth();
      onStatusChanged(false, null, true);
      onShowToast('Signed out of Spotify');
    } finally {
      setBusy(false);
    }
  };

  if (profile.connected) {
    return (
      <div className="flex items-center gap-2">
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={CLOUD_SPRING}
          className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white/90 border border-white shadow-xs"
        >
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover border border-[#BFEFFF]"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-gradient-to-b from-[#3EA2E3] to-[#237EC0] text-white flex items-center justify-center text-xs font-bold">
              {profile.displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <span className="text-xs font-semibold text-[#0F2942] max-w-[110px] truncate">
            {profile.displayName}
          </span>
          <CheckCircle2 className="w-3.5 h-3.5 text-[#2C92D5] shrink-0" />
        </motion.div>

        <CloudButton
          shape="orb"
          size="sm"
          variant="soft"
          disabled={busy}
          title="Sign out of Spotify"
          aria-label="Sign out of Spotify"
          onClick={() => void handleLogout()}
        >
          <LogOut className="w-3.5 h-3.5" />
        </CloudButton>
      </div>
    );
  }

  return (
    <>
      <CloudButton
        variant="primary"
        size="sm"
        disabled={busy}
        onClick={() => {
          setAuthError(null);
          setModalOpen(true);
        }}
      >
        <LogIn className="w-3.5 h-3.5" />
        <span>Spotify Login</span>
      </CloudButton>

      <CloudModal
        open={modalOpen}
        onClose={() => {
          if (!busy) setModalOpen(false);
        }}
        title="Spotify Token / Cookie Login"
        subtitle="Public playlists work without signing in. Paste your Spotify Web Token or sp_dc cookie to unlock your private playlists & liked songs."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-sm text-[#2A4C6E]">
          <div className="space-y-2">
            <label
              htmlFor="nimbus-spotify-credential"
              className="flex items-center gap-2 text-xs font-semibold text-[#0F2942]"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#2C92D5]" />
              <span>Spotify Access Token (BQ...) or sp_dc Cookie</span>
            </label>
            <textarea
              id="nimbus-spotify-credential"
              value={credentialInput}
              onChange={(e) => setCredentialInput(e.target.value)}
              rows={3}
              spellCheck={false}
              autoComplete="off"
              placeholder="Paste Bearer BQ... token, JSON snippet, or sp_dc=... cookie"
              className="w-full rounded-3xl bg-white/95 border border-[#CBEBFF] focus:border-[#3EA2E3] focus:outline-none px-4 py-3 text-xs font-mono text-[#0F2942] placeholder:text-[#789AB8] shadow-inner resize-none"
            />
          </div>

          {authError && (
            <div className="p-3.5 rounded-3xl bg-[#FFF6F6] border border-[#F7D4D4] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#C24141] shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed text-[#5C2323]">{authError}</p>
            </div>
          )}

          <div className="p-4 rounded-3xl bg-[#EDF8FF] border border-white space-y-2 text-xs leading-relaxed text-[#2A4C6E]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F2942]">
                <Cookie className="w-3.5 h-3.5 text-[#2C92D5]" />
                <span>How to copy your Spotify session token</span>
              </span>
              <a
                href="https://open.spotify.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#17669B] font-semibold hover:underline whitespace-nowrap"
              >
                <span>Open Spotify</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[#3A5F82]">
              <li>
                Sign in at <span className="font-semibold text-[#0F2942]">open.spotify.com</span>{' '}
                and press <span className="font-semibold text-[#0F2942]">F12</span> (DevTools &rarr; Network).
              </li>
              <li>
                Filter by <code className="bg-white px-1.5 py-0.5 rounded text-[#0F2942]">v1/me</code> or{' '}
                <code className="bg-white px-1.5 py-0.5 rounded text-[#0F2942]">api/token</code>{' '}
                (or refresh once).
              </li>
              <li>
                Copy your <code className="bg-white px-1.5 py-0.5 rounded text-[#0F2942]">Authorization: Bearer BQ...</code>{' '}
                token (verified directly from your browser so it never hits server rate limits) and paste it above.
              </li>
            </ol>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <CloudButton
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </CloudButton>
            <CloudButton
              type="submit"
              variant="primary"
              size="sm"
              disabled={busy || !credentialInput.trim()}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{busy ? 'Verifying...' : 'Sign In'}</span>
            </CloudButton>
          </div>
        </form>
      </CloudModal>
    </>
  );
};
