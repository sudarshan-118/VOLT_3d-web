import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { scrollState } from '../state/scrollState';

export default function Lights() {
  const keyLightRef = useRef();
  const rimLightRef = useRef();
  const topLightRef = useRef();
  const fillLightRef = useRef();
  const ambientRef = useRef();
  const revealSpotRef = useRef();
  const revealTargetRef = useRef();
  const streetSweepARef = useRef();
  const streetSweepBRef = useRef();
  const currentRimColorRef = useRef(new THREE.Color('#85c4ff'));
  const targetRimColorRef = useRef(new THREE.Color());

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    const birthScale = scrollState.vehicleEnvIntensity;
    const designFactor = scrollState.designHighlight;
    const energyFactor = scrollState.energyReveal;
    const cityBlackout = scrollState.cityBlackout;
    const cityRev = scrollState.cityReveal;
    const finaleDim = 1 - scrollState.finaleSilence;
    const darkMask = (1 - cityBlackout * 0.92) * finaleDim;

    if (ambientRef.current) {
      const targetAmb = (0.11 * birthScale + cityRev * 0.065) * darkMask;
      ambientRef.current.intensity = THREE.MathUtils.damp(
        ambientRef.current.intensity,
        targetAmb,
        5.5,
        dt
      );
    }

    if (keyLightRef.current) {
      const studioKey = 84 * birthScale - energyFactor * 24 - designFactor * 16;
      const nightKey = 38;
      const baseKey = THREE.MathUtils.lerp(studioKey, nightKey, cityRev) * darkMask;
      keyLightRef.current.intensity = THREE.MathUtils.damp(
        keyLightRef.current.intensity,
        Math.max(0, baseKey + Math.sin(t * 0.42) * 3.5 * birthScale),
        5.0,
        dt
      );
    }

    if (rimLightRef.current) {
      const studioRim = (92 + energyFactor * 34 + designFactor * 20) * birthScale;
      const baseRim = THREE.MathUtils.lerp(studioRim, 78, cityRev) * darkMask;
      rimLightRef.current.intensity = THREE.MathUtils.damp(
        rimLightRef.current.intensity,
        Math.max(0, baseRim + Math.cos(t * 0.35 + 1.1) * 6 * birthScale),
        5.0,
        dt
      );

      targetRimColorRef.current.set(energyFactor > 0.1 ? '#58c9ff' : '#96ccff');
      currentRimColorRef.current.lerp(targetRimColorRef.current, Math.min(1, dt * 4));
      rimLightRef.current.color.copy(currentRimColorRef.current);
    }

    if (topLightRef.current) {
      const baseTop =
        (44 * birthScale + energyFactor * 10) *
        (1 - cityRev * 0.35) *
        darkMask;
      topLightRef.current.intensity = THREE.MathUtils.damp(
        topLightRef.current.intensity,
        Math.max(0, baseTop + Math.sin(t * 0.28 + 2.0) * 2.5 * birthScale),
        5.0,
        dt
      );
    }

    if (fillLightRef.current) {
      const baseFill =
        (26 * birthScale + cityRev * 22 - designFactor * 8) *
        darkMask;
      fillLightRef.current.intensity = THREE.MathUtils.damp(
        fillLightRef.current.intensity,
        Math.max(0, baseFill),
        5.0,
        dt
      );
    }

    // Traveling focused highlight spotlight for Act 01 Silhouette Birth & Section 01 Design sweep
    if (revealSpotRef.current && revealTargetRef.current) {
      const zSweep = scrollState.revealSweepZ;
      revealSpotRef.current.position.set(2.35, 1.85, zSweep + 0.55);
      revealTargetRef.current.position.set(0.35, 0.58, zSweep);
      revealTargetRef.current.updateMatrixWorld();
      revealSpotRef.current.target = revealTargetRef.current;

      const sweepIntensity = scrollState.revealSpotIntensity * 68 * finaleDim;
      revealSpotRef.current.intensity = THREE.MathUtils.damp(
        revealSpotRef.current.intensity,
        sweepIntensity,
        6.5,
        dt
      );
    }

    // Passing Manhattan warm street-lamp highlights sweeping over body & glass
    const sweepStrength = cityRev * (1 - scrollState.finaleSilence);
    const z1 = ((((7.5 - scrollState.driveDistance + 15) % 30) + 30) % 30) - 15;
    const z2 = ((((22.5 - scrollState.driveDistance + 15) % 30) + 30) % 30) - 15;

    if (streetSweepARef.current) {
      streetSweepARef.current.position.z = z1;
      streetSweepARef.current.intensity = sweepStrength * 36;
    }
    if (streetSweepBRef.current) {
      streetSweepBRef.current.position.z = z2;
      streetSweepBRef.current.intensity = sweepStrength * 30;
    }
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0} color="#a9bddb" />

      <spotLight
        ref={keyLightRef}
        position={[4.6, 5.2, 4.4]}
        angle={0.48}
        penumbra={1}
        intensity={0}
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
        intensity={0}
        distance={18}
        decay={1.55}
        color="#ffffff"
      />

      <spotLight
        ref={rimLightRef}
        position={[-4.4, 3.4, -4.8]}
        angle={0.54}
        penumbra={0.95}
        intensity={0}
        distance={22}
        decay={1.4}
        color="#85c4ff"
      />

      <spotLight
        ref={fillLightRef}
        position={[4.4, 0.9, 2.2]}
        angle={0.62}
        penumbra={1}
        intensity={0}
        distance={14}
        decay={1.7}
        color="#9fb8db"
      />

      {/* Focused sculptural reveal light sweeping across hood -> glass -> wheel -> flank */}
      <object3D ref={revealTargetRef} position={[0.35, 0.58, 2.0]} />
      <spotLight
        ref={revealSpotRef}
        position={[2.35, 1.85, 2.5]}
        angle={0.28}
        penumbra={0.85}
        intensity={0}
        distance={12}
        decay={1.4}
        color="#dbe9ff"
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
