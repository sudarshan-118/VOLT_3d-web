import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { scrollState } from '../state/scrollState';

/**
 * Restrained cyan/white 800V energy visualization beneath the floorpan,
 * pre-warmed at boot and animated without dynamic light overhead.
 */
export default function EnergyField() {
  const meshRef = useRef();
  const matRef = useRef();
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
    const isWarm = scrollState.warmupActive;
    const targetPower = isWarm ? 0.04 : scrollState.energyReveal;

    intensityRef.current = isWarm
      ? 0.04
      : THREE.MathUtils.damp(intensityRef.current, targetPower, 5.5, dt);

    const active = isWarm || intensityRef.current > 0.002;
    if (meshRef.current) {
      meshRef.current.visible = active;
    }
    if (matRef.current && active) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
      matRef.current.uniforms.uPower.value = intensityRef.current;
    }
  });

  return (
    <group name="energy-field">
      <mesh
        ref={meshRef}
        position={[0, 0.016, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        frustumCulled={false}
      >
        <planeGeometry args={[2.45, 4.15]} />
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
              float grid = (cellGridX + cellGridZ) * 0.22 * smoothstep(0.85, 0.2, dist);

              float flowWave = 0.5 + 0.5 * sin(c.y * 9.5 + uTime * 2.8);
              float core = exp(-dist * dist * 4.6);

              float alpha = (core * 0.48 + falloff * 0.16 + grid * (0.35 + 0.65 * flowWave)) * uPower;
              alpha *= smoothstep(1.0, 0.65, dist);

              vec3 deepSteelBlue = vec3(0.10, 0.42, 0.84);
              vec3 refinedCyan = vec3(0.38, 0.82, 0.98);
              vec3 pureWhite = vec3(0.88, 0.96, 1.0);

              vec3 color = mix(deepSteelBlue, refinedCyan, falloff);
              color = mix(color, pureWhite, core * 0.52 + grid * flowWave * 0.45);

              gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.78));
            }
          `}
        />
      </mesh>
    </group>
  );
}
