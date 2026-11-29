export type DominantHand = 'Right' | 'Left';
export type PrimaryFormat = 'Singles' | 'Doubles' | 'Both';
export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type ThemeMode = 'dark' | 'light';
export type TabId = 'log' | 'focus' | 'train' | 'stats' | 'video' | 'diary';

export type FocusArea =
  | 'Footwork & Recovery'
  | 'Net Play & Drops'
  | 'Smash & Attack'
  | 'Defense & Blocks'
  | 'Serve & Receive'
  | 'Tactical Consistency';

export type MatchPhase = 'Start' | 'Mid-Game' | 'End-Game' | 'Set 3';
export type ShotContext = 'my-shot' | 'opponent-shot';

export type InCourtZoneId =
  | 'front-l'
  | 'front-r'
  | 'mid-l'
  | 'mid-r'
  | 'rear-l'
  | 'rear-r';

export type BoundaryErrorZoneId =
  | 'net'
  | 'long-out'
  | 'wide-left'
  | 'wide-right'
  | 'short-serve';

export type ZoneId = InCourtZoneId | BoundaryErrorZoneId;

export type MistakeCategory =
  | 'Footwork'
  | 'Net Play'
  | 'Attack'
  | 'Defense'
  | 'Serve & Receive'
  | 'Tactics';

export type HandBias = 'forehand-side' | 'backhand-side' | 'neutral';

export interface PlayerProfile {
  name: string;
  dominantHand: DominantHand;
  primaryFormat: PrimaryFormat;
  skillLevel: SkillLevel;
  focusAreas: FocusArea[];
  weeklyGoal: number; // 1-7 days
}

export interface MistakeKBItem {
  id: string;
  title: string;
  category: MistakeCategory;
  mentalCue: string; // 3-5 words
  soloHomeDrill: string; // 5-minute solo home drill
  practiceReps: string;
  shotContext: ShotContext | 'both';
  standingZones: ZoneId[];
  landingZones: ZoneId[];
  phases?: MatchPhase[];
  energyRange?: [number, number];
  formats?: PrimaryFormat[];
  handBias: HandBias;
  keywords: string[];
}

export interface MistakeLog {
  id: string;
  kbId: string;
  timestamp: number;
  energy: number; // 1-5
  matchPhase: MatchPhase;
  shotContext: ShotContext;
  playerStandingZone: ZoneId;
  shuttleLandingZone: ZoneId;
  note?: string;
  isDemo?: boolean;
}

export interface MistakeProgress {
  kbId: string;
  cleanSessions: number; // 0 to 5
  mastered: boolean;
  masteredAt?: number;
  lastCleanAt?: number;
}

export interface PlyoExercise {
  name: string;
  cue: string;
}

export interface PlyoRoutine {
  id: string;
  name: string;
  focus: string;
  workSec: number;
  restSec: number;
  exercises: PlyoExercise[];
  isCustom?: boolean;
}

export interface DiaryEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD local date
  timestamp: number;
  title: string;
  content: string;
  promptUsed?: string;
  isDemo?: boolean;
}

export interface BadordState {
  version: 1;
  onboardingCompleted: boolean;
  theme: ThemeMode;
  profile: PlayerProfile;
  logs: MistakeLog[];
  progressByKbId: Record<string, MistakeProgress>;
  starredKbId: string | null; // "One-Thing" star lock (max 1)
  customRoutines: PlyoRoutine[];
  mistakeTaxDoneByDay: Record<string, string[]>; // dayKey -> completed kbIds
  diaryEntries: DiaryEntry[];
}

export interface ScoredMistake {
  item: MistakeKBItem;
  score: number;
  matchReason: string;
}

export interface DiagnosisInput {
  playerStandingZone: ZoneId;
  shuttleLandingZone: ZoneId;
  shotContext: ShotContext;
  matchPhase: MatchPhase;
  energy: number;
  dominantHand: DominantHand;
  primaryFormat: PrimaryFormat;
  skillLevel: SkillLevel;
  voiceNote?: string;
}

export interface ActiveMistakeView {
  kbItem: MistakeKBItem;
  totalLogs: number;
  logsLast7Days: number;
  isPriorityFix: boolean; // 3+ logs in last 7 days
  isStarred: boolean;
  cleanSessions: number; // 0-5
  mastered: boolean;
  lastLoggedAt: number;
  latestNote?: string;
}
