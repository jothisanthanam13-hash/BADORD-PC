import React from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Crosshair,
  Film,
  Settings,
  Target,
} from 'lucide-react';
import { PlayerProfile, TabId, ThemeMode } from '../types/badord';
import { StreakSummary } from '../utils/storage';
import { BadordLogo } from './BadordLogo';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import { StreakWidget } from './StreakWidget';
import { ThemeToggle } from './ThemeToggle';

interface AppShellProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  theme: ThemeMode;
  onToggleTheme: (event: React.MouseEvent<HTMLButtonElement>) => void;
  customLogo: string | null;
  profile: PlayerProfile;
  streak: StreakSummary;
  activeMistakeCount: number;
  priorityFixCount: number;
  onOpenSettings: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Crosshair }[] = [
  { id: 'log', label: 'Log', icon: Crosshair },
  { id: 'focus', label: 'Focus', icon: Target },
  { id: 'train', label: 'Train', icon: Activity },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'video', label: 'Video', icon: Film },
  { id: 'diary', label: 'Diary', icon: BookOpen },
];

export const AppShell: React.FC<AppShellProps> = React.memo(
  ({
    activeTab,
    onSelectTab,
    theme,
    onToggleTheme,
    customLogo,
    profile,
    streak,
    activeMistakeCount,
    priorityFixCount,
    onOpenSettings,
    children,
  }) => {
    const activeIndex = Math.max(
      0,
      NAV_ITEMS.findIndex((item) => item.id === activeTab)
    );

    return (
      <div className="min-h-screen bg-[#F7F7F5] dark:bg-[#09090B] text-[#09090B] dark:text-[#F7F7F5] flex flex-col md:flex-row">
        {/* ===================================================== */}
        {/* DESKTOP LEFT SIDEBAR (md and up)                      */}
        {/* ===================================================== */}
        <aside className="hidden md:flex md:flex-col md:w-64 lg:w-72 shrink-0 border-r border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] sticky top-0 h-screen justify-between p-5 overflow-y-auto">
          <div className="space-y-6">
            {/* Brand Header */}
            <div className="pb-4 border-b border-[#E2E2DC] dark:border-[#232329]">
              <BadordLogo customLogo={customLogo} size="sm" showWordmark />
            </div>

            {/* Primary Navigation with sliding active indicator (transform only) */}
            <nav aria-label="Primary navigation" className="space-y-1.5">
              <p className="px-3 text-[11px] font-mono text-[#71717A] mb-1.5">
                Workspace
              </p>
              <div className="relative">
                {/* Sliding Electric Blue left bar (transform translateY) */}
                <span
                  aria-hidden="true"
                  style={{
                    transform: `translateY(${activeIndex * 48}px)`,
                  }}
                  className="absolute left-0 top-1.5 w-[3px] h-7 bg-[#007BFF] rounded-xs transition-transform duration-150 ease-out pointer-events-none"
                />

                <div className="flex flex-col gap-1">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectTab(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`h-11 px-4 rounded-md flex items-center justify-between text-sm font-medium transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-[#007BFF] ${
                          isActive
                            ? 'bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5] border border-[#E2E2DC] dark:border-[#232329]'
                            : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F7F7F5] border border-transparent'
                        }`}
                      >
                        <span className="inline-flex items-center gap-3 whitespace-nowrap">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-[#007BFF]' : 'text-[#71717A]'
                            }`}
                          />
                          <span>{item.label}</span>
                        </span>

                        {item.id === 'focus' && activeMistakeCount > 0 && (
                          <span
                            className={`text-xs font-mono tabular-nums ${
                              priorityFixCount > 0
                                ? 'text-[#007BFF] font-semibold'
                                : 'text-[#71717A]'
                            }`}
                          >
                            {activeMistakeCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </nav>

            {/* Always-Visible Streak Widget */}
            <div className="space-y-2">
              <p className="px-1 text-[11px] font-mono text-[#71717A]">
                Consistency
              </p>
              <StreakWidget
                streak={streak}
                weeklyGoal={profile.weeklyGoal}
                align="left"
              />
            </div>
          </div>

          {/* Bottom Profile + Controls */}
          <div className="space-y-3 pt-4 border-t border-[#E2E2DC] dark:border-[#232329] mt-4">
            <div className="px-1 space-y-0.5">
              <p className="text-sm font-medium truncate">
                {profile.name || 'Player'}
              </p>
              <p className="text-xs text-[#71717A] truncate">
                {profile.dominantHand} Hand · {profile.primaryFormat} ·{' '}
                {profile.skillLevel}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <PWAInstallButton />
              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[44px] w-full px-3.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] hover:border-[#A1A1AA] dark:hover:border-[#3F3F46] inline-flex items-center justify-between text-xs font-medium transition-transform duration-150 active:scale-[0.98]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Settings className="w-4 h-4 text-[#71717A]" />
                  <span>Settings & Data</span>
                </span>
              </button>
            </div>
          </div>
        </aside>

        {/* ===================================================== */}
        {/* MOBILE COMPACT TOP HEADER (< md)                      */}
        {/* ===================================================== */}
        <header className="md:hidden sticky top-0 z-30 h-14 px-3.5 bg-[#F7F7F5] dark:bg-[#09090B] border-b border-[#E2E2DC] dark:border-[#232329] flex items-center justify-between gap-2">
          <BadordLogo customLogo={customLogo} size="xs" showWordmark />

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton compact />
            <StreakWidget
              streak={streak}
              weeklyGoal={profile.weeklyGoal}
              align="right"
              compact
            />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} compact />
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open settings"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5]"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* ===================================================== */}
        {/* MAIN CONTENT AREA                                     */}
        {/* ===================================================== */}
        <main className="flex-1 min-w-0 px-4 py-6 pb-24 md:px-8 md:py-10 md:pb-12 lg:px-12">
          <div className="w-full max-w-6xl mx-auto">{children}</div>
        </main>

        {/* ===================================================== */}
        {/* MOBILE STICKY BOTTOM NAV (< md) — 6 TABS              */}
        {/* ===================================================== */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-[#F7F7F5] dark:bg-[#09090B] border-t border-[#E2E2DC] dark:border-[#232329]"
        >
          {/* Sliding top active indicator (transform translateX only) */}
          <div
            aria-hidden="true"
            style={{
              width: `${100 / NAV_ITEMS.length}%`,
              transform: `translateX(${activeIndex * 100}%)`,
            }}
            className="absolute top-0 left-0 h-[2px] bg-[#007BFF] transition-transform duration-150 ease-out pointer-events-none"
          />

          <div className="grid grid-cols-6 h-full">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium whitespace-nowrap transition-opacity duration-150 ${
                    isActive
                      ? 'text-[#007BFF]'
                      : 'text-[#71717A] hover:text-[#09090B] dark:hover:text-[#F7F7F5]'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <OfflineIndicator />
      </div>
    );
  }
);

AppShell.displayName = 'AppShell';
