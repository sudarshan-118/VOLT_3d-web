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
 * Shared narrative scroll & physics state updated by GSAP ScrollTrigger
 * and stepped cleanly at frame rate inside R3F useFrame.
 */
export const scrollState = {
  rawProgress: 0,
  progress: 0,
  velocity: 0,
  stage: 1,

  // Continuous driving simulation (Act 04 -> Act 05)
  driveDistance: 0,
  driveSpeed: 0,
  wheelSpinAngle: 0,
  phase2WheelSpin: 0,

  // Master narrative visual conductors
  brandVisibility: 1,
  brandSplit: 0,
  brandToCarMorph: 0,

  // Vehicle visibility & progressive silhouette reveal (Act 01)
  vehicleActive: false,
  vehicleEnvIntensity: 0,
  headlightIgnition: 0,
  matrixProgress: 0,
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

export function scrollToProgress(targetP) {
  const maxScroll = Math.max(
    1,
    document.documentElement.scrollHeight - window.innerHeight
  );
  window.scrollTo({
    top: clamp01(targetP) * maxScroll,
    behavior: 'smooth',
  });
}

const stageListeners = new Set();

export function subscribeStageChange(cb) {
  stageListeners.add(cb);
  return () => stageListeners.delete(cb);
}

export function stepScrollDamping(delta) {
  const dt = Math.min(delta, 0.05);
  const prev = scrollState.progress;

  scrollState.progress = THREE.MathUtils.damp(
    scrollState.progress,
    scrollState.rawProgress,
    9.5,
    dt
  );

  const instantVel = dt > 0.0001 ? (scrollState.progress - prev) / dt : 0;
  scrollState.velocity = THREE.MathUtils.damp(scrollState.velocity, instantVel, 7.5, dt);

  const p = scrollState.progress;

  // --- ACT 00: Brand Opening & Letter -> Car Transformation ---
  scrollState.brandVisibility = clamp01(1 - smoothstep(0.068, 0.118, p));
  scrollState.brandSplit = smoothstep(0.012, 0.072, p);
  scrollState.brandToCarMorph = bandEnvelope(p, 0.042, 0.076, 0.112, 0.144);

  // --- ACT 01: Progressive 8-step Vehicle Birth -> Hero Moment ---
  scrollState.vehicleActive = p >= 0.085;

  const birthEnv = smoothstep(0.095, 0.188, p);
  const fullHeroEnv = smoothstep(0.175, 0.205, p);
  const envTarget = Math.max(birthEnv * 0.24, fullHeroEnv);
  scrollState.vehicleEnvIntensity = THREE.MathUtils.lerp(
    envTarget,
    1.0,
    smoothstep(0.205, 0.25, p)
  );

  // Traveling highlight sweep during Act 01 silhouette unveil (+2.75 nose -> -2.65 tail)
  const birthSweepNorm = smoothstep(0.112, 0.188, p);
  const designSweep = bandEnvelope(p, 0.256, 0.285, 0.302, 0.314);
  scrollState.revealSweepZ =
    p < 0.22
      ? THREE.MathUtils.lerp(2.75, -2.65, birthSweepNorm)
      : THREE.MathUtils.lerp(2.1, -2.1, smoothstep(0.258, 0.306, p));
  scrollState.revealSpotIntensity = Math.max(
    bandEnvelope(p, 0.108, 0.126, 0.184, 0.206) * 1.0,
    designSweep * 0.85
  );

  // --- Headlights & Matrix Sequential Activation (Birth + Section 04 Light + Night Drive) ---
  const birthHead = smoothstep(0.094, 0.128, p);
  const lightSec = evaluateSectionWindow(p, 0.438, 0.502);
  const nightHead = smoothstep(0.704, 0.735, p);
  scrollState.headlightIgnition = clamp01(Math.max(birthHead * 0.72, fullHeroEnv * 0.85, nightHead));
  scrollState.matrixProgress = p < 0.438
    ? smoothstep(0.102, 0.140, p)
    : p < 0.70
      ? smoothstep(0.450, 0.484, p)
      : 1.0;

  // --- Taillight 14-Segment Sequential Activation (Birth + Section 07 Signature + Night Drive) ---
  const birthTail = smoothstep(0.162, 0.186, p);
  const sigSec = evaluateSectionWindow(p, 0.624, 0.684);
  scrollState.taillightIgnition = clamp01(Math.max(birthTail * 0.85, fullHeroEnv * 0.9, nightHead));
  scrollState.tailSegmentProgress = p < 0.624
    ? smoothstep(0.162, 0.194, p)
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
  scrollState.finaleSilence = smoothstep(0.966, 0.996, p);

  // Performance wheel spin (studio birth subtle spin + Performance acceleration + continuous Manhattan drive)
  const perfAccelCurve = smoothstep(0.392, 0.432, p);
  const perfRate = scrollState.perfWheelSpin * (2.2 + perfAccelCurve * 9.5);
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
  scrollState.wheelSpinAngle = p * 8.0 + scrollState.phase2WheelSpin + scrollState.driveDistance / 0.365;

  // Keep studio/night lighting intensity variables quiet when HUD computes
  void lightSec;
  void sigSec;

  const nextStage = getStageFromProgress(p);
  if (nextStage !== scrollState.stage) {
    scrollState.stage = nextStage;
    stageListeners.forEach((cb) => cb(nextStage));
  }
}
