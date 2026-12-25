import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return variant === 'full' ? (
      <p className="text-sm text-[#526072]">LedgerMint is installed on this device.</p>
    ) : null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (!isInstallable && !isIOS && variant === 'compact') {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'full'
            ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border border-[#CBD2DC] bg-white text-sm font-medium text-[#0F172A] hover:bg-[#F0F2F5] transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E2E6EC] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F0F2F5] transition-colors whitespace-nowrap shrink-0'
        }
      >
        {isInstallable ? <Download className="w-4 h-4" aria-hidden="true" /> : <Smartphone className="w-4 h-4" aria-hidden="true" />}
        <span>{variant === 'full' ? 'Install on Android / Home Screen' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#E2E6EC] p-6">
            <div className="flex items-start justify-between gap-4">
              <h3 id="install-guide-title" className="text-base font-semibold text-[#0F172A]">
                Install LedgerMint
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[40px] min-h-[40px] -m-2 flex items-center justify-center rounded-lg text-[#526072] hover:bg-[#F0F2F5]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm text-[#526072] list-decimal list-inside">
                <li>Tap the Share button in Safari.</li>
                <li>Scroll down and tap Add to Home Screen.</li>
                <li>Launch LedgerMint like a native app.</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm text-[#526072] list-decimal list-inside">
                <li>Open the browser menu (three dots) on Android Chrome.</li>
                <li>Tap Add to Home screen or Install app.</li>
                <li>Confirm to launch LedgerMint full screen.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-lg bg-[#0F6B4E] text-white text-sm font-medium hover:bg-[#0B553E] transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 right-4 md:left-auto md:w-auto z-50 flex items-center gap-2 rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-medium text-white shadow-sm"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Offline mode — showing cached portfolio data.</span>
    </div>
  );
};
