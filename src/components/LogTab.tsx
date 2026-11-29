import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Mic,
  MicOff,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { KB_BY_ID } from '../data/badmintonKB';
import {
  MatchPhase,
  MistakeLog,
  PlayerProfile,
  ScoredMistake,
  ShotContext,
  ZoneId,
} from '../types/badord';
import { recognizeMistakes, ZONE_LABELS } from '../utils/mistakeEngine';
import { formatRelativeTime } from '../utils/storage';
import { BadmintonCourt } from './BadmintonCourt';

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface LogTabProps {
  profile: PlayerProfile;
  logs: MistakeLog[];
  starredKbId: string | null;
  onApplyDiagnosis: (payload: {
    kbId: string;
    energy: number;
    matchPhase: MatchPhase;
    shotContext: ShotContext;
    playerStandingZone: ZoneId;
    shuttleLandingZone: ZoneId;
    note?: string;
  }) => void;
  onToggleStar: (kbId: string) => void;
  onDeleteLog: (logId: string) => void;
}

const MATCH_PHASES: MatchPhase[] = ['Start', 'Mid-Game', 'End-Game', 'Set 3'];
const ENERGY_LEVELS = [1, 2, 3, 4, 5] as const;

export const LogTab: React.FC<LogTabProps> = React.memo(
  ({
    profile,
    logs,
    starredKbId,
    onApplyDiagnosis,
    onToggleStar,
    onDeleteLog,
  }) => {
    const [energy, setEnergy] = useState<number>(3);
    const [matchPhase, setMatchPhase] = useState<MatchPhase>('Mid-Game');
    const [shotContext, setShotContext] = useState<ShotContext>('my-shot');
    const [standingZone, setStandingZone] = useState<ZoneId | null>(null);
    const [landingZone, setLandingZone] = useState<ZoneId | null>(null);
    const [selectedKbOverride, setSelectedKbOverride] = useState<string | null>(
      null
    );
    const [note, setNote] = useState<string>('');
    const [justLoggedTitle, setJustLoggedTitle] = useState<string | null>(null);

    // SpeechRecognition state
    const [isListening, setIsListening] = useState(false);
    const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
    const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

    const speechSupported = useMemo(() => {
      if (typeof window === 'undefined') return false;
      const win = window as unknown as {
        SpeechRecognition?: SpeechRecognitionCtor;
        webkitSpeechRecognition?: SpeechRecognitionCtor;
      };
      return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    }, []);

    useEffect(() => {
      return () => {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {
            // ignore
          }
        }
      };
    }, []);

    const toggleVoiceInput = useCallback(() => {
      if (!speechSupported) {
        setVoiceFeedback(
          'Voice recognition is unavailable in this browser. Type a quick court note below.'
        );
        return;
      }

      if (isListening && recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
        return;
      }

      const win = window as unknown as {
        SpeechRecognition?: SpeechRecognitionCtor;
        webkitSpeechRecognition?: SpeechRecognitionCtor;
      };
      const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Ctor) return;

      try {
        const recognition = new Ctor();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onresult = (event) => {
          let transcript = '';
          for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
          }
          setNote(transcript.trim());
          setVoiceFeedback(null);
        };

        recognition.onerror = (event) => {
          setIsListening(false);
          if (event.error === 'not-allowed') {
            setVoiceFeedback(
              'Microphone permission denied. Type a quick court note below instead.'
            );
          } else {
            setVoiceFeedback(
              'Voice capture interrupted. You can type or retry speaking.'
            );
          }
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
        setVoiceFeedback(null);
        setIsListening(true);
        recognition.start();
      } catch {
        setIsListening(false);
        setVoiceFeedback(
          'Could not start voice recognition. Type a quick note below.'
        );
      }
    }, [isListening, speechSupported]);

    // Reset manual alternative pick when court coordinates or shot context change
    const handleSelectStanding = useCallback((zone: ZoneId) => {
      setStandingZone(zone);
      setSelectedKbOverride(null);
      setJustLoggedTitle(null);
    }, []);

    const handleSelectLanding = useCallback((zone: ZoneId) => {
      setLandingZone(zone);
      setSelectedKbOverride(null);
      setJustLoggedTitle(null);
    }, []);

    const handleResetPins = useCallback(() => {
      setStandingZone(null);
      setLandingZone(null);
      setSelectedKbOverride(null);
    }, []);

    // Run local Mistake Recognition Engine immediately once both pins exist
    const diagnosis = useMemo(() => {
      if (!standingZone || !landingZone) return null;
      return recognizeMistakes({
        playerStandingZone: standingZone,
        shuttleLandingZone: landingZone,
        shotContext,
        matchPhase,
        energy,
        dominantHand: profile.dominantHand,
        primaryFormat: profile.primaryFormat,
        skillLevel: profile.skillLevel,
        voiceNote: note,
      });
    }, [
      standingZone,
      landingZone,
      shotContext,
      matchPhase,
      energy,
      profile.dominantHand,
      profile.primaryFormat,
      profile.skillLevel,
      note,
    ]);

    const activeCandidate: ScoredMistake | null = useMemo(() => {
      if (!diagnosis) return null;
      if (!selectedKbOverride) return diagnosis.primary;
      if (diagnosis.primary.item.id === selectedKbOverride) {
        return diagnosis.primary;
      }
      const alt = diagnosis.alternatives.find(
        (a) => a.item.id === selectedKbOverride
      );
      return alt || diagnosis.primary;
    }, [diagnosis, selectedKbOverride]);

    const otherCandidates: ScoredMistake[] = useMemo(() => {
      if (!diagnosis || !activeCandidate) return [];
      const allFour = [diagnosis.primary, ...diagnosis.alternatives];
      return allFour
        .filter((entry) => entry.item.id !== activeCandidate.item.id)
        .slice(0, 3);
    }, [diagnosis, activeCandidate]);

    const handleApply = (kbId: string, title: string) => {
      if (!standingZone || !landingZone) return;
      onApplyDiagnosis({
        kbId,
        energy,
        matchPhase,
        shotContext,
        playerStandingZone: standingZone,
        shuttleLandingZone: landingZone,
        note: note.trim() || undefined,
      });
      setJustLoggedTitle(title);
      setStandingZone(null);
      setLandingZone(null);
      setSelectedKbOverride(null);
      setNote('');
    };

    const recentLogs = useMemo(() => logs.slice(0, 8), [logs]);

    return (
      <div className="space-y-10">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-6 border-b border-[#E2E2DC] dark:border-[#232329]">
          <div className="space-y-1">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-balance">
              2-Tap Court Diagnosis
            </h1>
            <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">
              Mark where you stood, then mark where the shuttle landed for instant offline diagnosis.
            </p>
          </div>
          <div className="text-xs font-mono text-[#71717A] tabular-nums whitespace-nowrap">
            {logs.length} {logs.length === 1 ? 'log' : 'logs'} recorded · 84 patterns indexed
          </div>
        </header>

        {/* Main 2-Column Diagnosis Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN: Controls + SVG Court */}
          <div className="lg:col-span-7 space-y-5">
            {/* Shot Context Toggle ("My Shot Landed" vs "Shuttle Fell On My Side") */}
            <div className="grid grid-cols-2 p-1 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#EFEFEB] dark:bg-[#111114]">
              <button
                type="button"
                onClick={() => {
                  setShotContext('my-shot');
                  setSelectedKbOverride(null);
                }}
                className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium rounded-sm whitespace-nowrap transition-transform duration-150 active:scale-[0.99] ${
                  shotContext === 'my-shot'
                    ? 'bg-[#007BFF] text-white'
                    : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F7F7F5]'
                }`}
              >
                My Shot Landed
              </button>
              <button
                type="button"
                onClick={() => {
                  setShotContext('opponent-shot');
                  setSelectedKbOverride(null);
                }}
                className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium rounded-sm whitespace-nowrap transition-transform duration-150 active:scale-[0.99] ${
                  shotContext === 'opponent-shot'
                    ? 'bg-[#007BFF] text-white'
                    : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F7F7F5]'
                }`}
              >
                Shuttle Fell On My Side
              </button>
            </div>

            {/* Energy (1-5) + Match Phase Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Energy Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#09090B] dark:text-[#F7F7F5]">
                    Energy Level
                  </span>
                  <span className="font-mono text-[#71717A] tabular-nums">
                    {energy} / 5
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {ENERGY_LEVELS.map((lvl) => {
                    const active = energy === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setEnergy(lvl)}
                        aria-label={`Energy level ${lvl} of 5`}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-md border text-xs font-mono font-semibold tabular-nums transition-transform duration-150 active:scale-[0.96] ${
                          active
                            ? 'border-[#007BFF] bg-[#007BFF] text-white'
                            : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#52525B] dark:text-[#A1A1AA] hover:border-[#A1A1AA] dark:hover:border-[#3F3F46]'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Match Phase Selector */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#09090B] dark:text-[#F7F7F5]">
                  Match Phase
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {MATCH_PHASES.map((phase) => {
                    const active = matchPhase === phase;
                    return (
                      <button
                        key={phase}
                        type="button"
                        onClick={() => setMatchPhase(phase)}
                        aria-pressed={active}
                        className={`min-h-[44px] px-1.5 rounded-md border text-[11px] font-medium whitespace-nowrap truncate transition-transform duration-150 active:scale-[0.97] ${
                          active
                            ? 'border-[#007BFF] bg-[#007BFF] text-white'
                            : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#52525B] dark:text-[#A1A1AA] hover:border-[#A1A1AA] dark:hover:border-[#3F3F46]'
                        }`}
                      >
                        {phase}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Interactive SVG Court */}
            <BadmintonCourt
              standingZone={standingZone}
              landingZone={landingZone}
              shotContext={shotContext}
              dominantHand={profile.dominantHand}
              onSelectStanding={handleSelectStanding}
              onSelectLanding={handleSelectLanding}
              onResetPins={handleResetPins}
            />
          </div>

          {/* RIGHT COLUMN: Voice Input + Auto-Recognized Mistake Card */}
          <div className="lg:col-span-5 space-y-5">
            {/* Voice Input + Note Fallback */}
            <div className="p-4 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="badord-voice-note"
                  className="text-xs font-medium text-[#09090B] dark:text-[#F7F7F5]"
                >
                  Quick Voice or Text Cue
                </label>
                <span className="text-[11px] text-[#71717A]">
                  Refines local diagnosis
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    id="badord-voice-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      isListening
                        ? 'Listening... speak shot details'
                        : 'e.g. late backhand clear, rushed lift'
                    }
                    className="w-full min-h-[44px] pl-3.5 pr-9 py-2 text-sm rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] text-[#09090B] dark:text-[#F7F7F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#007BFF]"
                  />
                  {note && (
                    <button
                      type="button"
                      onClick={() => setNote('')}
                      aria-label="Clear note"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#71717A] hover:text-[#09090B] dark:hover:text-[#F7F7F5]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  aria-label={
                    isListening ? 'Stop voice input' : 'Start voice input'
                  }
                  className={`min-h-[44px] min-w-[44px] px-3 rounded-md border inline-flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap transition-transform duration-150 active:scale-[0.97] ${
                    isListening
                      ? 'border-[#007BFF] bg-[#007BFF] text-white'
                      : 'border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] text-[#09090B] dark:text-[#F7F7F5] hover:border-[#007BFF]'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">Stop</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">Voice</span>
                    </>
                  )}
                </button>
              </div>

              {voiceFeedback && (
                <p className="text-xs text-[#71717A]">{voiceFeedback}</p>
              )}
              {!speechSupported && !voiceFeedback && (
                <p className="text-[11px] text-[#71717A]">
                  Browser speech input unavailable — type keywords above to sharpen matching.
                </p>
              )}
            </div>

            {/* Confirmation Banner after 1-Tap Apply */}
            {justLoggedTitle && !activeCandidate && (
              <div className="p-4 rounded-md border border-[#007BFF] bg-[#FFFFFF] dark:bg-[#111114] flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-mono text-[#007BFF] uppercase tracking-wider">
                    Diagnosis Logged
                  </p>
                  <p className="text-sm font-medium">{justLoggedTitle}</p>
                  <p className="text-xs text-[#71717A]">
                    Added to Focus queue and updated your 7-day streak. Tap court to log another point.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setJustLoggedTitle(null)}
                  aria-label="Dismiss confirmation"
                  className="p-1 text-[#71717A] hover:text-[#09090B] dark:hover:text-[#F7F7F5]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Auto-Recognized Mistake Card OR Awaiting Tap 2 Guide */}
            {activeCandidate ? (
              <div className="space-y-4">
                <article className="p-5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-5">
                  {/* Top Row: Kicker + One-Thing Star Lock */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#71717A]">
                        <span className="font-mono text-[#007BFF] font-medium">
                          Auto-Recognized Mistake
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{activeCandidate.item.category}</span>
                      </div>
                      <h2 className="text-lg font-semibold leading-snug text-balance">
                        {activeCandidate.item.title}
                      </h2>
                      <p className="text-xs text-[#71717A]">
                        {activeCandidate.matchReason}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleStar(activeCandidate.item.id)}
                      aria-label={
                        starredKbId === activeCandidate.item.id
                          ? 'Remove One-Thing star lock'
                          : 'Lock as One-Thing priority cue'
                      }
                      title="One-Thing star lock (max 1 active)"
                      className={`min-h-[44px] min-w-[44px] px-2.5 rounded-md border inline-flex items-center justify-center gap-1.5 text-xs font-medium shrink-0 transition-transform duration-150 active:scale-[0.96] ${
                        starredKbId === activeCandidate.item.id
                          ? 'border-[#007BFF] bg-[#007BFF] text-white'
                          : 'border-[#E2E2DC] dark:border-[#232329] text-[#52525B] dark:text-[#A1A1AA] hover:border-[#007BFF]'
                      }`}
                    >
                      <Star
                        className="w-4 h-4"
                        fill={
                          starredKbId === activeCandidate.item.id
                            ? 'currentColor'
                            : 'none'
                        }
                      />
                    </button>
                  </div>

                  {/* Mental Cue Highlight */}
                  <div className="py-3.5 border-y border-[#E2E2DC] dark:border-[#232329] space-y-1">
                    <p className="text-xs font-mono text-[#71717A]">
                      Mental Cue
                    </p>
                    <p className="text-xl font-semibold tracking-tight text-[#09090B] dark:text-[#F7F7F5]">
                      “{activeCandidate.item.mentalCue}”
                    </p>
                  </div>

                  {/* 5-Minute Solo Home Drill & Practice Reps */}
                  <div className="space-y-3 text-sm">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#71717A]">
                        5-Minute Solo Home Drill
                      </p>
                      <p className="text-sm leading-relaxed text-[#09090B] dark:text-[#E4E4E7]">
                        {activeCandidate.item.soloHomeDrill}
                      </p>
                    </div>

                    <div className="flex items-baseline justify-between gap-4 pt-2 border-t border-[#E2E2DC] dark:border-[#232329]">
                      <span className="text-xs font-mono text-[#71717A]">
                        Practice Reps
                      </span>
                      <span className="text-xs font-mono font-medium text-right tabular-nums text-[#09090B] dark:text-[#F7F7F5]">
                        {activeCandidate.item.practiceReps}
                      </span>
                    </div>
                  </div>

                  {/* 1-Tap Apply Diagnosis CTA */}
                  <button
                    type="button"
                    onClick={() =>
                      handleApply(
                        activeCandidate.item.id,
                        activeCandidate.item.title
                      )
                    }
                    className="w-full min-h-[48px] px-5 py-3 rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.98]"
                  >
                    <Check className="w-4 h-4" />
                    <span>Apply Diagnosis</span>
                  </button>
                </article>

                {/* 3 Alternatives */}
                <div className="space-y-2">
                  <p className="text-xs font-mono text-[#71717A]">
                    3 Alternative Diagnoses
                  </p>
                  <div className="divide-y divide-[#E2E2DC] dark:divide-[#232329] rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]">
                    {otherCandidates.map((alt) => (
                      <div
                        key={alt.item.id}
                        className="p-3.5 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedKbOverride(alt.item.id)}
                          className="text-left flex-1 min-w-0 group"
                        >
                          <p className="text-sm font-medium truncate group-hover:text-[#007BFF]">
                            {alt.item.title}
                          </p>
                          <p className="text-xs text-[#71717A] truncate mt-0.5">
                            {alt.item.category} · “{alt.item.mentalCue}”
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApply(alt.item.id, alt.item.title)}
                          className="min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] hover:text-[#007BFF] whitespace-nowrap shrink-0 transition-transform duration-150 active:scale-[0.97]"
                        >
                          Apply
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-mono text-[#71717A]">
                    Ready for Court Input
                  </p>
                  <h2 className="text-lg font-semibold">
                    {!standingZone
                      ? 'Tap your standing zone on court'
                      : 'Now tap where the shuttle landed'}
                  </h2>
                  <p className="text-sm text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
                    {!standingZone
                      ? 'Tap 1 drops your monochrome YOU marker. Tap 2 marks an in-court zone or error boundary (Net, Long Out, Wide Left, Wide Right, Short Serve).'
                      : `YOU marker placed at ${ZONE_LABELS[standingZone]}. Tap any zone or error boundary on the court to trigger instant offline recognition.`}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#E2E2DC] dark:border-[#232329] grid grid-cols-2 gap-3 text-xs text-[#71717A]">
                  <div>
                    <p className="font-mono text-[#09090B] dark:text-[#F7F7F5]">
                      01 · YOU Pin
                    </p>
                    <p className="mt-0.5">
                      {standingZone ? ZONE_LABELS[standingZone] : 'Pending tap'}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[#09090B] dark:text-[#F7F7F5]">
                      02 · Shuttle Pin
                    </p>
                    <p className="mt-0.5">Pending tap</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Recent Court Logs Section */}
        <section className="space-y-4 pt-4 border-t border-[#E2E2DC] dark:border-[#232329]">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">Recent Rally Logs</h2>
              <p className="text-xs text-[#71717A] mt-0.5">
                Star one active mistake as your One-Thing lock to anchor your Focus 3 briefing.
              </p>
            </div>
            <span className="text-xs font-mono text-[#71717A] tabular-nums whitespace-nowrap">
              Showing {recentLogs.length} of {logs.length}
            </span>
          </div>

          {recentLogs.length === 0 ? (
            <div className="p-6 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-sm text-[#71717A]">
              No rally diagnoses logged yet. Use the 2-tap court above to record your first point.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E2DC] dark:divide-[#232329] rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]">
              {recentLogs.map((entry) => {
                const kb = KB_BY_ID[entry.kbId];
                if (!kb) return null;
                const isStarred = starredKbId === entry.kbId;
                return (
                  <div
                    key={entry.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#71717A]">
                        <span>{formatRelativeTime(entry.timestamp)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.matchPhase}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          E{entry.energy}/5
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {ZONE_LABELS[entry.playerStandingZone]} to{' '}
                          {ZONE_LABELS[entry.shuttleLandingZone]}
                        </span>
                        {entry.isDemo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">Demo</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-medium text-[#09090B] dark:text-[#F7F7F5]">
                        {kb.title}
                      </p>
                      <p className="text-xs text-[#52525B] dark:text-[#A1A1AA]">
                        Cue: “{kb.mentalCue}”
                        {entry.note ? ` · ${entry.note}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleStar(entry.kbId)}
                        aria-label={
                          isStarred
                            ? 'Unlock One-Thing star'
                            : 'Star as One-Thing lock'
                        }
                        className={`min-h-[40px] px-3 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-transform duration-150 active:scale-[0.97] ${
                          isStarred
                            ? 'border-[#007BFF] bg-[#007BFF] text-white'
                            : 'border-[#E2E2DC] dark:border-[#232329] text-[#52525B] dark:text-[#A1A1AA] hover:border-[#007BFF]'
                        }`}
                      >
                        <Star
                          className="w-3.5 h-3.5"
                          fill={isStarred ? 'currentColor' : 'none'}
                        />
                        <span>{isStarred ? 'One-Thing' : 'Star'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteLog(entry.id)}
                        aria-label={`Delete log: ${kb.title}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] text-[#71717A] hover:text-[#09090B] dark:hover:text-[#F7F7F5]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }
);

LogTab.displayName = 'LogTab';
