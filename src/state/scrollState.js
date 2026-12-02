import * as THREE from 'three';
import {
  MENU_CHAPTERS,
  STAGES,
  bandEnvelope,
  clamp01,
  evaluateSectionWindow,
  getStageFromProgress,
  smoothstep,
} from './NarrativeTimeline';

export { STAGES, MENU_CHAPTERS, clamp01, smoothstep, bandEnvelope, evaluateSectionWindow, getStageFromProgress };

/**
 * Shared narrative scroll, GPU warm-up, and 7-layer reveal state.
 */
export const scrollState = {
  rawProgress: 0,
  progress: 0,
  velocity: 0,
  stage: 1,

  // Boot GPU warm-up state (forces shader/buffer/reflector/shadow compilation at boot)
  warmupFrames: 0,
  warmupActive: true,

  // Continuous driving simulation (Act 04 -> Act 05)
  driveDistance: 0,
  driveSpeed: 0,
  wheelSpinAngle: 0,
  phase2WheelSpin: 0,

  // Master narrative visual conductors
  brandVisibility: 1,
  brandSplit: 0,
  brandToCarMorph: 0,

  // 7-Layer Zero-Spike Vehicle Spawn Sequence (0.068 -> 0.205)
  vehicleActive: false,
  reflectionSweep: 0,
  headlightIgnition: 0,
  matrixProgress: 0,
  silhouetteRimReveal: 0,
  bodyMetalReveal: 0,
  glassReveal: 0,
  wheelReveal: 0,
  vehicleEnvIntensity: 0,
  taillightIgnition: 0,
  tailSegmentProgress: 0,
  revealSweepZ: 2.8,
  revealSpotIntensity: 0,

  // Information & City state conductors
  designHighlight: 0,
  aeroActive: 0,
  perfWheelSpin: 0,
  cabinReveal: 0,
  energyReveal: 0,
  cityBlackout: 0,
  cityReveal: 0,
  finaleSilence: 0,

  // Live 3D -> 2D projected SVG connector anchor (screen px)
  calloutScreenX: 0,
  calloutScreenY: 0,
  calloutActive: false,
};

const OPENING_CUTOFF = 0.252;

/**
 * Smoothly accelerates ONLY the initial landing-to-car transition [0, 0.252]
 * so a single scroll immediately triggers the VOLT -> vehicle animation while
 * keeping Stages 04-16 [0.252, 1.0] untouched.
 */
function remapOpeningProgress(raw) {
  const r = clamp01(raw);
  if (r >= OPENING_CUTOFF) return r;
  const x = r / OPENING_CUTOFF;
  const eased = x + 2.4 * x * Math.pow(1 - x, 2);
  return clamp01(eased * OPENING_CUTOFF);
}

function invertOpeningProgress(targetP) {
  const p = clamp01(targetP);
  if (p >= OPENING_CUTOFF) return p;
  let lo = 0;
  let hi = OPENING_CUTOFF;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) * 0.5;
    if (remapOpeningProgress(mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

export function scrollToProgress(targetP) {
  const maxScroll = Math.max(
    1,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const rawTarget = invertOpeningProgress(targetP);
  window.scrollTo({
    top: rawTarget * maxScroll,
    behavior: 'smooth',
  });
}

const stageListeners = new Set();

export function subscribeStageChange(cb) {
  stageListeners.add(cb);
  return () => stageListeners.delete(cb);
}

export function stepScrollDamping(delta) {
  if (scrollState.warmupFrames < 4) {
    scrollState.warmupFrames += 1;
    scrollState.warmupActive = scrollState.warmupFrames < 4;
  } else {
    scrollState.warmupActive = false;
  }

  const dt = Math.min(delta, 0.05);
  const prev = scrollState.progress;

  const targetNarrative = remapOpeningProgress(scrollState.rawProgress);
  scrollState.progress = THREE.MathUtils.damp(
    scrollState.progress,
    targetNarrative,
    10.5,
    dt
  );

  const instantVel = dt > 0.0001 ? (scrollState.progress - prev) / dt : 0;
  scrollState.velocity = THREE.MathUtils.damp(scrollState.velocity, instantVel, 7.5, dt);

  const p = scrollState.progress;

  // --- ACT 00: Brand Opening & Letter -> Car Transformation (Starts immediately after p = 0) ---
  scrollState.brandVisibility = clamp01(1 - smoothstep(0.028, 0.056, p));
  scrollState.brandSplit = smoothstep(0.001, 0.032, p);
  scrollState.brandToCarMorph = bandEnvelope(p, 0.014, 0.034, 0.056, 0.082);

  // --- ACT 01: 7-Layer Progressive Materialization (0.028 -> 0.122) ---
  scrollState.vehicleActive = p >= 0.034;

  scrollState.reflectionSweep = bandEnvelope(p, 0.028, 0.044, 0.102, 0.122);
  scrollState.headlightIgnition = clamp01(
    Math.max(smoothstep(0.038, 0.058, p), smoothstep(0.704, 0.735, p))
  );
  scrollState.matrixProgress =
    p < 0.438
      ? smoothstep(0.042, 0.072, p)
      : p < 0.70
        ? smoothstep(0.450, 0.484, p)
        : 1.0;

  scrollState.silhouetteRimReveal = smoothstep(0.048, 0.074, p);
  scrollState.bodyMetalReveal = smoothstep(0.060, 0.088, p);
  scrollState.glassReveal = smoothstep(0.074, 0.098, p);
  scrollState.wheelReveal = smoothstep(0.086, 0.108, p);

  const fullHeroEnv = smoothstep(0.098, 0.122, p);
  scrollState.vehicleEnvIntensity = clamp01(
    Math.max(
      scrollState.bodyMetalReveal * 0.42,
      scrollState.glassReveal * 0.65,
      fullHeroEnv
    )
  );

  const designSweep = bandEnvelope(p, 0.256, 0.285, 0.302, 0.314);
  scrollState.revealSweepZ =
    p < 0.16
      ? THREE.MathUtils.lerp(2.75, -2.55, smoothstep(0.030, 0.116, p))
      : THREE.MathUtils.lerp(2.1, -2.1, smoothstep(0.258, 0.306, p));
  scrollState.revealSpotIntensity = Math.max(
    scrollState.reflectionSweep,
    designSweep * 0.85
  );

  // --- Taillight 14-Segment Sequential Activation ---
  const birthTail = smoothstep(0.090, 0.114, p);
  scrollState.taillightIgnition = clamp01(
    Math.max(birthTail * 0.9, fullHeroEnv, smoothstep(0.704, 0.735, p))
  );
  scrollState.tailSegmentProgress =
    p < 0.624
      ? smoothstep(0.090, 0.118, p)
      : p < 0.70
        ? smoothstep(0.634, 0.670, p)
        : 1.0;

  // --- Product Section Behavioral Weights ---
  scrollState.designHighlight = bandEnvelope(p, 0.256, 0.275, 0.302, 0.314);
  scrollState.aeroActive = Math.max(
    bandEnvelope(p, 0.320, 0.340, 0.365, 0.376),
    bandEnvelope(p, 0.774, 0.788, 0.804, 0.816)
  );
  scrollState.perfWheelSpin = bandEnvelope(p, 0.382, 0.402, 0.428, 0.438);
  scrollState.cabinReveal = Math.max(
    bandEnvelope(p, 0.510, 0.528, 0.554, 0.564),
    bandEnvelope(p, 0.824, 0.834, 0.848, 0.858)
  );
  scrollState.energyReveal = Math.max(
    bandEnvelope(p, 0.572, 0.588, 0.614, 0.624),
    bandEnvelope(p, 0.848, 0.856, 0.868, 0.878),
    bandEnvelope(p, 0.928, 0.940, 0.958, 0.968) * 0.35
  );

  // --- ACT 04 & 05: City Transition, Manhattan Drive & Finale Silence ---
  scrollState.cityBlackout = bandEnvelope(p, 0.680, 0.692, 0.714, 0.734);
  scrollState.cityReveal = smoothstep(0.712, 0.750, p);
  scrollState.finaleSilence = smoothstep(0.964, 0.988, p);

  // Performance wheel spin (studio birth subtle spin + Performance acceleration + continuous Manhattan drive)
  const birthRoll = smoothstep(0.086, 0.122, p) * 0.35;
  const perfAccelCurve = smoothstep(0.392, 0.432, p);
  const perfRate = scrollState.perfWheelSpin * (2.2 + perfAccelCurve * 9.5) + birthRoll;
  scrollState.phase2WheelSpin += dt * perfRate;

  const driveActive = smoothstep(0.720, 0.752, p);
  const rearAccel = bandEnvelope(p, 0.846, 0.858, 0.872, 0.884) * 9;
  const fullSpeedPeak = bandEnvelope(p, 0.924, 0.938, 0.958, 0.968) * 34;
  const finaleSlow = smoothstep(0.964, 0.988, p);
  const scrollBoost = scrollState.velocity * 320;

  const baseCruise = (14 + rearAccel + fullSpeedPeak) * (1 - finaleSlow);
  const desiredSpeed = driveActive > 0.01 ? (baseCruise + scrollBoost) * driveActive : 0;

  scrollState.driveSpeed = THREE.MathUtils.damp(
    scrollState.driveSpeed,
    Math.max(-26, desiredSpeed),
    5.2,
    dt
  );
  scrollState.driveDistance += scrollState.driveSpeed * dt;
  scrollState.wheelSpinAngle =
    p * 8.0 + scrollState.phase2WheelSpin + scrollState.driveDistance / 0.365;

  const nextStage = getStageFromProgress(p);
  if (nextStage !== scrollState.stage) {
    scrollState.stage = nextStage;
    stageListeners.forEach((cb) => cb(nextStage));
  }
}
