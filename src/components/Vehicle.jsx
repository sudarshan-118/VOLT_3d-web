import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import VOLTVehicle from './VOLTVehicle';
import EnergyField from './EnergyField';
import AeroStreams from './AeroStreams';
import { bandEnvelope, scrollState } from '../state/scrollState';

/**
 * Lightweight analytical soft chassis/tire contact occlusion plane.
 * Replaces multi-pass per-frame ContactShadows blur RTT with 1 draw call.
 */
function ContactShadowDecal() {
  const matRef = useRef();
  const uniforms = useMemo(() => ({ uOpacity: { value: 0 } }), []);

  useFrame(() => {
    if (!matRef.current) return;
    const rev = scrollState.warmupActive ? 0 : scrollState.wheelReveal * (1 - scrollState.finaleSilence);
    matRef.current.uniforms.uOpacity.value = rev * 0.82;
  });

  return (
    <mesh position={[0, 0.0025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[2.55, 5.15]} />
      <shaderMaterial
        ref={matRef}
        transparent
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            vec2 c = (vUv - 0.5) * 2.0;
            // Chassis underbody core shadow
            float bodyShadow = exp(-(c.x * c.x * 2.4 + c.y * c.y * 1.45));
            // Tightened wheel contact patches
            float tireX = abs(c.x) - 0.66;
            float tireZ = abs(c.y) - 0.56;
            float wheelPatch = exp(-(tireX * tireX * 26.0 + tireZ * tireZ * 28.0)) * 0.55;
            float mask = clamp(bodyShadow * 0.72 + wheelPatch, 0.0, 1.0) * smoothstep(1.0, 0.68, length(c));
            gl_FragColor = vec4(0.0, 0.01, 0.02, mask * uOpacity);
          }
        `}
      />
    </mesh>
  );
}

export default function Vehicle() {
  const groupRef = useRef();

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;

    // During boot warm-up (frames 0..3 behind .warmup-curtain), render full-scale at origin
    // so main camera, shadow map, and reflector mirror all rasterize and compile shaders on load.
    if (scrollState.warmupActive) {
      groupRef.current.visible = true;
      groupRef.current.scale.setScalar(1);
      groupRef.current.position.set(0, 0, 0);
      return;
    }

    groupRef.current.visible = scrollState.vehicleActive;
    if (!scrollState.vehicleActive) return;

    groupRef.current.scale.setScalar(1);
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollState.progress;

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

    groupRef.current.position.x = 0;
    groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, targetY, 5.2, dt);
    groupRef.current.position.z = THREE.MathUtils.damp(groupRef.current.position.z, targetZ, 4.5, dt);
    groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, baseIdleYaw, 4.5, dt);
    groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, targetPitch, 5.0, dt);
    groupRef.current.rotation.z = THREE.MathUtils.damp(groupRef.current.rotation.z, targetRoll, 5.0, dt);
  });

  return (
    <group>
      <group ref={groupRef} position={[0, 0, 0]}>
        <VOLTVehicle />
        <AeroStreams />
        <ContactShadowDecal />
      </group>
      <EnergyField />
    </group>
  );
}
