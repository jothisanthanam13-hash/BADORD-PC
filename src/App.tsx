import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AppShell } from './components/AppShell';
import { DiaryTab } from './components/DiaryTab';
import { FocusTab } from './components/FocusTab';
import { LogTab } from './components/LogTab';
import { OnboardingFlow } from './components/OnboardingFlow';
import { SettingsModal } from './components/SettingsModal';
import { SplashScreen } from './components/SplashScreen';
import { StatsTab } from './components/StatsTab';
import { TrainTab } from './components/TrainTab';
import { VideoTab } from './components/VideoTab';
import { createInitialState } from './data/demoData';
import {
  BadordState,
  DiaryEntry,
  MatchPhase,
  PlayerProfile,
  PlyoRoutine,
  ShotContext,
  TabId,
  ThemeMode,
  ZoneId,
} from './types/badord';
import {
  buildMistakeViews,
  CLEAN_SESSIONS_TO_MASTER,
  computeStreakSummary,
  loadCustomLogo,
  loadStateFromStorage,
  LOGO_STORAGE_KEY,
  saveCustomLogo,
  saveStateToStorage,
  STATE_STORAGE_KEY,
} from './utils/storage';

interface FallbackRipple {
  x: number;
  y: number;
  size: number;
  nextTheme: ThemeMode;
  id: number;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

function applyThemeClass(theme: ThemeMode): void {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#09090B' : '#F7F7F5');
  }
}

export default function App() {
  const [state, setState] = useState<BadordState>(() =>
    loadStateFromStorage(createInitialState())
  );
  const [customLogo, setCustomLogo] = useState<string | null>(() =>
    loadCustomLogo()
  );
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<TabId>('log');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [fallbackRipple, setFallbackRipple] = useState<FallbackRipple | null>(
    null
  );

  // Sync HTML .dark class & PWA theme-color on initial load & theme updates
  useEffect(() => {
    applyThemeClass(state.theme);
  }, [state.theme]);

  // Debounced localStorage writes (400ms) under badord_state_v1
  const latestStateRef = useRef<BadordState>(state);
  latestStateRef.current = state;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveStateToStorage(state);
    }, 400);

    return () => {
      window.clearTimeout(timer);
    };
  }, [state]);

  // Flush pending debounced write on page unload
  useEffect(() => {
    const handleUnload = () => {
      saveStateToStorage(latestStateRef.current);
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  // Telegram-style expanding circular ripple theme toggle
  const setThemeWithTransition = useCallback(
    (nextTheme: ThemeMode, event?: React.MouseEvent) => {
      if (nextTheme === latestStateRef.current.theme) return;

      const x =
        event && event.clientX > 0
          ? event.clientX
          : window.innerWidth / 2;
      const y =
        event && event.clientY > 0
          ? event.clientY
          : window.innerHeight / 2;

      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const prefersReducedMotion =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const doc = document as DocumentWithViewTransition;

      if (doc.startViewTransition && !prefersReducedMotion) {
        const transition = doc.startViewTransition(() => {
          flushSync(() => {
            setState((prev) => ({ ...prev, theme: nextTheme }));
          });
          applyThemeClass(nextTheme);
        });

        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 340,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {
            // View transition skipped cleanly
          });
        return;
      }

      // CSS fallback ripple (transform & opacity only)
      if (!prefersReducedMotion) {
        const id = Date.now();
        setFallbackRipple({
          x,
          y,
          size: endRadius * 2,
          nextTheme,
          id,
        });
        window.setTimeout(() => {
          setFallbackRipple((curr) => (curr?.id === id ? null : curr));
        }, 380);
      }

      applyThemeClass(nextTheme);
      setState((prev) => ({ ...prev, theme: nextTheme }));
    },
    []
  );

  const handleToggleTheme = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const nextTheme: ThemeMode =
        latestStateRef.current.theme === 'dark' ? 'light' : 'dark';
      setThemeWithTransition(nextTheme, event);
    },
    [setThemeWithTransition]
  );

  const handleLogoChange = useCallback((dataUrl: string | null) => {
    setCustomLogo(dataUrl);
    saveCustomLogo(dataUrl);
  }, []);

  const handleCompleteOnboarding = useCallback((profile: PlayerProfile) => {
    setState((prev) => ({
      ...prev,
      onboardingCompleted: true,
      profile,
    }));
  }, []);

  const handleUpdateProfile = useCallback((profile: PlayerProfile) => {
    setState((prev) => ({
      ...prev,
      profile,
    }));
  }, []);

  const handleApplyDiagnosis = useCallback(
    (payload: {
      kbId: string;
      energy: number;
      matchPhase: MatchPhase;
      shotContext: ShotContext;
      playerStandingZone: ZoneId;
      shuttleLandingZone: ZoneId;
      note?: string;
    }) => {
      const newLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kbId: payload.kbId,
        timestamp: Date.now(),
        energy: payload.energy,
        matchPhase: payload.matchPhase,
        shotContext: payload.shotContext,
        playerStandingZone: payload.playerStandingZone,
        shuttleLandingZone: payload.shuttleLandingZone,
        note: payload.note,
        isDemo: false,
      };

      setState((prev) => {
        const existingProg = prev.progressByKbId[payload.kbId];
        const nextProgress = { ...prev.progressByKbId };
        if (existingProg?.mastered) {
          nextProgress[payload.kbId] = {
            kbId: payload.kbId,
            cleanSessions: 0,
            mastered: false,
          };
        }

        return {
          ...prev,
          logs: [newLog, ...prev.logs],
          progressByKbId: nextProgress,
        };
      });
    },
    []
  );

  const handleToggleStar = useCallback((kbId: string) => {
    setState((prev) => ({
      ...prev,
      starredKbId: prev.starredKbId === kbId ? null : kbId,
    }));
  }, []);

  const handleDeleteLog = useCallback((logId: string) => {
    setState((prev) => {
      const nextLogs = prev.logs.filter((l) => l.id !== logId);
      const hasStarredLogs =
        prev.starredKbId && nextLogs.some((l) => l.kbId === prev.starredKbId);
      return {
        ...prev,
        logs: nextLogs,
        starredKbId: hasStarredLogs ? prev.starredKbId : null,
      };
    });
  }, []);

  const handleAddCleanSession = useCallback((kbId: string) => {
    setState((prev) => {
      const current = prev.progressByKbId[kbId] || {
        kbId,
        cleanSessions: 0,
        mastered: false,
      };
      const nextCount = Math.min(
        current.cleanSessions + 1,
        CLEAN_SESSIONS_TO_MASTER
      );
      const reachedMastery = nextCount >= CLEAN_SESSIONS_TO_MASTER;

      return {
        ...prev,
        progressByKbId: {
          ...prev.progressByKbId,
          [kbId]: {
            kbId,
            cleanSessions: nextCount,
            mastered: reachedMastery,
            lastCleanAt: Date.now(),
            masteredAt: reachedMastery ? Date.now() : current.masteredAt,
          },
        },
        starredKbId:
          reachedMastery && prev.starredKbId === kbId ? null : prev.starredKbId,
      };
    });
  }, []);

  const handleRestoreMastered = useCallback((kbId: string) => {
    setState((prev) => ({
      ...prev,
      progressByKbId: {
        ...prev.progressByKbId,
        [kbId]: {
          kbId,
          cleanSessions: 0,
          mastered: false,
        },
      },
    }));
  }, []);

  // Stage 2 Handlers: Train (Custom Routines & Mistake Tax) + Diary
  const handleAddCustomRoutine = useCallback((routine: PlyoRoutine) => {
    setState((prev) => ({
      ...prev,
      customRoutines: [...prev.customRoutines, routine],
    }));
  }, []);

  const handleDeleteCustomRoutine = useCallback((routineId: string) => {
    setState((prev) => ({
      ...prev,
      customRoutines: prev.customRoutines.filter((r) => r.id !== routineId),
    }));
  }, []);

  const handleToggleMistakeTax = useCallback((dayKey: string, kbId: string) => {
    setState((prev) => {
      const existing = prev.mistakeTaxDoneByDay[dayKey] || [];
      const nextList = existing.includes(kbId)
        ? existing.filter((id) => id !== kbId)
        : [...existing, kbId];
      return {
        ...prev,
        mistakeTaxDoneByDay: {
          ...prev.mistakeTaxDoneByDay,
          [dayKey]: nextList,
        },
      };
    });
  }, []);

  const handleSaveDiaryEntry = useCallback((entry: DiaryEntry) => {
    setState((prev) => {
      const exists = prev.diaryEntries.some((d) => d.id === entry.id);
      const nextEntries = exists
        ? prev.diaryEntries.map((d) => (d.id === entry.id ? entry : d))
        : [entry, ...prev.diaryEntries];
      return {
        ...prev,
        diaryEntries: nextEntries,
      };
    });
  }, []);

  const handleDeleteDiaryEntry = useCallback((entryId: string) => {
    setState((prev) => ({
      ...prev,
      diaryEntries: prev.diaryEntries.filter((d) => d.id !== entryId),
    }));
  }, []);

  const handleImportState = useCallback((nextState: BadordState) => {
    applyThemeClass(nextState.theme);
    setState(nextState);
    saveStateToStorage(nextState);
  }, []);

  const handleClearDemoData = useCallback(() => {
    setState((prev) => {
      const remainingLogs = prev.logs.filter((l) => !l.isDemo);
      const remainingDiary = prev.diaryEntries.filter((d) => !d.isDemo);
      const remainingKbIds = new Set(remainingLogs.map((l) => l.kbId));
      const nextProgress: BadordState['progressByKbId'] = {};
      for (const [k, v] of Object.entries(prev.progressByKbId)) {
        if (remainingKbIds.has(k)) {
          nextProgress[k] = v;
        }
      }
      return {
        ...prev,
        logs: remainingLogs,
        diaryEntries: remainingDiary,
        progressByKbId: nextProgress,
        starredKbId:
          prev.starredKbId && remainingKbIds.has(prev.starredKbId)
            ? prev.starredKbId
            : null,
      };
    });
  }, []);

  const handleResetAll = useCallback(() => {
    try {
      window.localStorage.removeItem(STATE_STORAGE_KEY);
      window.localStorage.removeItem(LOGO_STORAGE_KEY);
    } catch {
      // ignore
    }
    const fresh = createInitialState();
    applyThemeClass(fresh.theme);
    setCustomLogo(null);
    setState(fresh);
    setActiveTab('log');
    setSettingsOpen(false);
  }, []);

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);

  const handleNavigateToLog = useCallback(() => {
    setActiveTab('log');
  }, []);

  const handleOpenSettings = useCallback(() => {
    setSettingsOpen(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  // Memoized derived analytics
  const streakSummary = useMemo(
    () => computeStreakSummary(state.logs),
    [state.logs]
  );

  const mistakeViews = useMemo(() => buildMistakeViews(state), [state]);

  const priorityFixCount = useMemo(
    () => mistakeViews.active.filter((m) => m.isPriorityFix).length,
    [mistakeViews.active]
  );

  return (
    <>
      {/* Fallback CSS Theme Transition Ripple (transform & opacity only) */}
      {fallbackRipple && (
        <div
          aria-hidden="true"
          style={{
            left: fallbackRipple.x - fallbackRipple.size / 2,
            top: fallbackRipple.y - fallbackRipple.size / 2,
            width: fallbackRipple.size,
            height: fallbackRipple.size,
          }}
          className={`fixed z-[100] rounded-full pointer-events-none animate-theme-ripple ${
            fallbackRipple.nextTheme === 'dark'
              ? 'bg-[#09090B]'
              : 'bg-[#F7F7F5]'
          }`}
        />
      )}

      {showSplash ? (
        <SplashScreen customLogo={customLogo} onFinish={handleSplashFinish} />
      ) : !state.onboardingCompleted ? (
        <OnboardingFlow
          initialProfile={state.profile}
          theme={state.theme}
          customLogo={customLogo}
          onThemeChange={setThemeWithTransition}
          onLogoChange={handleLogoChange}
          onComplete={handleCompleteOnboarding}
        />
      ) : (
        <>
          <AppShell
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            theme={state.theme}
            onToggleTheme={handleToggleTheme}
            customLogo={customLogo}
            profile={state.profile}
            streak={streakSummary}
            activeMistakeCount={mistakeViews.active.length}
            priorityFixCount={priorityFixCount}
            onOpenSettings={handleOpenSettings}
          >
            {activeTab === 'log' && (
              <LogTab
                profile={state.profile}
                logs={state.logs}
                starredKbId={state.starredKbId}
                onApplyDiagnosis={handleApplyDiagnosis}
                onToggleStar={handleToggleStar}
                onDeleteLog={handleDeleteLog}
              />
            )}
            {activeTab === 'focus' && (
              <FocusTab
                activeMistakes={mistakeViews.active}
                masteredMistakes={mistakeViews.mastered}
                focusThree={mistakeViews.focusThree}
                playerName={state.profile.name}
                onAddCleanSession={handleAddCleanSession}
                onRestoreMastered={handleRestoreMastered}
                onToggleStar={handleToggleStar}
                onNavigateToLog={handleNavigateToLog}
              />
            )}
            {activeTab === 'train' && (
              <TrainTab
                logs={state.logs}
                customRoutines={state.customRoutines}
                mistakeTaxDoneByDay={state.mistakeTaxDoneByDay}
                onAddCustomRoutine={handleAddCustomRoutine}
                onDeleteCustomRoutine={handleDeleteCustomRoutine}
                onToggleMistakeTax={handleToggleMistakeTax}
              />
            )}
            {activeTab === 'stats' && (
              <StatsTab
                logs={state.logs}
                profile={state.profile}
                customLogo={customLogo}
                streak={streakSummary}
                activeMistakes={mistakeViews.active}
              />
            )}
            {activeTab === 'video' && <VideoTab />}
            {activeTab === 'diary' && (
              <DiaryTab
                entries={state.diaryEntries}
                logs={state.logs}
                onSaveEntry={handleSaveDiaryEntry}
                onDeleteEntry={handleDeleteDiaryEntry}
              />
            )}
          </AppShell>

          <SettingsModal
            open={settingsOpen}
            state={state}
            customLogo={customLogo}
            onClose={handleCloseSettings}
            onUpdateProfile={handleUpdateProfile}
            onLogoChange={handleLogoChange}
            onImportState={handleImportState}
            onClearDemoData={handleClearDemoData}
            onResetAll={handleResetAll}
          />
        </>
      )}
    </>
  );
}
