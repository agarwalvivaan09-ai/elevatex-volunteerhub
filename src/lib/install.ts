import { useEffect, useState } from 'react';

/** Chrome/Edge/Samsung Internet's "install this app" event. Safari and Firefox never send it. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

// The browser sends this once, early, so it is caught when the app starts (this file is imported by main.tsx).
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installedNow = true;
    notify();
  });
}

export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Phones and tablets: where a home-screen app matters most. */
export const isPhone = () => isIos() || /android/i.test(navigator.userAgent);
const runningAsApp = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export function useInstall() {
  const [, rerender] = useState(0);
  useEffect(() => {
    const l = () => rerender((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return {
    /** Open from the home screen, or just installed. */
    installed: installedNow || runningAsApp(),
    /** This browser can install the Hub: a phone, or a desktop browser that offered its install dialog. */
    available: isPhone() || deferred !== null,
    /**
     * Opens the browser's own install dialog. Returns false when the browser has none
     * (iPhone, Firefox, or the dialog was already used): show the steps instead.
     */
    async install(): Promise<boolean> {
      const d = deferred;
      if (!d) return false;
      deferred = null;
      await d.prompt();
      if ((await d.userChoice).outcome === 'accepted') installedNow = true;
      notify();
      return true;
    },
  };
}
