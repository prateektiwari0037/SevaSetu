import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const DISMISS_KEY = 'sevasetu_install_dismissed';
const PwaInstallContext = createContext(null);

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) ||
    window.navigator?.standalone === true
  );
}

function detectPlatform() {
  if (typeof navigator === 'undefined') {
    return { isIOS: false, isAndroid: false, isMobile: false };
  }
  const ua = navigator.userAgent || '';
  const isIOS = /iphone|ipad|ipod/i.test(ua);
  const isAndroid = /android/i.test(ua);
  const isMobile = isIOS || isAndroid || /mobile/i.test(ua);
  return { isIOS, isAndroid, isMobile };
}

export function PwaInstallProvider({ children }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => detectStandalone());
  const [showGuide, setShowGuide] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const platform = useMemo(() => detectPlatform(), []);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const dismissBanner = () => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const triggerInstall = async () => {
    if (deferredPrompt && typeof deferredPrompt.prompt === 'function') {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice?.catch(() => ({ outcome: 'dismissed' }));
      setDeferredPrompt(null);
      if (choice?.outcome === 'accepted') {
        setIsInstalled(true);
      }
      return choice;
    }
    setShowGuide(true);
    return { outcome: 'guide' };
  };

  const value = {
    canPromptNative: Boolean(deferredPrompt),
    isInstalled,
    showGuide,
    setShowGuide,
    bannerDismissed,
    dismissBanner,
    triggerInstall,
    ...platform,
  };

  return (
    <PwaInstallContext.Provider value={value}>{children}</PwaInstallContext.Provider>
  );
}

export function usePwaInstall() {
  const ctx = useContext(PwaInstallContext);
  if (!ctx) {
    return {
      canPromptNative: false,
      isInstalled: false,
      showGuide: false,
      setShowGuide: () => {},
      bannerDismissed: true,
      dismissBanner: () => {},
      triggerInstall: async () => ({ outcome: 'guide' }),
      isIOS: false,
      isAndroid: false,
      isMobile: false,
    };
  }
  return ctx;
}
