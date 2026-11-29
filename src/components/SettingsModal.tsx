import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ALL_FOCUS_AREAS } from '../data/demoData';
import {
  BadordState,
  DominantHand,
  FocusArea,
  PlayerProfile,
  PrimaryFormat,
  SkillLevel,
} from '../types/badord';
import {
  compressImageToLogo,
  validateImportedState,
} from '../utils/storage';
import { BadordLogo } from './BadordLogo';

interface SettingsModalProps {
  open: boolean;
  state: BadordState;
  customLogo: string | null;
  onClose: () => void;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onLogoChange: (dataUrl: string | null) => void;
  onImportState: (nextState: BadordState) => void;
  onClearDemoData: () => void;
  onResetAll: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = React.memo(
  ({
    open,
    state,
    customLogo,
    onClose,
    onUpdateProfile,
    onLogoChange,
    onImportState,
    onClearDemoData,
    onResetAll,
  }) => {
    const [name, setName] = useState(state.profile.name);
    const [dominantHand, setDominantHand] = useState<DominantHand>(
      state.profile.dominantHand
    );
    const [primaryFormat, setPrimaryFormat] = useState<PrimaryFormat>(
      state.profile.primaryFormat
    );
    const [skillLevel, setSkillLevel] = useState<SkillLevel>(
      state.profile.skillLevel
    );
    const [focusAreas, setFocusAreas] = useState<FocusArea[]>(
      state.profile.focusAreas
    );
    const [weeklyGoal, setWeeklyGoal] = useState<number>(
      state.profile.weeklyGoal
    );

    const [profileSaved, setProfileSaved] = useState(false);
    const [statusMessage, setStatusMessage] = useState<{
      type: 'ok' | 'error';
      text: string;
    } | null>(null);
    const [confirmClearDemo, setConfirmClearDemo] = useState(false);
    const [confirmResetAll, setConfirmResetAll] = useState(false);

    const logoInputRef = useRef<HTMLInputElement | null>(null);
    const jsonInputRef = useRef<HTMLInputElement | null>(null);

    // Sync local form state when modal opens
    useEffect(() => {
      if (!open) return;
      setName(state.profile.name);
      setDominantHand(state.profile.dominantHand);
      setPrimaryFormat(state.profile.primaryFormat);
      setSkillLevel(state.profile.skillLevel);
      setFocusAreas(state.profile.focusAreas);
      setWeeklyGoal(state.profile.weeklyGoal);
      setProfileSaved(false);
      setStatusMessage(null);
      setConfirmClearDemo(false);
      setConfirmResetAll(false);
    }, [open, state.profile]);

    useEffect(() => {
      if (!open) return;
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }, [open, onClose]);

    if (!open) return null;

    const demoCount =
      state.logs.filter((l) => l.isDemo).length +
      state.diaryEntries.filter((d) => d.isDemo).length;

    const toggleFocusArea = (area: FocusArea) => {
      setFocusAreas((prev) => {
        if (prev.includes(area)) {
          if (prev.length === 1) return prev;
          return prev.filter((a) => a !== area);
        }
        if (prev.length >= 2) return [prev[1], area];
        return [...prev, area];
      });
    };

    const handleSaveProfile = (e: React.FormEvent) => {
      e.preventDefault();
      onUpdateProfile({
        name: name.trim() || 'Player',
        dominantHand,
        primaryFormat,
        skillLevel,
        focusAreas,
        weeklyGoal,
      });
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 2000);
    };

    const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const compressed = await compressImageToLogo(file);
        onLogoChange(compressed);
        setStatusMessage({
          type: 'ok',
          text: 'Custom logo saved locally (max 256×256px).',
        });
      } catch (err) {
        setStatusMessage({
          type: 'error',
          text:
            err instanceof Error ? err.message : 'Unable to compress logo.',
        });
      } finally {
        if (logoInputRef.current) logoInputRef.current.value = '';
      }
    };

    const handleExportJson = () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `badord-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusMessage({
        type: 'ok',
        text: `Exported ${state.logs.length} logs to badord-backup-${stamp}.json.`,
      });
    };

    const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const validated = validateImportedState(parsed);
          if (!validated) {
            setStatusMessage({
              type: 'error',
              text: 'Invalid BADORD JSON backup file.',
            });
            return;
          }
          onImportState(validated);
          setStatusMessage({
            type: 'ok',
            text: `Imported ${validated.logs.length} logs successfully.`,
          });
        } catch {
          setStatusMessage({
            type: 'error',
            text: 'Could not parse JSON file.',
          });
        } finally {
          if (jsonInputRef.current) jsonInputRef.current.value = '';
        }
      };
      reader.readAsText(file);
    };

    return (
      <div
        className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="BADORD Settings"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B] text-[#09090B] dark:text-[#F7F7F5]">
          {/* Modal Header */}
          <div className="sticky top-0 z-10 px-6 py-4 bg-[#F7F7F5] dark:bg-[#09090B] border-b border-[#E2E2DC] dark:border-[#232329] flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Settings & Data</h2>
              <p className="text-xs text-[#71717A]">
                100% offline localStorage · No external sync
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] text-[#71717A] hover:text-[#09090B] dark:hover:text-[#F7F7F5]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-8">
            {statusMessage && (
              <div
                className={`p-3.5 rounded-md border text-xs ${
                  statusMessage.type === 'ok'
                    ? 'border-[#007BFF] bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5]'
                    : 'border-red-500/60 bg-[#FFFFFF] dark:bg-[#111114] text-red-600 dark:text-red-400'
                }`}
              >
                {statusMessage.text}
              </div>
            )}

            {/* 1. Edit Profile */}
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Player Profile</h3>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-1.5 rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-transform duration-150 active:scale-[0.98]"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{profileSaved ? 'Saved' : 'Save Profile'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-name"
                    className="block text-xs text-[#71717A]"
                  >
                    Player Name
                  </label>
                  <input
                    id="settings-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={40}
                    className="w-full min-h-[44px] px-3 py-2 text-sm rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs text-[#71717A]">
                    Dominant Hand
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Right', 'Left'] as DominantHand[]).map((hand) => (
                      <button
                        key={hand}
                        type="button"
                        onClick={() => setDominantHand(hand)}
                        className={`min-h-[44px] rounded-md border text-xs font-medium ${
                          dominantHand === hand
                            ? 'border-[#007BFF] bg-[#007BFF] text-white'
                            : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]'
                        }`}
                      >
                        {hand}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs text-[#71717A]">
                    Primary Format
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Singles', 'Doubles', 'Both'] as PrimaryFormat[]).map(
                      (fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setPrimaryFormat(fmt)}
                          className={`min-h-[44px] rounded-md border text-xs font-medium ${
                            primaryFormat === fmt
                              ? 'border-[#007BFF] bg-[#007BFF] text-white'
                              : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]'
                          }`}
                        >
                          {fmt}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs text-[#71717A]">
                    Skill Level
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      ['Beginner', 'Intermediate', 'Advanced'] as SkillLevel[]
                    ).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSkillLevel(lvl)}
                        className={`min-h-[44px] px-1 rounded-md border text-xs font-medium truncate ${
                          skillLevel === lvl
                            ? 'border-[#007BFF] bg-[#007BFF] text-white'
                            : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Focus Areas */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#71717A]">Top 1–2 Focus Areas</span>
                  <span className="font-mono text-[#71717A] tabular-nums">
                    {focusAreas.length}/2
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_FOCUS_AREAS.map((area) => {
                    const active = focusAreas.includes(area);
                    return (
                      <button
                        key={area}
                        type="button"
                        onClick={() => toggleFocusArea(area)}
                        className={`min-h-[40px] px-2.5 py-1.5 rounded-md border text-xs font-medium text-left truncate ${
                          active
                            ? 'border-[#007BFF] bg-[#007BFF] text-white'
                            : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]'
                        }`}
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weekly Goal */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#71717A]">Weekly Session Goal</span>
                  <span className="font-mono tabular-nums">
                    {weeklyGoal} {weeklyGoal === 1 ? 'day' : 'days'} / week
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setWeeklyGoal(n)}
                      className={`min-h-[40px] rounded-md border text-xs font-mono font-semibold tabular-nums ${
                        weeklyGoal === n
                          ? 'border-[#007BFF] bg-[#007BFF] text-white'
                          : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </form>

            {/* 2. Custom Logo */}
            <section className="pt-6 border-t border-[#E2E2DC] dark:border-[#232329] space-y-3">
              <h3 className="text-sm font-semibold">Custom Brand Logo</h3>
              <div className="p-4 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <BadordLogo customLogo={customLogo} size="md" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">
                      {customLogo ? 'Custom Logo Active' : 'Default BADORD Emblem'}
                    </p>
                    <p className="text-xs text-[#71717A]">
                      Stored under badord_logo (compressed max 256×256px).
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="min-h-[42px] px-3.5 py-2 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Logo</span>
                  </button>
                  {customLogo && (
                    <button
                      type="button"
                      onClick={() => {
                        onLogoChange(null);
                        setStatusMessage({
                          type: 'ok',
                          text: 'Restored default BADORD emblem.',
                        });
                      }}
                      className="min-h-[42px] px-3.5 py-2 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Logo</span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* 3. JSON Export / Import */}
            <section className="pt-6 border-t border-[#E2E2DC] dark:border-[#232329] space-y-3">
              <h3 className="text-sm font-semibold">JSON Backup & Restore</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="min-h-[44px] px-4 py-2.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] hover:border-[#007BFF] text-xs font-medium inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Export JSON Backup</span>
                </button>

                <div>
                  <input
                    ref={jsonInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportJson}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => jsonInputRef.current?.click()}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] hover:border-[#007BFF] text-xs font-medium inline-flex items-center justify-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Import JSON Backup</span>
                  </button>
                </div>
              </div>
            </section>

            {/* 4. Data Maintenance: Clear Demo Data & Reset All */}
            <section className="pt-6 border-t border-[#E2E2DC] dark:border-[#232329] space-y-3">
              <h3 className="text-sm font-semibold">Data Maintenance</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Clear Demo Data */}
                <div className="p-3.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-2.5">
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium">Clear Demo Data</p>
                    <p className="text-[11px] text-[#71717A] tabular-nums">
                      {demoCount > 0
                        ? `${demoCount} pre-loaded demo ${demoCount === 1 ? 'log' : 'logs'} present.`
                        : 'No demo logs remaining.'}
                    </p>
                  </div>
                  {!confirmClearDemo ? (
                    <button
                      type="button"
                      disabled={demoCount === 0}
                      onClick={() => setConfirmClearDemo(true)}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] disabled:opacity-40 text-xs font-medium hover:border-[#007BFF]"
                    >
                      Remove Demo Logs
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClearDemoData();
                          setConfirmClearDemo(false);
                          setStatusMessage({
                            type: 'ok',
                            text: 'Removed pre-loaded demo logs.',
                          });
                        }}
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-md bg-[#007BFF] text-white text-xs font-medium"
                      >
                        Confirm Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearDemo(false)}
                        className="min-h-[40px] px-3 py-1.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                {/* Reset All */}
                <div className="p-3.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-2.5">
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium">Reset All Data</p>
                    <p className="text-[11px] text-[#71717A]">
                      Erases profile, logs, logo, and restarts onboarding.
                    </p>
                  </div>
                  {!confirmResetAll ? (
                    <button
                      type="button"
                      onClick={() => setConfirmResetAll(true)}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-md border border-red-500/40 text-red-600 dark:text-red-400 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Reset All</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmResetAll(false);
                          onResetAll();
                        }}
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-md bg-red-600 text-white text-xs font-medium"
                      >
                        Erase Everything
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetAll(false)}
                        className="min-h-[40px] px-3 py-1.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }
);

SettingsModal.displayName = 'SettingsModal';
