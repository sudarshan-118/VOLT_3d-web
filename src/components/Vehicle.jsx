import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import VehicleBody from './VehicleBody';
import Wheels from './Wheels';
import EnergyField from './EnergyField';
import AeroStreams from './AeroStreams';
import { bandEnvelope, scrollState } from '../state/scrollState';

export default function Vehicle() {
  const groupRef = useRef();

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollState.progress;

    // Phase 2 Stage 04 (Power) gentle levitation
    const powerLift = bandEnvelope(p, 0.125, 0.148, 0.172, 0.195) * 0.12;

    // Phase 2 Stage 05 (Motion) forward surge
    const phase2Surge = bandEnvelope(p, 0.175, 0.198, 0.218, 0.238) * 0.28;

    // Phase 3 Feature 06 (Rear Light Bar) & Full Speed acceleration surge
    const rearAccelSurge = bandEnvelope(p, 0.745, 0.77, 0.79, 0.82) * 0.35;
    const fullSpeedSurge = bandEnvelope(p, 0.935, 0.958, 0.978, 0.996) * 0.42;

    const isDriving = scrollState.cityReveal > 0.05;
    const speedNorm = THREE.MathUtils.clamp(Math.abs(scrollState.driveSpeed) / 45, 0, 1);

    // Subtle suspension breathing while cruising at night; planted aerodynamic squat at speed
    const idleBreath = Math.sin(t * 0.65) * 0.0045 * (1 - isDriving * 0.5);
    const roadMicroHeave = Math.sin(t * 6.5) * 0.0025 * speedNorm;

    const targetY = idleBreath + roadMicroHeave + powerLift;
    const targetZ = phase2Surge + rearAccelSurge + fullSpeedSurge;

    const baseIdleYaw = Math.sin(t * 0.24) * 0.014 * (1 - isDriving);
    const targetPitch =
      Math.sin(t * 0.45 + 0.6) * 0.0018 - (phase2Surge + rearAccelSurge + fullSpeedSurge) * 0.018;
    const targetRoll = Math.cos(t * 0.38) * 0.0015 * (1 - isDriving * 0.5);

    groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, targetY, 5.2, dt);
    groupRef.current.position.z = THREE.MathUtils.damp(groupRef.current.position.z, targetZ, 4.5, dt);
    groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, baseIdleYaw, 4.5, dt);
    groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, targetPitch, 5.0, dt);
    groupRef.current.rotation.z = THREE.MathUtils.damp(groupRef.current.rotation.z, targetRoll, 5.0, dt);
  });

  return (
    <group>
      <group ref={groupRef} position={[0, 0, 0]}>
        <VehicleBody />
        <Wheels />
        <AeroStreams />
      </group>
      <EnergyField />
    </group>
  );
}
