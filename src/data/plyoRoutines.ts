import { PlyoRoutine } from '../types/badord';

export const BUILTIN_PLYO_ROUTINES: PlyoRoutine[] = [
  {
    id: 'plyo-split-step',
    name: 'Split-Step Explosiveness',
    focus: 'First-step court acceleration & reactive timing',
    workSec: 30,
    restSec: 15,
    isCustom: false,
    exercises: [
      {
        name: 'Quick Split-Step Hops',
        cue: 'Land wide on balls of feet, knees bent, chest tall.',
      },
      {
        name: 'Split-Step to 2-Step Forward Burst',
        cue: 'Explode off rear heel into a crisp forecourt stop.',
      },
      {
        name: 'Pogo Ankle Rebounds',
        cue: 'Minimal ground contact, stiff ankles, quiet landings.',
      },
      {
        name: 'Split-Step Diagonal Pivot Left & Right',
        cue: 'Open hips immediately on landing toward rear corners.',
      },
    ],
  },
  {
    id: 'plyo-lunge-recovery',
    name: 'Lunge & Recovery Power',
    focus: 'Forecourt braking strength & instant base return',
    workSec: 35,
    restSec: 20,
    isCustom: false,
    exercises: [
      {
        name: 'Alternating Heel-First Badminton Lunges',
        cue: 'Strike heel first, keep knee tracking over toes.',
      },
      {
        name: 'Explosive Push-Back Lunges (Dominant Leg)',
        cue: 'Drive back to center base in a single powerful push.',
      },
      {
        name: 'Split Squat Isometric Hold + Pulse',
        cue: 'Stay low at 90 degrees with upright torso stability.',
      },
      {
        name: 'Cross-Body Reach Lunge & Recover',
        cue: 'Extend racket arm forward while locking rear trail foot.',
      },
    ],
  },
  {
    id: 'plyo-lateral-agility',
    name: 'Lateral Court Agility',
    focus: 'Midcourt defensive reach & side-to-side speed',
    workSec: 30,
    restSec: 15,
    isCustom: false,
    exercises: [
      {
        name: 'Skater Bounds (Stick Landing)',
        cue: 'Push horizontally across floor, stabilize 1 beat on outside foot.',
      },
      {
        name: '3-Meter Rapid Chasse Shuffles',
        cue: 'Keep hips level without bouncing vertically.',
      },
      {
        name: 'Low Defensive Stance Lateral Reach',
        cue: 'Touch outer markers while keeping racket hand up.',
      },
      {
        name: 'Cross-Over Defense Recovery Steps',
        cue: 'Fast hip snap from wide sideline back to center line.',
      },
    ],
  },
  {
    id: 'plyo-jump-smash',
    name: 'Jump Smash & Core',
    focus: 'Scissor-kick torque & airborne trunk control',
    workSec: 30,
    restSec: 20,
    isCustom: false,
    exercises: [
      {
        name: 'Shadow Scissor-Kick Jumps',
        cue: 'Switch legs cleanly in midair, land stepping forward.',
      },
      {
        name: 'Tuck Jump to Soft Split Landing',
        cue: 'Drive knees high, absorb landing quietly on toes.',
      },
      {
        name: 'Hollow-Body Core Rotations',
        cue: 'Brace ribs tightly to transfer power through smash.',
      },
      {
        name: 'Single-Leg Bound to Rear Overhead Pivot',
        cue: 'Push upward from racket leg and snap shoulders square.',
      },
    ],
  },
  {
    id: 'plyo-stamina-burn',
    name: 'Stamina Footwork Burn',
    focus: 'Set 3 conditioning & late-match leg endurance',
    workSec: 40,
    restSec: 15,
    isCustom: false,
    exercises: [
      {
        name: 'Continuous 4-Corner Shadow Touch',
        cue: 'Maintain sharp split steps even as heart rate climbs.',
      },
      {
        name: 'Fast Feet In-Place + Instant Lunge',
        cue: 'Buzz feet rapidly for 3 seconds, drop into front lunge.',
      },
      {
        name: 'Burpee Without Pushup to Split Step',
        cue: 'Snap feet under hips and land immediately in ready stance.',
      },
      {
        name: 'Rear-to-Front Shadow Rally Repeats',
        cue: 'Simulate clear-to-drop transitions at Set 3 intensity.',
      },
    ],
  },
];
