import React, { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = React.memo(
  ({ compact = false }) => {
    const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
    const [showIOSGuide, setShowIOSGuide] = useState(false);

    if (isInstalled) return null;

    if (isInstallable) {
      return (
        <button
          type="button"
          onClick={() => {
            install().catch(() => {
              // ignore dismissal
            });
          }}
          className={`min-h-[44px] ${
            compact ? 'px-3' : 'w-full px-3.5 justify-between'
          } rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap transition-transform duration-150 active:scale-[0.98]`}
        >
          <span className="inline-flex items-center gap-2">
            <Download className="w-4 h-4 shrink-0" />
            <span>{compact ? 'Install' : 'Install Offline App'}</span>
          </span>
        </button>
      );
    }

    if (isIOS) {
      return (
        <>
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className={`min-h-[44px] ${
              compact ? 'px-3' : 'w-full px-3.5 justify-between'
            } rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] hover:border-[#007BFF] text-[#09090B] dark:text-[#F7F7F5] inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap transition-transform duration-150 active:scale-[0.98]`}
          >
            <span className="inline-flex items-center gap-2">
              <Share className="w-4 h-4 text-[#007BFF] shrink-0" />
              <span>{compact ? 'Install' : 'Install on iOS'}</span>
            </span>
          </button>

          {showIOSGuide && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Install BADORD on iOS"
              className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setShowIOSGuide(false);
              }}
            >
              <div className="w-full max-w-sm rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] text-[#09090B] dark:text-[#F7F7F5] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">
                    Install on iPhone or iPad
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    aria-label="Close guide"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] text-[#71717A]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <ol className="space-y-2.5 text-sm text-[#52525B] dark:text-[#A1A1AA] list-decimal list-inside">
                  <li>
                    Tap the <strong className="text-[#09090B] dark:text-[#F7F7F5]">Share</strong> button in Safari.
                  </li>
                  <li>
                    Scroll and tap{' '}
                    <strong className="text-[#09090B] dark:text-[#F7F7F5]">
                      Add to Home Screen
                    </strong>
                    .
                  </li>
                  <li>
                    Launch BADORD anytime with 100% offline courtside access.
                  </li>
                </ol>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-full min-h-[44px] rounded-md bg-[#007BFF] text-white text-xs font-medium"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </>
      );
    }

    return null;
  }
);

PWAInstallButton.displayName = 'PWAInstallButton';

export const OfflineIndicator: React.FC = React.memo(() => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 right-4 z-40 px-3.5 py-2 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5] inline-flex items-center gap-2 text-xs font-medium"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#007BFF] shrink-0" />
      <span>Offline Mode · Saved locally</span>
    </div>
  );
});

OfflineIndicator.displayName = 'OfflineIndicator';
