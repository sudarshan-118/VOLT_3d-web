import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { bandEnvelope, scrollState } from '../state/scrollState';

/**
 * Procedural laminar aerodynamic airflow ribbons curving around VOLT's nose,
 * fenders, glass canopy, and side flanks during Feature 02 (AERODYNAMICS).
 */
export default function AeroStreams() {
  const groupRef = useRef();
  const matRef = useRef();
  const revealRef = useRef(0);

  const { tubes, uniforms } = useMemo(() => {
    const paths = [
      // Center hood -> windshield -> roof -> fastback tail
      [
        [0.0, 0.42, 2.75],
        [0.0, 0.56, 2.15],
        [0.0, 0.82, 1.05],
        [0.0, 1.33, 0.05],
        [0.0, 1.24, -1.05],
        [0.0, 0.96, -2.25],
        [0.0, 0.92, -3.1],
      ],
      // Left & right hood crease -> A-pillar -> rear deck
      ...[1, -1].map((s) => [
        [s * 0.44, 0.40, 2.65],
        [s * 0.58, 0.64, 1.95],
        [s * 0.72, 0.94, 0.75],
        [s * 0.68, 1.26, -0.25],
        [s * 0.76, 1.06, -1.45],
        [s * 0.74, 0.90, -2.85],
      ]),
      // Left & right fender arch -> upper beltline shoulder -> rear haunch
      ...[1, -1].map((s) => [
        [s * 0.72, 0.36, 2.35],
        [s * 1.04, 0.68, 1.48],
        [s * 1.00, 0.83, 0.25],
        [s * 1.08, 0.92, -1.25],
        [s * 0.96, 0.84, -2.75],
      ]),
      // Left & right lower aero splitter -> side rocker sill -> rear diffuser wake
      ...[1, -1].map((s) => [
        [s * 0.65, 0.16, 2.48],
        [s * 1.04, 0.20, 1.35],
        [s * 0.99, 0.22, 0.0],
        [s * 1.06, 0.26, -1.35],
        [s * 0.88, 0.28, -2.85],
      ]),
    ];

    const geos = paths.map((pts) => {
      const curve = new THREE.CatmullRomCurve3(
        pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))
      );
      return new THREE.TubeGeometry(curve, 56, 0.0085, 6, false);
    });

    return {
      tubes: geos,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 },
        uSpeed: { value: 1 },
      },
    };
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollState.progress;
    const target = bandEnvelope(p, 0.405, 0.428, 0.468, 0.492);
    revealRef.current = THREE.MathUtils.damp(revealRef.current, target, 5.5, dt);

    const r = revealRef.current;
    const visible = r > 0.005;
    if (groupRef.current) groupRef.current.visible = visible;

    if (visible && matRef.current) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
      matRef.current.uniforms.uReveal.value = r;
      matRef.current.uniforms.uSpeed.value = 1.0 + Math.abs(scrollState.driveSpeed) * 0.08;
    }
  });

  return (
    <group ref={groupRef} visible={false} name="aero-streams">
      {tubes.map((geo, idx) => (
        <mesh key={idx} geometry={geo}>
          <shaderMaterial
            ref={idx === 0 ? matRef : undefined}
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
              uniform float uReveal;
              uniform float uSpeed;
              varying vec2 vUv;

              void main() {
                // Streams flow front (+Z, uv.x=0) -> rear (-Z, uv.x=1)
                float flow = fract(vUv.x * 2.5 - uTime * (1.15 * uSpeed));
                float pulse = smoothstep(0.0, 0.25, flow) * smoothstep(0.85, 0.25, flow);
                float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
                float alpha = (0.16 + pulse * 0.84) * ends * uReveal;

                vec3 airBlue = mix(vec3(0.42, 0.78, 1.0), vec3(0.92, 0.97, 1.0), pulse);
                gl_FragColor = vec4(airBlue, alpha);
              }
            `}
          />
        </mesh>
      ))}
    </group>
  );
}
