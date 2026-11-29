import React, { useEffect, useState } from 'react';
import { BadordLogo } from './BadordLogo';

interface SplashScreenProps {
  customLogo: string | null;
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = React.memo(
  ({ customLogo, onFinish }) => {
    const [exiting, setExiting] = useState(false);

    useEffect(() => {
      const exitTimer = window.setTimeout(() => {
        setExiting(true);
      }, 4850);

      const doneTimer = window.setTimeout(() => {
        onFinish();
      }, 5000);

      return () => {
        window.clearTimeout(exitTimer);
        window.clearTimeout(doneTimer);
      };
    }, [onFinish]);

    const handleSkip = () => {
      setExiting(true);
      window.setTimeout(onFinish, 140);
    };

    return (
      <div
        className={`fixed inset-0 z-50 bg-[#09090B] text-[#F7F7F5] flex flex-col justify-between p-6 md:p-10 transition-opacity duration-150 ${
          exiting ? 'opacity-0' : 'opacity-100'
        }`}
        role="region"
        aria-label="BADORD opening splash screen"
      >
        {/* Top bar with Skip button */}
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono tracking-[0.2em] uppercase text-[#71717A] tabular-nums">
            Offline Court Ledger
          </span>
          <button
            type="button"
            onClick={handleSkip}
            className="min-h-[44px] px-4 py-2 text-xs font-medium tracking-wider uppercase text-[#A1A1AA] hover:text-[#F7F7F5] border border-[#232329] hover:border-[#3F3F46] rounded-md transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#007BFF]"
          >
            Skip
          </button>
        </div>

        {/* Center Brand Reveal */}
        <div className="flex flex-col items-center justify-center text-center my-auto">
          <div className="animate-logo-in flex flex-col items-center gap-6">
            <BadordLogo customLogo={customLogo} size="xl" />
            <div className="space-y-2">
              <h1 className="text-4xl md:text-5xl font-bold tracking-[0.28em] text-[#F7F7F5] pl-[0.28em]">
                BADORD
              </h1>
              <p className="text-sm text-[#A1A1AA] max-w-xs mx-auto leading-relaxed">
                Two-tap badminton diagnosis and courtside mental cues.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom 5-second hairline progress indicator */}
        <div className="w-full max-w-xs mx-auto space-y-2.5">
          <div className="h-[2px] w-full bg-[#232329] overflow-hidden">
            <div className="h-full w-full bg-[#007BFF] animate-splash-progress" />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-[#71717A] tabular-nums">
            <span>Local Storage Ready</span>
            <span>5.0s</span>
          </div>
        </div>
      </div>
    );
  }
);

SplashScreen.displayName = 'SplashScreen';
