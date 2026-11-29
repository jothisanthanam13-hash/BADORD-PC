import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { KB_BY_ID } from '../data/badmintonKB';
import {
  ActiveMistakeView,
  MatchPhase,
  MistakeLog,
  PlayerProfile,
  ZoneId,
} from '../types/badord';
import { ZONE_LABELS } from '../utils/mistakeEngine';
import { StreakSummary } from '../utils/storage';
import { BadordLogo } from './BadordLogo';

interface StatsTabProps {
  logs: MistakeLog[];
  profile: PlayerProfile;
  customLogo: string | null;
  streak: StreakSummary;
  activeMistakes: ActiveMistakeView[];
}

type RangeFilter = '7d' | '30d' | 'all';
type HeatmapLayer = 'combined' | 'standing' | 'landing';

const MATCH_PHASES: MatchPhase[] = ['Start', 'Mid-Game', 'End-Game', 'Set 3'];
const ENERGY_LEVELS = [1, 2, 3, 4, 5] as const;

const ALL_ZONES: ZoneId[] = [
  'net',
  'short-serve',
  'front-l',
  'front-r',
  'mid-l',
  'mid-r',
  'rear-l',
  'rear-r',
  'wide-left',
  'wide-right',
  'long-out',
];

function getHeatOpacity(count: number, maxCount: number): number {
  if (count <= 0 || maxCount <= 0) return 0;
  const ratio = count / maxCount;
  if (ratio >= 0.8) return 0.56;
  if (ratio >= 0.55) return 0.38;
  if (ratio >= 0.3) return 0.24;
  return 0.14;
}

export const StatsTab: React.FC<StatsTabProps> = React.memo(
  ({ logs, profile, customLogo, streak, activeMistakes }) => {
    const [range, setRange] = useState<RangeFilter>('7d');
    const [layer, setLayer] = useState<HeatmapLayer>('combined');
    const [selectedZone, setSelectedZone] = useState<ZoneId | null>(null);
    const [copied, setCopied] = useState(false);

    const filteredLogs = useMemo(() => {
      if (range === 'all') return logs;
      const days = range === '7d' ? 7 : 30;
      const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
      return logs.filter((l) => l.timestamp >= cutoff);
    }, [logs, range]);

    // Zone frequency map based on active heatmap layer
    const zoneCounts = useMemo(() => {
      const map: Record<ZoneId, number> = {
        net: 0,
        'short-serve': 0,
        'front-l': 0,
        'front-r': 0,
        'mid-l': 0,
        'mid-r': 0,
        'rear-l': 0,
        'rear-r': 0,
        'wide-left': 0,
        'wide-right': 0,
        'long-out': 0,
      };

      for (const l of filteredLogs) {
        if (layer === 'standing' || layer === 'combined') {
          map[l.playerStandingZone] += 1;
        }
        if (layer === 'landing' || layer === 'combined') {
          map[l.shuttleLandingZone] += 1;
        }
      }
      return map;
    }, [filteredLogs, layer]);

    const maxZoneCount = useMemo(
      () => Math.max(0, ...ALL_ZONES.map((z) => zoneCounts[z])),
      [zoneCounts]
    );

    // Top Error Landing Spots breakdown
    const topLandingSpots = useMemo(() => {
      const counts = new Map<ZoneId, number>();
      for (const l of filteredLogs) {
        counts.set(
          l.shuttleLandingZone,
          (counts.get(l.shuttleLandingZone) || 0) + 1
        );
      }
      const total = Math.max(1, filteredLogs.length);
      return Array.from(counts.entries())
        .map(([zone, count]) => ({
          zone,
          label: ZONE_LABELS[zone],
          count,
          pct: Math.round((count / total) * 100),
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
    }, [filteredLogs]);

    // Selected zone detail
    const selectedZoneStats = useMemo(() => {
      if (!selectedZone) return null;
      const matched = filteredLogs.filter((l) => {
        if (layer === 'standing') return l.playerStandingZone === selectedZone;
        if (layer === 'landing') return l.shuttleLandingZone === selectedZone;
        return (
          l.playerStandingZone === selectedZone ||
          l.shuttleLandingZone === selectedZone
        );
      });
      const kbCounts = new Map<string, number>();
      for (const l of matched) {
        kbCounts.set(l.kbId, (kbCounts.get(l.kbId) || 0) + 1);
      }
      const topKbEntry = Array.from(kbCounts.entries()).sort(
        (a, b) => b[1] - a[1]
      )[0];
      const topKb = topKbEntry ? KB_BY_ID[topKbEntry[0]] : null;
      return {
        zone: selectedZone,
        count: matched.length,
        topKb,
      };
    }, [selectedZone, filteredLogs, layer]);

    // Match Phase breakdown
    const phaseBreakdown = useMemo(() => {
      const total = Math.max(1, filteredLogs.length);
      const counts = MATCH_PHASES.map((phase) => {
        const count = filteredLogs.filter((l) => l.matchPhase === phase).length;
        return {
          phase,
          count,
          ratio: count / total,
          pct: Math.round((count / total) * 100),
        };
      });
      return counts;
    }, [filteredLogs]);

    // Energy Level (1-5) breakdown
    const energyBreakdown = useMemo(() => {
      const total = Math.max(1, filteredLogs.length);
      return ENERGY_LEVELS.map((lvl) => {
        const count = filteredLogs.filter((l) => l.energy === lvl).length;
        return {
          level: lvl,
          count,
          ratio: count / total,
          pct: Math.round((count / total) * 100),
        };
      });
    }, [filteredLogs]);

    // Weekly Report Card metrics
    const weeklyReport = useMemo(() => {
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const weekLogs = logs.filter((l) => l.timestamp >= sevenDaysAgo);
      const goalPct = Math.min(
        100,
        Math.round((streak.activeDaysLast7 / Math.max(1, profile.weeklyGoal)) * 100)
      );
      const topMistake = activeMistakes[0] || null;
      const priorityCount = activeMistakes.filter((m) => m.isPriorityFix).length;
      return {
        weekLogsCount: weekLogs.length,
        activeDays: streak.activeDaysLast7,
        weeklyGoal: profile.weeklyGoal,
        goalReached: streak.activeDaysLast7 >= profile.weeklyGoal,
        goalPct,
        topMistake,
        priorityCount,
      };
    }, [logs, streak.activeDaysLast7, profile.weeklyGoal, activeMistakes]);

    const handleCopyWeeklyReport = () => {
      const lines = [
        `BADORD Weekly Report — ${profile.name || 'Player'}`,
        `Active Days: ${weeklyReport.activeDays}/${weeklyReport.weeklyGoal} (${weeklyReport.goalPct}%)`,
        `Current Streak: ${streak.currentStreak} days`,
        `Logs This Week: ${weeklyReport.weekLogsCount}`,
        weeklyReport.topMistake
          ? `Top Focus Cue: "${weeklyReport.topMistake.kbItem.mentalCue}" (${weeklyReport.topMistake.kbItem.title})`
          : 'Top Focus Cue: None active',
      ].join('\n');

      if (navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(lines)
          .then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
          })
          .catch(() => {
            // ignore clipboard denial
          });
      }
    };

    const renderZoneRect = (
      zone: ZoneId,
      x: number,
      y: number,
      w: number,
      h: number,
      label: string,
      vertical = false
    ) => {
      const count = zoneCounts[zone];
      const opacity = getHeatOpacity(count, maxZoneCount);
      const isSelected = selectedZone === zone;
      const cx = x + w / 2;
      const cy = y + h / 2;

      return (
        <g
          key={zone}
          role="button"
          tabIndex={0}
          aria-label={`${label}: ${count} hits`}
          onClick={() => setSelectedZone((curr) => (curr === zone ? null : zone))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setSelectedZone((curr) => (curr === zone ? null : zone));
            }
          }}
          className="cursor-pointer focus:outline-none"
        >
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={vertical || zone === 'net' || zone === 'long-out' ? 3 : 0}
            className="fill-[#FFFFFF] dark:fill-[#111114] stroke-[#D4D4CE] dark:stroke-[#27272A]"
            strokeWidth={isSelected ? '2' : '1'}
          />
          {opacity > 0 && (
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={vertical || zone === 'net' || zone === 'long-out' ? 3 : 0}
              fill="#007BFF"
              fillOpacity={opacity}
              className="pointer-events-none"
            />
          )}
          {isSelected && (
            <rect
              x={x + 1}
              y={y + 1}
              width={w - 2}
              height={h - 2}
              fill="none"
              stroke="#007BFF"
              strokeWidth="2"
              className="pointer-events-none"
            />
          )}
          {vertical ? (
            <text
              x={cx}
              y={cy}
              textAnchor="middle"
              dominantBaseline="middle"
              transform={`rotate(${zone === 'wide-left' ? -90 : 90} ${cx} ${cy})`}
              className="text-[10.5px] font-mono fill-[#09090B] dark:fill-[#F7F7F5] pointer-events-none"
            >
              {label} {count > 0 ? `(${count})` : ''}
            </text>
          ) : (
            <>
              <text
                x={cx}
                y={cy - (count > 0 ? 7 : 0)}
                textAnchor="middle"
                dominantBaseline="middle"
                className="text-[11px] font-medium fill-[#09090B] dark:fill-[#F7F7F5] pointer-events-none"
              >
                {label}
              </text>
              {count > 0 && (
                <text
                  x={cx}
                  y={cy + 10}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="text-[11px] font-mono font-bold fill-[#09090B] dark:fill-[#F7F7F5] pointer-events-none"
                >
                  {count}
                </text>
              )}
            </>
          )}
        </g>
      );
    };

    return (
      <div className="space-y-10">
        {/* Page Header + Time-Range Filter */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E2DC] dark:border-[#232329]">
          <div className="space-y-1">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-balance">
              Court Heatmap & Report Card
            </h1>
            <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">
              Error concentration across court zones, fatigue curves, and weekly goal accountability.
            </p>
          </div>

          <div className="inline-grid grid-cols-3 p-1 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#EFEFEB] dark:bg-[#111114] shrink-0">
            {(
              [
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
                { id: 'all', label: 'All Time' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`min-h-[40px] px-3.5 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap transition-transform duration-150 active:scale-[0.98] ${
                  range === opt.id
                    ? 'bg-[#007BFF] text-white'
                    : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F7F7F5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </header>

        {/* Row 1: Interactive SVG Court Heatmap + Top Error Landing Spots */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Court Heatmap */}
          <section className="lg:col-span-7 p-4 sm:p-5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">
                  Interactive Court Heatmap
                </h2>
                <p className="text-xs text-[#71717A] tabular-nums">
                  {filteredLogs.length}{' '}
                  {filteredLogs.length === 1 ? 'log' : 'logs'} in selected range · Tap any zone to inspect
                </p>
              </div>

              <div className="inline-flex items-center gap-1 p-0.5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B]">
                {(
                  [
                    { id: 'combined', label: 'All' },
                    { id: 'standing', label: 'YOU' },
                    { id: 'landing', label: 'Landing' },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLayer(l.id)}
                    className={`min-h-[34px] px-2.5 text-[11px] font-medium rounded-sm whitespace-nowrap ${
                      layer === l.id
                        ? 'bg-[#007BFF] text-white'
                        : 'text-[#71717A] hover:text-[#09090B] dark:hover:text-[#F7F7F5]'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <svg
              viewBox="0 0 420 520"
              className="w-full max-w-[420px] mx-auto block select-none"
              role="group"
              aria-label="Badminton court mistake heatmap"
            >
              <rect
                x="4"
                y="4"
                width="412"
                height="512"
                rx="6"
                className="fill-[#F7F7F5] dark:fill-[#09090B] stroke-[#E2E2DC] dark:stroke-[#232329]"
                strokeWidth="1"
              />
              {renderZoneRect('net', 68, 12, 284, 44, 'Into the Net')}
              {renderZoneRect('wide-left', 12, 64, 48, 386, 'Wide Left', true)}
              {renderZoneRect('wide-right', 360, 64, 48, 386, 'Wide Right', true)}
              {renderZoneRect('short-serve', 68, 64, 284, 72, 'Short Serve')}
              {renderZoneRect('front-l', 68, 136, 142, 98, 'Front-L')}
              {renderZoneRect('front-r', 210, 136, 142, 98, 'Front-R')}
              {renderZoneRect('mid-l', 68, 234, 142, 98, 'Mid-L')}
              {renderZoneRect('mid-r', 210, 234, 142, 98, 'Mid-R')}
              {renderZoneRect('rear-l', 68, 332, 142, 118, 'Rear-L')}
              {renderZoneRect('rear-r', 210, 332, 142, 118, 'Rear-R')}
              {renderZoneRect('long-out', 68, 458, 284, 48, 'Long / Back Out')}

              {/* Architectural Court Net & Border */}
              <g className="pointer-events-none">
                <line
                  x1="68"
                  y1="56"
                  x2="352"
                  y2="56"
                  className="stroke-[#09090B] dark:stroke-[#F7F7F5]"
                  strokeWidth="2.5"
                />
                <rect
                  x="68"
                  y="64"
                  width="284"
                  height="386"
                  fill="none"
                  className="stroke-[#09090B] dark:stroke-[#F7F7F5]"
                  strokeWidth="1.5"
                />
              </g>
            </svg>

            {/* Zone Inspector */}
            {selectedZoneStats && (
              <div className="p-3.5 rounded-md border border-[#007BFF] bg-[#F7F7F5] dark:bg-[#09090B] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <p className="font-mono text-[#007BFF] font-semibold">
                    {ZONE_LABELS[selectedZoneStats.zone]} ·{' '}
                    {selectedZoneStats.count}{' '}
                    {selectedZoneStats.count === 1 ? 'hit' : 'hits'}
                  </p>
                  <p className="text-[#09090B] dark:text-[#F7F7F5] font-medium">
                    {selectedZoneStats.topKb
                      ? `Top pattern: ${selectedZoneStats.topKb.title}`
                      : 'No logged errors in this zone for selected filter.'}
                  </p>
                </div>
                {selectedZoneStats.topKb && (
                  <span className="text-[#71717A] shrink-0">
                    Cue: “{selectedZoneStats.topKb.mentalCue}”
                  </span>
                )}
              </div>
            )}
          </section>

          {/* Right Column: Top Error Landing Spots + Match Phase + Energy */}
          <div className="lg:col-span-5 space-y-6">
            {/* Top Error Landing Spots */}
            <section className="p-5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold">
                  Top Error Landing Spots
                </h2>
                <span className="text-xs font-mono text-[#71717A] tabular-nums">
                  {filteredLogs.length} total
                </span>
              </div>

              {topLandingSpots.length === 0 ? (
                <p className="text-xs text-[#71717A]">
                  No error logs in this time range.
                </p>
              ) : (
                <div className="space-y-3">
                  {topLandingSpots.map((spot, idx) => (
                    <div key={spot.zone} className="space-y-1.5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-medium">
                          <span className="font-mono text-[#71717A] mr-2">
                            0{idx + 1}
                          </span>
                          {spot.label}
                        </span>
                        <span className="font-mono tabular-nums text-[#71717A]">
                          {spot.count} · {spot.pct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#EFEFEB] dark:bg-[#18181C] rounded-xs overflow-hidden">
                        <div
                          style={{
                            transform: `scaleX(${spot.pct / 100})`,
                            transformOrigin: 'left center',
                          }}
                          className={`h-full w-full transition-transform duration-150 ${
                            idx === 0
                              ? 'bg-[#007BFF]'
                              : 'bg-[#09090B] dark:bg-[#F7F7F5]'
                          }`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Match Phase Breakdown */}
            <section className="p-5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-4">
              <h2 className="text-sm font-semibold">Errors by Match Phase</h2>
              <div className="space-y-3">
                {phaseBreakdown.map((row) => (
                  <div key={row.phase} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-medium">{row.phase}</span>
                      <span className="font-mono tabular-nums text-[#71717A]">
                        {row.count} ({row.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#EFEFEB] dark:bg-[#18181C] rounded-xs overflow-hidden">
                      <div
                        style={{
                          transform: `scaleX(${row.ratio})`,
                          transformOrigin: 'left center',
                        }}
                        className="h-full w-full bg-[#007BFF] transition-transform duration-150"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Energy Level (1-5) Breakdown */}
            <section className="p-5 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold">Errors by Energy Level</h2>
                <span className="text-xs text-[#71717A]">1 Low · 5 Peak</span>
              </div>
              <div className="space-y-3">
                {energyBreakdown.map((row) => (
                  <div key={row.level} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-mono font-medium tabular-nums">
                        Energy {row.level}/5
                      </span>
                      <span className="font-mono tabular-nums text-[#71717A]">
                        {row.count} ({row.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#EFEFEB] dark:bg-[#18181C] rounded-xs overflow-hidden">
                      <div
                        style={{
                          transform: `scaleX(${row.ratio})`,
                          transformOrigin: 'left center',
                        }}
                        className="h-full w-full bg-[#09090B] dark:bg-[#F7F7F5] transition-transform duration-150"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* Row 2: Weekly Report Card */}
        <section
          aria-label="Weekly Report Card"
          className="p-6 md:p-8 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E2DC] dark:border-[#232329]">
            <div className="flex items-center gap-4">
              <BadordLogo customLogo={customLogo} size="md" showWordmark />
              <div className="h-6 w-[1px] bg-[#E2E2DC] dark:bg-[#232329] hidden sm:block" />
              <div>
                <p className="text-xs font-mono text-[#71717A]">
                  Weekly Report Card
                </p>
                <p className="text-sm font-semibold mt-0.5">
                  {profile.name || 'Player'} · {profile.dominantHand} Hand ·{' '}
                  {profile.primaryFormat}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyWeeklyReport}
              className="min-h-[42px] px-4 py-2 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-auto transition-transform duration-150 active:scale-[0.98]"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#007BFF]" />
                  <span>Copied Summary</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Summary</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#71717A]">
                Weekly Goal Pace
              </p>
              <p className="text-3xl font-mono font-bold tabular-nums">
                {weeklyReport.activeDays}/{weeklyReport.weeklyGoal}
                <span className="text-sm font-normal text-[#71717A] ml-1">
                  days
                </span>
              </p>
              <p
                className={`text-xs font-medium ${
                  weeklyReport.goalReached
                    ? 'text-[#007BFF]'
                    : 'text-[#71717A]'
                }`}
              >
                {weeklyReport.goalReached
                  ? 'Goal achieved'
                  : `${weeklyReport.goalPct}% toward target`}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-mono text-[#71717A]">Current Streak</p>
              <p className="text-3xl font-mono font-bold tabular-nums">
                {streak.currentStreak}
                <span className="text-sm font-normal text-[#71717A] ml-1">
                  days
                </span>
              </p>
              <p className="text-xs text-[#71717A] tabular-nums">
                {weeklyReport.weekLogsCount} points diagnosed (7d)
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-mono text-[#71717A]">Priority Fixes</p>
              <p className="text-3xl font-mono font-bold tabular-nums">
                {weeklyReport.priorityCount}
              </p>
              <p className="text-xs text-[#71717A]">
                3+ occurrences in last 7 days
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-mono text-[#71717A]">
                Primary Focus Cue
              </p>
              <p className="text-sm font-semibold leading-snug pt-1">
                {weeklyReport.topMistake
                  ? `“${weeklyReport.topMistake.kbItem.mentalCue}”`
                  : 'No active cues'}
              </p>
              <p className="text-xs text-[#71717A] truncate">
                {weeklyReport.topMistake?.kbItem.title || 'Log a rally to begin'}
              </p>
            </div>
          </div>

          {/* 7-Day Cadence Strip */}
          <div className="pt-5 border-t border-[#E2E2DC] dark:border-[#232329] space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#71717A]">
              <span>Last 7 Days Activity</span>
              <span className="font-mono tabular-nums">
                {weeklyReport.activeDays} of {weeklyReport.weeklyGoal} target days completed
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {streak.last7Days.map((d) => (
                <div
                  key={d.dayKey}
                  className={`p-2.5 rounded-md border text-center space-y-1 ${
                    d.active
                      ? 'border-[#007BFF] bg-[#007BFF]/10'
                      : 'border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B]'
                  }`}
                >
                  <p className="text-[11px] font-mono text-[#71717A]">
                    {d.label}
                  </p>
                  <p
                    className={`text-sm font-mono font-semibold tabular-nums ${
                      d.active ? 'text-[#007BFF]' : 'text-[#71717A]'
                    }`}
                  >
                    {d.count}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }
);

StatsTab.displayName = 'StatsTab';
