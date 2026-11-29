import { KB_BY_ID } from '../data/badmintonKB';
import {
  ActiveMistakeView,
  BadordState,
  MistakeLog,
} from '../types/badord';

export const STATE_STORAGE_KEY = 'badord_state_v1';
export const LOGO_STORAGE_KEY = 'badord_logo';
export const CLEAN_SESSIONS_TO_MASTER = 5;
export const PRIORITY_FIX_THRESHOLD = 3;

export function loadStateFromStorage(fallback: BadordState): BadordState {
  try {
    const raw = window.localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BadordState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    return {
      version: 1,
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      profile: {
        name: typeof parsed.profile?.name === 'string' ? parsed.profile.name : fallback.profile.name,
        dominantHand:
          parsed.profile?.dominantHand === 'Left' ? 'Left' : 'Right',
        primaryFormat:
          parsed.profile?.primaryFormat === 'Singles' ||
          parsed.profile?.primaryFormat === 'Doubles' ||
          parsed.profile?.primaryFormat === 'Both'
            ? parsed.profile.primaryFormat
            : fallback.profile.primaryFormat,
        skillLevel:
          parsed.profile?.skillLevel === 'Beginner' ||
          parsed.profile?.skillLevel === 'Intermediate' ||
          parsed.profile?.skillLevel === 'Advanced'
            ? parsed.profile.skillLevel
            : fallback.profile.skillLevel,
        focusAreas: Array.isArray(parsed.profile?.focusAreas)
          ? parsed.profile.focusAreas.slice(0, 2)
          : fallback.profile.focusAreas,
        weeklyGoal:
          typeof parsed.profile?.weeklyGoal === 'number' &&
          parsed.profile.weeklyGoal >= 1 &&
          parsed.profile.weeklyGoal <= 7
            ? Math.round(parsed.profile.weeklyGoal)
            : fallback.profile.weeklyGoal,
      },
      logs: Array.isArray(parsed.logs) ? parsed.logs : fallback.logs,
      progressByKbId:
        parsed.progressByKbId && typeof parsed.progressByKbId === 'object'
          ? parsed.progressByKbId
          : fallback.progressByKbId,
      starredKbId:
        typeof parsed.starredKbId === 'string' ? parsed.starredKbId : null,
      customRoutines: Array.isArray(parsed.customRoutines)
        ? parsed.customRoutines
        : fallback.customRoutines,
      mistakeTaxDoneByDay:
        parsed.mistakeTaxDoneByDay &&
        typeof parsed.mistakeTaxDoneByDay === 'object'
          ? parsed.mistakeTaxDoneByDay
          : fallback.mistakeTaxDoneByDay,
      diaryEntries: Array.isArray(parsed.diaryEntries)
        ? parsed.diaryEntries
        : fallback.diaryEntries,
    };
  } catch {
    return fallback;
  }
}

export function saveStateToStorage(state: BadordState): void {
  try {
    window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully offline
  }
}

export function loadCustomLogo(): string | null {
  try {
    return window.localStorage.getItem(LOGO_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveCustomLogo(dataUrl: string | null): void {
  try {
    if (dataUrl) {
      window.localStorage.setItem(LOGO_STORAGE_KEY, dataUrl);
    } else {
      window.localStorage.removeItem(LOGO_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Compresses an uploaded image file to max 256x256px via an offscreen HTMLCanvasElement.
 */
export function compressImageToLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose a valid image file (PNG, JPG, WebP, or SVG).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.onload = () => {
        const MAX_DIM = 256;
        let width = img.naturalWidth || MAX_DIM;
        let height = img.naturalHeight || MAX_DIM;

        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }

        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Prefer WebP or PNG to preserve transparency, keep size compact
        let dataUrl = canvas.toDataURL('image/webp', 0.85);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/png');
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function validateImportedState(raw: unknown): BadordState | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<BadordState>;
  if (!data.profile || !Array.isArray(data.logs)) return null;

  return {
    version: 1,
    onboardingCompleted: true,
    theme: data.theme === 'light' ? 'light' : 'dark',
    profile: {
      name: typeof data.profile.name === 'string' && data.profile.name.trim() ? data.profile.name.trim() : 'Player',
      dominantHand: data.profile.dominantHand === 'Left' ? 'Left' : 'Right',
      primaryFormat:
        data.profile.primaryFormat === 'Singles' ||
        data.profile.primaryFormat === 'Doubles' ||
        data.profile.primaryFormat === 'Both'
          ? data.profile.primaryFormat
          : 'Singles',
      skillLevel:
        data.profile.skillLevel === 'Beginner' ||
        data.profile.skillLevel === 'Intermediate' ||
        data.profile.skillLevel === 'Advanced'
          ? data.profile.skillLevel
          : 'Intermediate',
      focusAreas: Array.isArray(data.profile.focusAreas)
        ? data.profile.focusAreas.slice(0, 2)
        : ['Footwork & Recovery'],
      weeklyGoal:
        typeof data.profile.weeklyGoal === 'number' &&
        data.profile.weeklyGoal >= 1 &&
        data.profile.weeklyGoal <= 7
          ? Math.round(data.profile.weeklyGoal)
          : 4,
    },
    logs: data.logs.filter(
      (l): l is MistakeLog =>
        Boolean(l && typeof l.id === 'string' && typeof l.kbId === 'string' && typeof l.timestamp === 'number')
    ),
    progressByKbId:
      data.progressByKbId && typeof data.progressByKbId === 'object'
        ? data.progressByKbId
        : {},
    starredKbId: typeof data.starredKbId === 'string' ? data.starredKbId : null,
    customRoutines: Array.isArray(data.customRoutines)
      ? data.customRoutines
      : [],
    mistakeTaxDoneByDay:
      data.mistakeTaxDoneByDay && typeof data.mistakeTaxDoneByDay === 'object'
        ? data.mistakeTaxDoneByDay
        : {},
    diaryEntries: Array.isArray(data.diaryEntries) ? data.diaryEntries : [],
  };
}

export function getLocalDayKey(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface DayActivityDot {
  dayKey: string;
  label: string; // Mon, Tue, ...
  dateLabel: string; // Nov 29
  active: boolean;
  isToday: boolean;
  count: number;
}

export interface StreakSummary {
  currentStreak: number;
  activeDaysLast7: number;
  last7Days: DayActivityDot[];
}

export function computeStreakSummary(logs: MistakeLog[]): StreakSummary {
  const countsByDay = new Map<string, number>();
  for (const log of logs) {
    const key = getLocalDayKey(log.timestamp);
    countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
  }

  const now = new Date();
  now.setHours(12, 0, 0, 0);

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const last7Days: DayActivityDot[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    const key = getLocalDayKey(d.getTime());
    const count = countsByDay.get(key) || 0;
    last7Days.push({
      dayKey: key,
      label: dayNames[d.getDay()],
      dateLabel: `${monthNames[d.getMonth()]} ${d.getDate()}`,
      active: count > 0,
      isToday: offset === 0,
      count,
    });
  }

  // Consecutive streak ending today (or yesterday if not logged yet today)
  let currentStreak = 0;
  const cursor = new Date(now);
  const todayKey = getLocalDayKey(cursor.getTime());

  if (!countsByDay.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (countsByDay.has(getLocalDayKey(cursor.getTime()))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const activeDaysLast7 = last7Days.filter((d) => d.active).length;

  return {
    currentStreak,
    activeDaysLast7,
    last7Days,
  };
}

/**
 * Aggregates logged mistakes into active and mastered lists for the Focus Tab.
 */
export function buildMistakeViews(state: BadordState): {
  active: ActiveMistakeView[];
  mastered: ActiveMistakeView[];
  focusThree: ActiveMistakeView[];
} {
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const grouped = new Map<
    string,
    { total: number; last7: number; lastLoggedAt: number; latestNote?: string }
  >();

  for (const log of state.logs) {
    if (!KB_BY_ID[log.kbId]) continue;
    const prev = grouped.get(log.kbId) || {
      total: 0,
      last7: 0,
      lastLoggedAt: 0,
      latestNote: undefined,
    };
    prev.total += 1;
    if (log.timestamp >= sevenDaysAgo) {
      prev.last7 += 1;
    }
    if (log.timestamp >= prev.lastLoggedAt) {
      prev.lastLoggedAt = log.timestamp;
      if (log.note) prev.latestNote = log.note;
    }
    grouped.set(log.kbId, prev);
  }

  const active: ActiveMistakeView[] = [];
  const mastered: ActiveMistakeView[] = [];

  for (const [kbId, stats] of grouped.entries()) {
    const kbItem = KB_BY_ID[kbId];
    const prog = state.progressByKbId[kbId];
    const cleanSessions = prog?.cleanSessions ?? 0;
    const isMastered = Boolean(prog?.mastered || cleanSessions >= CLEAN_SESSIONS_TO_MASTER);

    const view: ActiveMistakeView = {
      kbItem,
      totalLogs: stats.total,
      logsLast7Days: stats.last7,
      isPriorityFix: stats.last7 >= PRIORITY_FIX_THRESHOLD,
      isStarred: state.starredKbId === kbId,
      cleanSessions: Math.min(cleanSessions, CLEAN_SESSIONS_TO_MASTER),
      mastered: isMastered,
      lastLoggedAt: stats.lastLoggedAt,
      latestNote: stats.latestNote,
    };

    if (isMastered) {
      mastered.push(view);
    } else {
      active.push(view);
    }
  }

  // Sort active: Starred ("One-Thing") first, then Priority Fix, then 7-day count, then recency
  active.sort((a, b) => {
    if (a.isStarred !== b.isStarred) return a.isStarred ? -1 : 1;
    if (a.isPriorityFix !== b.isPriorityFix) return a.isPriorityFix ? -1 : 1;
    if (b.logsLast7Days !== a.logsLast7Days) return b.logsLast7Days - a.logsLast7Days;
    if (b.totalLogs !== a.totalLogs) return b.totalLogs - a.totalLogs;
    return b.lastLoggedAt - a.lastLoggedAt;
  });

  mastered.sort((a, b) => b.lastLoggedAt - a.lastLoggedAt);

  return {
    active,
    mastered,
    focusThree: active.slice(0, 3),
  };
}

export function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}
