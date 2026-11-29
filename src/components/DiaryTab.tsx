import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Mic,
  MicOff,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { KB_BY_ID } from '../data/badmintonKB';
import { DiaryEntry, MistakeLog } from '../types/badord';
import { ZONE_LABELS } from '../utils/mistakeEngine';
import { getLocalDayKey } from '../utils/storage';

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

interface DiaryTabProps {
  entries: DiaryEntry[];
  logs: MistakeLog[];
  onSaveEntry: (entry: DiaryEntry) => void;
  onDeleteEntry: (entryId: string) => void;
}

const REFLECTION_PROMPTS = [
  'What rally pattern cost me the most points today?',
  'How did my split-step and recovery hold up in late sets?',
  'Which mental cue actually worked under pressure?',
  'One technical adjustment for my next court session:',
];

function formatDateHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const DiaryTab: React.FC<DiaryTabProps> = React.memo(
  ({ entries, logs, onSaveEntry, onDeleteEntry }) => {
    const todayKey = useMemo(() => getLocalDayKey(Date.now()), []);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [dateKey, setDateKey] = useState<string>(todayKey);
    const [title, setTitle] = useState<string>('');
    const [content, setContent] = useState<string>('');
    const [promptUsed, setPromptUsed] = useState<string | undefined>(undefined);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [savedBanner, setSavedBanner] = useState<boolean>(false);
    const [expandedMistakeId, setExpandedMistakeId] = useState<string | null>(
      null
    );

    // Voice-to-text state
    const [isListening, setIsListening] = useState(false);
    const [voiceHint, setVoiceHint] = useState<string | null>(null);
    const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
    const baseContentBeforeVoiceRef = useRef<string>('');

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

    const toggleVoiceDictation = useCallback(() => {
      if (!speechSupported) {
        setVoiceHint(
          'Speech recognition is unavailable in this browser. Type your reflection directly.'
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
        const rec = new Ctor();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';
        baseContentBeforeVoiceRef.current = content.trim();

        rec.onresult = (event) => {
          let spoken = '';
          for (let i = 0; i < event.results.length; i++) {
            spoken += event.results[i][0].transcript;
          }
          const prefix = baseContentBeforeVoiceRef.current;
          setContent(
            prefix ? `${prefix} ${spoken.trim()}` : spoken.trim()
          );
          setVoiceHint(null);
        };

        rec.onerror = (event) => {
          setIsListening(false);
          setVoiceHint(
            event.error === 'not-allowed'
              ? 'Microphone access denied. Continue typing your entry.'
              : 'Voice capture stopped. Tap Voice to resume.'
          );
        };

        rec.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = rec;
        setVoiceHint(null);
        setIsListening(true);
        rec.start();
      } catch {
        setIsListening(false);
        setVoiceHint('Unable to start voice dictation.');
      }
    }, [content, isListening, speechSupported]);

    // Map YYYY-MM-DD -> unique logged mistakes for automatic date linking
    const logsByDay = useMemo(() => {
      const map = new Map<string, MistakeLog[]>();
      for (const l of logs) {
        const key = getLocalDayKey(l.timestamp);
        const list = map.get(key) || [];
        list.push(l);
        map.set(key, list);
      }
      return map;
    }, [logs]);

    const selectedDateLogs = useMemo(
      () => logsByDay.get(dateKey) || [],
      [logsByDay, dateKey]
    );

    const handleApplyPrompt = (prompt: string) => {
      setPromptUsed(prompt);
      if (!title.trim()) {
        setTitle(prompt.replace(/[:?]$/, ''));
      }
      setContent((prev) =>
        prev.trim() ? `${prev.trim()}\n\n${prompt}\n` : `${prompt}\n`
      );
    };

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!content.trim()) return;

      const entry: DiaryEntry = {
        id: editingId || `diary-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dateKey,
        timestamp: Date.now(),
        title: title.trim() || `Session Reflection · ${dateKey}`,
        content: content.trim(),
        promptUsed,
        isDemo: false,
      };

      onSaveEntry(entry);
      setEditingId(null);
      setTitle('');
      setContent('');
      setPromptUsed(undefined);
      setSavedBanner(true);
      window.setTimeout(() => setSavedBanner(false), 2200);
    };

    const handleEditEntry = (entry: DiaryEntry) => {
      setEditingId(entry.id);
      setDateKey(entry.dateKey);
      setTitle(entry.title);
      setContent(entry.content);
      setPromptUsed(entry.promptUsed);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleCancelEdit = () => {
      setEditingId(null);
      setDateKey(todayKey);
      setTitle('');
      setContent('');
      setPromptUsed(undefined);
    };

    const filteredEntries = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      const sorted = [...entries].sort((a, b) => {
        if (b.dateKey !== a.dateKey) return b.dateKey.localeCompare(a.dateKey);
        return b.timestamp - a.timestamp;
      });
      if (!q) return sorted;

      return sorted.filter((entry) => {
        if (
          entry.title.toLowerCase().includes(q) ||
          entry.content.toLowerCase().includes(q) ||
          entry.dateKey.includes(q)
        ) {
          return true;
        }
        // Also search linked mistakes on that same date
        const sameDayLogs = logsByDay.get(entry.dateKey) || [];
        return sameDayLogs.some((l) => {
          const kb = KB_BY_ID[l.kbId];
          return (
            kb &&
            (kb.title.toLowerCase().includes(q) ||
              kb.mentalCue.toLowerCase().includes(q))
          );
        });
      });
    }, [entries, searchQuery, logsByDay]);

    return (
      <div className="space-y-10">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-6 border-b border-[#E2E2DC] dark:border-[#232329]">
          <div className="space-y-1">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-balance">
              Training Reflection Diary
            </h1>
            <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">
              Distraction-free post-match journal automatically linked to court mistakes logged on the same date.
            </p>
          </div>
          <span className="text-xs font-mono text-[#71717A] tabular-nums whitespace-nowrap">
            {entries.length} {entries.length === 1 ? 'entry' : 'entries'} saved locally
          </span>
        </header>

        {/* Distraction-Free Daily Entry Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-8 p-5 sm:p-6 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E2DC] dark:border-[#232329]">
              <div className="flex items-center gap-3">
                <label
                  htmlFor="diary-date"
                  className="text-xs font-mono text-[#71717A]"
                >
                  Date
                </label>
                <input
                  id="diary-date"
                  type="date"
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value || todayKey)}
                  className="min-h-[38px] px-2.5 text-xs font-mono rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] focus:outline-none focus:border-[#007BFF]"
                />
              </div>

              <div className="flex items-center gap-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="min-h-[38px] px-3 text-xs rounded-md border border-[#E2E2DC] dark:border-[#232329] text-[#71717A]"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleVoiceDictation}
                  className={`min-h-[38px] px-3 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-transform duration-150 active:scale-[0.98] ${
                    isListening
                      ? 'border-[#007BFF] bg-[#007BFF] text-white'
                      : 'border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF]'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-3.5 h-3.5" />
                      <span>Stop Voice</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      <span>Voice-to-Text</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {voiceHint && (
              <p className="text-xs text-[#71717A]">{voiceHint}</p>
            )}

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Session headline (optional)"
              maxLength={80}
              className="w-full text-lg font-semibold bg-transparent border-b border-[#E2E2DC] dark:border-[#232329] pb-2.5 placeholder:text-[#71717A] focus:outline-none focus:border-[#007BFF]"
            />

            <textarea
              rows={6}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write what happened on court, how your movement felt, and what mental cue steadied your rallies..."
              className="w-full text-sm leading-relaxed bg-[#F7F7F5] dark:bg-[#09090B] p-4 rounded-md border border-[#E2E2DC] dark:border-[#232329] placeholder:text-[#71717A] focus:outline-none focus:border-[#007BFF] resize-y"
            />

            {/* Quick Reflection Prompts */}
            <div className="space-y-2">
              <p className="text-[11px] font-mono text-[#71717A]">
                Quick Reflection Prompts
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {REFLECTION_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleApplyPrompt(p)}
                    className="min-h-[40px] px-3 py-2 text-left text-xs rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] bg-[#F7F7F5] dark:bg-[#09090B] text-[#52525B] dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F7F7F5] transition-transform duration-150 active:scale-[0.99]"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <span className="text-xs text-[#71717A]">
                {savedBanner ? 'Entry saved offline.' : `${content.length} chars`}
              </span>
              <button
                type="submit"
                disabled={!content.trim()}
                className="min-h-[46px] px-6 py-2.5 rounded-md bg-[#007BFF] hover:bg-[#0069D9] disabled:opacity-40 text-white text-sm font-medium inline-flex items-center gap-2 transition-transform duration-150 active:scale-[0.98]"
              >
                <Check className="w-4 h-4" />
                <span>{editingId ? 'Update Entry' : 'Save Reflection'}</span>
              </button>
            </div>
          </form>

          {/* Right Context Panel: Automatically Linked Mistakes for Selected Date */}
          <aside className="lg:col-span-4 p-5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-4">
            <div className="space-y-0.5 pb-3 border-b border-[#E2E2DC] dark:border-[#232329]">
              <p className="text-xs font-mono text-[#71717A]">
                Auto-Linked Court Context
              </p>
              <h2 className="text-sm font-semibold">
                Mistakes on {formatDateHeading(dateKey)}
              </h2>
            </div>

            {selectedDateLogs.length === 0 ? (
              <p className="text-xs text-[#71717A] leading-relaxed">
                No court mistakes were logged on {dateKey}. Any mistakes logged on this date will link automatically as badges on this journal entry.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedDateLogs.map((log) => {
                  const kb = KB_BY_ID[log.kbId];
                  if (!kb) return null;
                  return (
                    <div
                      key={log.id}
                      className="p-3 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] space-y-1"
                    >
                      <p className="text-xs font-semibold">{kb.title}</p>
                      <p className="text-[11px] text-[#007BFF] font-medium">
                        Cue: “{kb.mentalCue}”
                      </p>
                      <p className="text-[11px] text-[#71717A] font-mono">
                        {ZONE_LABELS[log.playerStandingZone]} to{' '}
                        {ZONE_LABELS[log.shuttleLandingZone]} · {log.matchPhase}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </div>

        {/* Search Filter + Journal Archive Feed */}
        <section className="space-y-4 pt-6 border-t border-[#E2E2DC] dark:border-[#232329]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold">
              Journal Entries ({filteredEntries.length})
            </h2>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search reflections or linked mistakes..."
                className="w-full min-h-[42px] pl-9 pr-8 py-2 text-xs rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] focus:outline-none focus:border-[#007BFF]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#71717A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="p-6 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-sm text-[#71717A]">
              {searchQuery
                ? `No entries match "${searchQuery}".`
                : 'No diary entries saved yet. Capture your first post-session reflection above.'}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredEntries.map((entry) => {
                const linkedLogs = logsByDay.get(entry.dateKey) || [];
                // Deduplicate linked mistakes per date
                const uniqueLinked = Array.from(
                  new Map(linkedLogs.map((l) => [l.kbId, l])).values()
                );

                return (
                  <article
                    key={entry.id}
                    className="p-5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[#71717A]">
                          <span>{formatDateHeading(entry.dateKey)}</span>
                          {entry.isDemo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Demo</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-semibold">
                          {entry.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditEntry(entry)}
                          aria-label={`Edit entry ${entry.title}`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] text-[#71717A] hover:border-[#007BFF] hover:text-[#007BFF]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label={`Delete entry ${entry.title}`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] text-[#71717A] hover:text-[#09090B] dark:hover:text-[#F7F7F5]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-[#09090B] dark:text-[#E4E4E7] whitespace-pre-wrap">
                      {entry.content}
                    </p>

                    {/* Automatic Same-Date Linked Mistake Badges */}
                    {uniqueLinked.length > 0 && (
                      <div className="pt-3.5 border-t border-[#E2E2DC] dark:border-[#232329] space-y-2.5">
                        <p className="text-[11px] font-mono text-[#71717A]">
                          Linked Mistakes Logged on {entry.dateKey}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {uniqueLinked.map((l) => {
                            const kb = KB_BY_ID[l.kbId];
                            if (!kb) return null;
                            const badgeKey = `${entry.id}-${kb.id}`;
                            const isExpanded = expandedMistakeId === badgeKey;
                            return (
                              <button
                                key={badgeKey}
                                type="button"
                                onClick={() =>
                                  setExpandedMistakeId((curr) =>
                                    curr === badgeKey ? null : badgeKey
                                  )
                                }
                                className={`min-h-[34px] px-2.5 py-1 rounded-xs border text-xs font-medium text-left transition-transform duration-150 active:scale-[0.98] ${
                                  isExpanded
                                    ? 'border-[#007BFF] bg-[#007BFF] text-white'
                                    : 'border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] hover:border-[#007BFF]'
                                }`}
                              >
                                {kb.title}
                              </button>
                            );
                          })}
                        </div>

                        {uniqueLinked.map((l) => {
                          const kb = KB_BY_ID[l.kbId];
                          const badgeKey = `${entry.id}-${l.kbId}`;
                          if (!kb || expandedMistakeId !== badgeKey) return null;
                          return (
                            <div
                              key={`${badgeKey}-detail`}
                              className="p-3 rounded-md border border-[#007BFF] bg-[#F7F7F5] dark:bg-[#09090B] text-xs space-y-1"
                            >
                              <p className="font-semibold text-[#007BFF]">
                                Mental Cue: “{kb.mentalCue}”
                              </p>
                              <p className="text-[#52525B] dark:text-[#A1A1AA]">
                                Solo Drill: {kb.soloHomeDrill} ({kb.practiceReps})
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }
);

DiaryTab.displayName = 'DiaryTab';
