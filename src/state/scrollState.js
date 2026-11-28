import * as THREE from 'three';

/**
 * Shared scroll & continuous night-drive state updated by GSAP ScrollTrigger
 * and stepped at frame rate inside R3F useFrame.
 */
export const scrollState = {
  rawProgress: 0,
  progress: 0,
  velocity: 0,
  stage: 1,
  driveDistance: 0,
  driveSpeed: 0,
  cityReveal: 0,
};

export const STAGES = [
  { num: '01', id: 'arrival', title: 'ARRIVAL', targetProgress: 0.0 },
  { num: '02', id: 'design', title: 'DESIGN', targetProgress: 0.048 },
  { num: '03', id: 'performance', title: 'PERFORMANCE', targetProgress: 0.098 },
  { num: '04', id: 'power', title: 'POWER', targetProgress: 0.148 },
  { num: '05', id: 'motion', title: 'MOTION', targetProgress: 0.198 },
  { num: '06', id: 'final', title: 'VOLT', targetProgress: 0.242 },
  { num: '07', id: 'night', title: 'NIGHT DRIVE', targetProgress: 0.292 },
  { num: '08', id: 'headlights', title: 'HEADLIGHTS', targetProgress: 0.365 },
  { num: '09', id: 'aero', title: 'AERODYNAMICS', targetProgress: 0.445 },
  { num: '10', id: 'wheels', title: 'WHEELS', targetProgress: 0.525 },
  { num: '11', id: 'cabin', title: 'CABIN', targetProgress: 0.602 },
  { num: '12', id: 'body', title: 'FORM', targetProgress: 0.678 },
  { num: '13', id: 'taillight', title: 'SIGNATURE', targetProgress: 0.752 },
  { num: '14', id: 'underbody', title: 'ENERGY', targetProgress: 0.822 },
  { num: '15', id: 'manhattan', title: 'MANHATTAN', targetProgress: 0.905 },
  { num: '16', id: 'horizon', title: 'FULL SPEED', targetProgress: 0.962 },
];

export function getStageFromProgress(p) {
  if (p < 0.032) return 1;
  if (p < 0.075) return 2;
  if (p < 0.125) return 3;
  if (p < 0.175) return 4;
  if (p < 0.222) return 5;
  if (p < 0.265) return 6;
  if (p < 0.328) return 7;
  if (p < 0.405) return 8;
  if (p < 0.485) return 9;
  if (p < 0.565) return 10;
  if (p < 0.640) return 11;
  if (p < 0.715) return 12;
  if (p < 0.790) return 13;
  if (p < 0.855) return 14;
  if (p < 0.942) return 15;
  return 16;
}

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function bandEnvelope(p, inStart, inEnd, outStart, outEnd) {
  const enter = smoothstep(inStart, inEnd, p);
  const exit = 1 - smoothstep(outStart, outEnd, p);
  return clamp01(enter * exit);
}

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
    9.0,
    dt
  );
  const instantVel = dt > 0.0001 ? (scrollState.progress - prev) / dt : 0;
  scrollState.velocity = THREE.MathUtils.damp(scrollState.velocity, instantVel, 7.5, dt);

  const p = scrollState.progress;

  // City reveal grows slowly after Night Transition darkness beat (0.288 -> 0.335)
  scrollState.cityReveal = smoothstep(0.288, 0.335, p);

  // Continuous driving speed: active once city begins revealing, scales with stage + scroll velocity
  const driveActive = smoothstep(0.298, 0.332, p);
  const rearAccel = bandEnvelope(p, 0.72, 0.77, 0.84, 0.88) * 10;
  const fullSpeedPeak = bandEnvelope(p, 0.935, 0.955, 0.978, 0.996) * 32;
  const horizonEase = smoothstep(0.975, 1.0, p) * 8;
  const scrollBoost = scrollState.velocity * 320;

  const baseCruise = 14 + rearAccel + fullSpeedPeak - horizonEase;
  const desiredSpeed = driveActive > 0.01 ? (baseCruise + scrollBoost) * driveActive : 0;

  scrollState.driveSpeed = THREE.MathUtils.damp(
    scrollState.driveSpeed,
    Math.max(-28, desiredSpeed),
    5.5,
    dt
  );
  scrollState.driveDistance += scrollState.driveSpeed * dt;

  const nextStage = getStageFromProgress(p);
  if (nextStage !== scrollState.stage) {
    scrollState.stage = nextStage;
    stageListeners.forEach((cb) => cb(nextStage));
  }
}
