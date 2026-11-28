import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { bandEnvelope, scrollState, smoothstep } from '../state/scrollState';

/**
 * Subtle glowing energy field beneath the vehicle during Stage 04 (Power)
 * and Feature 07 (Underbody / Energy) during the Night Drive.
 */
export default function EnergyField() {
  const meshRef = useRef();
  const matRef = useRef();
  const lightRef = useRef();
  const intensityRef = useRef(0);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPower: { value: 0 },
    }),
    []
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollState.progress;

    const stage04Power = bandEnvelope(p, 0.125, 0.148, 0.172, 0.195);
    const feature07Underbody = bandEnvelope(p, 0.785, 0.808, 0.842, 0.865);
    const speedPulse = smoothstep(0.935, 0.96, p) * (1 - smoothstep(0.98, 1.0, p)) * 0.28;

    const targetPower = Math.max(stage04Power, feature07Underbody, speedPulse);

    intensityRef.current = THREE.MathUtils.damp(
      intensityRef.current,
      targetPower,
      5.5,
      dt
    );

    const active = intensityRef.current > 0.002;
    if (meshRef.current) {
      meshRef.current.visible = active;
    }
    if (matRef.current && active) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
      matRef.current.uniforms.uPower.value = intensityRef.current;
    }
    if (lightRef.current) {
      lightRef.current.intensity = intensityRef.current * 14.0;
    }
  });

  return (
    <group name="energy-field">
      <mesh
        ref={meshRef}
        position={[0, 0.016, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <planeGeometry args={[2.5, 4.1]} />
        <shaderMaterial
          ref={matRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={uniforms}
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform float uPower;
            varying vec2 vUv;

            void main() {
              vec2 c = (vUv - 0.5) * 2.0;
              vec2 footprint = vec2(c.x * 1.15, c.y * 0.92);
              float dist = length(footprint);
              float falloff = smoothstep(1.0, 0.08, dist);

              float cellGridX = smoothstep(0.94, 1.0, abs(cos(c.x * 3.14159 * 4.0)));
              float cellGridZ = smoothstep(0.93, 1.0, abs(cos(c.y * 3.14159 * 7.0)));
              float grid = (cellGridX + cellGridZ) * 0.24 * smoothstep(0.85, 0.2, dist);

              float pulse = 0.5 + 0.5 * sin(dist * 12.0 - uTime * 2.4);
              float core = exp(-dist * dist * 4.8);

              float alpha = (core * 0.55 + falloff * 0.18 + grid * (0.45 + 0.55 * pulse)) * uPower;
              alpha *= smoothstep(1.0, 0.65, dist);

              vec3 deepBlue = vec3(0.08, 0.38, 0.85);
              vec3 electricCyan = vec3(0.32, 0.82, 1.0);
              vec3 hotCore = vec3(0.82, 0.96, 1.0);

              vec3 color = mix(deepBlue, electricCyan, falloff);
              color = mix(color, hotCore, core * 0.65 + grid * 0.5);

              gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.85));
            }
          `}
        />
      </mesh>

      <pointLight
        ref={lightRef}
        position={[0, 0.18, 0]}
        intensity={0}
        distance={4.8}
        decay={2}
        color="#4cc2ff"
      />
    </group>
  );
}
