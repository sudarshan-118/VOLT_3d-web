/**
 * Master Narrative Timeline & Section Orchestration for VOLT.
 * Unifies Acts 00–05 across 16 continuous progress-driven stages with
 * explicit Enter -> Reveal -> Read (Pinned Hold) -> Secondary -> Transition beats.
 */

export const ACT_DEFS = [
  { id: 'act-00', code: 'ACT 00', title: 'THE BRAND' },
  { id: 'act-01', code: 'ACT 01', title: 'THE VEHICLE IS BORN' },
  { id: 'act-02', code: 'ACT 02', title: 'THE PRODUCT REVEALS ITSELF' },
  { id: 'act-03', code: 'ACT 03', title: 'TECHNOLOGY' },
  { id: 'act-04', code: 'ACT 04', title: 'THE CITY' },
  { id: 'act-05', code: 'ACT 05', title: 'THE DRIVE' },
];

/**
 * All 16 continuous stages preserve the full Phases 1-4 foundation while
 * reordering the journey into Brand -> Birth -> Hero -> Deep Craft -> City -> Speed -> Finale.
 */
export const STAGES = [
  { num: '01', id: 'brand', act: 'ACT 00', title: 'THE BRAND', start: 0.0, end: 0.115, targetProgress: 0.0, anchor3D: [0, 0.72, 0] },
  { num: '02', id: 'birth', act: 'ACT 01', title: 'THE VEHICLE', start: 0.115, end: 0.192, targetProgress: 0.148, anchor3D: [0, 0.56, 2.2] },
  { num: '03', id: 'hero', act: 'ACT 01', title: 'VOLT', start: 0.192, end: 0.252, targetProgress: 0.224, anchor3D: [0, 0.74, 0.3] },
  { num: '04', id: 'design', act: 'ACT 02', title: 'DESIGN', start: 0.252, end: 0.314, targetProgress: 0.286, anchor3D: [0.92, 0.82, 0.15] },
  { num: '05', id: 'aero', act: 'ACT 02', title: 'AERODYNAMICS', start: 0.314, end: 0.376, targetProgress: 0.348, anchor3D: [0.45, 0.92, 0.85] },
  { num: '06', id: 'performance', act: 'ACT 03', title: 'PERFORMANCE', start: 0.376, end: 0.438, targetProgress: 0.412, anchor3D: [0.86, 0.38, 1.44] },
  { num: '07', id: 'light', act: 'ACT 03', title: 'LIGHT', start: 0.438, end: 0.502, targetProgress: 0.476, anchor3D: [0.56, 0.48, 2.34] },
  { num: '08', id: 'cabin', act: 'ACT 03', title: 'CABIN', start: 0.502, end: 0.564, targetProgress: 0.538, anchor3D: [0.24, 0.94, 0.22] },
  { num: '09', id: 'energy', act: 'ACT 03', title: 'ENERGY', start: 0.564, end: 0.624, targetProgress: 0.598, anchor3D: [0.75, 0.18, -0.05] },
  { num: '10', id: 'signature', act: 'ACT 03', title: 'SIGNATURE', start: 0.624, end: 0.684, targetProgress: 0.658, anchor3D: [0.0, 0.77, -2.46] },
  { num: '11', id: 'city', act: 'ACT 04', title: 'THE CITY', start: 0.684, end: 0.752, targetProgress: 0.702, anchor3D: [0, 0.52, 2.4] },
  { num: '12', id: 'night-optics', act: 'ACT 04', title: 'MOTION & AERO', start: 0.752, end: 0.810, targetProgress: 0.768, anchor3D: [0.56, 0.48, 2.32] },
  { num: '13', id: 'night-craft', act: 'ACT 04', title: 'CHASSIS AT SPEED', start: 0.810, end: 0.870, targetProgress: 0.824, anchor3D: [0.85, 0.42, 1.2] },
  { num: '14', id: 'manhattan', act: 'ACT 05', title: 'MANHATTAN', start: 0.870, end: 0.924, targetProgress: 0.908, anchor3D: [0, 0.85, 0] },
  { num: '15', id: 'drive', act: 'ACT 05', title: 'THE DRIVE', start: 0.924, end: 0.964, targetProgress: 0.944, anchor3D: [0, 0.72, 0] },
  { num: '16', id: 'finale', act: 'ACT 05', title: 'SILENCE', start: 0.964, end: 1.0, targetProgress: 0.994, anchor3D: [0, 0.72, 0] },
];

/**
 * Curated story navigation chapters exposed inside the fullscreen Menu.
 * Clicking any item moves smoothly directly to that chapter's optimal composition.
 */
export const MENU_CHAPTERS = [
  { num: '01', title: 'THE BRAND', act: 'ORIGIN', targetProgress: 0.0, matchStages: [1] },
  { num: '02', title: 'THE VEHICLE', act: 'ORIGIN', targetProgress: 0.224, matchStages: [2, 3] },
  { num: '03', title: 'DESIGN', act: 'FORM', targetProgress: 0.286, matchStages: [4] },
  { num: '04', title: 'AERODYNAMICS', act: 'FORM', targetProgress: 0.348, matchStages: [5] },
  { num: '05', title: 'PERFORMANCE', act: 'TECH', targetProgress: 0.412, matchStages: [6] },
  { num: '06', title: 'LIGHT', act: 'TECH', targetProgress: 0.476, matchStages: [7] },
  { num: '07', title: 'CABIN', act: 'TECH', targetProgress: 0.538, matchStages: [8] },
  { num: '08', title: 'ENERGY', act: 'TECH', targetProgress: 0.598, matchStages: [9] },
  { num: '09', title: 'SIGNATURE', act: 'TECH', targetProgress: 0.658, matchStages: [10] },
  { num: '10', title: 'THE CITY', act: 'MANHATTAN', targetProgress: 0.702, matchStages: [11, 12, 13] },
  { num: '11', title: 'THE DRIVE', act: 'MANHATTAN', targetProgress: 0.944, matchStages: [14, 15] },
  { num: '12', title: 'FINALE', act: 'SILENCE', targetProgress: 0.994, matchStages: [16] },
];

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / Math.max(0.00001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function bandEnvelope(p, inStart, inEnd, outStart, outEnd) {
  const enter = smoothstep(inStart, inEnd, p);
  const exit = 1 - smoothstep(outStart, outEnd, p);
  return clamp01(enter * exit);
}

/**
 * Evaluates a section's 5 narrative sub-beats:
 * ENTER (0.00-0.20), REVEAL (0.20-0.45), HOLD/READ (0.45-0.75),
 * SECONDARY (0.75-0.90), TRANSITION (0.90-1.00).
 */
export function evaluateSectionWindow(p, start, end) {
  const span = Math.max(0.0001, end - start);
  const local = clamp01((p - start) / span);

  const enter = smoothstep(0.0, 0.2, local);
  const reveal = smoothstep(0.2, 0.45, local);
  const metricRoll = smoothstep(0.10, 0.34, local);
  const readHold = smoothstep(0.32, 0.78, local);
  const secondary = smoothstep(0.74, 0.9, local);
  const exit = smoothstep(0.88, 1.0, local);
  const visibility = clamp01(enter * (1 - exit));

  let phase = 'ENTER';
  if (local >= 0.9) phase = 'TRANSITION';
  else if (local >= 0.75) phase = 'SECONDARY';
  else if (local >= 0.45) phase = 'READ';
  else if (local >= 0.2) phase = 'REVEAL';

  return {
    local,
    enter,
    reveal,
    metricRoll,
    readHold,
    secondary,
    exit,
    visibility,
    phase,
  };
}

export function getStageFromProgress(p) {
  for (let i = 0; i < STAGES.length; i++) {
    if (p < STAGES[i].end || i === STAGES.length - 1) {
      return i + 1;
    }
  }
  return STAGES.length;
}
