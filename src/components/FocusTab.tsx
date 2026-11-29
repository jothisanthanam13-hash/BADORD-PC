import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActiveMistakeView } from '../types/badord';
import { CLEAN_SESSIONS_TO_MASTER, formatRelativeTime } from '../utils/storage';

interface FocusTabProps {
  activeMistakes: ActiveMistakeView[];
  masteredMistakes: ActiveMistakeView[];
  focusThree: ActiveMistakeView[];
  playerName: string;
  onAddCleanSession: (kbId: string) => void;
  onRestoreMastered: (kbId: string) => void;
  onToggleStar: (kbId: string) => void;
  onNavigateToLog: () => void;
}

export const FocusTab: React.FC<FocusTabProps> = React.memo(
  ({
    activeMistakes,
    masteredMistakes,
    focusThree,
    playerName,
    onAddCleanSession,
    onRestoreMastered,
    onToggleStar,
    onNavigateToLog,
  }) => {
    const [fullscreenOpen, setFullscreenOpen] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
    const [speechError, setSpeechError] = useState<string | null>(null);
    const [showArchive, setShowArchive] = useState(false);

    const speechAvailable = useMemo(() => {
      return typeof window !== 'undefined' && 'speechSynthesis' in window;
    }, []);

    const stopSpeech = useCallback(() => {
      if (speechAvailable) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      setIsSpeaking(false);
      setSpeakingIndex(null);
    }, [speechAvailable]);

    useEffect(() => {
      return () => {
        stopSpeech();
      };
    }, [stopSpeech]);

    useEffect(() => {
      if (!fullscreenOpen) return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setFullscreenOpen(false);
        }
      };
      document.addEventListener('keydown', onKeyDown);
      return () => document.removeEventListener('keydown', onKeyDown);
    }, [fullscreenOpen]);

    const playAudioBriefing = useCallback(() => {
      if (!speechAvailable) {
        setSpeechError('Audio briefing is not supported by this browser.');
        return;
      }

      if (isSpeaking) {
        stopSpeech();
        return;
      }

      if (focusThree.length === 0) return;

      setSpeechError(null);
      window.speechSynthesis.cancel();

      const utterances: SpeechSynthesisUtterance[] = [];

      const intro = new SpeechSynthesisUtterance(
        `BADORD Focus Three briefing${playerName ? ` for ${playerName}` : ''}.`
      );
      intro.rate = 0.96;
      intro.onstart = () => {
        setIsSpeaking(true);
        setSpeakingIndex(null);
      };
      utterances.push(intro);

      focusThree.forEach((entry, idx) => {
        const prefix =
          idx === 0 && entry.isStarred
            ? 'One Thing Priority, Cue 1:'
            : `Cue ${idx + 1}:`;
        const u = new SpeechSynthesisUtterance(
          `${prefix} ${entry.kbItem.mentalCue}.`
        );
        u.rate = 0.92;
        u.onstart = () => {
          setIsSpeaking(true);
          setSpeakingIndex(idx);
        };
        if (idx === focusThree.length - 1) {
          u.onend = () => {
            setIsSpeaking(false);
            setSpeakingIndex(null);
          };
          u.onerror = () => {
            setIsSpeaking(false);
            setSpeakingIndex(null);
          };
        }
        utterances.push(u);
      });

      utterances.forEach((u) => window.speechSynthesis.speak(u));
    }, [focusThree, isSpeaking, playerName, speechAvailable, stopSpeech]);

    return (
      <div className="space-y-10">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E2DC] dark:border-[#232329]">
          <div className="space-y-1">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-balance">
              Focus 3 Mental Cues
            </h1>
            <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">
              Review your top three active cues before stepping on court. Log five clean sessions to master a habit.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={focusThree.length === 0}
              onClick={playAudioBriefing}
              className={`min-h-[44px] px-4 py-2 text-xs font-medium rounded-md border inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98] disabled:opacity-40 ${
                isSpeaking
                  ? 'border-[#007BFF] bg-[#007BFF] text-white'
                  : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5] hover:border-[#007BFF]'
              }`}
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="w-4 h-4 shrink-0" />
                  <span>Stop Briefing</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 shrink-0" />
                  <span>Audio Briefing</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={focusThree.length === 0}
              onClick={() => setFullscreenOpen(true)}
              className="min-h-[44px] px-4 py-2 text-xs font-medium rounded-md bg-[#007BFF] hover:bg-[#0069D9] disabled:opacity-40 text-white inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98]"
            >
              <Maximize2 className="w-4 h-4 shrink-0" />
              <span>Fullscreen Focus 3</span>
            </button>
          </div>
        </header>

        {speechError && (
          <p className="text-xs text-[#71717A] -mt-6">{speechError}</p>
        )}

        {/* Focus 3 Courtside Preview Deck */}
        {focusThree.length > 0 ? (
          <section
            aria-label="Top 3 active mental cues"
            className="rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] divide-y divide-[#E2E2DC] dark:divide-[#232329]"
          >
            {focusThree.map((entry, idx) => {
              const highlighted = speakingIndex === idx;
              return (
                <div
                  key={entry.kbItem.id}
                  className={`p-5 md:p-7 flex flex-col md:flex-row md:items-baseline justify-between gap-3 transition-opacity duration-150 ${
                    highlighted
                      ? 'bg-[#007BFF]/8'
                      : ''
                  }`}
                >
                  <div className="flex items-baseline gap-4 md:gap-6 min-w-0">
                    <span
                      className={`text-xs font-mono tabular-nums shrink-0 ${
                        highlighted || entry.isStarred
                          ? 'text-[#007BFF] font-semibold'
                          : 'text-[#71717A]'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight leading-tight text-balance">
                        {entry.kbItem.mentalCue}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#71717A]">
                        <span>{entry.kbItem.title}</span>
                        {entry.isStarred && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[#007BFF] font-medium">
                              One-Thing Lock
                            </span>
                          </>
                        )}
                        {entry.isPriorityFix && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[#007BFF] font-semibold">
                              PRIORITY FIX
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className="text-xs font-mono text-[#71717A] tabular-nums shrink-0 pl-8 md:pl-0">
                    {entry.cleanSessions}/{CLEAN_SESSIONS_TO_MASTER} clean
                  </span>
                </div>
              );
            })}
          </section>
        ) : (
          <section className="p-8 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-center space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">No Active Focus Cues</h2>
              <p className="text-sm text-[#71717A] max-w-md mx-auto">
                Log a mistake on the 2-tap court to populate your Focus 3 mental cues and 5-minute solo home drills.
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToLog}
              className="min-h-[44px] px-5 py-2.5 rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-medium inline-flex items-center gap-2 transition-transform duration-150 active:scale-[0.98]"
            >
              <span>Go to 2-Tap Log</span>
            </button>
          </section>
        )}

        {/* Active Mistake Cards */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-base font-semibold">
              Active Habits ({activeMistakes.length})
            </h2>
            <span className="text-xs text-[#71717A]">
              3+ logs in 7 days triggers PRIORITY FIX
            </span>
          </div>

          {activeMistakes.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeMistakes.map((entry) => (
                <article
                  key={entry.kbItem.id}
                  className="p-5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    {/* Top Metadata + Badges */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#71717A]">
                          <span>{entry.kbItem.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {entry.logsLast7Days} in 7d
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(entry.lastLoggedAt)}</span>
                        </div>
                        <h3 className="text-base font-semibold leading-snug">
                          {entry.kbItem.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {entry.isPriorityFix && (
                          <span className="px-2 py-1 text-[10px] font-mono font-semibold tracking-wider uppercase border border-[#007BFF] text-[#007BFF] rounded-xs whitespace-nowrap">
                            PRIORITY FIX
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleStar(entry.kbItem.id)}
                          aria-label={
                            entry.isStarred
                              ? 'Unlock One-Thing star'
                              : 'Lock as One-Thing priority'
                          }
                          title="One-Thing star lock (max 1)"
                          className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md border transition-transform duration-150 active:scale-[0.96] ${
                            entry.isStarred
                              ? 'border-[#007BFF] bg-[#007BFF] text-white'
                              : 'border-[#E2E2DC] dark:border-[#232329] text-[#71717A] hover:border-[#007BFF]'
                          }`}
                        >
                          <Star
                            className="w-4 h-4"
                            fill={entry.isStarred ? 'currentColor' : 'none'}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Mental Cue */}
                    <div className="py-3 border-y border-[#E2E2DC] dark:border-[#232329]">
                      <p className="text-[11px] font-mono text-[#71717A] mb-1">
                        Mental Cue
                      </p>
                      <p className="text-lg font-semibold tracking-tight">
                        “{entry.kbItem.mentalCue}”
                      </p>
                    </div>

                    {/* Solo Home Drill */}
                    <div className="space-y-1.5 text-xs">
                      <p className="font-mono text-[#71717A]">
                        5-Min Solo Home Drill ·{' '}
                        <span className="text-[#09090B] dark:text-[#F7F7F5]">
                          {entry.kbItem.practiceReps}
                        </span>
                      </p>
                      <p className="text-sm text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
                        {entry.kbItem.soloHomeDrill}
                      </p>
                    </div>
                  </div>

                  {/* Clean Session Counter + Action */}
                  <div className="pt-4 border-t border-[#E2E2DC] dark:border-[#232329] space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[#71717A]">
                        Mastery Progress
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {entry.cleanSessions} / {CLEAN_SESSIONS_TO_MASTER} Clean Sessions
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
                      {Array.from({ length: CLEAN_SESSIONS_TO_MASTER }).map(
                        (_, i) => (
                          <div
                            key={i}
                            className={`h-1.5 rounded-xs ${
                              i < entry.cleanSessions
                                ? 'bg-[#007BFF]'
                                : 'bg-[#E2E2DC] dark:bg-[#232329]'
                            }`}
                          />
                        )
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onAddCleanSession(entry.kbItem.id)}
                      className="w-full min-h-[44px] px-4 py-2 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] hover:text-[#007BFF] bg-[#F7F7F5] dark:bg-[#09090B] text-xs font-medium inline-flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.98]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        +1 Clean Session{' '}
                        {entry.cleanSessions === CLEAN_SESSIONS_TO_MASTER - 1
                          ? '(Complete Mastery)'
                          : ''}
                      </span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Mastered Archive Section */}
        <section className="pt-4 border-t border-[#E2E2DC] dark:border-[#232329] space-y-4">
          <button
            type="button"
            onClick={() => setShowArchive((prev) => !prev)}
            className="min-h-[44px] w-full flex items-center justify-between text-left"
          >
            <span className="inline-flex items-center gap-2.5 text-sm font-semibold">
              <Archive className="w-4 h-4 text-[#71717A]" />
              <span>Mastered Archive ({masteredMistakes.length})</span>
            </span>
            <span className="text-xs font-mono text-[#71717A]">
              {showArchive ? 'Hide' : 'View'}
            </span>
          </button>

          {showArchive && (
            <div className="rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] divide-y divide-[#E2E2DC] dark:divide-[#232329]">
              {masteredMistakes.length === 0 ? (
                <div className="p-5 text-xs text-[#71717A]">
                  Reach 5/5 clean sessions on any active habit to move it into your Mastered archive.
                </div>
              ) : (
                masteredMistakes.map((entry) => (
                  <div
                    key={entry.kbItem.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#71717A]">
                        <Check className="w-3.5 h-3.5 text-[#007BFF]" />
                        <span>Mastered 5/5</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.kbItem.category}</span>
                      </div>
                      <p className="text-sm font-medium">{entry.kbItem.title}</p>
                      <p className="text-xs text-[#71717A]">
                        Cue: “{entry.kbItem.mentalCue}”
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestoreMastered(entry.kbItem.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-transform duration-150 active:scale-[0.97]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reactivate</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* FULLSCREEN "FOCUS 3" COURTSIDE OVERLAY */}
        {fullscreenOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Fullscreen Focus 3 mental cues"
            className="fixed inset-0 z-50 bg-[#09090B] text-[#F7F7F5] flex flex-col justify-between p-6 md:p-12 overflow-y-auto"
          >
            {/* Top Bar */}
            <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-4 pb-6 border-b border-[#232329]">
              <div className="space-y-0.5">
                <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#71717A]">
                  BADORD · Focus 3
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  {playerName ? `${playerName}'s Courtside Cues` : 'Courtside Cues'}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={playAudioBriefing}
                  className={`min-h-[44px] px-4 py-2 text-xs font-medium rounded-md border inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98] ${
                    isSpeaking
                      ? 'border-[#007BFF] bg-[#007BFF] text-white'
                      : 'border-[#232329] bg-[#111114] text-[#F7F7F5] hover:border-[#007BFF]'
                  }`}
                >
                  {isSpeaking ? (
                    <>
                      <VolumeX className="w-4 h-4" />
                      <span>Stop Audio</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4" />
                      <span>Play Briefing</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setFullscreenOpen(false);
                  }}
                  aria-label="Exit fullscreen Focus 3"
                  className="min-h-[44px] px-4 py-2 text-xs font-medium rounded-md border border-[#232329] bg-[#111114] text-[#A1A1AA] hover:text-[#F7F7F5] inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98]"
                >
                  <Minimize2 className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {/* Giant Editorial Mental Cues */}
            <div className="w-full max-w-5xl mx-auto my-auto py-8 divide-y divide-[#232329]">
              {focusThree.map((entry, idx) => {
                const active = speakingIndex === idx;
                return (
                  <div
                    key={entry.kbItem.id}
                    className={`py-7 md:py-9 flex flex-col gap-3 transition-opacity duration-150 ${
                      speakingIndex !== null && !active
                        ? 'opacity-40'
                        : 'opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-3 text-xs font-mono">
                      <span
                        className={
                          active || entry.isStarred
                            ? 'text-[#007BFF] font-semibold'
                            : 'text-[#71717A]'
                        }
                      >
                        CUE 0{idx + 1}
                      </span>
                      {entry.isStarred && (
                        <span className="text-[#007BFF]">· ONE-THING LOCK</span>
                      )}
                      {entry.isPriorityFix && (
                        <span className="text-[#007BFF]">· PRIORITY FIX</span>
                      )}
                    </div>
                    <p className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.06] text-balance">
                      {entry.kbItem.mentalCue}
                    </p>
                    <p className="text-sm text-[#A1A1AA]">
                      {entry.kbItem.title} · {entry.cleanSessions}/
                      {CLEAN_SESSIONS_TO_MASTER} clean sessions
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Bottom Quiet Footer */}
            <div className="w-full max-w-5xl mx-auto pt-6 border-t border-[#232329] flex items-center justify-between text-xs font-mono text-[#71717A]">
              <span>Press Esc to return</span>
              <span>100% Offline SpeechSynthesis</span>
            </div>
          </div>
        )}
      </div>
    );
  }
);

FocusTab.displayName = 'FocusTab';
