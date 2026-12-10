import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  LogIn,
  LogOut,
  Sparkles,
} from 'lucide-react';
import {
  beginAuthPopupUrl,
  exchangeStaticPkceCode,
  getAuthStatus,
  getPublicSpotifyClientId,
  getStaticRedirectUri,
  isStaticHostingMode,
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
  configured,
  onStatusChanged,
  onShowToast,
}) => {
  const [busy, setBusy] = useState(false);
  const [setupInfoOpen, setSetupInfoOpen] = useState(false);
  const [authIssue, setAuthIssue] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);
  const pkceInFlightRef = useRef(false);
  const handledPkceStatesRef = useRef<Set<string>>(new Set());
  const onStatusChangedRef = useRef(onStatusChanged);
  const onShowToastRef = useRef(onShowToast);
  onStatusChangedRef.current = onStatusChanged;
  onShowToastRef.current = onShowToast;

  const effectiveConfigured = configured || Boolean(getPublicSpotifyClientId());

  const stopPolling = useCallback(() => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const recheckAuthStatus = useCallback(async () => {
    try {
      const data = await getAuthStatus();
      onStatusChangedRef.current(data.connected, data.profile, data.configured);
      return data;
    } catch {
      return null;
    }
  }, []);

  const handlePkcePayload = useCallback(
    async (code: string, state: string) => {
      if (!code || !state) {
        setBusy(false);
        setAuthIssue('Spotify returned an incomplete PKCE authorization response.');
        return;
      }
      if (handledPkceStatesRef.current.has(state)) return;
      handledPkceStatesRef.current.add(state);

      stopPolling();
      popupRef.current = null;
      pkceInFlightRef.current = true;
      try {
        const exchange = await exchangeStaticPkceCode(
          code,
          state,
          getPublicSpotifyClientId(),
        );
        if (!exchange.ok) {
          setBusy(false);
          setAuthIssue(exchange.error || 'Spotify PKCE sign-in failed.');
          return;
        }
        const status = await recheckAuthStatus();
        setBusy(false);
        if (status?.connected) {
          setAuthIssue(null);
          onShowToastRef.current(
            `Signed in as ${status.profile?.displayName || 'Spotify Listener'}`,
          );
        } else {
          setAuthIssue(
            status?.authError || 'Could not load Spotify profile after PKCE exchange.',
          );
        }
      } finally {
        pkceInFlightRef.current = false;
      }
    },
    [recheckAuthStatus, stopPolling],
  );

  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        const status = await recheckAuthStatus();
        setBusy(false);
        if (status?.connected) {
          setAuthIssue(null);
          onShowToastRef.current(
            `Signed in as ${status.profile?.displayName || 'Spotify Listener'}`,
          );
        } else {
          setAuthIssue(
            status?.authError ||
              'Spotify authorized the popup, but your browser did not persist the session cookie inside the preview iframe. Allow third-party cookies for this site or open Nimbus in a full browser tab.',
          );
        }
      } else if (event.data?.type === 'OAUTH_PKCE_CODE') {
        const code = typeof event.data?.code === 'string' ? event.data.code : '';
        const state = typeof event.data?.state === 'string' ? event.data.state : '';
        await handlePkcePayload(code, state);
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setBusy(false);
        const errText =
          typeof event.data?.error === 'string' && event.data.error.trim()
            ? event.data.error
            : 'Spotify sign-in was cancelled or denied.';
        setAuthIssue(errText);
      }
    };

    window.addEventListener('message', onMessage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('nimbus_pkce_channel');
      channel.onmessage = (ev: MessageEvent) => {
        if (ev.data?.type === 'OAUTH_PKCE_CODE') {
          const code = typeof ev.data?.code === 'string' ? ev.data.code : '';
          const state = typeof ev.data?.state === 'string' ? ev.data.state : '';
          void handlePkcePayload(code, state);
        } else if (ev.data?.type === 'OAUTH_AUTH_ERROR') {
          stopPolling();
          popupRef.current = null;
          setBusy(false);
          const errText =
            typeof ev.data?.error === 'string' && ev.data.error.trim()
              ? ev.data.error
              : 'Spotify sign-in was cancelled or denied.';
          setAuthIssue(errText);
        }
      };
    }

    return () => {
      window.removeEventListener('message', onMessage);
      channel?.close();
      stopPolling();
    };
  }, [handlePkcePayload, recheckAuthStatus, stopPolling]);

  const handleConnect = async () => {
    if (!effectiveConfigured) {
      setSetupInfoOpen(true);
      return;
    }
    setAuthIssue(null);
    setBusy(true);
    try {
      const data = await beginAuthPopupUrl();
      if (!data.url) {
        setBusy(false);
        if (data.error && !isStaticHostingMode()) {
          setAuthIssue(data.error);
        } else {
          setSetupInfoOpen(true);
        }
        return;
      }

      const popup = window.open(
        data.url,
        'spotify_oauth_popup',
        'width=540,height=720,menubar=no,toolbar=no',
      );
      popupRef.current = popup;

      if (!popup) {
        setBusy(false);
        onShowToast('Allow popups to sign in with Spotify');
        return;
      }

      stopPolling();
      pollRef.current = window.setInterval(async () => {
        if (pkceInFlightRef.current) return;
        if (!popupRef.current || popupRef.current.closed) {
          stopPolling();
          popupRef.current = null;
          if (pkceInFlightRef.current) return;
          const status = await recheckAuthStatus();
          setBusy(false);
          if (status?.connected) {
            setAuthIssue(null);
            onShowToastRef.current(
              `Signed in as ${status.profile?.displayName || 'Spotify Listener'}`,
            );
          } else if (status?.authError) {
            setAuthIssue(status.authError);
          }
        }
      }, 500);
    } catch {
      setBusy(false);
      onShowToast('Could not start Spotify login');
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await logoutAuth();
      onStatusChanged(false, null, configured);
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

  const staticMode = isStaticHostingMode();
  const redirectUriHint = staticMode
    ? getStaticRedirectUri()
    : typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback`
      : '/auth/callback';

  return (
    <>
      <CloudButton
        variant="primary"
        size="sm"
        disabled={busy}
        onClick={() => void handleConnect()}
      >
        <LogIn className="w-3.5 h-3.5" />
        <span>{busy ? 'Connecting...' : 'Spotify Login'}</span>
      </CloudButton>

      <CloudModal
        open={setupInfoOpen}
        onClose={() => setSetupInfoOpen(false)}
        title="Optional Spotify Account Login"
        subtitle="Public Spotify playlists import and play without logging in. Sign in only if you want private playlists or personal feeds."
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4 text-sm text-[#2A4C6E]">
          <div className="p-4 rounded-3xl bg-[#EDF8FF] border border-white space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[#0F2942]">
              <Sparkles className="w-4 h-4 text-[#2C92D5]" />
              <span>Redirect URI for Spotify Developer Dashboard</span>
            </div>
            <p className="text-xs leading-relaxed">
              In your Spotify Developer App settings, register this exact Redirect URI and add
              your Spotify email under User Management (required in Development Mode):
            </p>
            <code className="block text-xs bg-white px-3 py-2 rounded-2xl border border-[#CBEBFF] text-[#0F2942] break-all select-all">
              {redirectUriHint}
            </code>
          </div>

          {staticMode ? (
            <p className="text-xs leading-relaxed">
              For GitHub Pages static hosting, Nimbus uses secret-free PKCE OAuth. Save{' '}
              <span className="font-semibold text-[#0F2942]">VITE_SPOTIFY_CLIENT_ID</span> under
              GitHub Repository Settings &rarr; Secrets and variables &rarr; Actions &rarr; Variables,
              then <span className="font-semibold text-[#0F2942]">re-run the Deploy workflow</span>{' '}
              so Vite bundles it into your site.
            </p>
          ) : (
            <p className="text-xs leading-relaxed">
              Then set <span className="font-semibold text-[#0F2942]">SPOTIFY_CLIENT_ID</span> and{' '}
              <span className="font-semibold text-[#0F2942]">SPOTIFY_CLIENT_SECRET</span> in your
              project Secrets panel and refresh.
            </p>
          )}

          <div className="flex justify-end">
            <CloudButton variant="primary" size="sm" onClick={() => setSetupInfoOpen(false)}>
              Got it
            </CloudButton>
          </div>
        </div>
      </CloudModal>

      <CloudModal
        open={Boolean(authIssue)}
        onClose={() => setAuthIssue(null)}
        title="Spotify Login Notice"
        subtitle="We spotted why the Spotify login popup didn't finish signing you in:"
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4 text-sm text-[#2A4C6E]">
          <div className="p-4 rounded-3xl bg-[#FFF6F6] border border-white flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#C24141] shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed text-[#5C2323]">{authIssue}</p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {typeof window !== 'undefined' && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#E8F6FF] hover:bg-[#D5EEFF] text-[#17669B] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Full Tab</span>
              </a>
            )}
            <CloudButton variant="primary" size="sm" onClick={() => setAuthIssue(null)}>
              Close
            </CloudButton>
          </div>
        </div>
      </CloudModal>
    </>
  );
};
