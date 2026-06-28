'use client';

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * t55 — "Add to home screen". Captures the browser's `beforeinstallprompt` (so it
 * only shows when the app is actually installable and not already installed) and
 * surfaces a dismissible banner. Renders nothing until the browser offers install.
 */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferred(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!deferred || dismissed) return null;

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice.catch(() => undefined);
    setDeferred(null);
  }

  return (
    <div className="fixed inset-x-0 bottom-4 z-50 mx-auto w-[calc(100%-2rem)] max-w-md">
      <div className="flex items-center gap-3 rounded-2xl bg-surface-container-lowest px-4 py-3 shadow-ambient-lg">
        <span className="text-2xl" aria-hidden="true">
          🍦
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-body-md font-semibold text-on-surface">Install ScoopRoute</p>
          <p className="text-label-sm text-on-surface-variant">
            Add it to your home screen for one-tap scoops.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void install()}
          className="shrink-0 rounded-full bg-primary px-4 py-1.5 text-label-md font-semibold text-on-primary"
        >
          Install
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss"
          className="shrink-0 rounded-full p-1 text-on-surface-variant hover:text-on-surface"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
