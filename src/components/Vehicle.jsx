import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import VOLTVehicle from './VOLTVehicle';
import EnergyField from './EnergyField';
import AeroStreams from './AeroStreams';
import { bandEnvelope, scrollState } from '../state/scrollState';

export default function Vehicle() {
  const groupRef = useRef();

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;
    groupRef.current.visible = scrollState.vehicleActive;
    if (!scrollState.vehicleActive) return;

    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollState.progress;

    // Gentle sculptural breath / lift during Energy & Night surges
    const energyLift = bandEnvelope(p, 0.572, 0.592, 0.612, 0.624) * 0.06;
    const aeroSquat = bandEnvelope(p, 0.326, 0.344, 0.365, 0.376) * -0.015;
    const rearAccelSurge = bandEnvelope(p, 0.850, 0.862, 0.874, 0.884) * 0.35;
    const fullSpeedSurge = bandEnvelope(p, 0.924, 0.938, 0.958, 0.968) * 0.44;
    const finaleDriftForward = scrollState.finaleSilence * 13.5;

    const isDriving = scrollState.cityReveal > 0.05;
    const speedNorm = THREE.MathUtils.clamp(Math.abs(scrollState.driveSpeed) / 45, 0, 1);

    const idleBreath = Math.sin(t * 0.65) * 0.004 * (1 - isDriving * 0.5);
    const roadMicroHeave = Math.sin(t * 6.5) * 0.0025 * speedNorm;

    const targetY = idleBreath + roadMicroHeave + energyLift + aeroSquat;
    const targetZ = rearAccelSurge + fullSpeedSurge + finaleDriftForward;

    const baseIdleYaw = Math.sin(t * 0.24) * 0.012 * (1 - isDriving);
    const targetPitch =
      Math.sin(t * 0.45 + 0.6) * 0.0016 - (rearAccelSurge + fullSpeedSurge) * 0.018;
    const targetRoll = Math.cos(t * 0.38) * 0.0014 * (1 - isDriving * 0.5);

    groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, targetY, 5.2, dt);
    groupRef.current.position.z = THREE.MathUtils.damp(groupRef.current.position.z, targetZ, 4.5, dt);
    groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, baseIdleYaw, 4.5, dt);
    groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, targetPitch, 5.0, dt);
    groupRef.current.rotation.z = THREE.MathUtils.damp(groupRef.current.rotation.z, targetRoll, 5.0, dt);
  });

  return (
    <group>
      <group ref={groupRef} position={[0, 0, 0]} visible={false}>
        <VOLTVehicle />
        <AeroStreams />
      </group>
      <EnergyField />
    </group>
  );
}
