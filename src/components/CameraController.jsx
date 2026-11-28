import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { bandEnvelope, clamp01, scrollState } from '../state/scrollState';

const KEYFRAMES = [
  // Phase 1 & 2 (Stages 01-06 preserved faithfully)
  { t: 0.000, pos: [4.38, 1.38, 4.98], target: [-0.62, 0.54, 0.08], fov: 34 },
  { t: 0.048, pos: [5.38, 1.12, 1.92], target: [0.0, 0.54, 0.32], fov: 34 },
  { t: 0.098, pos: [5.48, 0.98, -0.78], target: [0.0, 0.64, -0.15], fov: 34 },
  { t: 0.148, pos: [3.88, 1.68, 0.42], target: [-0.34, 0.43, -0.05], fov: 34 },
  { t: 0.198, pos: [3.55, 1.02, -4.55], target: [-0.42, 0.56, 0.14], fov: 37 },
  { t: 0.242, pos: [6.35, 1.92, -6.95], target: [0.0, 0.62, -0.22], fov: 34 },

  // Night Transition (07)
  { t: 0.275, pos: [4.85, 1.45, -5.85], target: [0.0, 0.58, 0.0], fov: 34 },
  { t: 0.300, pos: [3.85, 1.42, -7.25], target: [0.0, 0.65, 1.2], fov: 35 },
  { t: 0.324, pos: [2.85, 1.35, -6.45], target: [0.0, 0.68, 2.2], fov: 36 },

  // Feature 01 — Headlights Extreme Close-Up
  { t: 0.344, pos: [3.25, 0.88, 1.85], target: [0.35, 0.50, 2.15], fov: 34 },
  { t: 0.362, pos: [1.38, 0.56, 3.05], target: [0.56, 0.46, 2.30], fov: 30 },
  { t: 0.382, pos: [1.28, 0.54, 3.12], target: [0.52, 0.46, 2.32], fov: 30 },
  { t: 0.404, pos: [3.45, 1.18, 0.85], target: [0.0, 0.60, 0.20], fov: 35 },

  // Feature 02 — Aerodynamics Low Side
  { t: 0.425, pos: [3.25, 0.78, 1.35], target: [0.15, 0.62, 0.35], fov: 35 },
  { t: 0.445, pos: [3.05, 0.74, 0.05], target: [0.10, 0.62, -0.05], fov: 35 },
  { t: 0.465, pos: [3.15, 0.76, -1.15], target: [0.10, 0.60, -0.35], fov: 35 },
  { t: 0.485, pos: [3.25, 1.05, -2.45], target: [0.0, 0.58, 0.40], fov: 35 },

  // Feature 03 — Wheels Extreme Low Tracking
  { t: 0.508, pos: [2.05, 0.44, 1.85], target: [0.84, 0.38, 1.44], fov: 31 },
  { t: 0.526, pos: [1.72, 0.36, 1.62], target: [0.84, 0.36, 1.42], fov: 30 },
  { t: 0.545, pos: [1.78, 0.38, 1.32], target: [0.84, 0.36, 1.44], fov: 30 },
  { t: 0.565, pos: [2.95, 1.05, -0.65], target: [0.0, 0.65, 0.20], fov: 35 },

  // Feature 04 — Glass / Cabin
  { t: 0.588, pos: [1.85, 1.38, 1.05], target: [0.05, 1.00, 0.05], fov: 32 },
  { t: 0.608, pos: [1.38, 1.32, 1.55], target: [0.05, 0.96, -0.05], fov: 31 },
  { t: 0.626, pos: [1.65, 1.26, 1.25], target: [0.05, 0.94, -0.10], fov: 32 },
  { t: 0.644, pos: [2.55, 0.92, 1.45], target: [0.55, 0.72, 0.65], fov: 34 },

  // Feature 05 — Side Body / Door Design
  { t: 0.658, pos: [2.35, 0.78, 1.45], target: [0.68, 0.66, 1.05], fov: 32 },
  { t: 0.678, pos: [2.25, 0.78, 0.05], target: [0.68, 0.68, -0.10], fov: 32 },
  { t: 0.698, pos: [2.35, 0.82, -1.35], target: [0.68, 0.70, -1.25], fov: 32 },
  { t: 0.716, pos: [2.45, 1.02, -3.85], target: [0.0, 0.72, -1.80], fov: 35 },

  // Feature 06 — Rear Light Bar Close-Up
  { t: 0.738, pos: [0.95, 0.84, -3.55], target: [0.0, 0.78, -2.44], fov: 31 },
  { t: 0.758, pos: [0.55, 0.82, -3.35], target: [0.0, 0.78, -2.46], fov: 30 },
  { t: 0.778, pos: [1.15, 0.92, -4.65], target: [0.0, 0.72, -1.50], fov: 35 },

  // Feature 07 — Underbody / Energy Drop
  { t: 0.806, pos: [2.55, 0.42, 0.75], target: [0.0, 0.20, -0.10], fov: 35 },
  { t: 0.828, pos: [2.45, 0.38, -0.55], target: [0.0, 0.20, -0.15], fov: 35 },
  { t: 0.852, pos: [3.65, 1.35, -5.25], target: [0.0, 0.65, 1.20], fov: 36 },

  // Feature 08 — Full Vehicle Reveal
  { t: 0.878, pos: [4.65, 1.85, -7.85], target: [0.0, 0.85, 4.50], fov: 36 },

  // Manhattan Peak Moment (Low -> High Canyon -> Low Drop)
  { t: 0.902, pos: [1.45, 0.95, -6.25], target: [0.0, 1.20, 8.00], fov: 37 },
  { t: 0.924, pos: [0.20, 9.80, -14.5], target: [0.0, 2.20, 16.0], fov: 40 },
  { t: 0.944, pos: [1.85, 0.98, -5.45], target: [0.0, 0.72, 3.50], fov: 38 },

  // Full Speed Chase
  { t: 0.962, pos: [2.05, 0.92, -5.15], target: [0.0, 0.68, 4.50], fov: 42 },

  // Final Horizon Fade
  { t: 0.984, pos: [1.20, 3.40, -9.80], target: [0.0, 1.00, 14.0], fov: 37 },
  { t: 1.000, pos: [1.60, 4.20, -12.2], target: [0.0, 1.30, 18.0], fov: 35 },
];

const POS_CURVE = new THREE.CatmullRomCurve3(
  KEYFRAMES.map((k) => new THREE.Vector3(...k.pos)),
  false,
  'centripetal',
  0.45
);

const TARGET_CURVE = new THREE.CatmullRomCurve3(
  KEYFRAMES.map((k) => new THREE.Vector3(...k.target)),
  false,
  'centripetal',
  0.45
);

function sampleTimeMappedSpline(p) {
  const n = KEYFRAMES.length;
  if (p <= 0) return { u: 0, fov: KEYFRAMES[0].fov };
  if (p >= 1) return { u: 1, fov: KEYFRAMES[n - 1].fov };

  for (let i = 0; i < n - 1; i++) {
    const a = KEYFRAMES[i];
    const b = KEYFRAMES[i + 1];
    if (p >= a.t && p <= b.t) {
      const local = (p - a.t) / Math.max(0.0001, b.t - a.t);
      const u = (i + local) / (n - 1);
      const fov = THREE.MathUtils.lerp(a.fov, b.fov, local);
      return { u: clamp01(u), fov };
    }
  }
  return { u: 1, fov: 35 };
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);

export default function CameraController() {
  const { camera, size } = useThree();
  const pointerRef = useRef({ x: 0, y: 0 });
  const smoothPointerRef = useRef({ x: 0, y: 0 });
  const splinePosRef = useRef(new THREE.Vector3(4.38, 1.38, 4.98));
  const splineTargetRef = useRef(new THREE.Vector3(-0.62, 0.54, 0.08));
  const radialOffsetRef = useRef(new THREE.Vector3());
  const camForwardRef = useRef(new THREE.Vector3());
  const camRightRef = useRef(new THREE.Vector3());
  const camUpRef = useRef(new THREE.Vector3());
  const lookTargetRef = useRef(new THREE.Vector3(-0.62, 0.54, 0.08));
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!initializedRef.current) {
      camera.position.set(4.65, 1.44, 5.32);
      camera.lookAt(splineTargetRef.current);
      initializedRef.current = true;
    }

    const handlePointerMove = (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -((e.clientY / window.innerHeight) * 2 - 1);
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const handlePointerLeave = () => {
      pointerRef.current.x = 0;
      pointerRef.current.y = 0;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [camera]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollState.progress;

    const { u, fov: baseFov } = sampleTimeMappedSpline(p);
    POS_CURVE.getPoint(u, splinePosRef.current);
    TARGET_CURVE.getPoint(u, splineTargetRef.current);

    // Keep portrait mobile framing comfortable without cropping close-ups excessively
    const aspect = size.width / Math.max(1, size.height);
    if (aspect < 1.0) {
      const pullFactor = THREE.MathUtils.clamp(1.18 / Math.max(aspect, 0.52), 1.1, 1.55);
      radialOffsetRef.current
        .subVectors(splinePosRef.current, splineTargetRef.current)
        .multiplyScalar(pullFactor);
      splinePosRef.current.copy(splineTargetRef.current).add(radialOffsetRef.current);
    }

    const isMobile = size.width < 768;
    const parallaxScale = isMobile ? 0.35 : 1.0;

    smoothPointerRef.current.x = THREE.MathUtils.damp(
      smoothPointerRef.current.x,
      pointerRef.current.x * parallaxScale,
      2.6,
      dt
    );
    smoothPointerRef.current.y = THREE.MathUtils.damp(
      smoothPointerRef.current.y,
      pointerRef.current.y * parallaxScale,
      2.6,
      dt
    );

    const px = smoothPointerRef.current.x;
    const py = smoothPointerRef.current.y;

    camForwardRef.current
      .subVectors(splineTargetRef.current, splinePosRef.current)
      .normalize();
    camRightRef.current
      .crossVectors(camForwardRef.current, WORLD_UP)
      .normalize();
    camUpRef.current
      .crossVectors(camRightRef.current, camForwardRef.current)
      .normalize();

    // Scale parallax gently downward during extreme close-ups so camera never clips car body
    const distToTarget = splinePosRef.current.distanceTo(splineTargetRef.current);
    const closeScale = THREE.MathUtils.clamp((distToTarget - 0.8) / 4.2, 0.14, 1.0);
    const parallaxH = px * 0.46 * closeScale;
    const parallaxV = py * 0.20 * closeScale;

    // Subtle organic road camera vibration during Full Speed
    const fullSpeed = bandEnvelope(p, 0.935, 0.955, 0.98, 0.996);
    const speedShakeY = Math.sin(clock.getElapsedTime() * 19.0) * 0.008 * fullSpeed;
    const speedShakeX = Math.cos(clock.getElapsedTime() * 14.0) * 0.006 * fullSpeed;

    const desiredPosX =
      splinePosRef.current.x +
      camRightRef.current.x * (parallaxH + speedShakeX) +
      camUpRef.current.x * parallaxV;
    const desiredPosY = Math.max(
      0.19,
      splinePosRef.current.y +
        camRightRef.current.y * parallaxH +
        camUpRef.current.y * parallaxV +
        speedShakeY
    );
    const desiredPosZ =
      splinePosRef.current.z +
      camRightRef.current.z * parallaxH +
      camUpRef.current.z * parallaxV;

    camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPosX, 8.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPosY, 8.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPosZ, 8.5, dt);

    const desiredTargetX = splineTargetRef.current.x + camRightRef.current.x * (px * 0.08 * closeScale);
    const desiredTargetY = splineTargetRef.current.y + py * 0.04 * closeScale;
    const desiredTargetZ = splineTargetRef.current.z + camRightRef.current.z * (px * 0.08 * closeScale);

    lookTargetRef.current.x = THREE.MathUtils.damp(lookTargetRef.current.x, desiredTargetX, 9.0, dt);
    lookTargetRef.current.y = THREE.MathUtils.damp(lookTargetRef.current.y, desiredTargetY, 9.0, dt);
    lookTargetRef.current.z = THREE.MathUtils.damp(lookTargetRef.current.z, desiredTargetZ, 9.0, dt);

    if (Math.abs(camera.fov - baseFov) > 0.02) {
      camera.fov = THREE.MathUtils.damp(camera.fov, baseFov, 5.5, dt);
      camera.updateProjectionMatrix();
    }

    camera.lookAt(lookTargetRef.current);
  });

  return null;
}
