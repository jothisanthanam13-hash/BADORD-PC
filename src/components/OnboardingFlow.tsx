import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Moon,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { ALL_FOCUS_AREAS } from '../data/demoData';
import {
  DominantHand,
  FocusArea,
  PlayerProfile,
  PrimaryFormat,
  SkillLevel,
  ThemeMode,
} from '../types/badord';
import { compressImageToLogo } from '../utils/storage';
import { BadordLogo } from './BadordLogo';

interface OnboardingFlowProps {
  initialProfile: PlayerProfile;
  theme: ThemeMode;
  customLogo: string | null;
  onThemeChange: (nextTheme: ThemeMode, event?: React.MouseEvent) => void;
  onLogoChange: (dataUrl: string | null) => void;
  onComplete: (profile: PlayerProfile) => void;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = React.memo(
  ({
    initialProfile,
    theme,
    customLogo,
    onThemeChange,
    onLogoChange,
    onComplete,
  }) => {
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const [name, setName] = useState(initialProfile.name);
    const [dominantHand, setDominantHand] = useState<DominantHand>(
      initialProfile.dominantHand
    );
    const [primaryFormat, setPrimaryFormat] = useState<PrimaryFormat>(
      initialProfile.primaryFormat
    );
    const [skillLevel, setSkillLevel] = useState<SkillLevel>(
      initialProfile.skillLevel
    );
    const [focusAreas, setFocusAreas] = useState<FocusArea[]>(
      initialProfile.focusAreas.length > 0
        ? initialProfile.focusAreas.slice(0, 2)
        : ['Footwork & Recovery']
    );
    const [weeklyGoal, setWeeklyGoal] = useState<number>(
      initialProfile.weeklyGoal
    );
    const [logoError, setLogoError] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const toggleFocusArea = (area: FocusArea) => {
      setFocusAreas((prev) => {
        if (prev.includes(area)) {
          if (prev.length === 1) return prev; // enforce at least 1
          return prev.filter((item) => item !== area);
        }
        if (prev.length >= 2) {
          return [prev[1], area]; // keep max 2
        }
        return [...prev, area];
      });
    };

    const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setLogoError(null);
      setIsUploading(true);
      try {
        const compressed = await compressImageToLogo(file);
        onLogoChange(compressed);
      } catch (err) {
        setLogoError(
          err instanceof Error ? err.message : 'Unable to process image.'
        );
      } finally {
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };

    const handleFinish = () => {
      onComplete({
        name: name.trim() || 'Player',
        dominantHand,
        primaryFormat,
        skillLevel,
        focusAreas,
        weeklyGoal,
      });
    };

    const canProceedStep1 = name.trim().length > 0;

    return (
      <div className="min-h-screen bg-[#F7F7F5] dark:bg-[#09090B] text-[#09090B] dark:text-[#F7F7F5] flex flex-col justify-between px-4 py-8 md:px-10 md:py-12">
        {/* Top Row: Brand & Step Counter */}
        <header className="w-full max-w-2xl mx-auto flex items-center justify-between pb-6 border-b border-[#E2E2DC] dark:border-[#232329]">
          <BadordLogo customLogo={customLogo} size="sm" showWordmark />
          <div className="flex items-center gap-3 text-xs font-mono text-[#71717A] tabular-nums">
            <span>Step {step} of 3</span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {[1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`h-1.5 w-6 rounded-xs transition-opacity duration-150 ${
                    idx <= step
                      ? 'bg-[#007BFF] opacity-100'
                      : 'bg-[#D4D4CE] dark:bg-[#27272A] opacity-60'
                  }`}
                />
              ))}
            </div>
          </div>
        </header>

        {/* Main Card Area */}
        <main className="w-full max-w-2xl mx-auto my-8 md:my-12">
          {step === 1 && (
            <section className="space-y-8">
              <div className="space-y-2">
                <p className="text-xs font-mono text-[#71717A]">
                  Player Calibration · 01
                </p>
                <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-balance">
                  Set up your on-court profile
                </h1>
                <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">
                  Handedness and format tune court diagnosis for forehand vs. backhand corners.
                </p>
              </div>

              <div className="space-y-6">
                {/* Player Name */}
                <div className="space-y-2">
                  <label
                    htmlFor="badord-player-name"
                    className="block text-sm font-medium"
                  >
                    Player Name
                  </label>
                  <input
                    id="badord-player-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    autoFocus
                    maxLength={40}
                    className="w-full min-h-[48px] px-4 py-3 text-base bg-[#FFFFFF] dark:bg-[#111114] border border-[#E2E2DC] dark:border-[#232329] rounded-md text-[#09090B] dark:text-[#F7F7F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#007BFF]"
                  />
                </div>

                {/* Dominant Hand */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Dominant Hand
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    {(['Right', 'Left'] as DominantHand[]).map((hand) => {
                      const active = dominantHand === hand;
                      return (
                        <button
                          key={hand}
                          type="button"
                          onClick={() => setDominantHand(hand)}
                          className={`min-h-[48px] px-4 py-3 text-sm font-medium rounded-md border text-left flex items-center justify-between transition-transform duration-150 active:scale-[0.99] ${
                            active
                              ? 'border-[#007BFF] bg-[#007BFF] text-white'
                              : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5] hover:border-[#A1A1AA] dark:hover:border-[#3F3F46]'
                          }`}
                        >
                          <span>{hand}-Handed</span>
                          {active && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Primary Format */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Primary Format
                  </span>
                  <div className="grid grid-cols-3 gap-3">
                    {(['Singles', 'Doubles', 'Both'] as PrimaryFormat[]).map(
                      (fmt) => {
                        const active = primaryFormat === fmt;
                        return (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => setPrimaryFormat(fmt)}
                            className={`min-h-[48px] px-3 py-3 text-sm font-medium rounded-md border text-center transition-transform duration-150 active:scale-[0.99] ${
                              active
                                ? 'border-[#007BFF] bg-[#007BFF] text-white'
                                : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5] hover:border-[#A1A1AA] dark:hover:border-[#3F3F46]'
                            }`}
                          >
                            {fmt}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="space-y-8">
              <div className="space-y-2">
                <p className="text-xs font-mono text-[#71717A]">
                  Training Priorities · 02
                </p>
                <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-balance">
                  Select your level and focus areas
                </h1>
                <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">
                  Choose 1 to 2 priority areas to anchor your training sessions.
                </p>
              </div>

              <div className="space-y-6">
                {/* Skill Level */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium">Skill Level</span>
                  <div className="grid grid-cols-3 gap-3">
                    {(
                      ['Beginner', 'Intermediate', 'Advanced'] as SkillLevel[]
                    ).map((lvl) => {
                      const active = skillLevel === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setSkillLevel(lvl)}
                          className={`min-h-[48px] px-3 py-3 text-sm font-medium rounded-md border text-center transition-transform duration-150 active:scale-[0.99] ${
                            active
                              ? 'border-[#007BFF] bg-[#007BFF] text-white'
                              : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5] hover:border-[#A1A1AA] dark:hover:border-[#3F3F46]'
                          }`}
                        >
                          {lvl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Top 1-2 Focus Areas */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      Top Focus Areas
                    </span>
                    <span className="text-xs font-mono text-[#71717A] tabular-nums">
                      {focusAreas.length} / 2 selected
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {ALL_FOCUS_AREAS.map((area) => {
                      const active = focusAreas.includes(area);
                      return (
                        <button
                          key={area}
                          type="button"
                          onClick={() => toggleFocusArea(area)}
                          className={`min-h-[50px] px-4 py-3 text-sm font-medium rounded-md border text-left flex items-center justify-between transition-transform duration-150 active:scale-[0.99] ${
                            active
                              ? 'border-[#007BFF] bg-[#007BFF] text-white'
                              : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5] hover:border-[#A1A1AA] dark:hover:border-[#3F3F46]'
                          }`}
                        >
                          <span>{area}</span>
                          {active && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="space-y-8">
              <div className="space-y-2">
                <p className="text-xs font-mono text-[#71717A]">
                  Weekly Cadence & Studio · 03
                </p>
                <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-balance">
                  Set your weekly target and workspace
                </h1>
                <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">
                  All data stays strictly on this device. Customize your theme or club mark below.
                </p>
              </div>

              <div className="space-y-6">
                {/* Weekly Session Goal (1-7) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      Weekly Session Goal
                    </span>
                    <span className="text-xs font-mono text-[#71717A] tabular-nums">
                      {weeklyGoal} {weeklyGoal === 1 ? 'day' : 'days'} / week
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {[1, 2, 3, 4, 5, 6, 7].map((dayNum) => {
                      const active = weeklyGoal === dayNum;
                      return (
                        <button
                          key={dayNum}
                          type="button"
                          onClick={() => setWeeklyGoal(dayNum)}
                          className={`min-h-[48px] rounded-md border text-sm font-mono font-semibold tabular-nums transition-transform duration-150 active:scale-[0.96] ${
                            active
                              ? 'border-[#007BFF] bg-[#007BFF] text-white'
                              : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#09090B] dark:text-[#F7F7F5] hover:border-[#A1A1AA] dark:hover:border-[#3F3F46]'
                          }`}
                        >
                          {dayNum}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dark / Light Theme */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Interface Theme
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={(e) => onThemeChange('dark', e)}
                      className={`min-h-[48px] px-4 py-3 text-sm font-medium rounded-md border flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.99] ${
                        theme === 'dark'
                          ? 'border-[#007BFF] bg-[#007BFF] text-white'
                          : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]'
                      }`}
                    >
                      <Moon className="w-4 h-4" />
                      <span>Matte Dark</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => onThemeChange('light', e)}
                      className={`min-h-[48px] px-4 py-3 text-sm font-medium rounded-md border flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.99] ${
                        theme === 'light'
                          ? 'border-[#007BFF] bg-[#007BFF] text-white'
                          : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114]'
                      }`}
                    >
                      <Sun className="w-4 h-4" />
                      <span>Paper Light</span>
                    </button>
                  </div>
                </div>

                {/* Optional Upload Custom Logo */}
                <div className="p-4 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <BadordLogo customLogo={customLogo} size="md" />
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium">
                        Custom Logo (Optional)
                      </p>
                      <p className="text-xs text-[#71717A]">
                        Compressed locally to 256×256px max.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                      aria-label="Upload custom logo"
                    />
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[44px] px-3.5 py-2 text-xs font-medium rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98]"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {isUploading ? 'Processing...' : 'Upload Custom Logo'}
                      </span>
                    </button>
                    {customLogo && (
                      <button
                        type="button"
                        onClick={() => onLogoChange(null)}
                        aria-label="Remove custom logo"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] text-[#71717A] hover:text-[#09090B] dark:hover:text-[#F7F7F5]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                {logoError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {logoError}
                  </p>
                )}
              </div>
            </section>
          )}
        </main>

        {/* Bottom Navigation Footer */}
        <footer className="w-full max-w-2xl mx-auto pt-6 border-t border-[#E2E2DC] dark:border-[#232329] flex items-center justify-between gap-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-[46px] px-4 py-2.5 text-sm font-medium rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#A1A1AA] dark:hover:border-[#3F3F46] inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[46px] px-3 py-2 text-xs font-medium text-[#71717A] hover:text-[#09090B] dark:hover:text-[#F7F7F5] whitespace-nowrap"
            >
              Use Default Profile
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              disabled={step === 1 && !canProceedStep1}
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="min-h-[46px] px-6 py-2.5 text-sm font-medium rounded-md bg-[#007BFF] hover:bg-[#0069D9] disabled:opacity-40 disabled:pointer-events-none text-white inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98]"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[46px] px-6 py-2.5 text-sm font-medium rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98]"
            >
              <span>Enter BADORD</span>
              <Check className="w-4 h-4" />
            </button>
          )}
        </footer>
      </div>
    );
  }
);

OnboardingFlow.displayName = 'OnboardingFlow';
