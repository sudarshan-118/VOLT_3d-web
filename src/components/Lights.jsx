import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { scrollState } from '../state/scrollState';

export default function Lights() {
  const { size } = useThree();
  const shadowSize = size.width <= 768 ? 512 : 1024;
  const keyLightRef = useRef();
  const rimLightRef = useRef();
  const topLightRef = useRef();
  const fillLightRef = useRef();
  const ambientRef = useRef();
  const revealSpotRef = useRef();
  const revealTargetRef = useRef();
  const streetSweepARef = useRef();
  const streetSweepBRef = useRef();
  const currentRimColorRef = useRef(new THREE.Color('#9ad0ff'));
  const targetRimColorRef = useRef(new THREE.Color());

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    const isWarm = scrollState.warmupActive;
    const bodyRev = isWarm ? 1 : scrollState.bodyMetalReveal;
    const rimRev = isWarm ? 1 : scrollState.silhouetteRimReveal;
    const wheelRev = isWarm ? 1 : scrollState.wheelReveal;
    const fullRev = isWarm ? 1 : scrollState.vehicleEnvIntensity;

    const designFactor = scrollState.designHighlight;
    const energyFactor = scrollState.energyReveal;
    const cityBlackout = scrollState.cityBlackout;
    const cityRev = scrollState.cityReveal;
    const finaleDim = 1 - scrollState.finaleSilence;
    const darkMask = (1 - cityBlackout * 0.92) * finaleDim;

    if (ambientRef.current) {
      const targetAmb = (0.14 * fullRev + cityRev * 0.08) * darkMask;
      ambientRef.current.intensity = THREE.MathUtils.damp(
        ambientRef.current.intensity,
        targetAmb,
        5.5,
        dt
      );
    }

    if (keyLightRef.current) {
      // Layer 4 body metal swell -> studio key
      const studioKey = 92 * bodyRev - energyFactor * 24 - designFactor * 14;
      const nightKey = 42;
      const baseKey = THREE.MathUtils.lerp(studioKey, nightKey, cityRev) * darkMask;
      keyLightRef.current.intensity = THREE.MathUtils.damp(
        keyLightRef.current.intensity,
        Math.max(0, baseKey + Math.sin(t * 0.42) * 3.5 * bodyRev),
        5.0,
        dt
      );
    }

    if (rimLightRef.current) {
      // Layer 3 silhouette rim outlines roof, windshield & shoulder before full body swell
      const studioRim = (108 + energyFactor * 34 + designFactor * 20) * rimRev;
      const baseRim = THREE.MathUtils.lerp(studioRim, 88, cityRev) * darkMask;
      rimLightRef.current.intensity = THREE.MathUtils.damp(
        rimLightRef.current.intensity,
        Math.max(0, baseRim + Math.cos(t * 0.35 + 1.1) * 6 * rimRev),
        5.0,
        dt
      );

      targetRimColorRef.current.set(energyFactor > 0.1 ? '#64ceff' : '#9ad0ff');
      currentRimColorRef.current.lerp(targetRimColorRef.current, Math.min(1, dt * 4));
      rimLightRef.current.color.copy(currentRimColorRef.current);
    }

    if (topLightRef.current) {
      const baseTop =
        (50 * Math.max(bodyRev * 0.65, fullRev) + energyFactor * 10) *
        (1 - cityRev * 0.32) *
        darkMask;
      topLightRef.current.intensity = THREE.MathUtils.damp(
        topLightRef.current.intensity,
        Math.max(0, baseTop + Math.sin(t * 0.28 + 2.0) * 2.5 * fullRev),
        5.0,
        dt
      );
    }

    if (fillLightRef.current) {
      // Layer 6 lower lateral fill reveals turbine wheels, calipers & rocker creases
      const baseFill = (32 * wheelRev + cityRev * 26 - designFactor * 6) * darkMask;
      fillLightRef.current.intensity = THREE.MathUtils.damp(
        fillLightRef.current.intensity,
        Math.max(0, baseFill),
        5.0,
        dt
      );
    }

    // Layer 1 Traveling Specular Sweep Highlight (glides through empty space -> body surfaces)
    if (revealSpotRef.current && revealTargetRef.current) {
      const zSweep = scrollState.revealSweepZ;
      revealSpotRef.current.position.set(2.35, 1.85, zSweep + 0.55);
      revealTargetRef.current.position.set(0.35, 0.58, zSweep);
      revealTargetRef.current.updateMatrixWorld();
      revealSpotRef.current.target = revealTargetRef.current;

      const sweepIntensity = (isWarm ? 0 : scrollState.revealSpotIntensity * 74) * finaleDim;
      revealSpotRef.current.intensity = THREE.MathUtils.damp(
        revealSpotRef.current.intensity,
        sweepIntensity,
        6.5,
        dt
      );
    }

    // Passing Manhattan warm street-lamp highlights sweeping over metallic paint & glass
    const sweepStrength = cityRev * (1 - scrollState.finaleSilence);
    const z1 = ((((7.5 - scrollState.driveDistance + 15) % 30) + 30) % 30) - 15;
    const z2 = ((((22.5 - scrollState.driveDistance + 15) % 30) + 30) % 30) - 15;

    if (streetSweepARef.current) {
      streetSweepARef.current.position.z = z1;
      streetSweepARef.current.intensity = sweepStrength * 38;
    }
    if (streetSweepBRef.current) {
      streetSweepBRef.current.position.z = z2;
      streetSweepBRef.current.intensity = sweepStrength * 32;
    }
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0} color="#adc3e6" />

      {/* Primary Key Shadow Light (only single castShadow light for sharp speed) */}
      <spotLight
        ref={keyLightRef}
        position={[4.6, 5.2, 4.4]}
        angle={0.48}
        penumbra={1}
        intensity={0}
        distance={24}
        decay={1.5}
        color="#f4f8ff"
        castShadow
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-bias={-0.0002}
      />

      {/* Overhead Soft Sculptural Canopy Light */}
      <spotLight
        ref={topLightRef}
        position={[0.2, 6.2, 0.3]}
        angle={0.44}
        penumbra={1}
        intensity={0}
        distance={18}
        decay={1.55}
        color="#ffffff"
      />

      {/* Cool Architectural Rim Light outlining roof, windshield, shoulder & haunch */}
      <spotLight
        ref={rimLightRef}
        position={[-4.2, 3.2, -4.6]}
        angle={0.54}
        penumbra={0.95}
        intensity={0}
        distance={22}
        decay={1.4}
        color="#9ad0ff"
      />

      {/* Low Lateral Fill Light illuminating wheels, calipers & rocker skirts */}
      <spotLight
        ref={fillLightRef}
        position={[4.5, 0.95, 2.2]}
        angle={0.62}
        penumbra={1}
        intensity={0}
        distance={14}
        decay={1.65}
        color="#b0c7e8"
      />

      {/* Focused Specular Sweep Spotlight for Layer 1 Reflection -> Birth -> Design */}
      <object3D ref={revealTargetRef} position={[0.35, 0.58, 2.0]} />
      <spotLight
        ref={revealSpotRef}
        position={[2.35, 1.85, 2.5]}
        angle={0.28}
        penumbra={0.85}
        intensity={0}
        distance={12}
        decay={1.4}
        color="#e4f0ff"
      />

      {/* Warm Manhattan street-lamp lights passing overhead */}
      <pointLight
        ref={streetSweepARef}
        position={[5.8, 4.8, 0]}
        intensity={0}
        distance={18}
        decay={1.6}
        color="#ffc178"
      />
      <pointLight
        ref={streetSweepBRef}
        position={[-5.8, 4.8, 0]}
        intensity={0}
        distance={18}
        decay={1.6}
        color="#ffd4a0"
      />
    </>
  );
}
