import React from 'react';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePwaInstall } from '../../context/PwaInstallContext';
import { Modal } from './Modal';
import Button from './Button';

export function InstallAppButton({ variant = 'pill', className = '', onAfterClick }) {
  const { isInstalled, triggerInstall } = usePwaInstall();
  if (isInstalled) return null;

  const handleClick = async () => {
    await triggerInstall();
    onAfterClick?.();
  };

  if (variant === 'menu-item') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-xs font-bold text-primary-700 bg-primary-50 hover:bg-primary-100 transition ${className}`}
      >
        <Download className="w-4 h-4 shrink-0 text-coral-500" aria-hidden="true" />
        <span>Install SevaSetu App / Add Shortcut</span>
      </button>
    );
  }

  if (variant === 'sidebar') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center w-full px-3 py-2 text-xs font-semibold text-primary-200 hover:bg-primary-900/50 rounded-xl transition ${className}`}
      >
        <Download className="w-4 h-4 mr-2.5 text-coral-400 shrink-0" aria-hidden="true" />
        <span>Install App / Shortcut</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Install SevaSetu app"
      title="Install app or add shortcut"
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-primary-200 bg-primary-50 text-primary-700 hover:bg-primary-100 transition ${className}`}
    >
      <Download className="w-3.5 h-3.5 text-coral-500 shrink-0" aria-hidden="true" />
      <span>Install App</span>
    </button>
  );
}

export function InstallAppBanner() {
  const {
    isInstalled,
    canPromptNative,
    isMobile,
    bannerDismissed,
    dismissBanner,
    triggerInstall,
  } = usePwaInstall();

  if (isInstalled || bannerDismissed || (!canPromptNative && !isMobile)) {
    return null;
  }

  return (
    <aside
      aria-label="Install SevaSetu mobile app"
      className="mobile-install-banner lg:hidden fixed left-3 right-3 z-30 rounded-2xl border border-primary-200 bg-white/95 backdrop-blur-md shadow-float p-3 flex items-center gap-3"
    >
      <img
        src="/icon-192.png"
        alt=""
        className="w-11 h-11 rounded-xl shrink-0 shadow-xs"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-extrabold text-slate-900 truncate">Install SevaSetu App</p>
        <p className="text-[11px] text-slate-500 truncate">
          Add shortcut to home screen for fast app access
        </p>
      </div>
      <Button size="sm" onClick={triggerInstall} icon={Download} className="shrink-0 !px-3 !py-1.5 !min-h-9 text-xs">
        Install
      </Button>
      <button
        type="button"
        onClick={dismissBanner}
        aria-label="Dismiss install banner"
        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 shrink-0"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </aside>
  );
}

export function InstallAppGuideModal() {
  const { showGuide, setShowGuide, isIOS } = usePwaInstall();

  return (
    <Modal
      open={showGuide}
      onClose={() => setShowGuide(false)}
      title="Install SevaSetu on Your Device"
      size="sm"
      footer={
        <Button onClick={() => setShowGuide(false)} size="sm">
          Got it
        </Button>
      }
    >
      <div className="space-y-4 text-sm text-slate-600">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-primary-50 border border-primary-100">
          <Smartphone className="w-8 h-8 text-primary-600 shrink-0" aria-hidden="true" />
          <p className="text-xs text-slate-700 leading-relaxed">
            Add <strong>SevaSetu</strong> to your home screen to launch it full-screen like a native app without browser bars.
          </p>
        </div>

        {isIOS ? (
          <ol className="space-y-2.5 text-xs">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary-600 text-white font-bold flex items-center justify-center shrink-0">1</span>
              <span>
                Tap the <Share className="inline w-3.5 h-3.5 text-primary-600 mx-0.5" aria-hidden="true" /> <strong>Share</strong> button at the bottom of Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary-600 text-white font-bold flex items-center justify-center shrink-0">2</span>
              <span>
                Scroll down and choose <PlusSquare className="inline w-3.5 h-3.5 text-primary-600 mx-0.5" aria-hidden="true" /> <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary-600 text-white font-bold flex items-center justify-center shrink-0">3</span>
              <span>Tap <strong>Add</strong> in the top-right corner to create your app shortcut.</span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-2.5 text-xs">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary-600 text-white font-bold flex items-center justify-center shrink-0">1</span>
              <span>
                Open your browser menu <MoreVertical className="inline w-3.5 h-3.5 text-primary-600" aria-hidden="true" /> (top-right corner in Chrome / Edge).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary-600 text-white font-bold flex items-center justify-center shrink-0">2</span>
              <span>
                Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary-600 text-white font-bold flex items-center justify-center shrink-0">3</span>
              <span>Confirm <strong>Install</strong> to place the SevaSetu app icon on your phone.</span>
            </li>
          </ol>
        )}
      </div>
    </Modal>
  );
}
