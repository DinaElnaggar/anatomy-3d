import { useEffect, useState } from 'react';

/** The event Chrome, Edge and Android browsers fire when the app can be installed. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  // iPadOS reports itself as a Mac with touch
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// The event can fire before React renders, so catch it as early as possible.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as BeforeInstallPromptEvent;
  listeners.forEach((l) => l());
});

export function InstallButton() {
  const [installed, setInstalled] = useState(isStandalone);
  const [canPrompt, setCanPrompt] = useState(() => deferred !== null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const onReady = () => setCanPrompt(true);
    const onInstalled = () => {
      deferred = null;
      setInstalled(true);
    };
    listeners.add(onReady);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      listeners.delete(onReady);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  const onClick = async () => {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === 'accepted') setInstalled(true);
      deferred = null;
      setCanPrompt(false);
    } else {
      // iPhone/iPad Safari, Firefox, or the browser has not offered install yet
      setHelp(true);
    }
  };

  return (
    <>
      <button className="install" onClick={onClick} title="Install app" aria-label="Install app">
        <span aria-hidden>⬇</span>
        <span className="install-label">Install app</span>
      </button>
      {help && (
        <div className="modal" onClick={() => setHelp(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="sheet-close" onClick={() => setHelp(false)} aria-label="Close">
              ✕
            </button>
            <h2>Install Anatomy 3D</h2>
            {isIOS() ? (
              <ol>
                <li>
                  Tap the <b>Share</b> button <span aria-hidden>(□↑)</span> at the bottom of Safari.
                </li>
                <li>
                  Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.
                </li>
              </ol>
            ) : (
              <ol>
                <li>
                  Open your browser menu (<b>⋮</b> or <b>…</b>).
                </li>
                <li>
                  Choose <b>Install app</b> or <b>Add to Home screen</b>.
                </li>
              </ol>
            )}
            <p className="muted">
              {canPrompt
                ? ''
                : 'If you do not see the option, open this site in Chrome (Android) or Safari (iPhone).'}{' '}
              Once installed, it opens full-screen from your home screen and works offline.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
