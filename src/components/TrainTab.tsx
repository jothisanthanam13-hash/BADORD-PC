import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Trash2,
  Volume2,
} from 'lucide-react';
import { KB_BY_ID } from '../data/badmintonKB';
import { BUILTIN_PLYO_ROUTINES } from '../data/plyoRoutines';
import {
  InCourtZoneId,
  MistakeLog,
  PlyoExercise,
  PlyoRoutine,
} from '../types/badord';
import { audioCue } from '../utils/audioCue';
import { isBoundaryZone } from '../utils/mistakeEngine';
import { getLocalDayKey } from '../utils/storage';

interface TrainTabProps {
  logs: MistakeLog[];
  customRoutines: PlyoRoutine[];
  mistakeTaxDoneByDay: Record<string, string[]>;
  onAddCustomRoutine: (routine: PlyoRoutine) => void;
  onDeleteCustomRoutine: (routineId: string) => void;
  onToggleMistakeTax: (dayKey: string, kbId: string) => void;
}

type TrainSubTab = 'shadow' | 'plyo' | 'tax';

const CORNER_DEFS: { id: InCourtZoneId; label: string; speech: string }[] = [
  { id: 'front-l', label: 'Front-Left', speech: 'Front Left' },
  { id: 'front-r', label: 'Front-Right', speech: 'Front Right' },
  { id: 'mid-l', label: 'Mid-Left', speech: 'Mid Left' },
  { id: 'mid-r', label: 'Mid-Right', speech: 'Mid Right' },
  { id: 'rear-l', label: 'Rear-Left', speech: 'Rear Left' },
  { id: 'rear-r', label: 'Rear-Right', speech: 'Rear Right' },
];

const SESSION_DURATION_OPTIONS = [60, 120, 180, 300] as const;

function formatTimer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TrainTab: React.FC<TrainTabProps> = React.memo(
  ({
    logs,
    customRoutines,
    mistakeTaxDoneByDay,
    onAddCustomRoutine,
    onDeleteCustomRoutine,
    onToggleMistakeTax,
  }) => {
    const [subTab, setSubTab] = useState<TrainSubTab>('shadow');

    // =========================================================================
    // 1. SHADOW-FOOTWORK AUDIO CALLER STATE
    // =========================================================================
    const [intervalSec, setIntervalSec] = useState<number>(2.5);
    const [sessionDurationSec, setSessionDurationSec] = useState<number>(120);
    const [weaknessWeighted, setWeaknessWeighted] = useState<boolean>(true);
    const [shadowRunning, setShadowRunning] = useState<boolean>(false);
    const [shadowRemainingSec, setShadowRemainingSec] = useState<number>(120);
    const [activeCorner, setActiveCorner] = useState<InCourtZoneId | null>(null);
    const [isSpeakingCorner, setIsSpeakingCorner] = useState<boolean>(false);
    const [callCount, setCallCount] = useState<number>(0);
    const [callHistory, setCallHistory] = useState<string[]>([]);

    const speechSupported = useMemo(
      () => typeof window !== 'undefined' && 'speechSynthesis' in window,
      []
    );

    // Derive top 2 weakness corners from logged mistakes (in-court standing & landing)
    const weaknessZones = useMemo(() => {
      const counts: Record<InCourtZoneId, number> = {
        'front-l': 0,
        'front-r': 0,
        'mid-l': 0,
        'mid-r': 0,
        'rear-l': 0,
        'rear-r': 0,
      };
      for (const log of logs) {
        if (!isBoundaryZone(log.playerStandingZone)) {
          counts[log.playerStandingZone as InCourtZoneId] += 1;
        }
        if (!isBoundaryZone(log.shuttleLandingZone)) {
          counts[log.shuttleLandingZone as InCourtZoneId] += 1;
        }
      }
      const ranked = (Object.entries(counts) as [InCourtZoneId, number][])
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1]);

      return ranked.slice(0, 2).map(([zone]) => zone);
    }, [logs]);

    const weightedPool = useMemo(() => {
      const pool: (typeof CORNER_DEFS)[number][] = [];
      for (const corner of CORNER_DEFS) {
        pool.push(corner);
        if (weaknessWeighted && weaknessZones.includes(corner.id)) {
          // Double call frequency for top-logged weakness zones
          pool.push(corner);
        }
      }
      return pool;
    }, [weaknessWeighted, weaknessZones]);

    const lastCornerRef = useRef<InCourtZoneId | null>(null);
    const weightedPoolRef = useRef(weightedPool);
    weightedPoolRef.current = weightedPool;

    const triggerCornerCall = useCallback(() => {
      const pool = weightedPoolRef.current;
      if (pool.length === 0) return;
      let picked = pool[Math.floor(Math.random() * pool.length)];
      // Avoid repeating the exact same corner 2 times in a row when possible
      if (picked.id === lastCornerRef.current && pool.length > 1) {
        const retry = pool[Math.floor(Math.random() * pool.length)];
        picked = retry;
      }
      lastCornerRef.current = picked.id;
      setActiveCorner(picked.id);
      setCallCount((c) => c + 1);
      setCallHistory((prev) => [picked.label, ...prev].slice(0, 8));

      if (speechSupported) {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(picked.speech);
          u.rate = 1.08;
          u.onstart = () => setIsSpeakingCorner(true);
          u.onend = () => setIsSpeakingCorner(false);
          u.onerror = () => setIsSpeakingCorner(false);
          window.speechSynthesis.speak(u);
        } catch {
          setIsSpeakingCorner(false);
        }
      } else {
        audioCue.tick();
        setIsSpeakingCorner(true);
        window.setTimeout(() => setIsSpeakingCorner(false), 380);
      }
    }, [speechSupported]);

    // Shadow-footwork countdown & caller intervals
    useEffect(() => {
      if (!shadowRunning) return;

      const secTimer = window.setInterval(() => {
        setShadowRemainingSec((prev) => {
          if (prev <= 1) {
            setShadowRunning(false);
            audioCue.complete();
            if (speechSupported) {
              try {
                window.speechSynthesis.cancel();
              } catch {
                // ignore
              }
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      const callTimer = window.setInterval(() => {
        triggerCornerCall();
      }, Math.round(intervalSec * 1000));

      return () => {
        window.clearInterval(secTimer);
        window.clearInterval(callTimer);
      };
    }, [shadowRunning, intervalSec, triggerCornerCall, speechSupported]);

    const toggleShadowSession = () => {
      if (shadowRunning) {
        setShadowRunning(false);
        setIsSpeakingCorner(false);
        if (speechSupported) {
          try {
            window.speechSynthesis.cancel();
          } catch {
            // ignore
          }
        }
        return;
      }
      if (shadowRemainingSec <= 0) {
        setShadowRemainingSec(sessionDurationSec);
        setCallCount(0);
        setCallHistory([]);
      }
      setShadowRunning(true);
      audioCue.workStart();
      triggerCornerCall();
    };

    const resetShadowSession = () => {
      setShadowRunning(false);
      setIsSpeakingCorner(false);
      setShadowRemainingSec(sessionDurationSec);
      setActiveCorner(null);
      setCallCount(0);
      setCallHistory([]);
      if (speechSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };

    // =========================================================================
    // 2. PLYO & CONDITIONING RUNNER STATE
    // =========================================================================
    const allRoutines = useMemo(
      () => [...BUILTIN_PLYO_ROUTINES, ...customRoutines],
      [customRoutines]
    );
    const [selectedRoutineId, setSelectedRoutineId] = useState<string>(
      BUILTIN_PLYO_ROUTINES[0].id
    );
    const activeRoutine = useMemo(
      () =>
        allRoutines.find((r) => r.id === selectedRoutineId) || allRoutines[0],
      [allRoutines, selectedRoutineId]
    );

    const [plyoStatus, setPlyoStatus] = useState<
      'idle' | 'work' | 'rest' | 'done'
    >('idle');
    const [plyoPaused, setPlyoPaused] = useState<boolean>(false);
    const [plyoExerciseIdx, setPlyoExerciseIdx] = useState<number>(0);
    const [plyoSecondsLeft, setPlyoSecondsLeft] = useState<number>(
      BUILTIN_PLYO_ROUTINES[0].workSec
    );

    // Custom routine builder state
    const [builderOpen, setBuilderOpen] = useState<boolean>(false);
    const [customName, setCustomName] = useState<string>('');
    const [customFocus, setCustomFocus] = useState<string>('');
    const [customWorkSec, setCustomWorkSec] = useState<number>(30);
    const [customRestSec, setCustomRestSec] = useState<number>(15);
    const [customExercises, setCustomExercises] = useState<PlyoExercise[]>([
      { name: '', cue: '' },
      { name: '', cue: '' },
    ]);

    const selectRoutine = (routine: PlyoRoutine) => {
      setSelectedRoutineId(routine.id);
      setPlyoStatus('idle');
      setPlyoPaused(false);
      setPlyoExerciseIdx(0);
      setPlyoSecondsLeft(routine.workSec);
    };

    const startPlyo = () => {
      if (plyoStatus === 'idle' || plyoStatus === 'done') {
        setPlyoExerciseIdx(0);
        setPlyoSecondsLeft(activeRoutine.workSec);
        setPlyoStatus('work');
        setPlyoPaused(false);
        audioCue.workStart();
      } else {
        setPlyoPaused((p) => !p);
      }
    };

    const resetPlyo = () => {
      setPlyoStatus('idle');
      setPlyoPaused(false);
      setPlyoExerciseIdx(0);
      setPlyoSecondsLeft(activeRoutine.workSec);
    };

    const skipPlyoExercise = () => {
      if (plyoExerciseIdx + 1 >= activeRoutine.exercises.length) {
        setPlyoStatus('done');
        setPlyoPaused(false);
        audioCue.complete();
        return;
      }
      setPlyoExerciseIdx((i) => i + 1);
      setPlyoStatus('work');
      setPlyoSecondsLeft(activeRoutine.workSec);
      audioCue.workStart();
    };

    useEffect(() => {
      if (plyoStatus !== 'work' && plyoStatus !== 'rest') return;
      if (plyoPaused) return;

      const timer = window.setInterval(() => {
        setPlyoSecondsLeft((prev) => {
          if (prev <= 4 && prev > 1) {
            audioCue.tick();
          }
          if (prev > 1) return prev - 1;

          // Phase transition
          if (plyoStatus === 'work') {
            if (plyoExerciseIdx + 1 >= activeRoutine.exercises.length) {
              setPlyoStatus('done');
              audioCue.complete();
              return 0;
            }
            setPlyoStatus('rest');
            audioCue.restStart();
            return activeRoutine.restSec;
          } else {
            // End of rest -> next exercise work
            setPlyoExerciseIdx((idx) => idx + 1);
            setPlyoStatus('work');
            audioCue.workStart();
            return activeRoutine.workSec;
          }
        });
      }, 1000);

      return () => window.clearInterval(timer);
    }, [plyoStatus, plyoPaused, plyoExerciseIdx, activeRoutine]);

    const handleSaveCustomRoutine = (e: React.FormEvent) => {
      e.preventDefault();
      const validExercises = customExercises
        .map((ex) => ({
          name: ex.name.trim(),
          cue: ex.cue.trim() || 'Maintain balanced athletic stance.',
        }))
        .filter((ex) => ex.name.length > 0);

      if (!customName.trim() || validExercises.length === 0) return;

      const created: PlyoRoutine = {
        id: `custom-plyo-${Date.now()}`,
        name: customName.trim(),
        focus: customFocus.trim() || 'Custom conditioning sequence',
        workSec: Math.max(10, Math.min(180, customWorkSec)),
        restSec: Math.max(5, Math.min(120, customRestSec)),
        exercises: validExercises,
        isCustom: true,
      };
      onAddCustomRoutine(created);
      selectRoutine(created);
      setCustomName('');
      setCustomFocus('');
      setCustomExercises([
        { name: '', cue: '' },
        { name: '', cue: '' },
      ]);
      setBuilderOpen(false);
    };

    // =========================================================================
    // 3. TODAY'S MISTAKE TAX & DRILL INTERVAL TIMER
    // =========================================================================
    const todayKey = useMemo(() => getLocalDayKey(Date.now()), []);
    const [includeLast7Days, setIncludeLast7Days] = useState<boolean>(false);

    const taxDrills = useMemo(() => {
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const seen = new Set<string>();
      const items: {
        kbId: string;
        title: string;
        mentalCue: string;
        soloHomeDrill: string;
        practiceReps: string;
        count: number;
      }[] = [];

      const relevantLogs = logs.filter((l) =>
        includeLast7Days
          ? l.timestamp >= sevenDaysAgo
          : getLocalDayKey(l.timestamp) === todayKey
      );

      const counts = new Map<string, number>();
      for (const l of relevantLogs) {
        counts.set(l.kbId, (counts.get(l.kbId) || 0) + 1);
      }

      for (const l of relevantLogs) {
        if (seen.has(l.kbId)) continue;
        const kb = KB_BY_ID[l.kbId];
        if (!kb) continue;
        seen.add(l.kbId);
        items.push({
          kbId: kb.id,
          title: kb.title,
          mentalCue: kb.mentalCue,
          soloHomeDrill: kb.soloHomeDrill,
          practiceReps: kb.practiceReps,
          count: counts.get(l.kbId) || 1,
        });
      }

      return items;
    }, [logs, todayKey, includeLast7Days]);

    const completedTodayIds = useMemo(
      () => new Set(mistakeTaxDoneByDay[todayKey] || []),
      [mistakeTaxDoneByDay, todayKey]
    );

    const completedTaxCount = useMemo(
      () => taxDrills.filter((d) => completedTodayIds.has(d.kbId)).length,
      [taxDrills, completedTodayIds]
    );

    // Drill Interval Timer state
    const [drillWorkSec, setDrillWorkSec] = useState<number>(45);
    const [drillRestSec, setDrillRestSec] = useState<number>(15);
    const [drillRounds, setDrillRounds] = useState<number>(4);
    const [drillPhase, setDrillPhase] = useState<
      'idle' | 'work' | 'rest' | 'done'
    >('idle');
    const [drillPaused, setDrillPaused] = useState<boolean>(false);
    const [drillRoundIdx, setDrillRoundIdx] = useState<number>(1);
    const [drillSecLeft, setDrillSecLeft] = useState<number>(45);

    useEffect(() => {
      if (drillPhase !== 'work' && drillPhase !== 'rest') return;
      if (drillPaused) return;

      const t = window.setInterval(() => {
        setDrillSecLeft((prev) => {
          if (prev <= 4 && prev > 1) audioCue.tick();
          if (prev > 1) return prev - 1;

          if (drillPhase === 'work') {
            if (drillRoundIdx >= drillRounds) {
              setDrillPhase('done');
              audioCue.complete();
              return 0;
            }
            setDrillPhase('rest');
            audioCue.restStart();
            return drillRestSec;
          } else {
            setDrillRoundIdx((r) => r + 1);
            setDrillPhase('work');
            audioCue.workStart();
            return drillWorkSec;
          }
        });
      }, 1000);

      return () => window.clearInterval(t);
    }, [drillPhase, drillPaused, drillRoundIdx, drillRounds, drillWorkSec, drillRestSec]);

    const toggleDrillTimer = () => {
      if (drillPhase === 'idle' || drillPhase === 'done') {
        setDrillRoundIdx(1);
        setDrillSecLeft(drillWorkSec);
        setDrillPhase('work');
        setDrillPaused(false);
        audioCue.workStart();
      } else {
        setDrillPaused((p) => !p);
      }
    };

    const resetDrillTimer = () => {
      setDrillPhase('idle');
      setDrillPaused(false);
      setDrillRoundIdx(1);
      setDrillSecLeft(drillWorkSec);
    };

    // Cleanup speech on unmount
    useEffect(() => {
      return () => {
        if (speechSupported) {
          try {
            window.speechSynthesis.cancel();
          } catch {
            // ignore
          }
        }
      };
    }, [speechSupported]);

    const plyoTotalPhaseSec =
      plyoStatus === 'rest' ? activeRoutine.restSec : activeRoutine.workSec;
    const plyoScaleX =
      plyoStatus === 'idle'
        ? 0
        : plyoStatus === 'done'
        ? 1
        : Math.max(
            0,
            Math.min(1, (plyoTotalPhaseSec - plyoSecondsLeft) / Math.max(1, plyoTotalPhaseSec))
          );

    return (
      <div className="space-y-8">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E2DC] dark:border-[#232329]">
          <div className="space-y-1">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-balance">
              Solo Training & Conditioning
            </h1>
            <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">
              Voice-guided shadow footwork, equipment-free badminton plyometrics, and today’s mistake tax drills.
            </p>
          </div>

          {/* 3-Mode Sub-Navigation */}
          <div className="inline-grid grid-cols-3 p-1 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#EFEFEB] dark:bg-[#111114] shrink-0">
            {(
              [
                { id: 'shadow', label: 'Shadow Caller' },
                { id: 'plyo', label: 'Plyometrics' },
                {
                  id: 'tax',
                  label: `Mistake Tax (${taxDrills.length})`,
                },
              ] as const
            ).map((item) => {
              const active = subTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSubTab(item.id)}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap transition-transform duration-150 active:scale-[0.98] ${
                    active
                      ? 'bg-[#007BFF] text-white'
                      : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F7F7F5]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* ================================================================= */}
        {/* SUB-TAB 1: SHADOW-FOOTWORK AUDIO CALLER                           */}
        {/* ================================================================= */}
        {subTab === 'shadow' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Visual 6-Corner Court Call Display */}
            <div className="lg:col-span-7 space-y-4">
              <div className="p-5 sm:p-6 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#71717A]">
                      Live Corner Call
                    </p>
                    <p className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
                      {activeCorner
                        ? CORNER_DEFS.find((c) => c.id === activeCorner)?.label
                        : 'Ready on Base'}
                    </p>
                  </div>

                  {/* Animated 3-Bar Audio Visualizer (GPU transform scaleY only) */}
                  <div
                    className="flex items-end gap-1 h-7 px-3 py-1.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B]"
                    aria-label={isSpeakingCorner ? 'Speaking corner call' : 'Audio idle'}
                  >
                    <span
                      className={`w-1 h-full rounded-xs ${
                        isSpeakingCorner
                          ? 'bg-[#007BFF] animate-voice-bar-1'
                          : 'bg-[#71717A]/40 scale-y-[0.25]'
                      }`}
                    />
                    <span
                      className={`w-1 h-full rounded-xs ${
                        isSpeakingCorner
                          ? 'bg-[#007BFF] animate-voice-bar-2'
                          : 'bg-[#71717A]/40 scale-y-[0.4]'
                      }`}
                    />
                    <span
                      className={`w-1 h-full rounded-xs ${
                        isSpeakingCorner
                          ? 'bg-[#007BFF] animate-voice-bar-3'
                          : 'bg-[#71717A]/40 scale-y-[0.25]'
                      }`}
                    />
                  </div>
                </div>

                {/* 6-Corner Architectural Grid */}
                <div className="grid grid-cols-2 gap-2.5">
                  {CORNER_DEFS.map((corner) => {
                    const isCalled = activeCorner === corner.id;
                    const isWeighted =
                      weaknessWeighted && weaknessZones.includes(corner.id);
                    return (
                      <div
                        key={corner.id}
                        className={`p-4 sm:p-5 rounded-md border flex flex-col justify-between min-h-[96px] transition-[transform,opacity] duration-150 ${
                          isCalled
                            ? 'border-[#007BFF] bg-[#007BFF] text-white scale-[1.01]'
                            : 'border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] text-[#09090B] dark:text-[#F7F7F5]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono opacity-75">
                            {corner.id.toUpperCase()}
                          </span>
                          {isWeighted && (
                            <span
                              className={`text-[10px] font-mono font-semibold tracking-wider ${
                                isCalled ? 'text-white' : 'text-[#007BFF]'
                              }`}
                            >
                              2x WEIGHT
                            </span>
                          )}
                        </div>
                        <p className="text-base sm:text-lg font-semibold mt-2">
                          {corner.label}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Call History Ticker */}
                <div className="pt-3 border-t border-[#E2E2DC] dark:border-[#232329] flex items-center justify-between gap-3 text-xs text-[#71717A]">
                  <span className="truncate">
                    {callHistory.length > 0
                      ? `Sequence: ${callHistory.join(' · ')}`
                      : 'Start the caller to receive random or weakness-weighted voice cues.'}
                  </span>
                  <span className="font-mono tabular-nums shrink-0">
                    {callCount} calls
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Caller Controls */}
            <div className="lg:col-span-5 space-y-4">
              <div className="p-5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-6">
                {/* Session Timer Readout */}
                <div className="flex items-baseline justify-between pb-4 border-b border-[#E2E2DC] dark:border-[#232329]">
                  <div>
                    <p className="text-xs font-mono text-[#71717A]">
                      Session Timer
                    </p>
                    <p className="text-4xl font-mono font-bold tabular-nums mt-1">
                      {formatTimer(shadowRemainingSec)}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#71717A] tabular-nums">
                    {shadowRunning ? 'Active' : 'Standby'}
                  </span>
                </div>

                {/* Interval Speed Slider (1.5s - 5.0s) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="shadow-interval-slider"
                      className="font-medium"
                    >
                      Call Interval Speed
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-[#007BFF]">
                      {intervalSec.toFixed(1)}s
                    </span>
                  </div>
                  <input
                    id="shadow-interval-slider"
                    type="range"
                    min={1.5}
                    max={5.0}
                    step={0.5}
                    value={intervalSec}
                    onChange={(e) => setIntervalSec(parseFloat(e.target.value))}
                    className="w-full accent-[#007BFF] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-[#71717A] tabular-nums">
                    <span>1.5s Fast</span>
                    <span>3.0s Match</span>
                    <span>5.0s Form</span>
                  </div>
                </div>

                {/* Session Duration Picker */}
                <div className="space-y-2">
                  <span className="block text-xs font-medium">
                    Session Duration
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {SESSION_DURATION_OPTIONS.map((sec) => {
                      const active = sessionDurationSec === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          disabled={shadowRunning}
                          onClick={() => {
                            setSessionDurationSec(sec);
                            setShadowRemainingSec(sec);
                          }}
                          className={`min-h-[42px] rounded-md border text-xs font-mono font-medium tabular-nums disabled:opacity-50 ${
                            active
                              ? 'border-[#007BFF] bg-[#007BFF] text-white'
                              : 'border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B]'
                          }`}
                        >
                          {sec / 60}m
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Weakness-Weighted Mode Toggle */}
                <div className="p-3.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold">
                      Weakness-Weighted Mode
                    </p>
                    <p className="text-[11px] text-[#71717A] leading-relaxed">
                      {weaknessZones.length > 0
                        ? `Doubles calls to top error zones: ${weaknessZones
                            .map((z) => z.toUpperCase())
                            .join(', ')}.`
                        : 'Log mistakes to automatically weight your weakest corners 2x.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={weaknessWeighted}
                    onClick={() => setWeaknessWeighted((w) => !w)}
                    className={`min-h-[32px] min-w-[52px] px-1 rounded-sm border flex items-center transition-opacity duration-150 shrink-0 ${
                      weaknessWeighted
                        ? 'border-[#007BFF] bg-[#007BFF] justify-end'
                        : 'border-[#D4D4CE] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#111114] justify-start'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-xs block ${
                        weaknessWeighted
                          ? 'bg-white'
                          : 'bg-[#71717A]'
                      }`}
                    />
                  </button>
                </div>

                {/* Primary Controls */}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={toggleShadowSession}
                    className="flex-1 min-h-[48px] px-5 py-3 rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.98]"
                  >
                    {shadowRunning ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pause Caller</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Start Footwork</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={resetShadowSession}
                    aria-label="Reset shadow footwork timer"
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF]"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                {!speechSupported && (
                  <p className="text-[11px] text-[#71717A]">
                    Browser SpeechSynthesis unavailable — using visual highlights and Web Audio cue beeps.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-TAB 2: BADMINTON PLYO & CONDITIONING RUNNER                   */}
        {/* ================================================================= */}
        {subTab === 'plyo' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Routine List + Custom Builder */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  Equipment-Free Routines ({allRoutines.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setBuilderOpen((b) => !b)}
                  className="min-h-[38px] px-3 py-1.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{builderOpen ? 'Close Builder' : 'Custom Routine'}</span>
                </button>
              </div>

              {builderOpen && (
                <form
                  onSubmit={handleSaveCustomRoutine}
                  className="p-4 rounded-md border border-[#007BFF] bg-[#FFFFFF] dark:bg-[#111114] space-y-3.5"
                >
                  <p className="text-xs font-mono text-[#007BFF]">
                    Custom Routine Builder
                  </p>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Routine name (e.g. Pre-Match Warmup)"
                    className="w-full min-h-[42px] px-3 py-2 text-sm rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] focus:outline-none focus:border-[#007BFF]"
                  />
                  <input
                    type="text"
                    value={customFocus}
                    onChange={(e) => setCustomFocus(e.target.value)}
                    placeholder="Focus summary (optional)"
                    className="w-full min-h-[40px] px-3 py-1.5 text-xs rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] focus:outline-none focus:border-[#007BFF]"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="space-y-1 text-xs">
                      <span className="text-[#71717A]">Work (sec)</span>
                      <input
                        type="number"
                        min={10}
                        max={180}
                        value={customWorkSec}
                        onChange={(e) =>
                          setCustomWorkSec(parseInt(e.target.value, 10) || 30)
                        }
                        className="w-full min-h-[40px] px-3 font-mono rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B]"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="text-[#71717A]">Rest (sec)</span>
                      <input
                        type="number"
                        min={5}
                        max={120}
                        value={customRestSec}
                        onChange={(e) =>
                          setCustomRestSec(parseInt(e.target.value, 10) || 15)
                        }
                        className="w-full min-h-[40px] px-3 font-mono rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B]"
                      />
                    </label>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#71717A]">Exercises</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomExercises((prev) => [
                            ...prev,
                            { name: '', cue: '' },
                          ])
                        }
                        className="text-[#007BFF] font-medium"
                      >
                        + Add Step
                      </button>
                    </div>
                    {customExercises.map((ex, idx) => (
                      <div key={idx} className="grid grid-cols-1 gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={ex.name}
                            onChange={(e) =>
                              setCustomExercises((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, name: e.target.value } : row
                                )
                              )
                            }
                            placeholder={`Exercise ${idx + 1} name`}
                            className="flex-1 min-h-[38px] px-2.5 text-xs rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B]"
                          />
                          {customExercises.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setCustomExercises((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              aria-label="Remove exercise"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] text-[#71717A]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={ex.cue}
                          onChange={(e) =>
                            setCustomExercises((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, cue: e.target.value } : row
                              )
                            )
                          }
                          placeholder="Form cue (optional)"
                          className="w-full min-h-[34px] px-2.5 text-[11px] rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B]"
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-medium"
                  >
                    Save Custom Routine
                  </button>
                </form>
              )}

              <div className="divide-y divide-[#E2E2DC] dark:divide-[#232329] rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]">
                {allRoutines.map((routine) => {
                  const selected = routine.id === activeRoutine.id;
                  return (
                    <div
                      key={routine.id}
                      className={`p-4 flex items-center justify-between gap-3 ${
                        selected ? 'bg-[#007BFF]/8' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectRoutine(routine)}
                        className="text-left flex-1 min-w-0"
                      >
                        <div className="flex items-center gap-2">
                          <p
                            className={`text-sm font-semibold truncate ${
                              selected ? 'text-[#007BFF]' : ''
                            }`}
                          >
                            {routine.name}
                          </p>
                          {routine.isCustom && (
                            <span className="text-[10px] font-mono text-[#71717A]">
                              · Custom
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#71717A] truncate mt-0.5">
                          {routine.exercises.length} drills · {routine.workSec}s
                          work / {routine.restSec}s rest
                        </p>
                      </button>

                      {routine.isCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCustomRoutine(routine.id);
                            if (selected) {
                              selectRoutine(BUILTIN_PLYO_ROUTINES[0]);
                            }
                          }}
                          aria-label={`Delete custom routine ${routine.name}`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] text-[#71717A] hover:text-[#09090B] dark:hover:text-[#F7F7F5]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Guided Countdown Runner */}
            <div className="lg:col-span-7">
              <div className="p-6 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-6">
                {plyoStatus === 'done' ? (
                  <div className="py-10 flex flex-col items-center text-center space-y-5">
                    {/* Animated SVG Checkmark Completion (GPU transform & opacity) */}
                    <svg
                      viewBox="0 0 80 80"
                      className="w-20 h-20"
                      aria-label="Routine completed"
                    >
                      <circle
                        cx="40"
                        cy="40"
                        r="34"
                        fill="none"
                        stroke="#007BFF"
                        strokeWidth="3"
                        className="animate-check-ring"
                      />
                      <path
                        d="M25 41L35.5 51.5L56 30"
                        fill="none"
                        stroke="#007BFF"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="animate-check-tick"
                      />
                    </svg>
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono text-[#007BFF] uppercase tracking-wider">
                        Session Complete
                      </p>
                      <h3 className="text-2xl font-semibold">
                        {activeRoutine.name}
                      </h3>
                      <p className="text-sm text-[#71717A]">
                        Completed all {activeRoutine.exercises.length} drills cleanly.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={resetPlyo}
                      className="min-h-[44px] px-5 py-2.5 rounded-md bg-[#007BFF] text-white text-sm font-medium inline-flex items-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Run Again</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E2E2DC] dark:border-[#232329]">
                      <div>
                        <p className="text-xs font-mono text-[#71717A]">
                          {activeRoutine.focus}
                        </p>
                        <h3 className="text-xl font-semibold mt-1">
                          {activeRoutine.name}
                        </h3>
                      </div>
                      <span
                        className={`text-xs font-mono font-semibold uppercase tracking-wider ${
                          plyoStatus === 'work'
                            ? 'text-[#007BFF]'
                            : 'text-[#71717A]'
                        }`}
                      >
                        {plyoStatus === 'idle'
                          ? 'Ready'
                          : plyoStatus === 'work'
                          ? 'Work Interval'
                          : 'Rest & Recover'}
                      </span>
                    </div>

                    {/* Giant Countdown Display */}
                    <div className="py-4 text-center space-y-3">
                      <p className="text-xs font-mono text-[#71717A] tabular-nums">
                        Drill {plyoExerciseIdx + 1} of{' '}
                        {activeRoutine.exercises.length}
                      </p>
                      <p className="text-6xl sm:text-7xl font-mono font-bold tabular-nums tracking-tight">
                        {formatTimer(plyoSecondsLeft)}
                      </p>
                      <div className="space-y-1 max-w-md mx-auto">
                        <p className="text-lg font-semibold">
                          {plyoStatus === 'rest'
                            ? `Up Next: ${
                                activeRoutine.exercises[plyoExerciseIdx + 1]
                                  ?.name || 'Finish'
                              }`
                            : activeRoutine.exercises[plyoExerciseIdx]?.name}
                        </p>
                        <p className="text-xs text-[#71717A]">
                          {plyoStatus === 'rest'
                            ? 'Shake out legs and control nasal breathing.'
                            : activeRoutine.exercises[plyoExerciseIdx]?.cue}
                        </p>
                      </div>
                    </div>

                    {/* GPU ScaleX Progress Bar */}
                    <div className="h-1.5 w-full bg-[#EFEFEB] dark:bg-[#18181C] overflow-hidden rounded-xs">
                      <div
                        style={{
                          transform: `scaleX(${plyoScaleX})`,
                          transformOrigin: 'left center',
                        }}
                        className="h-full w-full bg-[#007BFF] transition-transform duration-150"
                      />
                    </div>

                    {/* Controls */}
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={startPlyo}
                        className="flex-1 min-h-[48px] px-5 py-3 rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.98]"
                      >
                        {plyoStatus === 'idle' ? (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Start Guided Timer</span>
                          </>
                        ) : plyoPaused ? (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Resume</span>
                          </>
                        ) : (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Pause</span>
                          </>
                        )}
                      </button>

                      {plyoStatus !== 'idle' && (
                        <button
                          type="button"
                          onClick={skipPlyoExercise}
                          aria-label="Skip to next exercise"
                          className="min-h-[48px] px-3.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] inline-flex items-center gap-1.5 text-xs font-medium"
                        >
                          <SkipForward className="w-4 h-4" />
                          <span className="hidden sm:inline">Skip</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={resetPlyo}
                        aria-label="Reset plyo timer"
                        className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF]"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Exercise Sequence Preview */}
                    <div className="pt-4 border-t border-[#E2E2DC] dark:border-[#232329] space-y-2">
                      <p className="text-xs font-mono text-[#71717A]">
                        Sequence · Web Audio Beeps Active
                      </p>
                      <div className="divide-y divide-[#E2E2DC] dark:divide-[#232329]">
                        {activeRoutine.exercises.map((ex, i) => (
                          <div
                            key={`${ex.name}-${i}`}
                            className="py-2.5 flex items-baseline justify-between gap-3 text-xs"
                          >
                            <span
                              className={`font-medium ${
                                i === plyoExerciseIdx && plyoStatus !== 'idle'
                                  ? 'text-[#007BFF]'
                                  : i < plyoExerciseIdx
                                  ? 'line-through text-[#71717A]'
                                  : ''
                              }`}
                            >
                              0{i + 1}. {ex.name}
                            </span>
                            <span className="font-mono text-[#71717A] tabular-nums shrink-0">
                              {activeRoutine.workSec}s
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-TAB 3: TODAY'S MISTAKE TAX & DRILL INTERVAL TIMER             */}
        {/* ================================================================= */}
        {subTab === 'tax' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Today's Mistake Tax Checkable Solo Drills */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">
                    {includeLast7Days
                      ? 'Last 7 Days Mistake Tax'
                      : "Today's Mistake Tax"}
                  </h2>
                  <p className="text-xs text-[#71717A] tabular-nums">
                    {completedTaxCount} / {taxDrills.length} solo home drills checked off
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIncludeLast7Days((prev) => !prev)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap ${
                    includeLast7Days
                      ? 'border-[#007BFF] bg-[#007BFF] text-white'
                      : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]'
                  }`}
                >
                  {includeLast7Days ? 'Showing Last 7 Days' : 'Include Last 7 Days'}
                </button>
              </div>

              {taxDrills.length === 0 ? (
                <div className="p-6 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-2">
                  <p className="text-sm font-medium">
                    Zero mistake tax due today
                  </p>
                  <p className="text-xs text-[#71717A]">
                    Log mistakes on the court today to automatically queue their 5-minute solo home drills here, or toggle “Include Last 7 Days”.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E2E2DC] dark:divide-[#232329] rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]">
                  {taxDrills.map((item) => {
                    const checked = completedTodayIds.has(item.kbId);
                    return (
                      <div key={item.kbId} className="p-4 sm:p-5 flex items-start gap-4">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-label={`Mark ${item.title} solo drill complete`}
                          onClick={() => onToggleMistakeTax(todayKey, item.kbId)}
                          className={`mt-0.5 min-h-[28px] min-w-[28px] rounded-sm border flex items-center justify-center shrink-0 transition-transform duration-150 active:scale-[0.95] ${
                            checked
                              ? 'border-[#007BFF] bg-[#007BFF] text-white'
                              : 'border-[#A1A1AA] dark:border-[#3F3F46] bg-transparent'
                          }`}
                        >
                          {checked && <Check className="w-4 h-4" />}
                        </button>

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p
                              className={`text-sm font-semibold ${
                                checked ? 'line-through text-[#71717A]' : ''
                              }`}
                            >
                              {item.title}
                            </p>
                            <span className="text-xs font-mono text-[#007BFF] tabular-nums">
                              {item.practiceReps}
                            </span>
                          </div>
                          <p className="text-xs text-[#71717A]">
                            Cue: “{item.mentalCue}” · Logged {item.count}×
                          </p>
                          <p className="text-sm text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
                            {item.soloHomeDrill}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Configurable Drill Interval Timer */}
            <div className="lg:col-span-5">
              <div className="p-5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-[#E2E2DC] dark:border-[#232329]">
                  <div>
                    <p className="text-xs font-mono text-[#71717A]">
                      Drill Interval Timer
                    </p>
                    <p className="text-sm font-semibold mt-0.5">
                      Round {drillRoundIdx} of {drillRounds}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-mono uppercase ${
                      drillPhase === 'work'
                        ? 'text-[#007BFF] font-semibold'
                        : 'text-[#71717A]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>
                      {drillPhase === 'idle'
                        ? 'Ready'
                        : drillPhase === 'done'
                        ? 'Done'
                        : drillPhase}
                    </span>
                  </span>
                </div>

                <div className="py-3 text-center">
                  <p className="text-5xl font-mono font-bold tabular-nums">
                    {formatTimer(drillSecLeft)}
                  </p>
                </div>

                {/* Config inputs */}
                <div className="grid grid-cols-3 gap-2.5">
                  <label className="space-y-1 text-xs">
                    <span className="text-[#71717A]">Work (s)</span>
                    <input
                      type="number"
                      min={10}
                      max={300}
                      disabled={drillPhase === 'work' || drillPhase === 'rest'}
                      value={drillWorkSec}
                      onChange={(e) => {
                        const v = Math.max(10, parseInt(e.target.value, 10) || 45);
                        setDrillWorkSec(v);
                        if (drillPhase === 'idle') setDrillSecLeft(v);
                      }}
                      className="w-full min-h-[42px] px-2.5 font-mono rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] disabled:opacity-50"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-[#71717A]">Rest (s)</span>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      disabled={drillPhase === 'work' || drillPhase === 'rest'}
                      value={drillRestSec}
                      onChange={(e) =>
                        setDrillRestSec(
                          Math.max(5, parseInt(e.target.value, 10) || 15)
                        )
                      }
                      className="w-full min-h-[42px] px-2.5 font-mono rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] disabled:opacity-50"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-[#71717A]">Rounds</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      disabled={drillPhase === 'work' || drillPhase === 'rest'}
                      value={drillRounds}
                      onChange={(e) =>
                        setDrillRounds(
                          Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 4))
                        )
                      }
                      className="w-full min-h-[42px] px-2.5 font-mono rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] disabled:opacity-50"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={toggleDrillTimer}
                    className="flex-1 min-h-[46px] px-4 py-2.5 rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.98]"
                  >
                    {drillPhase === 'idle' || drillPhase === 'done' ? (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Start Interval</span>
                      </>
                    ) : drillPaused ? (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Resume</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pause</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={resetDrillTimer}
                    aria-label="Reset drill interval timer"
                    className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF]"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);

TrainTab.displayName = 'TrainTab';
