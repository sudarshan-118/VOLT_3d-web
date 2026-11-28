import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { bandEnvelope, scrollState, smoothstep } from '../state/scrollState';

export default function Lights() {
  const keyLightRef = useRef();
  const rimLightRef = useRef();
  const topLightRef = useRef();
  const fillLightRef = useRef();
  const ambientRef = useRef();
  const streetSweepARef = useRef();
  const streetSweepBRef = useRef();
  const currentRimColorRef = useRef(new THREE.Color('#85c4ff'));
  const targetRimColorRef = useRef(new THREE.Color());

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const p = scrollState.progress;
    const dt = Math.min(delta, 0.05);

    const perfFactor = bandEnvelope(p, 0.072, 0.095, 0.118, 0.14);
    const powerFactor = bandEnvelope(p, 0.125, 0.148, 0.172, 0.195);
    const motionFactor = bandEnvelope(p, 0.175, 0.198, 0.218, 0.238);

    // Stage 07 Night Transition blackout before city lights reveal
    const nightSilence = bandEnvelope(p, 0.25, 0.278, 0.305, 0.33);
    const cityRev = scrollState.cityReveal;
    const finalFade = smoothstep(0.975, 1.0, p);

    if (ambientRef.current) {
      const targetAmb = (0.055 * (1 - nightSilence * 0.85) + cityRev * 0.03) * (1 - finalFade * 0.65);
      ambientRef.current.intensity = THREE.MathUtils.damp(
        ambientRef.current.intensity,
        targetAmb,
        5.0,
        dt
      );
    }

    if (keyLightRef.current) {
      const studioKey = 78 - powerFactor * 24 + motionFactor * 10;
      const nightKey = 24;
      const baseKey =
        THREE.MathUtils.lerp(studioKey, nightKey, cityRev) *
        (1 - nightSilence * 0.92) *
        (1 - finalFade * 0.6);
      keyLightRef.current.intensity = THREE.MathUtils.damp(
        keyLightRef.current.intensity,
        baseKey + Math.sin(t * 0.42) * 4,
        4.8,
        dt
      );
    }

    if (rimLightRef.current) {
      const studioRim = 92 + perfFactor * 16 + powerFactor * 36 + motionFactor * 32;
      const baseRim =
        THREE.MathUtils.lerp(studioRim, 64, cityRev) *
        (1 - nightSilence * 0.82) *
        (1 - finalFade * 0.55);
      rimLightRef.current.intensity = THREE.MathUtils.damp(
        rimLightRef.current.intensity,
        baseRim + Math.cos(t * 0.35 + 1.1) * 7,
        4.8,
        dt
      );

      targetRimColorRef.current.set(powerFactor > 0.05 ? '#4cc2ff' : '#85c4ff');
      currentRimColorRef.current.lerp(targetRimColorRef.current, Math.min(1, dt * 4));
      rimLightRef.current.color.copy(currentRimColorRef.current);
    }

    if (topLightRef.current) {
      const baseTop =
        (42 + powerFactor * 12 - motionFactor * 8) *
        (1 - nightSilence * 0.9) *
        (1 - cityRev * 0.45) *
        (1 - finalFade * 0.6);
      topLightRef.current.intensity = THREE.MathUtils.damp(
        topLightRef.current.intensity,
        baseTop + Math.sin(t * 0.28 + 2.0) * 3,
        4.8,
        dt
      );
    }

    if (fillLightRef.current) {
      const baseFill =
        (16 + perfFactor * 12 + motionFactor * 8 + cityRev * 10) *
        (1 - nightSilence * 0.9) *
        (1 - finalFade * 0.6);
      fillLightRef.current.intensity = THREE.MathUtils.damp(
        fillLightRef.current.intensity,
        Math.max(0.5, baseFill),
        4.8,
        dt
      );
    }

    // Passing Manhattan warm sodium/amber street-lamp highlights sweeping across car body & glass
    const sweepStrength = cityRev * (1 - finalFade * 0.75);
    const z1 = ((((7.5 - scrollState.driveDistance + 15) % 30) + 30) % 30) - 15;
    const z2 = ((((22.5 - scrollState.driveDistance + 15) % 30) + 30) % 30) - 15;

    if (streetSweepARef.current) {
      streetSweepARef.current.position.z = z1;
      streetSweepARef.current.intensity = sweepStrength * 34;
    }
    if (streetSweepBRef.current) {
      streetSweepBRef.current.position.z = z2;
      streetSweepBRef.current.intensity = sweepStrength * 28;
    }
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.055} color="#a9bddb" />

      <spotLight
        ref={keyLightRef}
        position={[4.6, 5.2, 4.4]}
        angle={0.48}
        penumbra={1}
        intensity={78}
        distance={24}
        decay={1.5}
        color="#f2f6ff"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0002}
      />

      <spotLight
        ref={topLightRef}
        position={[0.2, 6.2, 0.3]}
        angle={0.44}
        penumbra={1}
        intensity={42}
        distance={18}
        decay={1.55}
        color="#ffffff"
      />

      <spotLight
        ref={rimLightRef}
        position={[-4.4, 3.4, -4.8]}
        angle={0.54}
        penumbra={0.95}
        intensity={92}
        distance={22}
        decay={1.4}
        color="#85c4ff"
      />

      <spotLight
        position={[4.8, 2.1, -3.4]}
        angle={0.44}
        penumbra={1}
        intensity={36}
        distance={18}
        decay={1.5}
        color="#a4ceff"
      />

      <spotLight
        ref={fillLightRef}
        position={[4.4, 0.9, 2.2]}
        angle={0.62}
        penumbra={1}
        intensity={16}
        distance={14}
        decay={1.7}
        color="#9fb8db"
      />

      {/* Warm Manhattan street-lamp lights passing overhead as VOLT drives */}
      <pointLight
        ref={streetSweepARef}
        position={[5.8, 4.8, 0]}
        intensity={0}
        distance={18}
        decay={1.6}
        color="#ffbe73"
      />
      <pointLight
        ref={streetSweepBRef}
        position={[-5.8, 4.8, 0]}
        intensity={0}
        distance={18}
        decay={1.6}
        color="#ffd29d"
      />
    </>
  );
}
