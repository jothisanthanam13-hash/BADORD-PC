import { BadordState, DiaryEntry, FocusArea, MistakeLog } from '../types/badord';
import { getLocalDayKey } from '../utils/storage';

export const ALL_FOCUS_AREAS: FocusArea[] = [
  'Footwork & Recovery',
  'Net Play & Drops',
  'Smash & Attack',
  'Defense & Blocks',
  'Serve & Receive',
  'Tactical Consistency',
];

export function createDemoLogs(): MistakeLog[] {
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;

  return [
    {
      id: 'demo-log-1',
      kbId: 'kb-09', // Late Rear Backhand Clear Into Net
      timestamp: now - 2 * hour,
      energy: 3,
      matchPhase: 'Mid-Game',
      shotContext: 'my-shot',
      playerStandingZone: 'rear-l',
      shuttleLandingZone: 'net',
      note: 'Late pivot on deep backhand clear, caught top of net.',
      isDemo: true,
    },
    {
      id: 'demo-log-2',
      kbId: 'kb-17', // Rushed Midcourt Lift Sailed Long
      timestamp: now - 1 * day - 3 * hour,
      energy: 2,
      matchPhase: 'Set 3',
      shotContext: 'my-shot',
      playerStandingZone: 'mid-r',
      shuttleLandingZone: 'long-out',
      note: 'Rushed defensive lift under heavy smash pressure drifted past baseline.',
      isDemo: true,
    },
    {
      id: 'demo-log-3',
      kbId: 'kb-31', // Over-Cut Cross Net Drop Wide
      timestamp: now - 2 * day - 1 * hour,
      energy: 4,
      matchPhase: 'End-Game',
      shotContext: 'my-shot',
      playerStandingZone: 'front-r',
      shuttleLandingZone: 'wide-left',
      note: 'Tried tight cross-court tumble at 18-17 and over-sliced wide.',
      isDemo: true,
    },
  ];
}

export function createDemoDiaryEntries(): DiaryEntry[] {
  const now = Date.now();
  const todayKey = getLocalDayKey(now - 2 * 60 * 60 * 1000);
  return [
    {
      id: 'demo-diary-1',
      dateKey: todayKey,
      timestamp: now - 90 * 60 * 1000,
      title: 'Rear Backhand Timing Check',
      promptUsed: 'What rally pattern cost me the most points today?',
      content:
        'Felt sharp through the opening rallies, then slowed my hip turn whenever pushed deep into Rear-L. Turning shoulders before the second chasse step immediately opened cleaner overhead height.',
      isDemo: true,
    },
  ];
}

export function createInitialState(): BadordState {
  const demoLogs = createDemoLogs();

  return {
    version: 1,
    onboardingCompleted: false,
    theme: 'dark',
    profile: {
      name: '',
      dominantHand: 'Right',
      primaryFormat: 'Singles',
      skillLevel: 'Intermediate',
      focusAreas: ['Footwork & Recovery', 'Net Play & Drops'],
      weeklyGoal: 4,
    },
    logs: demoLogs,
    progressByKbId: {
      'kb-09': {
        kbId: 'kb-09',
        cleanSessions: 2,
        mastered: false,
      },
      'kb-17': {
        kbId: 'kb-17',
        cleanSessions: 1,
        mastered: false,
      },
      'kb-31': {
        kbId: 'kb-31',
        cleanSessions: 0,
        mastered: false,
      },
    },
    starredKbId: 'kb-09',
    customRoutines: [],
    mistakeTaxDoneByDay: {},
    diaryEntries: createDemoDiaryEntries(),
  };
}
