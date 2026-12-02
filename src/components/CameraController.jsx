import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { bandEnvelope, clamp01, scrollState } from '../state/scrollState';

/**
 * Narrative Camera Keyframes featuring intentional HOLD/READ plateaus
 * inside each informational section so composition stays anchored while
 * content and micro-animations unfold cleanly.
 */
const KEYFRAMES = [
  // ACT 00 — Brand Void & Immediate Letter-to-Form Emergence
  { t: 0.000, pos: [0.0, 1.35, 7.4], target: [0.0, 0.65, 0.0], fov: 34 },
  { t: 0.020, pos: [1.55, 1.22, 6.4], target: [0.0, 0.58, 0.3], fov: 34 },
  { t: 0.042, pos: [3.65, 1.08, 4.65], target: [0.10, 0.52, 1.15], fov: 33 },

  // ACT 01 — Progressive Silhouette Birth
  { t: 0.064, pos: [2.25, 0.88, 3.65], target: [0.15, 0.52, 1.45], fov: 32 },
  { t: 0.090, pos: [4.35, 1.06, 2.45], target: [0.08, 0.54, 0.25], fov: 34 },

  // ACT 01 — Full Hero Moment (Pinned Dwell)
  { t: 0.125, pos: [4.48, 1.40, 5.05], target: [-0.58, 0.54, 0.08], fov: 34 },
  { t: 0.238, pos: [4.40, 1.38, 4.98], target: [-0.56, 0.54, 0.08], fov: 34 },

  // SECTION 01 — DESIGN (Enter -> Reveal -> Read Hold -> Transition)
  { t: 0.264, pos: [5.18, 1.16, 2.05], target: [0.0, 0.58, 0.16], fov: 34 },
  { t: 0.282, pos: [5.02, 1.12, 1.42], target: [0.02, 0.58, 0.10], fov: 34 },
  { t: 0.302, pos: [4.94, 1.10, 1.08], target: [0.02, 0.58, 0.06], fov: 34 },

  // SECTION 02 — AERODYNAMICS (Low side/front sweep + Airflow)
  { t: 0.328, pos: [3.48, 0.78, 1.32], target: [0.12, 0.62, 0.28], fov: 35 },
  { t: 0.344, pos: [3.26, 0.75, 0.45], target: [0.10, 0.62, 0.05], fov: 35 },
  { t: 0.364, pos: [3.22, 0.76, -0.25], target: [0.10, 0.60, -0.15], fov: 35 },

  // SECTION 03 — PERFORMANCE (Tight Wheel / Brake / Suspension Hold)
  { t: 0.392, pos: [1.86, 0.38, 1.72], target: [0.84, 0.36, 1.44], fov: 30 },
  { t: 0.412, pos: [1.74, 0.36, 1.56], target: [0.84, 0.36, 1.43], fov: 30 },
  { t: 0.428, pos: [1.76, 0.37, 1.40], target: [0.84, 0.36, 1.44], fov: 30 },

  // SECTION 04 — LIGHT (Extreme Matrix LED Close-Up Hold)
  { t: 0.454, pos: [1.38, 0.56, 3.06], target: [0.54, 0.46, 2.30], fov: 30 },
  { t: 0.476, pos: [1.30, 0.54, 3.12], target: [0.52, 0.46, 2.32], fov: 30 },
  { t: 0.492, pos: [1.34, 0.55, 3.08], target: [0.50, 0.46, 2.32], fov: 30 },

  // SECTION 05 — CABIN (Close Canopy Glass & Interior Illumination Hold)
  { t: 0.518, pos: [1.56, 1.34, 1.42], target: [0.06, 0.96, 0.02], fov: 31 },
  { t: 0.538, pos: [1.42, 1.30, 1.32], target: [0.06, 0.94, -0.04], fov: 31 },
  { t: 0.554, pos: [1.48, 1.28, 1.18], target: [0.05, 0.93, -0.08], fov: 32 },

  // SECTION 06 — ENERGY (Underbody Drop + 800V Core Hold)
  { t: 0.580, pos: [2.92, 0.52, 0.68], target: [0.0, 0.24, -0.05], fov: 35 },
  { t: 0.598, pos: [2.86, 0.48, 0.05], target: [0.0, 0.24, -0.10], fov: 35 },
  { t: 0.614, pos: [2.84, 0.47, -0.50], target: [0.0, 0.24, -0.15], fov: 35 },

  // SECTION 07 — SIGNATURE (Rear 14-Segment OLED Bar Hold)
  { t: 0.640, pos: [0.88, 0.82, -3.48], target: [0.0, 0.77, -2.45], fov: 31 },
  { t: 0.658, pos: [0.52, 0.81, -3.34], target: [0.0, 0.77, -2.46], fov: 30 },
  { t: 0.674, pos: [0.65, 0.82, -3.42], target: [0.0, 0.77, -2.46], fov: 31 },

  // ACT 04 — CITY TRANSITION ("THE CITY IS WAITING." -> Ignition & Roll)
  { t: 0.696, pos: [4.65, 1.42, -5.85], target: [0.0, 0.58, 0.0], fov: 34 },
  { t: 0.728, pos: [3.15, 1.36, -6.55], target: [0.0, 0.68, 2.2], fov: 36 },

  // ACT 04 — NIGHT DRIVE ROLLING FEATURE REPRISES
  { t: 0.768, pos: [2.32, 0.72, 2.76], target: [0.42, 0.46, 2.34], fov: 32 },
  { t: 0.794, pos: [3.16, 0.78, -0.10], target: [0.10, 0.62, 0.05], fov: 35 },
  { t: 0.824, pos: [1.88, 0.42, 1.48], target: [0.84, 0.36, 1.44], fov: 31 },
  { t: 0.845, pos: [2.15, 0.94, 0.45], target: [0.34, 0.78, -0.05], fov: 33 },
  { t: 0.862, pos: [1.35, 0.74, -3.55], target: [0.0, 0.64, -2.2], fov: 33 },

  // ACT 05 — FULL REVEAL -> MANHATTAN CANYON -> FULL SPEED -> FINALE
  { t: 0.884, pos: [4.55, 1.82, -7.70], target: [0.0, 0.85, 4.50], fov: 36 },
  { t: 0.908, pos: [0.22, 9.65, -14.2], target: [0.0, 2.15, 16.0], fov: 40 },
  { t: 0.944, pos: [1.96, 0.92, -5.08], target: [0.0, 0.68, 4.50], fov: 42 },
  { t: 0.974, pos: [1.30, 2.75, -8.85], target: [0.0, 0.95, 12.0], fov: 37 },
  { t: 1.000, pos: [1.55, 4.05, -12.6], target: [0.0, 1.25, 18.0], fov: 34 },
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
  return { u: 1, fov: 34 };
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);

export default function CameraController() {
  const { camera, size } = useThree();
  const pointerRef = useRef({ x: 0, y: 0 });
  const smoothPointerRef = useRef({ x: 0, y: 0 });
  const splinePosRef = useRef(new THREE.Vector3(0.0, 1.35, 7.4));
  const splineTargetRef = useRef(new THREE.Vector3(0.0, 0.65, 0.0));
  const radialOffsetRef = useRef(new THREE.Vector3());
  const camForwardRef = useRef(new THREE.Vector3());
  const camRightRef = useRef(new THREE.Vector3());
  const camUpRef = useRef(new THREE.Vector3());
  const lookTargetRef = useRef(new THREE.Vector3(0.0, 0.65, 0.0));
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!initializedRef.current) {
      camera.position.set(0.0, 1.35, 7.4);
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

    // Pull camera cleanly outward, widen vertical FOV, and shift subject vertically on portrait viewports
    const aspect = size.width / Math.max(1, size.height);
    const narrow = aspect < 1.0 ? THREE.MathUtils.clamp((1.0 - aspect) / 0.56, 0, 1) : 0;
    if (aspect < 1.0) {
      const pullFactor = THREE.MathUtils.clamp(1.26 / Math.max(aspect, 0.48), 1.15, 1.88);
      radialOffsetRef.current
        .subVectors(splinePosRef.current, splineTargetRef.current)
        .multiplyScalar(pullFactor);
      splinePosRef.current.copy(splineTargetRef.current).add(radialOffsetRef.current);

      // Push car into clear viewport half opposite editorial HUD copy on tall phone screens
      const upperTextZones =
        bandEnvelope(p, 0.245, 0.265, 0.680, 0.705) +
        bandEnvelope(p, 0.745, 0.765, 0.945, 0.968);
      const lowerHeroZone = bandEnvelope(p, 0.115, 0.140, 0.220, 0.248);
      splineTargetRef.current.y += (upperTextZones * 0.36 - lowerHeroZone * 0.22) * narrow;
      splinePosRef.current.y += upperTextZones * 0.14 * narrow;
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

    // Scale parallax gently down on extreme close-ups so camera never clips geometry
    const distToTarget = splinePosRef.current.distanceTo(splineTargetRef.current);
    const closeScale = THREE.MathUtils.clamp((distToTarget - 0.8) / 4.2, 0.14, 1.0);
    const parallaxH = px * 0.44 * closeScale;
    const parallaxV = py * 0.18 * closeScale;

    // Subtle speed vibration during Act 05 Full Speed chase
    const fullSpeed = bandEnvelope(p, 0.924, 0.940, 0.958, 0.968);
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

    const desiredTargetX =
      splineTargetRef.current.x + camRightRef.current.x * (px * 0.075 * closeScale);
    const desiredTargetY = splineTargetRef.current.y + py * 0.038 * closeScale;
    const desiredTargetZ =
      splineTargetRef.current.z + camRightRef.current.z * (px * 0.075 * closeScale);

    lookTargetRef.current.x = THREE.MathUtils.damp(lookTargetRef.current.x, desiredTargetX, 9.0, dt);
    lookTargetRef.current.y = THREE.MathUtils.damp(lookTargetRef.current.y, desiredTargetY, 9.0, dt);
    lookTargetRef.current.z = THREE.MathUtils.damp(lookTargetRef.current.z, desiredTargetZ, 9.0, dt);

    const finalFov = aspect < 1.0 ? Math.min(54, baseFov + 11.5 * narrow) : baseFov;
    if (Math.abs(camera.fov - finalFov) > 0.02) {
      camera.fov = THREE.MathUtils.damp(camera.fov, finalFov, 5.5, dt);
      camera.updateProjectionMatrix();
    }

    camera.lookAt(lookTargetRef.current);
  });

  return null;
}
