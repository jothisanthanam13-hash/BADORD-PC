import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { DominantHand, ShotContext, ZoneId } from '../types/badord';
import { isBoundaryZone, ZONE_LABELS } from '../utils/mistakeEngine';

interface BadmintonCourtProps {
  standingZone: ZoneId | null;
  landingZone: ZoneId | null;
  shotContext: ShotContext;
  dominantHand: DominantHand;
  onSelectStanding: (zone: ZoneId) => void;
  onSelectLanding: (zone: ZoneId) => void;
  onResetPins: () => void;
}

interface Point {
  x: number;
  y: number;
}

// Coordinate centers inside viewBox="0 0 420 520"
const ZONE_CENTERS: Record<ZoneId, Point> = {
  net: { x: 210, y: 34 },
  'short-serve': { x: 210, y: 102 },
  'front-l': { x: 140, y: 184 },
  'front-r': { x: 280, y: 184 },
  'mid-l': { x: 140, y: 280 },
  'mid-r': { x: 280, y: 280 },
  'rear-l': { x: 140, y: 382 },
  'rear-r': { x: 280, y: 382 },
  'wide-left': { x: 35, y: 270 },
  'wide-right': { x: 385, y: 270 },
  'long-out': { x: 210, y: 482 },
};

interface TapRipple {
  id: number;
  x: number;
  y: number;
  color: 'mono' | 'blue';
}

export const BadmintonCourt: React.FC<BadmintonCourtProps> = React.memo(
  ({
    standingZone,
    landingZone,
    shotContext,
    dominantHand,
    onSelectStanding,
    onSelectLanding,
    onResetPins,
  }) => {
    const [activeStep, setActiveStep] = useState<1 | 2>(1);
    const [hint, setHint] = useState<string | null>(null);
    const [ripples, setRipples] = useState<TapRipple[]>([]);

    // Effective step follows pin state automatically unless user manually focuses Step 1
    const effectiveStep: 1 | 2 = !standingZone ? 1 : activeStep === 1 && !landingZone ? 2 : activeStep;

    const triggerRipple = (zone: ZoneId, color: 'mono' | 'blue') => {
      const center = ZONE_CENTERS[zone];
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev.slice(-3), { id, x: center.x, y: center.y, color }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 450);
    };

    const handleZoneTap = (zone: ZoneId) => {
      setHint(null);

      // Step 1: Place YOU pin (must be inside court)
      if (!standingZone || activeStep === 1) {
        if (isBoundaryZone(zone)) {
          setHint('Tap one of the 6 inside-court zones first to place your YOU pin.');
          return;
        }
        onSelectStanding(zone);
        triggerRipple(zone, 'mono');
        setActiveStep(2);
        return;
      }

      // Step 2: Place Shuttle Error pin (any of the 11 zones)
      onSelectLanding(zone);
      triggerRipple(zone, 'blue');
      setActiveStep(2);
    };

    const handleKeyDown = (e: React.KeyboardEvent, zone: ZoneId) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleZoneTap(zone);
      }
    };

    const handleReset = () => {
      onResetPins();
      setActiveStep(1);
      setHint(null);
    };

    const standingPt = standingZone ? ZONE_CENTERS[standingZone] : null;
    const landingPt = landingZone ? ZONE_CENTERS[landingZone] : null;

    // Hand labels for subtle court orientation
    const leftSideCode = dominantHand === 'Right' ? 'BH' : 'FH';
    const rightSideCode = dominantHand === 'Right' ? 'FH' : 'BH';

    const getZoneFillClass = (zone: ZoneId, isBoundary: boolean) => {
      const isStanding = standingZone === zone;
      const isLanding = landingZone === zone;
      if (isLanding) {
        return 'fill-[#007BFF]/14 stroke-[#007BFF]';
      }
      if (isStanding) {
        return 'fill-[#09090B]/8 dark:fill-[#F7F7F5]/10 stroke-[#09090B] dark:stroke-[#F7F7F5]';
      }
      if (isBoundary) {
        return 'fill-[#EFEFEB] dark:fill-[#111114] hover:fill-[#E6E6E0] dark:hover:fill-[#1A1A20]';
      }
      return 'fill-[#FFFFFF] dark:fill-[#131317] hover:fill-[#F2F2EE] dark:hover:fill-[#1B1B21]';
    };

    return (
      <div className="space-y-3">
        {/* 2-Tap Step Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveStep(1);
                setHint(null);
              }}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md border inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98] ${
                effectiveStep === 1
                  ? 'border-[#09090B] dark:border-[#F7F7F5] bg-[#09090B] dark:bg-[#F7F7F5] text-[#F7F7F5] dark:text-[#09090B]'
                  : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#52525B] dark:text-[#A1A1AA]'
              }`}
            >
              <span className="font-mono tabular-nums">1</span>
              <span>
                YOU{standingZone ? `: ${ZONE_LABELS[standingZone]}` : ''}
              </span>
            </button>

            <button
              type="button"
              disabled={!standingZone}
              onClick={() => {
                if (standingZone) {
                  setActiveStep(2);
                  setHint(null);
                }
              }}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md border inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98] disabled:opacity-40 ${
                effectiveStep === 2 && standingZone
                  ? 'border-[#007BFF] bg-[#007BFF] text-white'
                  : 'border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-[#52525B] dark:text-[#A1A1AA]'
              }`}
            >
              <span className="font-mono tabular-nums">2</span>
              <span>
                {shotContext === 'my-shot' ? 'Shot Error' : 'Fell Here'}
                {landingZone ? `: ${ZONE_LABELS[landingZone]}` : ''}
              </span>
            </button>
          </div>

          {(standingZone || landingZone) && (
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md border border-[#E2E2DC] dark:border-[#232329] text-[#52525B] dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F7F7F5] inline-flex items-center gap-1.5 whitespace-nowrap transition-transform duration-150 active:scale-[0.98]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Pins</span>
            </button>
          )}
        </div>

        {/* Interactive SVG Badminton Court */}
        <div className="rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] p-3 sm:p-4">
          <svg
            viewBox="0 0 420 520"
            className="w-full max-w-[440px] mx-auto block select-none touch-manipulation"
            role="group"
            aria-label="Interactive top-down badminton court"
          >
            {/* Outer architectural frame */}
            <rect
              x="4"
              y="4"
              width="412"
              height="512"
              rx="6"
              className="fill-[#F7F7F5] dark:fill-[#09090B] stroke-[#E2E2DC] dark:stroke-[#232329]"
              strokeWidth="1"
            />

            {/* ===================================================== */}
            {/* CLICKABLE ERROR BOUNDARY 1: INTO THE NET (Top Strip)  */}
            {/* ===================================================== */}
            <g
              role="button"
              tabIndex={0}
              aria-label="Error boundary: Into the Net"
              onClick={() => handleZoneTap('net')}
              onKeyDown={(e) => handleKeyDown(e, 'net')}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x="68"
                y="12"
                width="284"
                height="44"
                rx="3"
                className={`${getZoneFillClass('net', true)} stroke-[#D4D4CE] dark:stroke-[#27272A] transition-opacity duration-150`}
                strokeWidth="1"
              />
              {/* Crisp net mesh hairline */}
              <line
                x1="68"
                y1="56"
                x2="352"
                y2="56"
                className="stroke-[#09090B] dark:stroke-[#F7F7F5]"
                strokeWidth="2.5"
              />
              <line
                x1="68"
                y1="51"
                x2="352"
                y2="51"
                className="stroke-[#71717A]"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              {/* Net posts */}
              <circle cx="68" cy="56" r="3.5" className="fill-[#09090B] dark:fill-[#F7F7F5]" />
              <circle cx="352" cy="56" r="3.5" className="fill-[#09090B] dark:fill-[#F7F7F5]" />
              <text
                x="210"
                y="34"
                textAnchor="middle"
                dominantBaseline="middle"
                className={`text-[11px] font-mono font-medium tracking-wider uppercase pointer-events-none ${
                  landingZone === 'net'
                    ? 'fill-[#007BFF]'
                    : 'fill-[#52525B] dark:fill-[#A1A1AA]'
                }`}
              >
                Into the Net
              </text>
            </g>

            {/* ===================================================== */}
            {/* CLICKABLE ERROR BOUNDARY 2: WIDE LEFT                 */}
            {/* ===================================================== */}
            <g
              role="button"
              tabIndex={0}
              aria-label="Error boundary: Wide Left"
              onClick={() => handleZoneTap('wide-left')}
              onKeyDown={(e) => handleKeyDown(e, 'wide-left')}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x="12"
                y="64"
                width="48"
                height="386"
                rx="3"
                className={`${getZoneFillClass('wide-left', true)} stroke-[#D4D4CE] dark:stroke-[#27272A]`}
                strokeWidth="1"
              />
              <text
                x="36"
                y="257"
                textAnchor="middle"
                dominantBaseline="middle"
                transform="rotate(-90 36 257)"
                className={`text-[11px] font-mono font-medium tracking-wider uppercase pointer-events-none ${
                  landingZone === 'wide-left'
                    ? 'fill-[#007BFF]'
                    : 'fill-[#52525B] dark:fill-[#A1A1AA]'
                }`}
              >
                Wide Left
              </text>
            </g>

            {/* ===================================================== */}
            {/* CLICKABLE ERROR BOUNDARY 3: WIDE RIGHT                */}
            {/* ===================================================== */}
            <g
              role="button"
              tabIndex={0}
              aria-label="Error boundary: Wide Right"
              onClick={() => handleZoneTap('wide-right')}
              onKeyDown={(e) => handleKeyDown(e, 'wide-right')}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x="360"
                y="64"
                width="48"
                height="386"
                rx="3"
                className={`${getZoneFillClass('wide-right', true)} stroke-[#D4D4CE] dark:stroke-[#27272A]`}
                strokeWidth="1"
              />
              <text
                x="384"
                y="257"
                textAnchor="middle"
                dominantBaseline="middle"
                transform="rotate(90 384 257)"
                className={`text-[11px] font-mono font-medium tracking-wider uppercase pointer-events-none ${
                  landingZone === 'wide-right'
                    ? 'fill-[#007BFF]'
                    : 'fill-[#52525B] dark:fill-[#A1A1AA]'
                }`}
              >
                Wide Right
              </text>
            </g>

            {/* ===================================================== */}
            {/* CLICKABLE ERROR BOUNDARY 4: SHORT SERVE AREA          */}
            {/* ===================================================== */}
            <g
              role="button"
              tabIndex={0}
              aria-label="Error boundary: Short Serve Area"
              onClick={() => handleZoneTap('short-serve')}
              onKeyDown={(e) => handleKeyDown(e, 'short-serve')}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x="68"
                y="64"
                width="284"
                height="72"
                className={`${getZoneFillClass('short-serve', true)} stroke-[#09090B]/30 dark:stroke-[#F7F7F5]/25`}
                strokeWidth="1"
              />
              {/* Short service line marking at y=136 */}
              <line
                x1="68"
                y1="136"
                x2="352"
                y2="136"
                className="stroke-[#09090B] dark:stroke-[#F7F7F5]"
                strokeWidth="1.5"
              />
              <text
                x="210"
                y="102"
                textAnchor="middle"
                dominantBaseline="middle"
                className={`text-[10.5px] font-mono font-medium tracking-wider uppercase pointer-events-none ${
                  landingZone === 'short-serve'
                    ? 'fill-[#007BFF]'
                    : 'fill-[#71717A]'
                }`}
              >
                Short Serve Area
              </text>
            </g>

            {/* ===================================================== */}
            {/* 6 IN-COURT ZONES (Front-L/R, Mid-L/R, Rear-L/R)       */}
            {/* ===================================================== */}
            {(
              [
                { id: 'front-l', x: 68, y: 136, w: 142, h: 98, label: 'Front-L', side: leftSideCode },
                { id: 'front-r', x: 210, y: 136, w: 142, h: 98, label: 'Front-R', side: rightSideCode },
                { id: 'mid-l', x: 68, y: 234, w: 142, h: 98, label: 'Mid-L', side: leftSideCode },
                { id: 'mid-r', x: 210, y: 234, w: 142, h: 98, label: 'Mid-R', side: rightSideCode },
                { id: 'rear-l', x: 68, y: 332, w: 142, h: 118, label: 'Rear-L', side: leftSideCode },
                { id: 'rear-r', x: 210, y: 332, w: 142, h: 118, label: 'Rear-R', side: rightSideCode },
              ] as const
            ).map((z) => {
              const isSelected = standingZone === z.id || landingZone === z.id;
              return (
                <g
                  key={z.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Court zone: ${z.label} (${z.side === 'FH' ? 'Forehand' : 'Backhand'} side)`}
                  onClick={() => handleZoneTap(z.id)}
                  onKeyDown={(e) => handleKeyDown(e, z.id)}
                  className="cursor-pointer focus:outline-none"
                >
                  <rect
                    x={z.x}
                    y={z.y}
                    width={z.w}
                    height={z.h}
                    className={`${getZoneFillClass(z.id, false)} stroke-[#D4D4CE] dark:stroke-[#27272A]`}
                    strokeWidth="1"
                  />
                  <text
                    x={z.x + z.w / 2}
                    y={z.y + z.h / 2 - 6}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={`text-[12px] font-medium pointer-events-none ${
                      landingZone === z.id
                        ? 'fill-[#007BFF]'
                        : isSelected
                        ? 'fill-[#09090B] dark:fill-[#F7F7F5]'
                        : 'fill-[#52525B] dark:fill-[#A1A1AA]'
                    }`}
                  >
                    {z.label}
                  </text>
                  <text
                    x={z.x + z.w / 2}
                    y={z.y + z.h / 2 + 12}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="text-[9.5px] font-mono fill-[#71717A] pointer-events-none"
                  >
                    {z.side}
                  </text>
                </g>
              );
            })}

            {/* Regulation Court Architectural Markings (Non-interactive overlay) */}
            <g className="pointer-events-none">
              {/* Outer court rectangle */}
              <rect
                x="68"
                y="64"
                width="284"
                height="386"
                fill="none"
                className="stroke-[#09090B] dark:stroke-[#F7F7F5]"
                strokeWidth="1.5"
              />
              {/* Singles inner sidelines */}
              <line
                x1="88"
                y1="64"
                x2="88"
                y2="450"
                className="stroke-[#09090B]/30 dark:stroke-[#F7F7F5]/25"
                strokeWidth="1"
              />
              <line
                x1="332"
                y1="64"
                x2="332"
                y2="450"
                className="stroke-[#09090B]/30 dark:stroke-[#F7F7F5]/25"
                strokeWidth="1"
              />
              {/* Center service line */}
              <line
                x1="210"
                y1="136"
                x2="210"
                y2="450"
                className="stroke-[#09090B]/55 dark:stroke-[#F7F7F5]/45"
                strokeWidth="1.2"
              />
              {/* Doubles long service line */}
              <line
                x1="68"
                y1="422"
                x2="352"
                y2="422"
                className="stroke-[#09090B]/30 dark:stroke-[#F7F7F5]/25"
                strokeWidth="1"
              />
            </g>

            {/* ===================================================== */}
            {/* CLICKABLE ERROR BOUNDARY 5: LONG / BACK OUT           */}
            {/* ===================================================== */}
            <g
              role="button"
              tabIndex={0}
              aria-label="Error boundary: Long or Back Out"
              onClick={() => handleZoneTap('long-out')}
              onKeyDown={(e) => handleKeyDown(e, 'long-out')}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x="68"
                y="458"
                width="284"
                height="48"
                rx="3"
                className={`${getZoneFillClass('long-out', true)} stroke-[#D4D4CE] dark:stroke-[#27272A]`}
                strokeWidth="1"
              />
              <text
                x="210"
                y="482"
                textAnchor="middle"
                dominantBaseline="middle"
                className={`text-[11px] font-mono font-medium tracking-wider uppercase pointer-events-none ${
                  landingZone === 'long-out'
                    ? 'fill-[#007BFF]'
                    : 'fill-[#52525B] dark:fill-[#A1A1AA]'
                }`}
              >
                Long / Back Out
              </text>
            </g>

            {/* ===================================================== */}
            {/* ANIMATED DASHED TRAJECTORY LINE (Pin 1 -> Pin 2)      */}
            {/* ===================================================== */}
            {standingPt && landingPt && standingZone !== landingZone && (
              <g className="pointer-events-none animate-line-in">
                <line
                  x1={standingPt.x}
                  y1={standingPt.y}
                  x2={landingPt.x}
                  y2={landingPt.y}
                  stroke="#007BFF"
                  strokeWidth="2.2"
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                />
              </g>
            )}

            {/* ===================================================== */}
            {/* COMPOSITOR-ONLY TAP RIPPLES (transform & opacity)     */}
            {/* ===================================================== */}
            {ripples.map((r) => (
              <circle
                key={r.id}
                cx={r.x}
                cy={r.y}
                r="16"
                fill="none"
                stroke={r.color === 'blue' ? '#007BFF' : 'currentColor'}
                strokeWidth="2"
                className={`pointer-events-none animate-court-ripple ${
                  r.color === 'mono'
                    ? 'text-[#09090B] dark:text-[#F7F7F5]'
                    : ''
                }`}
              />
            ))}

            {/* ===================================================== */}
            {/* PIN 1: MONOCHROME "YOU" PIN                           */}
            {/* ===================================================== */}
            {standingPt && (
              <g
                transform={`translate(${standingPt.x}, ${standingPt.y})`}
                className="pointer-events-none"
              >
                <g className="animate-pin-pop">
                  <circle
                    r="20"
                    className="fill-[#09090B] dark:fill-[#F7F7F5] stroke-[#F7F7F5] dark:stroke-[#09090B]"
                    strokeWidth="2"
                  />
                  <text
                    x="0"
                    y="0.5"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="text-[10px] font-mono font-bold tracking-wider fill-[#F7F7F5] dark:fill-[#09090B]"
                  >
                    YOU
                  </text>
                </g>
              </g>
            )}

            {/* ===================================================== */}
            {/* PIN 2: ELECTRIC BLUE SHUTTLE ERROR PIN                */}
            {/* ===================================================== */}
            {landingPt && (
              <g
                transform={`translate(${
                  standingZone === landingZone ? landingPt.x + 26 : landingPt.x
                }, ${
                  standingZone === landingZone ? landingPt.y - 18 : landingPt.y
                })`}
                className="pointer-events-none"
              >
                <g className="animate-pin-pop">
                  <circle
                    r="16"
                    fill="#007BFF"
                    className="stroke-[#FFFFFF] dark:stroke-[#09090B]"
                    strokeWidth="2"
                  />
                  {/* Minimal geometric 3-feather shuttle icon */}
                  <g transform="translate(0, 1)">
                    <circle cx="0" cy="4.2" r="2.6" fill="#FFFFFF" />
                    <path d="M-1.5 2L-5 -6.5L-1.8 -5.5L-0.5 2Z" fill="#FFFFFF" />
                    <path d="M-0.8 2L0 -7.5L0.8 2Z" fill="#FFFFFF" />
                    <path d="M1.5 2L5 -6.5L1.8 -5.5L0.5 2Z" fill="#FFFFFF" />
                  </g>
                </g>
              </g>
            )}
          </svg>

          {/* Subtle Court Guidance Bar */}
          <div className="mt-3 pt-3 border-t border-[#E2E2DC] dark:border-[#232329] flex flex-wrap items-center justify-between gap-2 text-xs text-[#71717A]">
            {hint ? (
              <span className="text-[#007BFF] font-medium">{hint}</span>
            ) : !standingZone ? (
              <span>Tap 1: Place monochrome YOU pin on your standing zone.</span>
            ) : !landingZone ? (
              <span>
                Tap 2: Place Electric Blue shuttle pin where the rally ended.
              </span>
            ) : (
              <span>
                {ZONE_LABELS[standingZone]} to {ZONE_LABELS[landingZone]} · Tap any zone to adjust shuttle pin.
              </span>
            )}
            <span className="font-mono text-[11px] tabular-nums">
              {dominantHand}-Handed ({leftSideCode} Left · {rightSideCode} Right)
            </span>
          </div>
        </div>
      </div>
    );
  }
);

BadmintonCourt.displayName = 'BadmintonCourt';
