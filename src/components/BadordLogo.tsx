import React, { useEffect, useState } from 'react';

interface BadordLogoProps {
  customLogo?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  className?: string;
}

const DEFAULT_LOGO_SRC = '/assets/aistudio/image_eebeb6e7.png';

const SIZE_MAP = {
  xs: { box: 'w-7 h-7 rounded-md', text: 'text-sm tracking-[0.16em]' },
  sm: { box: 'w-9 h-9 rounded-lg', text: 'text-base tracking-[0.18em]' },
  md: { box: 'w-11 h-11 rounded-lg', text: 'text-lg tracking-[0.18em]' },
  lg: { box: 'w-16 h-16 rounded-xl', text: 'text-2xl tracking-[0.22em]' },
  xl: { box: 'w-24 h-24 rounded-2xl', text: 'text-3xl tracking-[0.26em]' },
};

export const BadordLogo: React.FC<BadordLogoProps> = React.memo(
  ({ customLogo, size = 'sm', showWordmark = false, className = '' }) => {
    const [customFailed, setCustomFailed] = useState(false);
    const [defaultFailed, setDefaultFailed] = useState(false);

    useEffect(() => {
      setCustomFailed(false);
    }, [customLogo]);

    const dims = SIZE_MAP[size];
    const useCustom = Boolean(customLogo && !customFailed);

    return (
      <div className={`inline-flex items-center gap-3 select-none ${className}`}>
        <div
          className={`${dims.box} relative shrink-0 bg-[#09090B] border border-[#27272A] dark:border-[#27272A] flex items-center justify-center overflow-hidden`}
        >
          {useCustom ? (
            <img
              src={customLogo!}
              alt="BADORD custom club logo"
              referrerPolicy="no-referrer"
              onError={() => setCustomFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : !defaultFailed ? (
            <img
              src={DEFAULT_LOGO_SRC}
              alt="BADORD logo"
              referrerPolicy="no-referrer"
              onError={() => setDefaultFailed(true)}
              className="w-full h-full object-cover scale-[1.16]"
            />
          ) : (
            <svg
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-[82%] h-[82%]"
              aria-label="BADORD emblem"
            >
              <path
                d="M15 10V54"
                stroke="#FFFFFF"
                strokeWidth="4.2"
                strokeLinecap="square"
              />
              <path
                d="M15 11.5H27.5C35.2 11.5 40.5 15.8 40.5 22C40.5 28.2 35.2 32.5 27.5 32.5H15"
                stroke="#FFFFFF"
                strokeWidth="3.8"
                strokeLinejoin="round"
              />
              <path
                d="M15 32.5H29.5C37.5 32.5 42.5 36.7 42.5 43.2C42.5 49.7 37.5 53.5 29.5 53.5H15"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <g transform="translate(46, 15) rotate(-32)">
                <path
                  d="M-3.4 4.5C-3.4 6.6 -1.9 8.2 0 8.2C1.9 8.2 3.4 6.6 3.4 4.5H-3.4Z"
                  fill="#007BFF"
                />
                <path d="M-2.2 3.2L-6.8 -8.2L-2.6 -7.2L-0.8 3.2Z" fill="#007BFF" />
                <path d="M-1.2 3.2L0 -9.8L1.2 3.2Z" fill="#007BFF" />
                <path d="M2.2 3.2L6.8 -8.2L2.6 -7.2L0.8 3.2Z" fill="#007BFF" />
              </g>
            </svg>
          )}
        </div>

        {showWordmark && (
          <span
            className={`${dims.text} font-bold uppercase text-[#09090B] dark:text-[#F7F7F5] whitespace-nowrap shrink-0`}
          >
            BADORD
          </span>
        )}
      </div>
    );
  }
);

BadordLogo.displayName = 'BadordLogo';
