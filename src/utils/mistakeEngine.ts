import { BADMINTON_KB } from '../data/badmintonKB';
import {
  DiagnosisInput,
  DominantHand,
  HandBias,
  MistakeKBItem,
  ScoredMistake,
  ZoneId,
} from '../types/badord';

export const ZONE_LABELS: Record<ZoneId, string> = {
  'front-l': 'Front-L',
  'front-r': 'Front-R',
  'mid-l': 'Mid-L',
  'mid-r': 'Mid-R',
  'rear-l': 'Rear-L',
  'rear-r': 'Rear-R',
  net: 'Into the Net',
  'long-out': 'Long / Back Out',
  'wide-left': 'Wide Left',
  'wide-right': 'Wide Right',
  'short-serve': 'Short Serve Area',
};

export const IN_COURT_ZONES: ZoneId[] = [
  'front-l',
  'front-r',
  'mid-l',
  'mid-r',
  'rear-l',
  'rear-r',
];

export const BOUNDARY_ERROR_ZONES: ZoneId[] = [
  'net',
  'long-out',
  'wide-left',
  'wide-right',
  'short-serve',
];

export function isBoundaryZone(zone: ZoneId): boolean {
  return BOUNDARY_ERROR_ZONES.includes(zone);
}

/**
 * Resolves whether a left/right court zone corresponds to the player's
 * forehand side or backhand side based on dominant hand.
 */
export function getZoneHandSide(
  zone: ZoneId,
  dominantHand: DominantHand
): HandBias {
  const isLeftSide = zone === 'front-l' || zone === 'mid-l' || zone === 'rear-l';
  const isRightSide = zone === 'front-r' || zone === 'mid-r' || zone === 'rear-r';

  if (!isLeftSide && !isRightSide) return 'neutral';

  if (dominantHand === 'Right') {
    return isRightSide ? 'forehand-side' : 'backhand-side';
  }
  // Left-handed player: Left side is forehand, Right side is backhand
  return isLeftSide ? 'forehand-side' : 'backhand-side';
}

function getZoneRow(zone: ZoneId): 'front' | 'mid' | 'rear' | 'boundary' {
  if (zone === 'front-l' || zone === 'front-r') return 'front';
  if (zone === 'mid-l' || zone === 'mid-r') return 'mid';
  if (zone === 'rear-l' || zone === 'rear-r') return 'rear';
  return 'boundary';
}

function tokenizeNote(note?: string): string[] {
  if (!note) return [];
  return note
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2);
}

function buildMatchReason(
  item: MistakeKBItem,
  input: DiagnosisInput,
  matchedKeyword: string | null,
  handMatched: boolean
): string {
  const parts: string[] = [];
  parts.push(`${ZONE_LABELS[input.playerStandingZone]} to ${ZONE_LABELS[input.shuttleLandingZone]}`);

  if (matchedKeyword) {
    parts.push(`Matched note "${matchedKeyword}"`);
  } else if (handMatched && item.handBias !== 'neutral') {
    const sideLabel =
      item.handBias === 'backhand-side' ? 'Backhand side' : 'Forehand side';
    parts.push(`${sideLabel} (${input.dominantHand} hand)`);
  } else if (item.phases?.includes(input.matchPhase)) {
    parts.push(`${input.matchPhase} pattern`);
  } else if (
    item.energyRange &&
    input.energy >= item.energyRange[0] &&
    input.energy <= item.energyRange[1]
  ) {
    parts.push(`Energy ${input.energy}/5 fit`);
  } else {
    parts.push(item.category);
  }

  return parts.join(' · ');
}

/**
 * Local deterministic Mistake Recognition Engine.
 * Evaluates all 84 KB items against court coordinates, shot context,
 * player handedness, match phase, energy level, format, and optional voice note.
 */
export function recognizeMistakes(input: DiagnosisInput): {
  primary: ScoredMistake;
  alternatives: ScoredMistake[];
} {
  const noteTokens = tokenizeNote(input.voiceNote);
  const fullNoteLower = (input.voiceNote || '').toLowerCase();

  // For opponent-shot, the landing zone often indicates the exposed side;
  // for my-shot, the standing zone indicates the player's forehand/backhand side.
  const referenceZoneForHand =
    input.shotContext === 'opponent-shot' && !isBoundaryZone(input.shuttleLandingZone)
      ? input.shuttleLandingZone
      : input.playerStandingZone;

  const playerSide = getZoneHandSide(referenceZoneForHand, input.dominantHand);
  const standingRow = getZoneRow(input.playerStandingZone);

  const scored: ScoredMistake[] = BADMINTON_KB.map((item) => {
    let score = 0;
    let matchedKeyword: string | null = null;
    let handMatched = false;

    // 1. Shot context alignment (highest priority gate)
    if (item.shotContext === input.shotContext) {
      score += 40;
    } else if (item.shotContext === 'both') {
      score += 22;
    } else {
      score -= 35;
    }

    // 2. Shuttle landing / error zone match (critical diagnostic anchor)
    if (item.landingZones.includes(input.shuttleLandingZone)) {
      score += 42;
      // Reward higher specificity (fewer landing zones means sharper match)
      if (item.landingZones.length === 1) {
        score += 6;
      }
    } else if (
      getZoneRow(input.shuttleLandingZone) !== 'boundary' &&
      item.landingZones.some((z) => getZoneRow(z) === getZoneRow(input.shuttleLandingZone))
    ) {
      score += 12;
    }

    // 3. Player standing zone match
    if (item.standingZones.includes(input.playerStandingZone)) {
      score += 26;
      if (item.standingZones.length <= 2) {
        score += 5;
      }
    } else if (
      standingRow !== 'boundary' &&
      item.standingZones.some((z) => getZoneRow(z) === standingRow)
    ) {
      score += 10;
    }

    // 4. Dominant hand forehand/backhand bias
    if (item.handBias === playerSide && playerSide !== 'neutral') {
      score += 14;
      handMatched = true;
    } else if (item.handBias === 'neutral') {
      score += 4;
    } else if (playerSide !== 'neutral' && item.handBias !== playerSide) {
      score -= 10;
    }

    // 5. Match phase & fatigue/energy weighting
    if (item.phases?.includes(input.matchPhase)) {
      score += 11;
    }
    if (item.energyRange) {
      const [minE, maxE] = item.energyRange;
      if (input.energy >= minE && input.energy <= maxE) {
        score += 10;
      } else {
        score -= 4;
      }
    }

    // 6. Format fit (Singles vs Doubles)
    if (item.formats) {
      if (
        item.formats.includes(input.primaryFormat) ||
        input.primaryFormat === 'Both'
      ) {
        score += 8;
      } else {
        score -= 6;
      }
    }

    // 7. Cross-court geometry bonus (standing Left -> wide Right or vice versa)
    const standingLeft = input.playerStandingZone.endsWith('-l');
    const standingRight = input.playerStandingZone.endsWith('-r');
    const landingRight =
      input.shuttleLandingZone === 'wide-right' ||
      input.shuttleLandingZone.endsWith('-r');
    const landingLeft =
      input.shuttleLandingZone === 'wide-left' ||
      input.shuttleLandingZone.endsWith('-l');
    const isCrossGeometry =
      (standingLeft && landingRight) || (standingRight && landingLeft);

    if (isCrossGeometry && item.keywords.includes('cross')) {
      score += 9;
    } else if (!isCrossGeometry && item.keywords.includes('straight')) {
      score += 6;
    }

    // 8. Voice / quick note keyword matching
    if (noteTokens.length > 0) {
      let keywordHits = 0;
      for (const kw of item.keywords) {
        if (kw.includes(' ')) {
          if (fullNoteLower.includes(kw)) {
            keywordHits += 2;
            if (!matchedKeyword) matchedKeyword = kw;
          }
        } else if (
          noteTokens.some((tok) => tok === kw || tok.includes(kw) || kw.includes(tok))
        ) {
          keywordHits += 1;
          if (!matchedKeyword) matchedKeyword = kw;
        }
      }
      // Also check title words
      const titleLower = item.title.toLowerCase();
      for (const tok of noteTokens) {
        if (tok.length >= 4 && titleLower.includes(tok)) {
          keywordHits += 1;
          if (!matchedKeyword) matchedKeyword = tok;
        }
      }
      score += Math.min(keywordHits * 15, 45);
    }

    // Tiny deterministic tie-breaker based on ID
    const idNum = parseInt(item.id.replace('kb-', ''), 10) || 0;
    const stableScore = score + (100 - idNum) * 0.001;

    return {
      item,
      score: stableScore,
      matchReason: buildMatchReason(item, input, matchedKeyword, handMatched),
    };
  });

  scored.sort((a, b) => b.score - a.score);

  const primary = scored[0];
  const alternatives: ScoredMistake[] = [];
  const seenTitles = new Set<string>([primary.item.title]);

  for (let i = 1; i < scored.length && alternatives.length < 3; i++) {
    const candidate = scored[i];
    if (!seenTitles.has(candidate.item.title)) {
      alternatives.push(candidate);
      seenTitles.add(candidate.item.title);
    }
  }

  return { primary, alternatives };
}
