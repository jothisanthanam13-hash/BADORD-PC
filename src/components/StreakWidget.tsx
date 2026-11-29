import React, { useEffect, useRef, useState } from 'react';
import { Flame } from 'lucide-react';
import { StreakSummary } from '../utils/storage';

interface StreakWidgetProps {
  streak: StreakSummary;
  weeklyGoal: number;
  align?: 'left' | 'right';
  compact?: boolean;
}

export const StreakWidget: React.FC<StreakWidgetProps> = React.memo(
  ({ streak, weeklyGoal, align = 'right', compact = false }) => {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (!open) return;
      const handleOutsideClick = (e: MouseEvent) => {
        if (
          containerRef.current &&
          !containerRef.current.contains(e.target as Node)
        ) {
          setOpen(false);
        }
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setOpen(false);
      };
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('mousedown', handleOutsideClick);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [open]);

    const goalReached = streak.activeDaysLast7 >= weeklyGoal;

    return (
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={`Training streak: ${streak.currentStreak} days. Open 7-day cadence popover.`}
          className={`min-h-[44px] ${
            compact ? 'px-3' : 'w-full px-3.5 justify-between'
          } rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] hover:border-[#007BFF] inline-flex items-center gap-2.5 text-xs font-medium transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#007BFF]`}
        >
          <span className="inline-flex items-center gap-2">
            <Flame
              className={`w-4 h-4 shrink-0 ${
                streak.currentStreak > 0
                  ? 'text-[#007BFF]'
                  : 'text-[#71717A]'
              }`}
            />
            <span className="font-mono font-semibold tabular-nums text-[#09090B] dark:text-[#F7F7F5]">
              {streak.currentStreak}d
            </span>
            {!compact && (
              <span className="text-[#71717A] whitespace-nowrap">Streak</span>
            )}
          </span>
          {!compact && (
            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
              {streak.activeDaysLast7}/{weeklyGoal} wk
            </span>
          )}
        </button>

        {/* 7-Day Dot Popover */}
        {open && (
          <div
            role="dialog"
            aria-label="7-day training streak"
            className={`absolute z-50 mt-2 w-72 p-4 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5] ${
              align === 'left' ? 'left-0' : 'right-0'
            }`}
          >
            <div className="flex items-baseline justify-between pb-3 border-b border-[#E2E2DC] dark:border-[#232329]">
              <div>
                <p className="text-xs font-mono text-[#71717A]">7-Day Cadence</p>
                <p className="text-base font-semibold tabular-nums mt-0.5">
                  {streak.currentStreak}-Day Streak
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-mono tabular-nums text-[#71717A]">
                  Weekly Goal
                </p>
                <p
                  className={`text-xs font-mono font-semibold tabular-nums mt-0.5 ${
                    goalReached ? 'text-[#007BFF]' : 'text-[#09090B] dark:text-[#F7F7F5]'
                  }`}
                >
                  {streak.activeDaysLast7} / {weeklyGoal} days
                </p>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 pt-3.5">
              {streak.last7Days.map((day) => (
                <div
                  key={day.dayKey}
                  title={`${day.dateLabel}: ${day.count} ${day.count === 1 ? 'log' : 'logs'}`}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="text-[10px] font-mono text-[#71717A]">
                    {day.label.slice(0, 2)}
                  </span>
                  <div
                    className={`w-6 h-6 rounded-full border flex items-center justify-center transition-transform duration-150 ${
                      day.active
                        ? 'bg-[#007BFF] border-[#007BFF] text-white'
                        : day.isToday
                        ? 'border-[#09090B] dark:border-[#F7F7F5] bg-transparent'
                        : 'border-[#E2E2DC] dark:border-[#27272A] bg-[#F7F7F5] dark:bg-[#09090B]'
                    }`}
                  >
                    {day.active && (
                      <span className="text-[10px] font-mono font-semibold tabular-nums">
                        {day.count}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-[#71717A] mt-3.5 pt-3 border-t border-[#E2E2DC] dark:border-[#232329]">
              Log at least one rally diagnosis on court to extend your streak.
            </p>
          </div>
        )}
      </div>
    );
  }
);

StreakWidget.displayName = 'StreakWidget';
