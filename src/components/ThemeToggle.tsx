import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { ThemeMode } from '../types/badord';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: (event: React.MouseEvent<HTMLButtonElement>) => void;
  compact?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = React.memo(
  ({ theme, onToggle, compact = false }) => {
    const isDark = theme === 'dark';

    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        className={`relative min-h-[44px] ${
          compact ? 'min-w-[44px] px-2.5 justify-center' : 'px-3.5 justify-between w-full'
        } rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] hover:border-[#A1A1AA] dark:hover:border-[#3F3F46] inline-flex items-center gap-2.5 text-xs font-medium text-[#09090B] dark:text-[#F7F7F5] transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#007BFF]`}
      >
        <span className="relative w-4 h-4 flex items-center justify-center shrink-0">
          {/* Sun icon */}
          <Sun
            className={`w-4 h-4 absolute transition-[transform,opacity] duration-150 ${
              isDark
                ? 'opacity-0 rotate-90 scale-50'
                : 'opacity-100 rotate-0 scale-100'
            }`}
          />
          {/* Moon icon */}
          <Moon
            className={`w-4 h-4 absolute transition-[transform,opacity] duration-150 ${
              isDark
                ? 'opacity-100 rotate-0 scale-100'
                : 'opacity-0 -rotate-90 scale-50'
            }`}
          />
        </span>
        {!compact && (
          <span className="whitespace-nowrap">
            {isDark ? 'Dark Mode' : 'Light Mode'}
          </span>
        )}
      </button>
    );
  }
);

ThemeToggle.displayName = 'ThemeToggle';
